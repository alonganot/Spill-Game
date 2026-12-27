import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRODUCTS } from '../data/gems';
import type { BuyResult, PayoutStep, Purchase, PurchaseSource } from './purchases';

const native = vi.hoisted(() => ({ store: new Map<string, string>(), get: vi.fn(), set: vi.fn(), active: null as ((active: boolean) => void) | null }));
vi.mock('@capacitor/preferences', () => ({ Preferences: { get: native.get, set: native.set } }));
vi.mock('./sound', () => ({
  onAppActive: (listener: (active: boolean) => void) => {
    native.active = listener;
    return () => void (native.active = null);
  },
}));
// The rest of what a save reaches: neither is there in a browser.
vi.mock('./platform', () => ({ isMobileApp: () => false }));

const META_KEY = 'spill.meta.v1';
const storage = new Map<string, string>();
/** Whether localStorage refuses to save. */
let full = false;

/** The store's side, which outlives a crash of the game. */
const store = { purchases: [] as (Purchase & { finished?: boolean })[], finish: vi.fn() };

const SMALL = PRODUCTS.bundleSmall;
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A fresh launch of the game over what storage holds. `crashAfter` stops its payouts there for good. */
async function launch({ crashAfter, buy }: { crashAfter?: PayoutStep; buy?: () => Promise<BuyResult> } = {}) {
  vi.resetModules();
  const purchases = await import('./purchases');
  const { purchaseLedger } = await import('../ui/purchaseLedger');
  const meta = await import('../ui/metaSave');
  const { getMeta, changeMeta } = await import('../ui/useMeta');
  let crashed: () => void;
  const crash = new Promise<void>((resolve) => (crashed = resolve));
  const source: PurchaseSource = {
    prices: async () => ({ bundleSmall: { text: '$4.99', amount: 4.99 }, gems20: { text: '$0.99', amount: 0.99 } }),
    buy: buy ?? (async () => ({ result: 'bought', id: report('bundleSmall') })),
    purchases: async () => store.purchases.filter((p) => !p.finished || p.refunded),
    finish: async (id) => {
      store.finish(id);
      store.purchases = store.purchases.map((p) => (p.id === id ? { ...p, finished: true } : p));
    },
    pause: async (step) => {
      if (step !== crashAfter) return;
      crashed();
      await new Promise(() => undefined);
    },
  };
  purchases.setPurchaseLedger(purchaseLedger);
  purchases.setPurchaseSource(source);
  if (crashAfter) await crash;
  else await purchases.sweepPurchases();
  return { ...purchases, source, getMeta, changeMeta, gems: () => meta.gemBalance(getMeta()), stored: () => meta.loadMeta() };
}

/** The store reports a new purchase. */
function report(product: string): string {
  const id = String(2_000_000 + store.purchases.length);
  store.purchases.push({ id, product });
  return id;
}

const refund = (id: string) => (store.purchases = store.purchases.map((p) => (p.id === id ? { ...p, refunded: true } : p)));

