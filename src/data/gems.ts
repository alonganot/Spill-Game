/** What the mobile app sells for real money, and what Gems are worth (RULES.md §4, Gems & Purchases). */

/** An amount of each currency. */
export interface Amounts {
  readonly essence: number;
  readonly chroma: number;
  readonly gems: number;
}

/** One way: neither Essence nor Chroma turns back into Gems. The two match Essence's own rate to Chroma, so no route is a trick. */
export const GEMS = {
  essencePerGem: 10,
  chromaPerGem: 100,
} as const;

export type GemPackId = 'gems20' | 'gems110' | 'gems240' | 'gems520';
export type BundleId = 'bundleSmall' | 'bundleMedium' | 'bundleLarge' | 'bundleGiant';
export type ProductId = GemPackId | BundleId;

export interface Product extends Amounts {
  /** The US price. The shop shows the store's own price, in the player's currency; this is only for the stand-in. */
  readonly usd: number;
}

/**
 * The products, each of which can be bought again. Never delete a row or reuse an id: a purchase of a product the game
 * doesn't know can't be paid.
 */
export const PRODUCTS: Readonly<Record<ProductId, Product>> = {
  gems20: { usd: 0.99, essence: 0, chroma: 0, gems: 20 },
  gems110: { usd: 4.99, essence: 0, chroma: 0, gems: 110 },
  gems240: { usd: 9.99, essence: 0, chroma: 0, gems: 240 },
  gems520: { usd: 19.99, essence: 0, chroma: 0, gems: 520 },
  bundleSmall: { usd: 4.99, essence: 1_000, chroma: 2_000, gems: 50 },
  bundleMedium: { usd: 9.99, essence: 2_000, chroma: 8_000, gems: 100 },
  bundleLarge: { usd: 19.99, essence: 4_000, chroma: 20_000, gems: 250 },
  bundleGiant: { usd: 49.99, essence: 10_000, chroma: 60_000, gems: 650 },
};

/** Cheapest first; the Store shows them the other way round. */
export const GEM_PACKS: readonly GemPackId[] = ['gems20', 'gems110', 'gems240', 'gems520'];
export const BUNDLES: readonly BundleId[] = ['bundleSmall', 'bundleMedium', 'bundleLarge', 'bundleGiant'];

export function isProductId(id: string): id is ProductId {
  return Object.hasOwn(PRODUCTS, id);
}

/** What an amount is worth in Gems, at the rates Gems convert at. */
export function gemWorth({ essence, chroma, gems }: Amounts): number {
  return gems + essence / GEMS.essencePerGem + chroma / GEMS.chromaPerGem;
}

/** What a product gives, without its price. */
export function productAmounts(id: ProductId): Amounts {
  const { essence, chroma, gems } = PRODUCTS[id];
  return { essence, chroma, gems };
}
