import type { MapRules, MapSlots, RunMapConfig } from '../engine/types';
import { EVENTS } from './events';

/**
 * How each Act's map is drawn (RULES.md §4, Map): 7 rows, so a run of 3 Acts is 21 steps. Row 1 is
 * all Fights, row 7 the Boss, and row 6 only Rest and Shop nodes (at least one of each). Rows 2-5 are
 * drawn by weight. Shops and Rests stay out of row 5, so none of them leads into row 6's.
 */
export const MAP_RULES: MapRules = {
  rows: 7,
  firstRowWidth: 3,
  // 4 nodes at most, so a row fits a 375px-wide screen.
  rowWidth: { min: 2, max: 4 },
  weights: { fight: 45, event: 22, elite: 13, shop: 10, rest: 10 },
  eliteFirstRow: 3,
  maxElites: 2,
  restShopRows: { first: 3, last: 4 },
  noRepeat: ['elite', 'shop', 'rest'],
};

/**
 * Which of an Act's five encounter slots (`src/data/encounters.ts`, 0-based) a node draws its enemies from.
 * `fightByRow[r - 1]` is a Fight node's on row r, so Act 1's single-enemy fights stay at the start; an Elite
 * node takes the Act's elite slot, and the Boss its boss slot. Endless maps draw from Endless's five slots the same way.
 */
export const MAP_SLOTS: MapSlots = {
  perAct: 5,
  fightByRow: [0, 1, 3, 3, 3],
  elite: 2,
  boss: 4,
};

/** A run's maps: 3 Acts, then Endless maps with the same rules, their Event nodes drawing from `EVENTS`. */
export const RUN_MAP: RunMapConfig = { rules: MAP_RULES, acts: 3, slots: MAP_SLOTS, events: EVENTS };