beforeEach(() => {
  storage.clear();
  native.store.clear();
  full = false;
  store.purchases = [];
  store.finish.mockReset();
  native.get.mockReset().mockImplementation(async ({ key }: { key: string }) => ({ value: native.store.get(key) ?? null }));
  native.set.mockReset().mockImplementation(async ({ key, value }: { key: string; value: string }) => void native.store.set(key, value));
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new Error('QuotaExceededError');
      storage.set(key, value);
    },
    removeItem: (key: string) => storage.delete(key),
  });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a purchase', () => {
  it('pays once, and is finished last', async () => {
    const game = await launch();
    game.openShop();
    await flush();
    store.finish.mockImplementation(() => {
      expect(game.stored()).toMatchObject({ essence: SMALL.essence, chroma: SMALL.chroma });
      expect(native.store.get(game.RECORD_KEY)).toContain('bundleSmall');
    });
    expect(await game.buyProduct('bundleSmall')).toBe(true);
    expect(store.finish).toHaveBeenCalledTimes(1);
    expect(game.getShop()).toMatchObject({ buying: null, notice: { kind: 'paid', gave: { essence: 1000, chroma: 2000, gems: 50 } } });
    await game.sweepPurchases();
    await launch();
    expect(game.stored()).toMatchObject({ essence: SMALL.essence, chroma: SMALL.chroma, lifetimeEssence: 0 });
    expect(game.gems()).toBe(SMALL.gems);
  });

  it.each(['reported', 'recorded', 'saved', 'checked'] as const)('pays once after a crash once it was %s', async (crashAfter) => {
    const id = report('bundleSmall');
    await launch({ crashAfter });
    expect(store.finish).not.toHaveBeenCalled();
    const game = await launch();
    expect(game.stored()).toMatchObject({ essence: SMALL.essence, chroma: SMALL.chroma });
    expect(game.gems()).toBe(SMALL.gems);
    expect(store.finish).toHaveBeenCalledExactlyOnceWith(id);
    // And again after one more launch.
    expect((await launch()).stored().essence).toBe(SMALL.essence);
  });

  it('is paid again when the save was lost, though the store no longer reports it', async () => {
    report('gems110');
    await launch();
    storage.clear();
    const game = await launch();
    expect(game.gems()).toBe(110);
    expect(store.finish).toHaveBeenCalledTimes(1);
    // Not news: the player bought it long ago.
    expect(game.getShop().notice).toBeNull();
  });

  it('can be bought again', async () => {
    report('gems20');
    report('gems20');
    expect((await launch()).gems()).toBe(40);
  });

  it('left unknown is not finished, and does not hold up the others', async () => {
    const unknown = report('gems9999');
    const known = report('gems20');
    const game = await launch();
    expect(game.gems()).toBe(20);
    expect(store.finish.mock.calls).toEqual([[known]]);
    expect(store.purchases.find((p) => p.id === unknown)?.finished).toBeUndefined();
    await game.sweepPurchases();
    expect(console.error).toHaveBeenCalledTimes(1);
  });

  it('that cannot be finished yet is finished later, and pays nothing more', async () => {
    report('gems20');
    store.finish.mockImplementationOnce(() => {
      throw new Error('offline');
    });
    const game = await launch();
    expect(store.purchases[0]!.finished).toBeUndefined();
    await game.sweepPurchases();
    expect(store.purchases[0]!.finished).toBe(true);
    expect(game.gems()).toBe(20);
  });
});

describe('storage that fails', () => {
  it('full: the purchase stays unfinished until the save holds it, then pays once', async () => {
    const game = await launch();
    game.openShop();
    await flush();
    full = true;
    expect(await game.buyProduct('bundleSmall')).toBe(false);
    expect(game.getShop().notice).toEqual({ kind: 'unsaved' });
    expect(store.finish).not.toHaveBeenCalled();
    full = false;
    await game.sweepPurchases();
    expect(game.getShop().notice?.kind).toBe('paid');
    expect(game.stored()).toMatchObject({ essence: SMALL.essence, chroma: SMALL.chroma });
    expect(game.getMeta().essence).toBe(SMALL.essence);
    expect(store.finish).toHaveBeenCalledTimes(1);
  });

  it('full over an older save: play goes on, and it still pays once', async () => {
    const game = await launch();
    game.changeMeta((m) => ({ ...m, essence: 7 }));
    full = true;
    report('bundleSmall');
    await game.sweepPurchases();
    await game.sweepPurchases();
    full = false;
    game.changeMeta((m) => ({ ...m, essence: m.essence + 1 }));
    await game.sweepPurchases();
    expect(game.stored().essence).toBe(8 + SMALL.essence);
    expect(store.finish).toHaveBeenCalledTimes(1);
  });

  it('a record that cannot be written: nothing is paid or finished', async () => {
    native.set.mockRejectedValue(new Error('full'));
    report('gems20');
    const game = await launch();
    expect(game.gems()).toBe(0);
    expect(game.getShop().notice).toEqual({ kind: 'unsaved' });
    expect(store.finish).not.toHaveBeenCalled();
    native.set.mockImplementation(async ({ key, value }) => void native.store.set(key, value));
    await game.sweepPurchases();
    expect(game.gems()).toBe(20);
  });

  it('a record that cannot be read is never written over', async () => {
    report('gems20');
    await launch();
    native.get.mockRejectedValue(new Error('broken'));
    report('gems110');
    const before = native.store.get('spill.purchases.v1');
    const game = await launch();
    expect(native.store.get('spill.purchases.v1')).toBe(before);
    expect(game.gems()).toBe(20);
    expect(store.finish).toHaveBeenCalledTimes(1);
  });

  it('a damaged record starts again, without paying what the save already has', async () => {
    report('gems20');
    await launch();
    native.store.set('spill.purchases.v1', '{oops');
    report('gems110');
    expect((await launch()).gems()).toBe(130);
  });
});

