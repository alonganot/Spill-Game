/**
 * Buying with real money, all the game knows of it (RULES.md §4, Gems & Purchases). Without a source there is no shop, and
 * no Gems, card, or button shows: that's every browser and Windows build.
 *
 * A purchase pays exactly once. The store reports it again until the game finishes it, so finishing comes last: the
 * purchase is written to a record of its own, paid into the save, read back from it, and only then finished. One sweep
 * does all of it, for every purchase there is, so it can stop anywhere and the next one carries on.
 */
import { Preferences } from '@capacitor/preferences';
import { isProductId, productAmounts, type Amounts, type ProductId } from '../data/gems';
import { onAppActive } from './sound';

/** A purchase the store reports: one not finished yet, or one refunded. */
export interface Purchase {
  /** The store's own ID for it. */
  id: string;
  product: string;
  refunded?: boolean;
}

export type BuyResult = { result: 'bought'; id: string } | { result: 'cancelled' } | { result: 'waiting' };

/** The moments of a payout, each after the step it names. */
export type PayoutStep = 'reported' | 'recorded' | 'saved' | 'checked';
export const PAYOUT_STEPS: readonly PayoutStep[] = ['reported', 'recorded', 'saved', 'checked'];

/** A price as the store charges this player: its own words for it, and the number, in the player's currency, to compare with. */
export interface Price {
  readonly text: string;
  readonly amount: number;
}

/** Where purchases come from. It calls `sweepPurchases` whenever it hears of one by itself (a late approval, a refund). */
export interface PurchaseSource {
  /** Each product's price as the player pays it. A product left out can't be bought now. Rejects when offline. */
  prices(): Promise<Partial<Record<ProductId, Price>>>;
  /** Asks the player to pay. `waiting`: someone must approve it first. Rejects when it failed. */
  buy(product: ProductId): Promise<BuyResult>;
  /** Every purchase not finished yet, and every refunded one it knows of. */
  purchases(): Promise<readonly Purchase[]>;
  /** Tells the store a purchase is paid, so it stops reporting it. Finishing one again does nothing. */
  finish(id: string): Promise<void>;
  /**
   * Opens the store's own page for a gift code, until it closes. The code's purchase is reported like any other. Rejects when
   * it didn't open. Left out by a store without codes.
   */
  redeemCode?(): Promise<void>;
  /** For the stand-in: runs between the steps, and can stop the payout there. */
  pause?(after: PayoutStep): Promise<void>;
}

/** A purchase as the save keeps it: what it gave, and what a refund took back. */
export interface PaidPurchase extends Amounts {
  readonly product: string;
  /** Refunded: what was still there to take back. */
  readonly taken?: Amounts;
}

/** The save, as purchases need it (`src/ui/purchaseLedger.ts`). */
export interface PurchaseLedger {
  /** The purchases paid, read from storage, never from memory. Throws when it can't be read. */
  load(): Readonly<Record<string, PaidPurchase>>;
  /** Pays a purchase and saves, all at once; nothing if it was paid before. */
  pay(id: string, purchase: PaidPurchase): void;
  /** Takes back what a refunded purchase gave and saves; nothing if that was done before. */
  refund(id: string): void;
}

export type ShopStatus = 'off' | 'idle' | 'loading' | 'ready' | 'offline';

/** What the Store has to say. `unsaved`: paid for, but the save doesn't hold it yet. `noCodes`: the gift code page didn't open. */
export type ShopNotice = { kind: 'paid'; gave: Amounts } | { kind: 'waiting' } | { kind: 'failed' } | { kind: 'unsaved' } | { kind: 'noCodes' };

/** The shop as the Store shows it; a new object after every change. */
export interface Shop {
  status: ShopStatus;
  prices: Readonly<Partial<Record<ProductId, Price>>>;
  /** The product being bought now. */
  buying: ProductId | null;
  notice: ShopNotice | null;
  /** Whether it takes gift codes. */
  codes: boolean;
}

/** What the record keeps of a purchase, for a save that was lost after it was paid. */
interface RecordedPurchase extends Amounts {
  product: string;
  refunded?: true;
}

type PurchaseRecord = ReadonlyMap<string, RecordedPurchase>;

export const RECORD_KEY = 'spill.purchases.v1';
/** How long the store or the record may take before a sweep gives up; the next one tries again. */
const TIMEOUT_MS = 20_000;

const CLOSED: Shop = { status: 'off', prices: {}, buying: null, notice: null, codes: false };

let source: PurchaseSource | null = null;
let ledger: PurchaseLedger | null = null;
let shop = CLOSED;
/** Products waiting for approval, as far as this launch knows. */
let waiting: ReadonlySet<string> = new Set();
/** The store's page for gift codes is open. */
let redeeming = false;
/** Purchases already logged as of an unknown product. */
const unknown = new Set<string>();
let stopWatching: (() => void) | null = null;
const listeners = new Set<() => void>();

function change(next: Partial<Shop>): void {
  shop = { ...shop, ...next };
  for (const listener of listeners) listener();
}

