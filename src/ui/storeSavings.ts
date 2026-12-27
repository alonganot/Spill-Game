import { GEM_PACKS, gemWorth, PRODUCTS, type GemPackId, type ProductId } from '../data/gems';
import type { Shop } from '../mobile/purchases';

/** Under this many percent a saving isn't worth a badge. */
const MIN_PERCENT = 5;

/**
 * What a product really saves, in whole percent (rounded down), worked out from the prices the store charges this player,
 * so it's true in every currency. A Gem pack is compared with buying as many Gems in the smallest pack; a bundle, with
 * buying Gems worth the same in the pack with the cheapest Gems. Null when there's nothing to compare, or little to save.
 */
export function savedPercent(id: ProductId, prices: Shop['prices']): number | null {
  const perGem = (pack: GemPackId) => {
    const amount = prices[pack]?.amount ?? 0;
    return amount > 0 ? amount / PRODUCTS[pack].gems : Infinity;
  };
  const rate = (GEM_PACKS as readonly ProductId[]).includes(id) ? perGem(GEM_PACKS[0]!) : Math.min(...GEM_PACKS.map(perGem));
  const price = prices[id]?.amount ?? 0;
  if (!(price > 0) || !Number.isFinite(rate)) return null;
  const percent = Math.floor((1 - price / (gemWorth(PRODUCTS[id]) * rate)) * 100);
  return percent >= MIN_PERCENT ? percent : null;
}

/** The one that saves the most; null when none does, or two save as much. */
export function bestValue(ids: readonly ProductId[], prices: Shop['prices']): ProductId | null {
  const saved = ids.map((id) => savedPercent(id, prices) ?? 0);
  const most = Math.max(0, ...saved);
  return most > 0 && saved.filter((percent) => percent === most).length === 1 ? ids[saved.indexOf(most)]! : null;
}
