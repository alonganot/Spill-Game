import type { CleanColor, MasteryDropLimit, MasteryStat, MasteryTier, RunMasteryConfig } from '../engine/types';

/**
 * Paint Mastery (Milestone 27, RULES.md §4 Paint Mastery): the clean paint left in the pool after a won fight levels up
 * its color's stat for the rest of the run. Each run can master
 * only a few colors. Ids and numbers only. These are starting numbers, tuned in Stage 7.
 */

/** Leftover drops of a color per level, by its tier. */
export const MASTERY_THRESHOLDS: Readonly<Record<MasteryTier, number>> = { base: 5, secondary: 4, tertiary: 3 };

/** 10 drops count through turn 3, then 1 fewer each turn, never below 2: stalling to fill the pool doesn't pay. */
export const MASTERY_DROP_LIMIT: Readonly<MasteryDropLimit> = { max: 10, fullThroughTurn: 3, lessPerTurn: 1, min: 2 };

/** How many Mastery colors a run draws from each tier: 5 in all. A tier short of unlocked colors leaves its share to another. */
export const MASTERY_DRAW: Readonly<Record<MasteryTier, number>> = { base: 2, secondary: 2, tertiary: 1 };

/** Each clean color's stat. */
export const MASTERY_STATS: Readonly<Record<CleanColor, MasteryStat>> = {
  red: { stat: 'power', tier: 'base', amountPerLevel: 1 },
  blue: { stat: 'armor', tier: 'base', amountPerLevel: 2 },
  green: { stat: 'venom', tier: 'base', amountPerLevel: 1 },
  white: { stat: 'purity', tier: 'base', amountPerLevel: 2 },
  black: { stat: 'malice', tier: 'base', amountPerLevel: 1 },
  gold: { stat: 'fortune', tier: 'base', amountPerLevel: 2 },

  purple: { stat: 'arcana', tier: 'secondary', amountPerLevel: 1 },
  cyan: { stat: 'ward', tier: 'secondary', amountPerLevel: 7 },
  orange: { stat: 'inferno', tier: 'secondary', amountPerLevel: 1 },
  /** Max HP, and as much HP. */
  pink: { stat: 'health', tier: 'secondary', amountPerLevel: 3 },
  grey: { stat: 'evasion', tier: 'secondary', amountPerLevel: 0.04, cap: 0.3 },
  crimson: { stat: 'vampirism', tier: 'secondary', amountPerLevel: 3 },
  blight: { stat: 'contagion', tier: 'secondary', amountPerLevel: 3 },
  /** Taken off `chillMultiplier`. */
  frost: { stat: 'winter', tier: 'secondary', amountPerLevel: 0.05, cap: 0.4 },
  navy: { stat: 'control', tier: 'secondary', amountPerLevel: 0.05 },
  jade: { stat: 'cleansing', tier: 'secondary', amountPerLevel: 0.05 },

  yellow: { stat: 'amp_power', tier: 'tertiary', amountPerLevel: 1 },
  teal: { stat: 'overflow', tier: 'tertiary', amountPerLevel: 1 },
  amber: { stat: 'backdraft', tier: 'tertiary', amountPerLevel: 1 },
  violet: { stat: 'luck', tier: 'tertiary', amountPerLevel: 1 },
  silver: { stat: 'thorns', tier: 'tertiary', amountPerLevel: 2 },
};

/** The run config's Paint Mastery rules. */
export function runMasteryConfig(): RunMasteryConfig {
  return { stats: MASTERY_STATS, thresholds: MASTERY_THRESHOLDS, limit: MASTERY_DROP_LIMIT, draw: MASTERY_DRAW };
}
