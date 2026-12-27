import type { PurchaseLedger } from '../mobile/purchases';
import { loadMeta, META_KEY, parseMeta, payPurchase, refundPurchase, saveMeta } from './metaSave';
import { changeMeta, getMeta } from './useMeta';

/** The meta save as the shop pays into it (`src/mobile/purchases.ts`). */
export const purchaseLedger: PurchaseLedger = {
  // Not `loadMeta`, which reads a save it can't reach as an empty one: a refund would look like it was never paid.
  load: () => parseMeta(localStorage.getItem(META_KEY)).purchases,
  pay(id, purchase) {
    changeMeta((meta) => payPurchase(meta, id, purchase));
    keep(id);
  },
  refund(id) {
    changeMeta((meta) => refundPurchase(meta, id));
    keep(id);
  },
};

/** Tries the save again when storage refused it before: `changeMeta` saves nothing for a change memory already has. */
function keep(id: string): void {
  const stored = loadMeta().purchases[id];
  const held = getMeta().purchases[id];
  if (held && (!stored || (held.taken && !stored.taken))) saveMeta(getMeta());
}
