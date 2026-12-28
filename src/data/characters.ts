import type { DieDefinition } from '../engine/types';
import { PLAYER_MAX_HP } from './balance';
import { DICE } from './dice';
import { floorUnlocking, type FloorId, type LockedColor } from './floors';
import { VAULT_DICE } from './vault';

/** Playable starting characters (RULES.md §4, Characters & Essence). */
export type CharacterId =
  | 'apprentice'
  | 'warrior'
  | 'tank'
  | 'venom'
  | 'pyro'
  | 'demon'
  | 'healer'
  | 'support'
  | 'plaguemancer'
  | 'spillmaster';

/** 0 is the free starter; tiers 1 to 3 are unlocked with Essence. Tier 3 (Mythic) is the Spillmaster's alone. */
export type CharacterTier = 0 | 1 | 2 | 3;

export interface CharacterDef {
  id: CharacterId;
  tier: CharacterTier;
  /** Essence to unlock; 0 for the starter. Prices vary within a tier. */
  unlockCost: number;
  dice: readonly DieDefinition[];
  maxHp: number;
  /** Can't be unlocked until this paint is (RULES.md §4, Floors): its Floor must be cleared first. */
  requiredColor?: LockedColor;
  /** Can't be unlocked until this Floor is cleared (Pyro: Floor 1, like its Magma die; the Spillmaster: Floor 10, for Rainbow). */
  requiredFloor?: FloorId;
}

export const CHARACTERS: Readonly<Record<CharacterId, CharacterDef>> = {
  apprentice: {
    id: 'apprentice',
    tier: 0,
    unlockCost: 0,
    dice: [DICE.standard, DICE.standard],
    maxHp: PLAYER_MAX_HP,
  },
  warrior: {
    id: 'warrior',
    tier: 1,
    unlockCost: 500,
    dice: [DICE.ember, DICE.ember],
    maxHp: 44,
  },
  tank: {
    id: 'tank',
    tier: 1,
    unlockCost: 500,
    dice: [DICE.lagoon, DICE.standard],
    maxHp: 42,
  },
  venom: {
    id: 'venom',
    tier: 1,
    unlockCost: 500,
    dice: [DICE.moss, DICE.tide],
    maxHp: PLAYER_MAX_HP,
  },
  demon: {
    id: 'demon',
    tier: 2,
    unlockCost: 2000,
    dice: [DICE.standard, DICE.shade],
    maxHp: PLAYER_MAX_HP,
    requiredColor: 'black',
  },
  pyro: {
    id: 'pyro',
    tier: 1,
    unlockCost: 1000,
    dice: [DICE.standard, VAULT_DICE.magma.die],
    maxHp: PLAYER_MAX_HP,
    requiredFloor: 1,
  },
  healer: {
    id: 'healer',
    tier: 2,
    unlockCost: 2000,
    dice: [DICE.standard, DICE.halo],
    maxHp: 28,
    requiredColor: 'white',
  },
  support: {
    id: 'support',
    tier: 2,
    unlockCost: 2500,
    dice: [DICE.standard, VAULT_DICE.rose.die],
    maxHp: 35,
    requiredColor: 'white',
  },
  plaguemancer: {
    id: 'plaguemancer',
    tier: 2,
    unlockCost: 2500,
    dice: [DICE.standard, VAULT_DICE.void.die],
    maxHp: 35,
    requiredColor: 'black',
  },
  // Unbalanced by design (Milestone 32): the balance sim and the Daily Challenge leave him out.
  spillmaster: {
    id: 'spillmaster',
    tier: 3,
    unlockCost: 20000,
    dice: [DICE.monochrome, DICE.gildedPrism],
    maxHp: 50,
    requiredFloor: 10,
  },
};

/** Display order, starter first, then by tier. */
export const CHARACTER_ORDER: readonly CharacterId[] = [
  'apprentice',
  'warrior',
  'tank',
  'venom',
  'pyro',
  'demon',
  'healer',
  'support',
  'plaguemancer',
  'spillmaster',
];

/**
 * The Floor that must be cleared before a character can be bought: its own
 * `requiredFloor`, or the Floor that unlocks its paint, whichever is higher (0: none).
 */
export function characterFloor(character: Pick<CharacterDef, 'requiredColor' | 'requiredFloor'>): number {
  return Math.max(character.requiredFloor ?? 0, character.requiredColor ? floorUnlocking(character.requiredColor) : 0);
}

export const DEFAULT_CHARACTER: CharacterId = 'apprentice';

export function isCharacterId(value: unknown): value is CharacterId {
  return typeof value === 'string' && Object.hasOwn(CHARACTERS, value);
}
