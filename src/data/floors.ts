import type { BaseColor } from '../engine/types';

/**
 * Floors (RULES.md §4): five difficulty tiers of the tower, each a full
 * 15-fight run. Clearing a Floor opens the next one, and clearing Floors 2, 3,
 * and 4 for the first time unlocks White, Black, and Gold paint everywhere.
 */
export type FloorId = 1 | 2 | 3 | 4 | 5;

/** Paints that start locked; every other base color is always available. */
export type LockedColor = 'white' | 'black' | 'gold';

export interface FloorDef {
  id: FloorId;
  name: string;
  description: string;
  /** Enemy max HP multiplier (on top of Act 3's own toughening). */
  enemyHpScale: number;
  /** Enemy attack, Block, and Poison multiplier. */
  enemyPowerScale: number;
  /** A finished run's Essence is multiplied by this (rounded down). */
  essenceMultiplier: number;
  /** The paint the first clear of this Floor unlocks. */
  unlocksColor?: LockedColor;
}

export const FLOORS: Readonly<Record<FloorId, FloorDef>> = {
  1: {
    id: 1,
    name: 'Floor 1',
    description: 'The workshop floor. Red, Blue, and Green paint.',
    enemyHpScale: 1,
    enemyPowerScale: 1,
    essenceMultiplier: 1,
  },
  2: {
    id: 2,
    name: 'Floor 2',
    description: 'Tougher foes. Clear it to unlock White paint.',
    enemyHpScale: 1.05,
    enemyPowerScale: 1.05,
    essenceMultiplier: 1.25,
    unlocksColor: 'white',
  },
  3: {
    id: 3,
    name: 'Floor 3',
    description: 'Harder still. Clear it to unlock Black paint.',
    enemyHpScale: 1.06,
    enemyPowerScale: 1.06,
    essenceMultiplier: 1.5,
    unlocksColor: 'black',
  },
  4: {
    id: 4,
    name: 'Floor 4',
    description: 'Near the top. Clear it to unlock Gold paint.',
    enemyHpScale: 1.16,
    enemyPowerScale: 1.14,
    essenceMultiplier: 1.75,
    unlocksColor: 'gold',
  },
  5: {
    id: 5,
    name: 'Floor 5',
    description: 'The top of the tower.',
    enemyHpScale: 1.18,
    enemyPowerScale: 1.15,
    essenceMultiplier: 2,
  },
};

export const FLOOR_ORDER: readonly FloorId[] = [1, 2, 3, 4, 5];

export const DEFAULT_FLOOR: FloorId = 1;

/** The paints every run has, before any Floor is cleared. */
export const BASE_PALETTE: readonly BaseColor[] = ['red', 'blue', 'green'];

export function isFloorId(value: unknown): value is FloorId {
  return typeof value === 'number' && (FLOOR_ORDER as readonly number[]).includes(value);
}

/** Every base color unlocked once Floors 1..`highestCleared` are cleared (0: none), in `BASE_COLORS` order. */
export function unlockedColorsFor(highestCleared: number): BaseColor[] {
  const colors: BaseColor[] = [...BASE_PALETTE];
  for (const id of FLOOR_ORDER) {
    const unlock = FLOORS[id].unlocksColor;
    if (id <= highestCleared && unlock) colors.push(unlock);
  }
  return colors;
}

/** The Floor whose first clear unlocks `color`. */
export function floorUnlocking(color: LockedColor): FloorId {
  return FLOOR_ORDER.find((id) => FLOORS[id].unlocksColor === color)!;
}
