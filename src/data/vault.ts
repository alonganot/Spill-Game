import type { BaseColor, DieDefinition, DieForSale, MixRecipe } from '../engine/types';
import { BASE_COLORS, MIX_RECIPES } from './colors';
import { FLOOR_ORDER, FLOORS, floorUnlocking, type FloorId, type LockedColor } from './floors';

/**
 * Vault dice (RULES.md §4, Vault): dice with pre-mixed secondary colors (and the
 * all-Gold Golden Die), unlocked for good with Essence. An unlocked die joins
 * the shop's "Dice for sale" pool in later runs, once its paints are unlocked.
 */
export type VaultDieId = 'alchemist' | 'storm' | 'magma' | 'rose' | 'void' | 'golden';

export interface VaultDieDef extends DieForSale {
  die: DieDefinition & { id: VaultDieId };
  /** Essence to unlock it in the Vault. */
  unlockCost: number;
  description: string;
}

export const VAULT_DICE: Readonly<Record<VaultDieId, VaultDieDef>> = {
  alchemist: {
    die: { id: 'alchemist', name: 'Alchemist', faces: ['purple', 'cyan', 'orange', 'red', 'blue', 'green'] },
    unlockCost: 300,
    price: 60,
    description: 'One of each first mix, and one of each base paint.',
  },
  storm: {
    die: { id: 'storm', name: 'Storm', faces: ['cyan', 'cyan', 'purple', 'blue', 'green', 'blue'] },
    unlockCost: 300,
    price: 60,
    description: 'Leans on Cyan and Blue: Poison behind a wall of Block.',
  },
  magma: {
    die: { id: 'magma', name: 'Magma', faces: ['orange', 'orange', 'purple', 'red', 'green', 'red'] },
    unlockCost: 300,
    price: 60,
    description: 'Leans on Orange and Red: Burn and raw damage.',
  },
  rose: {
    die: { id: 'rose', name: 'Rose', faces: ['pink', 'pink', 'frost', 'white', 'red', 'blue'] },
    unlockCost: 750,
    price: 70,
    description: 'Pink heals and Frost chills, ready to cast.',
  },
  void: {
    die: { id: 'void', name: 'Void', faces: ['crimson', 'blight', 'grey', 'black', 'red', 'green'] },
    unlockCost: 750,
    price: 70,
    description: 'Every shadow mix: Crimson, Blight, and Grey.',
  },
  golden: {
    die: { id: 'golden', name: 'Golden', faces: ['gold', 'gold', 'gold', 'gold', 'gold', 'gold'] },
    unlockCost: 1000,
    price: 70,
    description: 'Pure Gold paint: turn every roll into coin.',
  },
};

export const VAULT_DIE_ORDER: readonly VaultDieId[] = ['alchemist', 'storm', 'magma', 'rose', 'void', 'golden'];

/** The paints some Floor's first clear unlocks, read from the Floors themselves. */
const LOCKED_PAINTS: readonly LockedColor[] = FLOOR_ORDER.flatMap((f) => FLOORS[f].unlocksColor ?? []);

/** Every vault die needs at least this Floor cleared to be unlocked. */
export const VAULT_MIN_FLOOR: FloorId = 1;

export function isVaultDieId(value: unknown): value is VaultDieId {
  return typeof value === 'string' && (VAULT_DIE_ORDER as readonly string[]).includes(value);
}

/**
 * The base paints a die needs, in `BASE_COLORS` order: its base faces, plus
 * the inputs of each mixed face's recipe (Pink needs Red and White).
 */
export function diePaints(die: DieDefinition, recipes: readonly MixRecipe[] = MIX_RECIPES): BaseColor[] {
  const needed = new Set<string>();
  for (const face of die.faces) {
    const recipe = recipes.find((r) => r.output === face);
    if (recipe) recipe.inputs.forEach((c) => needed.add(c));
    else needed.add(face);
  }
  return BASE_COLORS.filter((c) => needed.has(c));
}

/** The Floor that must be cleared before a vault die can be unlocked: Floor 1, or the one opening its paints. */
export function vaultDieFloor(id: VaultDieId): FloorId {
  const locked = diePaints(VAULT_DICE[id].die).filter((c): c is LockedColor => LOCKED_PAINTS.includes(c as LockedColor));
  return locked.map(floorUnlocking).reduce<FloorId>((a, b) => (b > a ? b : a), VAULT_MIN_FLOOR);
}
