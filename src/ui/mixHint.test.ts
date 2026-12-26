import { describe, expect, it } from 'vitest';
import { MIX_HINT_MAX_MIXES } from '../data/balance';
import { MIX_RECIPES } from '../data/colors';
import { findMixPlan } from '../engine';
import { chipsForPlan } from './mixHint';

describe('chipsForPlan', () => {
  it('points at the two chips one mix would use', () => {
    const pool = ['green', 'red', 'green', 'blue'] as const;
    const plan = findMixPlan(pool, { purple: 1 }, MIX_RECIPES, MIX_HINT_MAX_MIXES)!;
    expect(chipsForPlan(pool, plan)).toEqual([1, 3]);
  });

  it('points at a Rainbow a mix would use (Milestone 30)', () => {
    const pool = ['green', 'rainbow', 'blue'] as const;
    const plan = findMixPlan(pool, { purple: 1 }, MIX_RECIPES, MIX_HINT_MAX_MIXES)!;
    expect(chipsForPlan(pool, plan)).toEqual([1, 2]);
  });

  it('uses a different chip for each input across several mixes', () => {
    const pool = ['red', 'blue', 'red', 'blue'] as const;
    const plan = findMixPlan(pool, { purple: 2 }, MIX_RECIPES, MIX_HINT_MAX_MIXES)!;
    expect(chipsForPlan(pool, plan)).toEqual([0, 1, 2, 3]);
  });

  it('skips chips to avoid (e.g. staged on a spell) while another chip of that color is free', () => {
    const pool = ['red', 'red', 'blue'] as const;
    const plan = findMixPlan(pool, { purple: 1 }, MIX_RECIPES, MIX_HINT_MAX_MIXES)!;
    expect(chipsForPlan(pool, plan, new Set([0]))).toEqual([1, 2]);
  });

  it('falls back to an avoided chip when it is the only one of that color', () => {
    const pool = ['red', 'blue'] as const;
    const plan = findMixPlan(pool, { purple: 1 }, MIX_RECIPES, MIX_HINT_MAX_MIXES)!;
    expect(chipsForPlan(pool, plan, new Set([0]))).toEqual([0, 1]);
  });

  it('is empty for a plan with no mixes', () => {
    expect(chipsForPlan(['red'], [])).toEqual([]);
  });
});
