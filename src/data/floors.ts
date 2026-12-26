import type { BaseColor, Color, SecondaryColor, TertiaryColor, WildColor } from '../engine/types';
import { MIX_RECIPES } from './colors';

/**
 * Floors (RULES.md §4): ten difficulty tiers of the tower in two Arenas of five,
 * each a full 15-fight run. Clearing a Floor opens the next one; the first clear
 * of Floors 2, 3, and 4 unlocks White, Black, and Gold paint everywhere, of
 * Floors 5–9 a Tertiary color, and of Floor 10 Rainbow.
 */
export type FloorId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

/** The Arenas: Arena 1 is Floors 1–5, Arena 2 Floors 6–10 (the Molten Crucible). */
export type ArenaId = 1 | 2;

/** A Floor's medal slot (RULES.md §4, Progression): every character has five, I to V. */
export type MedalFloor = 1 | 2 | 3 | 4 | 5;

/** Base paints that start locked; every other base color is always available. */
export type LockedColor = 'white' | 'black' | 'gold';

/** Anything a Floor's first clear can unlock: a locked base paint, a Tertiary color, or Rainbow. */
export type UnlockablePaint = LockedColor | TertiaryColor | WildColor;

export interface FloorDef {
  id: FloorId;
  /** Enemy max HP multiplier (on top of Act 3's own toughening). */
  enemyHpScale: number;
  /** Enemy attack, Block, and Poison multiplier. */
  enemyPowerScale: number;
  /** How many faces one enemy Stain turns Dirty on this Floor (Issue #47). */
  stainFaces: number;
  /** A finished run's Essence is multiplied by this (rounded down). */
  essenceMultiplier: number;
  /** The paints the first clear of this Floor unlocks (none on Floor 1). */
  unlocks: readonly UnlockablePaint[];
}

// Floors 6-10 (Milestone 18, tuned in 18.3 Stage 4): the scaling climbs gently, since Arena 2's enemies carry
// most of its difficulty, and a Stain turns 3 faces Dirty until the summit (4 made Floors 8-10's fight 3 a wall).
export const FLOORS: Readonly<Record<FloorId, FloorDef>> = {
  1: {
    id: 1,
    enemyHpScale: 1,
    enemyPowerScale: 1,
    stainFaces: 1,
    essenceMultiplier: 1,
    unlocks: [],
  },
  2: {
    id: 2,
    enemyHpScale: 1.05,
    enemyPowerScale: 1.05,
    stainFaces: 1,
    essenceMultiplier: 1.25,
    unlocks: ['white'],
  },
  // Raised 1.06/1.06 -> 1.12/1.10 in Milestone 14: Floor 3 is the first with White to
  // repaint, and cheap Spotlight repaints made it easier than Floor 2 (Apprentice bot 23%).
  3: {
    id: 3,
    enemyHpScale: 1.12,
    enemyPowerScale: 1.1,
    stainFaces: 2,
    essenceMultiplier: 1.5,
    unlocks: ['black'],
  },
  4: {
    id: 4,
    enemyHpScale: 1.16,
    enemyPowerScale: 1.14,
    stainFaces: 2,
    essenceMultiplier: 1.75,
    unlocks: ['gold'],
  },
  5: {
    id: 5,
    enemyHpScale: 1.18,
    enemyPowerScale: 1.15,
    stainFaces: 3,
    essenceMultiplier: 2,
    unlocks: ['yellow'],
  },
  6: {
    id: 6,
    enemyHpScale: 1.19,
    enemyPowerScale: 1.16,
    stainFaces: 3,
    essenceMultiplier: 2.25,
    unlocks: ['teal'],
  },
  7: {
    id: 7,
    enemyHpScale: 1.21,
    enemyPowerScale: 1.17,
    stainFaces: 3,
    essenceMultiplier: 2.5,
    unlocks: ['amber'],
  },
  8: {
    id: 8,
    enemyHpScale: 1.23,
    enemyPowerScale: 1.18,
    stainFaces: 3,
    essenceMultiplier: 2.75,
    unlocks: ['violet'],
  },
  9: {
    id: 9,
    enemyHpScale: 1.25,
    enemyPowerScale: 1.19,
    stainFaces: 3,
    essenceMultiplier: 3,
    unlocks: ['silver'],
  },
  10: {
    id: 10,
    enemyHpScale: 1.28,
    enemyPowerScale: 1.21,
    stainFaces: 4,
    essenceMultiplier: 3.5,
    unlocks: ['rainbow'],
  },
};