describe('a refund', () => {
  it('takes back what is left of the purchase, once', async () => {
    const id = report('bundleSmall');
    const game = await launch();
    game.changeMeta((m) => ({ ...m, essence: m.essence - 900, chroma: m.chroma + 500, gemsSpent: 20 }));
    refund(id);
    await game.sweepPurchases();
    expect(game.stored()).toMatchObject({ essence: 0, chroma: 500 });
    expect(game.gems()).toBe(0);
    // Earned since, and a new purchase: neither pays for the refund again.
    game.changeMeta((m) => ({ ...m, essence: m.essence + 30 }));
    report('gems20');
    await game.sweepPurchases();
    expect((await launch()).stored().essence).toBe(30);
    expect(game.gems()).toBe(20);
  });

  it('before it was paid: finished without paying', async () => {
    const id = report('gems20');
    refund(id);
    const game = await launch();
    expect(game.gems()).toBe(0);
    expect(store.finish).toHaveBeenCalledWith(id);
  });

  it('between the record and the save: never paid, even once the store forgets it', async () => {
    const id = report('gems20');
    await launch({ crashAfter: 'recorded' });
    refund(id);
    expect((await launch()).gems()).toBe(0);
    store.purchases = [];
    expect((await launch()).gems()).toBe(0);
  });

  it('is remembered when the save is lost', async () => {
    const id = report('gems20');
    await launch();
    refund(id);
    await launch();
    store.purchases = [];
    storage.clear();
    expect((await launch()).gems()).toBe(0);
  });

  it('is not finished while the save cannot be read', async () => {
    const id = report('bundleSmall');
    const game = await launch();
    native.store.clear();
    refund(id);
    store.finish.mockClear();
    const read = vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    await game.sweepPurchases();
    expect(store.finish).not.toHaveBeenCalled();
    read.mockRestore();
    await game.sweepPurchases();
    expect(game.stored()).toMatchObject({ essence: 0, chroma: 0 });
    expect(store.finish).toHaveBeenCalledWith(id);
  });

  it('is never paid while the record cannot take the refund', async () => {
    const id = report('gems20');
    await launch({ crashAfter: 'recorded' });
    refund(id);
    native.set.mockRejectedValue(new Error('full'));
    expect((await launch()).gems()).toBe(0);
    expect(store.finish).not.toHaveBeenCalled();
  });

  it.each(['reported', 'recorded', 'saved', 'checked'] as const)('takes back once after a crash once it was %s', async (crashAfter) => {
    const id = report('bundleSmall');
    const game = await launch();
    game.changeMeta((m) => ({ ...m, essence: m.essence + 100 }));
    refund(id);
    await launch({ crashAfter });
    expect((await launch()).stored()).toMatchObject({ essence: 100, chroma: 0 });
  });
});

