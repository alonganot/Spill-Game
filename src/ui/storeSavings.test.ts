import { describe, expect, it } from 'vitest';
import { BUNDLES, GEM_PACKS, PRODUCTS, type ProductId } from '../data/gems';
import type { Shop } from '../mobile/purchases';
import { bestValue, savedPercent } from './storeSavings';

const pricesTimes = (rate: number): Shop['prices'] =>
  Object.fromEntries(Object.entries(PRODUCTS).map(([id, { usd }]) => [id, { text: `${usd}`, amount: usd * rate }]));
const US = pricesTimes(1);
const saved = (ids: readonly ProductId[], prices = US) => ids.map((id) => savedPercent(id, prices));

describe('the Store savings', () => {
  it('compares packs with the smallest pack, and bundles with the cheapest Gems', () => {
    expect(saved(GEM_PACKS)).toEqual([null, 8, 15, 22]);
    expect(saved(BUNDLES)).toEqual([23, 31, 38, 42]);
  });

  it('follows the prices this player pays, not the US ones', () => {
    expect(saved(BUNDLES, pricesTimes(150))).toEqual(saved(BUNDLES));
    expect(savedPercent('gems520', { ...US, gems520: { text: '25', amount: 25 } })).toBeNull();
    expect(savedPercent('bundleGiant', { ...US, bundleGiant: { text: '80', amount: 80 } })).toBe(7);
  });

  it('claims nothing without the prices to compare', () => {
    expect(saved([...GEM_PACKS, ...BUNDLES], {}).every((percent) => percent === null)).toBe(true);
    expect(savedPercent('gems520', { gems520: US.gems520 })).toBeNull();
    expect(savedPercent('bundleGiant', { bundleGiant: US.bundleGiant })).toBeNull();
    expect(savedPercent('bundleGiant', { ...US, bundleGiant: { text: '?', amount: NaN } })).toBeNull();
  });

  it('names one best value, or none', () => {
    expect(bestValue(GEM_PACKS, US)).toBe('gems520');
    expect(bestValue(BUNDLES, US)).toBe('bundleGiant');
    expect(bestValue(BUNDLES, {})).toBeNull();
    expect(bestValue(['bundleGiant', 'bundleGiant'], US)).toBeNull();
  });
});
