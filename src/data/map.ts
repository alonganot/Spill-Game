import type { MapRules, MapSlots, RunMapConfig } from '../engine/types';
import { EVENTS, RAINBOW_EVENT_CHANCE, SPILLMASTER } from './events';

/**
 * How each Act's map is drawn (RULES.md §4, Map): 9 rows, so a run of 3 Acts is 27 steps. Row 1 is
 * all Fights, row 9 the Boss, and row 8 only Rest and Event nodes (at least one Rest). Rows 2-7 are
 * drawn by weight. Rests come in the middle rows 4-6, so none of them leads into row 8's. There are no
 * Shop nodes: a Shop follows every won fight.
 */
export const MAP_RULES: MapRules = {
  rows: 9,
  firstRowWidth: 3,
  // 4 nodes at most, so a row fits a 375px-wide screen.
  rowWidth: { min: 2, max: 4 },
  weights: { fight: 50, event: 27, elite: 13, rest: 10 },
  eliteFirstRow: 3,
  // Six drawn rows (four before the 9-row map), so one more Elite than the 7-row map's 2.
  maxElites: 3,
  restRows: { first: 4, last: 6 },
  noRepeat: ['elite', 'rest'],
};

/**
 * Which of an Act's five encounter slots (`src/data/encounters.ts`, 0-based) a node draws its enemies from.
 * `fightByRow[r - 1]` is a Fight node's on row r, so Act 1's single-enemy fights stay at the start; an Elite
 * node takes the Act's elite slot, and the Boss its boss slot. Endless maps draw from Endless's five slots the same way.
 */
export const MAP_SLOTS: MapSlots = {
  perAct: 5,
  // Rows 1-7: row 8 holds only Rests and Events, and row 9 the Boss.
  fightByRow: [0, 1, 1, 3, 3, 3, 3],
  elite: 2,
  boss: 4,
};

/** A run's maps: 3 Acts, then Endless maps with the same rules, their Event nodes drawing from `EVENTS` or, rarely, holding the Spillmaster. */
export const RUN_MAP: RunMapConfig = { rules: MAP_RULES, acts: 3, slots: MAP_SLOTS, events: EVENTS, rareEvent: { event: SPILLMASTER, chance: RAINBOW_EVENT_CHANCE } };
