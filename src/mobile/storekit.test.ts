import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRODUCTS } from '../data/gems';

interface Bought {
  transactionId: string;
  productIdentifier: string;
  revocationDate?: string;
  finished?: boolean;
}

const mobile = vi.hoisted(() => ({ app: true }));
const listeners = vi.hoisted(() => new Map<string, (payload: unknown) => void>());
const plugin = vi.hoisted(() => ({
  getProducts: vi.fn(),
  purchaseProduct: vi.fn(),
  getUnfinishedTransactions: vi.fn(),
  getPurchases: vi.fn(),
  finishTransaction: vi.fn(),
  presentOfferCodeRedeemSheet: vi.fn(),
  addListener: vi.fn(),
}));
const native = vi.hoisted(() => ({ store: new Map<string, string>() }));
vi.mock('./platform', () => ({ isMobileApp: () => mobile.app }));
vi.mock('./sound', () => ({ onAppActive: () => () => undefined }));
vi.mock('@capgo/native-purchases', () => ({ NativePurchases: plugin, PURCHASE_TYPE: { INAPP: 'inapp' } }));
vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    get: async ({ key }: { key: string }) => ({ value: native.store.get(key) ?? null }),
    set: async ({ key, value }: { key: string; value: string }) => void native.store.set(key, value),
  },
}));

/** Apple's side. */
let apple: Bought[] = [];
const report = (productIdentifier: string): Bought => {
  const bought = { transactionId: String(2_000_000 + apple.length), productIdentifier };
  apple.push(bought);
  return bought;
};
const refund = (id: string) => (apple = apple.map((t) => (t.transactionId === id ? { ...t, revocationDate: '2026-12-27T10:00:00Z' } : t)));

