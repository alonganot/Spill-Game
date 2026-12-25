import { describe, expect, it } from 'vitest';
import type { CleanColor } from '../engine/types';
import { STATUS_CONFIG } from './balance';
import { BASE_COLORS, SECONDARY_COLORS, TERTIARY_COLORS } from './colors';
import { MASTERY_DRAW, MASTERY_DROP_LIMIT, MASTERY_STATS, MASTERY_THRESHOLDS } from './mastery';

const CLEAN_COLORS: readonly CleanColor[] = [...BASE_COLORS, ...SECONDARY_COLORS, ...TERTIARY_COLORS];

describe('Paint Mastery (RULES.md §4, Paint Mastery)', () => {
  it('gives each of the 21 clean colors exactly one stat of its own, and Dirty none', () => {
    expect(CLEAN_COLORS).toHaveLength(21);
    expect(Object.keys(MASTERY_STATS).sort()).toEqual([...CLEAN_COLORS].sort());
    expect(new Set(Object.values(MASTERY_STATS).map((s) => s.stat)).size).toBe(21);
  });

  it("puts each color in its own paint's tier", () => {
    const inTier = (tier: string) => CLEAN_COLORS.filter((c) => MASTERY_STATS[c].tier === tier);
    expect(inTier('base')).toEqual(BASE_COLORS);
    expect(inTier('secondary')).toEqual(SECONDARY_COLORS);
    expect(inTier('tertiary')).toEqual(TERTIARY_COLORS);
  });

  it('levels up every 5 base, 4 Secondary, or 3 Tertiary drops', () => {
    expect(MASTERY_THRESHOLDS).toEqual({ base: 5, secondary: 4, tertiary: 3 });
  });

  it('counts 10 drops through turn 3, then 1 fewer a turn, never below 2', () => {
    expect(MASTERY_DROP_LIMIT).toEqual({ max: 10, fullThroughTurn: 3, lessPerTurn: 1, min: 2 });
  });

  it('gives a run 5 colors: 2 base, 2 Secondary, 1 Tertiary', () => {
    expect(MASTERY_DRAW).toEqual({ base: 2, secondary: 2, tertiary: 1 });
  });

  it('matches the rules table: stats and amounts per level', () => {
    expect(CLEAN_COLORS.map((c) => [c, MASTERY_STATS[c].stat, MASTERY_STATS[c].amountPerLevel])).toEqual([
      ['red', 'power', 1],
      ['blue', 'armor', 2],
      ['green', 'venom', 1],
      ['white', 'purity', 2],
      ['black', 'malice', 1],
      ['gold', 'fortune', 2],
      ['purple', 'arcana', 1],
      ['cyan', 'ward', 7],
      ['orange', 'inferno', 1],
      ['pink', 'health', 3],
      ['grey', 'evasion', 0.04],
      ['crimson', 'vampirism', 3],
      ['blight', 'contagion', 3],
      ['frost', 'winter', 0.05],
      ['navy', 'control', 0.05],
      ['jade', 'cleansing', 0.05],
      ['yellow', 'amp_power', 1],
      ['teal', 'overflow', 1],
      ['amber', 'backdraft', 1],
      ['violet', 'luck', 1],
      ['silver', 'thorns', 2],
    ]);
  });

  it('caps only Evasion (30%) and Winter (40 points), so a Chilled Attack still hits', () => {
    const caps = CLEAN_COLORS.filter((c) => MASTERY_STATS[c].cap !== undefined).map((c) => [c, MASTERY_STATS[c].cap]);
    expect(caps).toEqual([
      ['grey', 0.3],
      ['frost', 0.4],
    ]);
    expect(STATUS_CONFIG.chillMultiplier).toBeGreaterThan(MASTERY_STATS.frost.cap!);
  });
});
