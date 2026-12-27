/**
 * A stand-in for the App Store, for local development only (Settings → Developer): `src/ui/DevShop.tsx` asks whoever tests
 * how each purchase ends. It remembers its purchases over a reload, as Apple does. Never part of a built game.
 */
import { PRODUCTS, type ProductId } from '../data/gems';
import { setPurchaseSource, sweepPurchases, type BuyResult, type PayoutStep, type Purchase, type PurchaseSource } from './purchases';

/** `off`: a game without a shop, as built. */
export type DevShopMode = 'off' | 'on' | 'offline';
export const DEV_SHOP_MODES: readonly DevShopMode[] = ['off', 'on', 'offline'];

interface DevPurchase extends Purchase {
  /** `waiting`: for approval. `open`: bought, not finished. */
  state: 'waiting' | 'open' | 'finished';
}

/** The purchase on screen. */
export interface OpenDevPurchase {
  product: ProductId;
  /** Buys it. With a step, the game "crashes" (reloads) right after that one. */
  buy: (crashAfter?: PayoutStep) => void;
  cancel: () => void;
  fail: () => void;
  /** Buys it once it's approved in Settings → Developer. */
  wait: () => void;
}

/** What Settings → Developer and `DevShop` show; a new object after every change. */
export interface DevShopState {
  mode: DevShopMode;
  purchases: readonly DevPurchase[];
  open: OpenDevPurchase | null;
}

const DEV_SHOP_KEY = 'spill.devShop.v1';
const LOAD_MS = 700;

let state: DevShopState = { mode: 'off', purchases: [], open: null };
let crashAfter: PayoutStep | null = null;
const listeners = new Set<() => void>();

function change(next: Partial<DevShopState>): void {
  state = { ...state, ...next };
  const { mode, purchases } = state;
  try {
    localStorage.setItem(DEV_SHOP_KEY, JSON.stringify({ mode, purchases }));
  } catch {
    // Lasts until the page closes.
  }
  for (const listener of listeners) listener();
}

function add(product: string, as: DevPurchase['state']): string {
  const id = `dev-${Date.now()}-${state.purchases.length}`;
  change({ purchases: [...state.purchases, { id, product, state: as }] });
  return id;
}

function update(id: string, next: Partial<DevPurchase>): void {
  change({ purchases: state.purchases.map((p) => (p.id === id ? { ...p, ...next } : p)) });
}

const devSource: PurchaseSource = {
  prices: () =>
    new Promise((resolve, reject) =>
      setTimeout(() => {
        if (state.mode === 'offline') reject(new Error('The stand-in shop is offline'));
        else resolve(Object.fromEntries(Object.entries(PRODUCTS).map(([id, { usd }]) => [id, { text: `$${usd}`, amount: usd }])));
      }, LOAD_MS),
    ),
  buy: (product) =>
    new Promise<BuyResult>((resolve, reject) => {
      const end = (settle: () => void) => {
        change({ open: null });
        settle();
      };
      change({
        open: {
          product,
          buy: (step) =>
            end(() => {
              crashAfter = step ?? null;
              resolve({ result: 'bought', id: add(product, 'open') });
            }),
          cancel: () => end(() => resolve({ result: 'cancelled' })),
          fail: () => end(() => reject(new Error('The stand-in purchase failed'))),
          wait: () =>
            end(() => {
              add(product, 'waiting');
              resolve({ result: 'waiting' });
            }),
        },
      });
    }),
  purchases: async () => state.purchases.filter((p) => p.state === 'open' || p.refunded),
  finish: async (id) => update(id, { state: 'finished' }),
  // Any code gives the small pack, through the same sheet.
  redeemCode: async () => void (await devSource.buy('gems20')),
  pause: async (after) => {
    if (crashAfter !== after) return;
    location.reload();
    await new Promise(() => undefined);
  },
};

export function devShop(): DevShopState {
  return state;
}

export function subscribeDevShop(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Switches the stand-in, and remembers it for the next reload. */
export function setDevShopMode(mode: DevShopMode): void {
  change({ mode, open: null });
  setPurchaseSource(mode === 'off' ? null : devSource);
}

/** The oldest purchase waiting for approval. */
export function devWaiting(): DevPurchase | undefined {
  return state.purchases.find((p) => p.state === 'waiting');
}

export function approveDevPurchase(): void {
  const purchase = devWaiting();
  if (!purchase) return;
  update(purchase.id, { state: 'open' });
  void sweepPurchases();
}

/** The newest purchase that can still be refunded. */
export function devRefundable(): DevPurchase | undefined {
  return [...state.purchases].reverse().find((p) => p.state !== 'waiting' && !p.refunded);
}

export function refundDevPurchase(): void {
  const purchase = devRefundable();
  if (!purchase) return;
  update(purchase.id, { refunded: true });
  void sweepPurchases();
}

/** Reports a purchase of a product the game has no row for. */
export function addUnknownDevPurchase(): void {
  add('unknownProduct', 'open');
  void sweepPurchases();
}

/** Switches the stand-in back on after a reload, if it was on. */
export function installDevShop(): void {
  try {
    const saved = JSON.parse(localStorage.getItem(DEV_SHOP_KEY) ?? 'null') as Partial<DevShopState> | null;
    if (!saved) return;
    state = { ...state, purchases: Array.isArray(saved.purchases) ? saved.purchases : [] };
    const mode = DEV_SHOP_MODES.find((m) => m === saved.mode) ?? 'off';
    if (mode !== 'off') setDevShopMode(mode);
  } catch {
    // Stays off.
  }
}