beforeEach(() => {
  vi.resetModules();
  mobile.app = true;
  apple = [];
  listeners.clear();
  native.store.clear();
  for (const mock of Object.values(plugin)) mock.mockReset();
  plugin.getProducts.mockResolvedValue({ products: [{ identifier: 'gems20', priceString: '0,99 €', price: 0.99 }] });
  plugin.purchaseProduct.mockImplementation(async ({ productIdentifier }: { productIdentifier: string }) => report(productIdentifier));
  plugin.getUnfinishedTransactions.mockImplementation(async () => ({ transactions: apple.filter((t) => !t.finished) }));
  // As Apple documents it: a finished consumable leaves the history, unless it was refunded.
  plugin.getPurchases.mockImplementation(async () => ({ purchases: apple.filter((t) => !t.finished || t.revocationDate) }));
  // As the plugin does it: one that's finished and gone is an error.
  plugin.finishTransaction.mockImplementation(async ({ transactionId }: { transactionId: string }) => {
    const found = apple.find((t) => t.transactionId === transactionId && (!t.finished || t.revocationDate));
    if (!found) throw new Error(`Transaction not found or already finished. Transaction ID: ${transactionId}`);
    apple = apple.map((t) => (t === found ? { ...t, finished: true } : t));
  });
  plugin.presentOfferCodeRedeemSheet.mockResolvedValue(undefined);
  plugin.addListener.mockImplementation(async (event: string, listener: (payload: unknown) => void) => {
    listeners.set(event, listener);
    return { remove: async () => undefined };
  });
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** The app's shop, switched on, with the launch's sweep done and the prices loaded. */
async function launch() {
  const purchases = await import('./purchases');
  const { purchaseLedger } = await import('../ui/purchaseLedger');
  const { gemBalance } = await import('../ui/metaSave');
  const { getMeta } = await import('../ui/useMeta');
  const { installShop } = await import('./storekit');
  purchases.setPurchaseLedger(purchaseLedger);
  installShop();
  await purchases.sweepPurchases();
  purchases.openShop();
  await vi.waitFor(() => expect(purchases.getShop().status).not.toBe('loading'));
  await purchases.sweepPurchases();
  return { ...purchases, gems: () => gemBalance(getMeta()) };
}

describe("the app's setup", () => {
  it('does nothing outside the app', async () => {
    mobile.app = false;
    const { getShop } = await launch();
    expect(getShop()).toMatchObject({ status: 'off', codes: false });
    for (const mock of Object.values(plugin)) expect(mock).not.toHaveBeenCalled();
  });

  it('never lets the plugin finish a purchase by itself', async () => {
    const config = JSON.parse(readFileSync('capacitor.config.json', 'utf8')) as { plugins: Record<string, unknown> };
    expect(config.plugins.NativePurchases).toEqual({ autoFinishTransactions: false });
    const { buyProduct } = await launch();
    await buyProduct('gems20');
    expect(plugin.purchaseProduct).toHaveBeenCalledExactlyOnceWith({ productIdentifier: 'gems20', productType: 'inapp', quantity: 1, autoAcknowledgePurchases: false });
  });

  it('listens before the first look at the purchases', async () => {
    await launch();
    expect(plugin.addListener.mock.invocationCallOrder[0]).toBeLessThan(plugin.getUnfinishedTransactions.mock.invocationCallOrder[0]!);
  });
});

describe('prices', () => {
  it("asks for every product, and gives each price's text and number", async () => {
    plugin.getProducts.mockResolvedValue({
      products: [
        { identifier: 'gems20', priceString: '0,99 €', price: 0.99 },
        { identifier: 'somethingElse', priceString: '5 €', price: 5 },
      ],
    });
    const { getShop } = await launch();
    expect(plugin.getProducts).toHaveBeenCalledWith({ productIdentifiers: Object.keys(PRODUCTS), productType: 'inapp' });
    expect(getShop()).toMatchObject({ status: 'ready', codes: true });
    expect(getShop().prices).toEqual({ gems20: { text: '0,99 €', amount: 0.99 } });
  });

  it('that do not come leave the shop offline', async () => {
    plugin.getProducts.mockRejectedValue(new Error('No network'));
    expect((await launch()).getShop().status).toBe('offline');
  });
});

describe('a purchase', () => {
  it('pays, then is finished, once', async () => {
    const { buyProduct, sweepPurchases, gems } = await launch();
    expect(await buyProduct('gems20')).toBe(true);
    await sweepPurchases();
    expect(gems()).toBe(20);
    expect(plugin.finishTransaction).toHaveBeenCalledExactlyOnceWith({ transactionId: '2000000' });
    expect(console.error).not.toHaveBeenCalled();
  });

  it.each([
    ['User cancelled', null],
    ['Transaction pending', { kind: 'waiting' }],
    ['The network connection was lost.', { kind: 'failed' }],
  ])('that ends with "%s"', async (message, notice) => {
    const { buyProduct, getShop } = await launch();
    plugin.purchaseProduct.mockRejectedValue(new Error(message));
    expect(await buyProduct('gems20')).toBe(false);
    expect(getShop()).toMatchObject({ buying: null, notice });
  });

  it('that failed but went through all the same is paid', async () => {
    const { buyProduct, getShop, gems } = await launch();
    plugin.purchaseProduct.mockImplementation(async () => {
      report('gems20');
      throw new Error('Unknown error');
    });
    await buyProduct('gems20');
    expect(gems()).toBe(20);
    expect(getShop().notice?.kind).toBe('paid');
  });

  it('left from the last launch is paid at this one', async () => {
    report('gems110');
    const { gems } = await launch();
    expect(gems()).toBe(110);
    expect(apple[0]!.finished).toBe(true);
  });

  it('that arrives by itself is paid, such as a late approval', async () => {
    const { gems } = await launch();
    listeners.get('transactionUpdated')!(report('gems20'));
    await vi.waitFor(() => expect(gems()).toBe(20));
  });

  it('whose finishing fails is finished at the next look', async () => {
    const { buyProduct, sweepPurchases, gems } = await launch();
    plugin.finishTransaction.mockRejectedValueOnce(new Error('busy'));
    await buyProduct('gems20');
    expect(apple[0]!.finished).toBeUndefined();
    await sweepPurchases();
    expect(apple[0]!.finished).toBe(true);
    expect(gems()).toBe(20);
  });

  it('Apple could not verify is logged, and pays nothing', async () => {
    const { gems } = await launch();
    listeners.get('transactionVerificationFailed')!({ transactionId: '7', error: 'bad signature' });
    expect(console.error).toHaveBeenCalledWith(expect.any(String), '7', 'bad signature');
    expect(gems()).toBe(0);
  });
});

describe('a refund', () => {
  it('of a finished purchase is taken back once, and never finished again', async () => {
    const { buyProduct, sweepPurchases, gems } = await launch();
    await buyProduct('gems20');
    refund('2000000');
    listeners.get('transactionUpdated')!(apple[0]);
    await vi.waitFor(() => expect(gems()).toBe(0));
    await sweepPurchases();
    await buyProduct('gems20');
    await sweepPurchases();
    expect(gems()).toBe(20);
    expect(plugin.finishTransaction.mock.calls).toEqual([[{ transactionId: '2000000' }], [{ transactionId: '2000001' }]]);
  });

  it('that came before it was paid is finished without paying', async () => {
    refund(report('gems20').transactionId);
    const { gems } = await launch();
    expect(gems()).toBe(0);
    expect(apple[0]!.finished).toBe(true);
  });
});

describe('a gift code', () => {
  it("opens Apple's own sheet, and pays what the code gives", async () => {
    const { redeemCode, getShop, gems } = await launch();
    plugin.presentOfferCodeRedeemSheet.mockImplementation(async () => void report('bundleSmall'));
    expect(await redeemCode()).toBe(true);
    expect(gems()).toBe(PRODUCTS.bundleSmall.gems);
    expect(getShop().notice?.kind).toBe('paid');
  });

  it('is paid too when Apple reports it after the sheet closed', async () => {
    const { redeemCode, getShop, gems } = await launch();
    expect(await redeemCode()).toBe(false);
    expect(getShop().notice).toBeNull();
    listeners.get('transactionUpdated')!(report('gems20'));
    await vi.waitFor(() => expect(gems()).toBe(20));
  });

  it('says so when the sheet does not open, and opens one at a time', async () => {
    const { redeemCode, getShop } = await launch();
    let fail!: (error: Error) => void;
    plugin.presentOfferCodeRedeemSheet.mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)));
    const first = redeemCode();
    expect(await redeemCode()).toBe(false);
    expect(plugin.presentOfferCodeRedeemSheet).toHaveBeenCalledTimes(1);
    fail(new Error('Unable to get window scene'));
    expect(await first).toBe(false);
    expect(getShop().notice).toEqual({ kind: 'noCodes' });
    await redeemCode();
    expect(getShop().notice).toBeNull();
  });

  it('that did not open never hides why a later purchase failed', async () => {
    const { redeemCode, buyProduct, getShop } = await launch();
    plugin.presentOfferCodeRedeemSheet.mockRejectedValue(new Error('no'));
    plugin.purchaseProduct.mockRejectedValue(new Error('The network connection was lost.'));
    let look!: () => void;
    plugin.getUnfinishedTransactions.mockImplementationOnce(() => new Promise((resolve) => (look = () => resolve({ transactions: [] }))));
    const redeeming = redeemCode();
    await vi.waitFor(() => expect(look).toBeDefined());
    const buying = buyProduct('gems20');
    look();
    await Promise.all([redeeming, buying]);
    expect(getShop().notice).toEqual({ kind: 'failed' });
  });
});
