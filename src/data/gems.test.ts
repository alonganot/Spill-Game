import { describe, expect, it } from 'vitest';
import { CHROMA } from './cosmetics';
import { BUNDLES, GEM_PACKS, GEMS, isProductId, PRODUCTS } from './gems';

describe('gems', () => {
  it('lists every product once, cheapest first', () => {
    expect([...GEM_PACKS, ...BUNDLES].sort()).toEqual(Object.keys(PRODUCTS).sort());
    for (const list of [GEM_PACKS, BUNDLES]) {
      const prices = list.map((id) => PRODUCTS[id].usd);
      expect(prices).toEqual([...prices].sort((a, b) => a - b));
    }
  });

  it('a bigger pack is never a worse deal', () => {
    const perDollar = GEM_PACKS.map((id) => PRODUCTS[id].gems / PRODUCTS[id].usd);
    expect(perDollar).toEqual([...perDollar].sort((a, b) => a - b));
  });

  it('turning Gems into Chroma pays the same through Essence', () => {
    expect(GEMS.essencePerGem * CHROMA.perConvertedEssence).toBe(GEMS.chromaPerGem);
  });

  it('knows only its own products', () => {
    expect(isProductId('gems20')).toBe(true);
    expect(isProductId('gems9999')).toBe(false);
    expect(isProductId('toString')).toBe(false);
  });
});