describe('the shop', () => {
  it('is off without a source: nothing loads, sells, or pays', async () => {
    const game = await launch();
    game.setPurchaseSource(null);
    expect(native.active).toBeNull();
    report('gems20');
    game.openShop();
    await game.sweepPurchases();
    expect(game.getShop()).toEqual({ status: 'off', prices: {}, buying: null, notice: null, codes: false });
    expect(await game.buyProduct('gems20')).toBe(false);
    expect(await game.redeemCode()).toBe(false);
    expect(game.gems()).toBe(0);
  });

  it('says when it is offline, and tries again', async () => {
    const game = await launch();
    vi.spyOn(game.source, 'prices').mockRejectedValueOnce(new Error('offline'));
    game.openShop();
    await flush();
    expect(game.getShop().status).toBe('offline');
    expect(await game.buyProduct('gems20')).toBe(false);
    game.openShop();
    await flush();
    expect(game.getShop()).toMatchObject({ status: 'ready', prices: { gems20: { text: '$0.99' } } });
    // One the store doesn't list isn't for sale.
    expect(await game.buyProduct('gems520')).toBe(false);
  });

  it('sells one thing at a time, and a cancel says nothing', async () => {
    let settle!: (result: BuyResult) => void;
    const buy = vi.fn(() => new Promise<BuyResult>((resolve) => (settle = resolve)));
    const game = await launch({ buy });
    game.openShop();
    await flush();
    const first = game.buyProduct('gems20');
    expect(game.getShop().buying).toBe('gems20');
    expect(await game.buyProduct('bundleSmall')).toBe(false);
    expect(buy).toHaveBeenCalledTimes(1);
    settle({ result: 'cancelled' });
    expect(await first).toBe(false);
    expect(game.getShop()).toMatchObject({ buying: null, notice: null });
  });

  it('waits for approval, and pays when it comes', async () => {
    const game = await launch({ buy: async () => ({ result: 'waiting' }) });
    game.openShop();
    await flush();
    expect(await game.buyProduct('gems20')).toBe(false);
    game.clearShopNotice();
    expect(game.getShop().notice).toEqual({ kind: 'waiting' });
    expect(game.gems()).toBe(0);
    report('gems20');
    await game.sweepPurchases();
    expect(game.gems()).toBe(20);
    expect(game.getShop().notice?.kind).toBe('paid');
    game.clearShopNotice();
    expect(game.getShop().notice).toBeNull();
  });

  it('still waits for approval after buying the same thing outright', async () => {
    const results: BuyResult[] = [{ result: 'waiting' }];
    const game = await launch({ buy: async () => results.pop() ?? { result: 'bought', id: report('gems20') } });
    game.openShop();
    await flush();
    await game.buyProduct('gems20');
    expect(await game.buyProduct('gems20')).toBe(true);
    game.clearShopNotice();
    expect(game.getShop().notice).toEqual({ kind: 'waiting' });
  });

  it('a purchase that failed says so, unless it went through all the same', async () => {
    let arrives = false;
    const game = await launch({
      buy: async () => {
        if (arrives) report('gems20');
        throw new Error('unknown');
      },
    });
    game.openShop();
    await flush();
    await game.buyProduct('gems20');
    expect(game.getShop().notice).toEqual({ kind: 'failed' });
    arrives = true;
    await game.buyProduct('gems20');
    expect(game.getShop().notice?.kind).toBe('paid');
    expect(game.gems()).toBe(20);
  });

  it('pays what came in while the app was away', async () => {
    const game = await launch();
    report('gems20');
    native.active!(false);
    await flush();
    expect(game.gems()).toBe(0);
    native.active!(true);
    await vi.waitFor(() => expect(game.gems()).toBe(20));
  });

  it('gives up on a store that never answers, so the next sweep can run', async () => {
    const game = await launch();
    vi.useFakeTimers();
    vi.spyOn(game.source, 'purchases').mockReturnValueOnce(new Promise(() => undefined));
    const stuck = game.sweepPurchases();
    await vi.advanceTimersByTimeAsync(30_000);
    await stuck;
    vi.useRealTimers();
    report('gems20');
    await game.sweepPurchases();
    expect(game.gems()).toBe(20);
  });
});

it('keeps the meta key the shop pays into', async () => {
  report('gems20');
  await launch();
  expect(JSON.parse(storage.get(META_KEY)!)).toMatchObject({ purchases: { '2000000': { product: 'gems20', gems: 20 } } });
});