export function getShop(): Shop {
  return shop;
}

/** Calls `listener` whenever `getShop` changes. Returns an unsubscribe. */
export function subscribeShop(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Sets the save purchases are paid into. */
export function setPurchaseLedger(next: PurchaseLedger): void {
  ledger = next;
}

/** Sets where purchases come from, or null for a game without a shop. Pays what is still unpaid, now and each time the app comes back. */
export function setPurchaseSource(next: PurchaseSource | null): void {
  source = next;
  waiting = new Set();
  redeeming = false;
  stopWatching?.();
  stopWatching = next ? onAppActive((active) => active && void sweepPurchases()) : null;
  change({ ...CLOSED, status: next ? 'idle' : 'off', codes: next?.redeemCode !== undefined });
  if (next) void sweepPurchases();
}

/** Gets the prices, unless they're here or on their way, and pays what is still unpaid. For when the Store opens. */
export function openShop(): void {
  const from = source;
  if (!from) return;
  void sweepPurchases();
  if (shop.status === 'loading' || shop.status === 'ready') return;
  change({ status: 'loading' });
  inTime(from.prices()).then(
    (prices) => {
      if (source === from) change({ status: Object.keys(prices).length > 0 ? 'ready' : 'offline', prices });
    },
    (error: unknown) => {
      console.error('Could not load the prices', error);
      if (source === from) change({ status: 'offline' });
    },
  );
}

/** Forgets the last thing the Store said, once it was read. A purchase still waiting is said again. */
export function clearShopNotice(): void {
  const notice = stillWaiting();
  if (shop.notice?.kind !== notice?.kind) change({ notice });
}

function stillWaiting(): ShopNotice | null {
  return waiting.size > 0 ? { kind: 'waiting' } : null;
}

/** Buys a product and pays it. True once it's in the save; `getShop().notice` says how it went. One at a time. */
export async function buyProduct(product: ProductId): Promise<boolean> {
  const from = source;
  if (!from || shop.buying || shop.prices[product] === undefined) return false;
  change({ buying: product, notice: null });
  let bought = false;
  let notice: ShopNotice | null = null;
  try {
    const done = await from.buy(product);
    if (done.result === 'bought') {
      const before = waiting;
      await sweepPurchases();
      bought = isPaid(done.id);
      if (!bought) notice = { kind: 'unsaved' };
      // This one never waited: another of the same product still may.
      else if (source === from) waiting = before;
    } else if (done.result === 'waiting') {
      waiting = new Set([...waiting, product]);
    }
  } catch (error) {
    console.error('Could not buy', error);
    // It may have gone through all the same. If so, the sweep says so.
    await sweepPurchases();
    if (shop.notice === null) notice = { kind: 'failed' };
  }
  if (source === from) change({ buying: null, notice: notice ?? shop.notice ?? stillWaiting() });
  return bought;
}

/** Opens the store's page for gift codes, and pays what a code gave. True when something was paid; `getShop().notice` says how it went. */
export async function redeemCode(): Promise<boolean> {
  const from = source;
  if (!from?.redeemCode || redeeming || shop.buying) return false;
  redeeming = true;
  change({ notice: null });
  try {
    await from.redeemCode();
  } catch (error) {
    console.error('Could not open the gift code page', error);
    // At once: a purchase started during the sweep clears it.
    if (source === from) change({ notice: { kind: 'noCodes' } });
  }
  // Often paid by now: the store reports a code's purchase by itself, maybe a little after the page closes.
  await sweepPurchases();
  if (source !== from) return false;
  redeeming = false;
  change({ notice: shop.notice ?? stillWaiting() });
  return shop.notice?.kind === 'paid';
}

function isPaid(id: string): boolean {
  try {
    return ledger !== null && Object.hasOwn(ledger.load(), id);
  } catch {
    return false;
  }
}

let sweeping: Promise<void> = Promise.resolve();
let nextSweep: Promise<void> | null = null;

/**
 * Pays every purchase not paid yet and takes back every refunded one. Sweeps run one after another, and asking while one
 * runs starts one more after it, so what was reported before the call is always looked at. Never rejects.
 */
export function sweepPurchases(): Promise<void> {
  nextSweep ??= sweeping = sweeping.then(() => {
    nextSweep = null;
    return sweep().catch((error: unknown) => console.error('Could not check the purchases', error));
  });
  return nextSweep;
}

async function sweep(): Promise<void> {
  const from = source;
  const book = ledger;
  if (!from || !book) return;
  /** Waits out a step; false when the shop was switched off meanwhile. */
  const passed = async (step: PayoutStep) => {
    await from.pause?.(step);
    return source === from;
  };

  // 1. What the store reports.
  const reported = await inTime(from.purchases());
  const refunded = new Set(reported.filter((p) => p.refunded).map((p) => p.id));
  if (!(await passed('reported'))) return;

  // 2. The record. When it can't be read, nothing is paid: it may know of a refund.
  const before = await readRecord();
  const next = withReported(before, reported, book.load());
  const record = await keepRecord(before, next);
  if (!(await passed('recorded'))) return;
  if (record !== next && next !== before) change({ notice: { kind: 'unsaved' } });

  // 3. The save: whatever the record holds and the save doesn't, so a save lost later is paid again too.
  const saved = book.load();
  const pay = [...record].filter(([id, p]) => !p.refunded && !refunded.has(id) && !Object.hasOwn(saved, id));
  for (const [id, { product, essence, chroma, gems }] of pay) book.pay(id, { product, essence, chroma, gems });
  for (const [id, p] of record) if (p.refunded && Object.hasOwn(saved, id) && !saved[id]!.taken) book.refund(id);
  if (!(await passed('saved'))) return;

  // 4. Read back.
  const now = book.load();
  // Old purchases brought back to a lost save are paid quietly.
  const isNew = new Set(reported.map((p) => p.id));
  const paid = pay.filter(([id]) => isNew.has(id) && Object.hasOwn(now, id)).map(([, p]) => p);
  if (paid.length > 0) {
    const products = new Set(paid.map((p) => p.product));
    waiting = new Set([...waiting].filter((product) => !products.has(product)));
    const total = (key: keyof Amounts) => paid.reduce((sum, p) => sum + p[key], 0);
    change({ notice: { kind: 'paid', gave: { essence: total('essence'), chroma: total('chroma'), gems: total('gems') } } });
  } else if (pay.some(([id]) => !Object.hasOwn(now, id))) {
    change({ notice: { kind: 'unsaved' } });
  }
  if (!(await passed('checked'))) return;

  // Last, finishing. One that fails is reported again, and finished then.
  for (const purchase of reported) {
    if (!isSettled(purchase, record, now)) continue;
    try {
      await inTime(from.finish(purchase.id));
    } catch (error) {
      console.error('Could not finish a purchase', error);
    }
  }
}

/** The record with what the store reports now: new purchases, and refunds of known ones. The same one when there's nothing new. */
function withReported(record: PurchaseRecord, reported: readonly Purchase[], saved: Readonly<Record<string, PaidPurchase>>): PurchaseRecord {
  const next = new Map(record);
  for (const { id, product, refunded } of reported) {
    const inSave = Object.hasOwn(saved, id) ? saved[id]! : null;
    const known = next.get(id) ?? (inSave && { product: inSave.product, essence: inSave.essence, chroma: inSave.chroma, gems: inSave.gems });
    if (refunded) {
      // One refunded before it was ever paid needs no record: it's only finished.
      if (known && !known.refunded) next.set(id, { ...known, refunded: true });
    } else if (known) {
      if (!next.has(id)) next.set(id, known);
    } else if (isProductId(product)) {
      next.set(id, { product, ...productAmounts(product) });
    } else if (!unknown.has(id)) {
      // Left unfinished, so a version that knows it can pay it. Said once: every sweep meets it again.
      unknown.add(id);
      console.error('Bought a product this version does not know', product);
    }
  }
  return next.size === record.size && [...next].every(([id, p]) => record.get(id) === p) ? record : next;
}

/** Whether nothing is left to do for a reported purchase, so it can be finished. */
function isSettled({ id, refunded }: Purchase, record: PurchaseRecord, saved: Readonly<Record<string, PaidPurchase>>): boolean {
  const paid = Object.hasOwn(saved, id) ? saved[id]! : null;
  const known = record.get(id);
  if (refunded) return known ? known.refunded === true && (!paid || paid.taken !== undefined) : !paid;
  // A refund the record already knows of settles it, paid or not.
  return known !== undefined && (known.refunded === true || paid !== null);
}

/** Writes the record, if it's a new one. Returns what is really in it: the old one when it can't be written, so nothing unrecorded is paid. */
async function keepRecord(before: PurchaseRecord, next: PurchaseRecord): Promise<PurchaseRecord> {
  if (next === before) return before;
  try {
    await inTime(Preferences.set({ key: RECORD_KEY, value: JSON.stringify(Object.fromEntries(next)) }));
    return next;
  } catch (error) {
    console.error('Could not record the purchases', error);
    return before;
  }
}

/** The record; empty when there is none, or it's damaged. Rejects when it can't be read. */
async function readRecord(): Promise<PurchaseRecord> {
  const { value } = await inTime(Preferences.get({ key: RECORD_KEY }));
  const record = new Map<string, RecordedPurchase>();
  if (value === null) return record;
  let data: unknown;
  try {
    data = JSON.parse(value);
  } catch (error) {
    console.error('The purchase record is damaged', error);
    return record;
  }
  if (typeof data !== 'object' || data === null) return record;
  const amount = (n: unknown) => (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : 0);
  for (const [id, entry] of Object.entries(data)) {
    if (typeof entry !== 'object' || entry === null) continue;
    const { product, essence, chroma, gems, refunded } = entry as Record<string, unknown>;
    if (typeof product !== 'string') continue;
    record.set(id, { product, essence: amount(essence), chroma: amount(chroma), gems: amount(gems), ...(refunded === true && { refunded }) });
  }
  return record;
}

function inTime<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out')), TIMEOUT_MS);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
