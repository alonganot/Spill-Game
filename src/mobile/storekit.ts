/**
 * The mobile app's real shop: Apple's StoreKit, through `@capgo/native-purchases`. Loaded only in the app (`main.tsx`).
 * Setting up the products, gift codes, and test accounts: `docs/mobile/purchases.md`.
 *
 * `capacitor.config.json` sets the plugin's `autoFinishTransactions` to false. By default it finishes a purchase before
 * the game hears of it, and one that isn't saved by then is lost.
 */
import { NativePurchases, PURCHASE_TYPE, type Transaction } from '@capgo/native-purchases';
import { isProductId, PRODUCTS, type ProductId } from '../data/gems';
import { isMobileApp } from './platform';
import { setPurchaseSource, sweepPurchases, type Price, type Purchase, type PurchaseSource } from './purchases';

/** The plugin's only sign of how a purchase ended without one: its own fixed words, in English on every phone. */
const CANCELLED = 'User cancelled';
const PENDING = 'Transaction pending';

/** The purchases Apple still waits for us to finish, as of the last look. */
let unfinished: ReadonlySet<string> = new Set();

function toPurchase({ transactionId, productIdentifier, revocationDate }: Transaction): Purchase {
  return { id: transactionId, product: productIdentifier, ...(revocationDate && { refunded: true }) };
}

const storekitSource: PurchaseSource = {
  prices: async () => {
    const { products } = await NativePurchases.getProducts({ productIdentifiers: Object.keys(PRODUCTS), productType: PURCHASE_TYPE.INAPP });
    const prices: Partial<Record<ProductId, Price>> = {};
    for (const { identifier, priceString, price } of products) {
      if (isProductId(identifier)) prices[identifier] = { text: priceString, amount: price };
    }
    return prices;
  },

  buy: async (product) => {
    try {
      const { transactionId } = await NativePurchases.purchaseProduct({
        productIdentifier: product,
        productType: PURCHASE_TYPE.INAPP,
        quantity: 1,
        autoAcknowledgePurchases: false,
      });
      return { result: 'bought', id: transactionId };
    } catch (error) {
      const message = error instanceof Error ? error.message : undefined;
      if (message === CANCELLED) return { result: 'cancelled' };
      if (message === PENDING) return { result: 'waiting' };
      // It may have gone through all the same: the caller looks.
      throw error;
    }
  },

  purchases: async () => {
    // The history leaves out finished purchases, except refunded ones.
    const [open, history] = await Promise.all([NativePurchases.getUnfinishedTransactions(), NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP })]);
    const all = new Map(open.transactions.map((transaction) => [transaction.transactionId, toPurchase(transaction)]));
    unfinished = new Set(all.keys());
    for (const transaction of history.purchases) {
      if (transaction.revocationDate) all.set(transaction.transactionId, toPurchase(transaction));
    }
    return [...all.values()];
  },

  finish: async (id) => {
    // Refunds stay in the history for good, and the plugin rejects a purchase that's already finished.
    if (!unfinished.has(id)) return;
    await NativePurchases.finishTransaction({ transactionId: id });
    unfinished = new Set([...unfinished].filter((other) => other !== id));
  },

  redeemCode: () => NativePurchases.presentOfferCodeRedeemSheet(),
};

/** Turns on the app's shop. Does nothing anywhere else. */
export function installShop(): void {
  if (!isMobileApp()) return;
  const failed = (error: unknown) => console.error('Could not listen for purchases', error);
  // A late approval, a gift code, a refund, or a purchase on another device. Before the first sweep, so nothing falls in between.
  NativePurchases.addListener('transactionUpdated', () => void sweepPurchases()).catch(failed);
  NativePurchases.addListener('transactionVerificationFailed', ({ transactionId, error }) =>
    console.error('Apple could not verify a purchase', transactionId, error),
  ).catch(failed);
  setPurchaseSource(storekitSource);
}