export const FLOOR_ORDER: readonly FloorId[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/** How many Floors each Arena has; also each character's medal slots. */
export const FLOORS_PER_ARENA = 5;

/** The medal slots, I to V (Floors 1–5; Floors 6–10 Flame-forge them). */
export const MEDAL_FLOORS: readonly MedalFloor[] = [1, 2, 3, 4, 5];

/** Arena 2's Floors (6–10), whose wins Flame-forge the medals. */
export const FLAME_FLOORS: readonly FloorId[] = FLOOR_ORDER.filter((floor) => floor > FLOORS_PER_ARENA);

export const DEFAULT_FLOOR: FloorId = 1;

/** The paints every run has, before any Floor is cleared. */
export const BASE_PALETTE: readonly BaseColor[] = ['red', 'blue', 'green'];

const LOCKED_COLORS: readonly UnlockablePaint[] = ['white', 'black', 'gold'];

function isLockedColor(paint: UnlockablePaint): paint is LockedColor {
  return LOCKED_COLORS.includes(paint);
}

export function isFloorId(value: unknown): value is FloorId {
  return typeof value === 'number' && (FLOOR_ORDER as readonly number[]).includes(value);
}

/** The Arena a Floor belongs to: 1 for Floors 1–5, 2 for Floors 6–10. */
export function arenaFor(floor: FloorId): ArenaId {
  return floor <= FLOORS_PER_ARENA ? 1 : 2;
}

/** The medal slot a Floor's win earns (Floor N) or Flame-forges (Floor N + 5). */
export function medalFloorOf(floor: FloorId): MedalFloor {
  return (((floor - 1) % FLOORS_PER_ARENA) + 1) as MedalFloor;
}

/** Whether a win on this Floor Flame-forges its medal (Arena 2) rather than earning it. */
export function isFlameForgeFloor(floor: FloorId): boolean {
  return arenaFor(floor) === 2;
}

/** The locked base paints a Floor's first clear unlocks (at most one; none from Floor 5 up). */
export function floorBaseUnlocks(floor: FloorId): LockedColor[] {
  return FLOORS[floor].unlocks.filter(isLockedColor);
}

/** The Tertiary colors a Floor's first clear opens (Floors 5–9). */
export function floorTertiaryUnlocks(floor: FloorId): TertiaryColor[] {
  return FLOORS[floor].unlocks.filter((p): p is TertiaryColor => !isLockedColor(p) && p !== 'rainbow');
}

/** Every base color unlocked once Floors 1..`highestCleared` are cleared (0: none), in `BASE_COLORS` order. */
export function unlockedColorsFor(highestCleared: number): BaseColor[] {
  const colors: BaseColor[] = [...BASE_PALETTE];
  for (const id of FLOOR_ORDER) if (id <= highestCleared) colors.push(...floorBaseUnlocks(id));
  return colors;
}

/** Every Tertiary color opened once Floors 1..`highestCleared` are cleared (0: none), in Floor order. */
export function unlockedTertiariesFor(highestCleared: number): TertiaryColor[] {
  return FLOOR_ORDER.filter((id) => id <= highestCleared).flatMap(floorTertiaryUnlocks);
}

/** Whether Rainbow is unlocked once Floors 1..`highestCleared` are cleared (Milestone 30): from then on, runs can find it. */
export function rainbowUnlockedFor(highestCleared: number): boolean {
  return highestCleared >= floorUnlocking('rainbow');
}

/** The paint a Floor's first clear unlocks for faces (White, Black, Gold, or Rainbow), if any: never a Tertiary color, which is mix only. */
export function floorPaintUnlock(floor: FloorId): LockedColor | WildColor | undefined {
  return FLOORS[floor].unlocks.find((p): p is LockedColor | WildColor => isLockedColor(p) || p === 'rainbow');
}

/** The Floor whose first clear unlocks `paint`. */
export function floorUnlocking(paint: UnlockablePaint): FloorId {
  return FLOOR_ORDER.find((id) => FLOORS[id].unlocks.includes(paint))!;
}

/** A paint the player can collect: a base, Secondary, or Tertiary color, or Rainbow (never Dirty). */
export type CollectablePaint = BaseColor | SecondaryColor | TertiaryColor | WildColor;

/**
 * The Floor whose first clear makes a paint usable (0: from the start): its own Floor for a locked
 * base paint, a Tertiary color, or Rainbow, or the latest one its recipe's inputs need (Navy: Floor 3, for Black).
 */
export function paintUnlockFloor(color: CollectablePaint): number {
  const own = FLOOR_ORDER.find((id) => (FLOORS[id].unlocks as readonly Color[]).includes(color)) ?? 0;
  const recipe = MIX_RECIPES.find((r) => r.output === color);
  const inputs = recipe ? recipe.inputs.map((c) => paintUnlockFloor(c as CollectablePaint)) : [];
  return Math.max(own, ...inputs);
}
