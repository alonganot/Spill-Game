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
  | 'plaguemancer';

/** 0 is the free starter; tiers 1 and 2 are unlocked with Essence. */
export type CharacterTier = 0 | 1 | 2;

export interface CharacterDef {
  id: CharacterId;
  name: string;
  tier: CharacterTier;
  /** Essence to unlock; 0 for the starter. Prices vary within a tier. */
  unlockCost: number;
  dice: readonly DieDefinition[];
  maxHp: number;
  description: string;
  /** Can't be unlocked until this paint is (RULES.md §4, Floors): its Floor must be cleared first. */
  requiredColor?: LockedColor;
  /** Can't be unlocked until this Floor is cleared (Pyro: Floor 1, like its Magma die). */
  requiredFloor?: FloorId;
}

export const CHARACTERS: Readonly<Record<CharacterId, CharacterDef>> = {
  apprentice: {
    id: 'apprentice',
    name: 'Apprentice',
    tier: 0,
    unlockCost: 0,
    dice: [DICE.standard, DICE.standard],
    maxHp: PLAYER_MAX_HP,
    description: 'An even split of Red, Blue, and Green.',
  },
  warrior: {
    id: 'warrior',
    name: 'Warrior',
    tier: 1,
    unlockCost: 500,
    dice: [DICE.ember, DICE.ember],
    maxHp: 44,
    description: 'Mostly Red, with 4 more HP: hits hard and burns.',
  },
  tank: {
    id: 'tank',
    name: 'Tank',
    tier: 1,
    unlockCost: 500,
    dice: [DICE.lagoon, DICE.standard],
    maxHp: 42,
    description: 'Leans Blue, with 2 more HP: blocks and outlasts.',
  },
  venom: {
    id: 'venom',
    name: 'Venom',
    tier: 1,
    unlockCost: 500,
    dice: [DICE.moss, DICE.tide],
    maxHp: PLAYER_MAX_HP,
    description: 'Mostly Green with Blue: Poison behind a wall of Block.',
  },
  demon: {
    id: 'demon',
    name: 'Demon',
    tier: 2,
    unlockCost: 2000,
    dice: [DICE.standard, DICE.shade],
    maxHp: PLAYER_MAX_HP,
    description: 'Starts with Black paint: Curse and Silence.',
    requiredColor: 'black',
  },
  pyro: {
    id: 'pyro',
    name: 'Pyro',
    tier: 1,
    unlockCost: 1000,
    dice: [DICE.standard, VAULT_DICE.magma.die],
    maxHp: PLAYER_MAX_HP,
    description: 'Starts with Magma: Orange and Purple ready to cast, for Burn and Splash.',
    requiredFloor: 1,
  },
  healer: {
    id: 'healer',
    name: 'Healer',
    tier: 2,
    unlockCost: 2000,
    dice: [DICE.standard, DICE.halo],
    maxHp: 28,
    description: 'Starts with White paint (Block, Cleanse, Heal), but only 28 HP.',
    requiredColor: 'white',
  },
  support: {
    id: 'support',
    name: 'Support',
    tier: 2,
    unlockCost: 2500,
    dice: [DICE.standard, VAULT_DICE.rose.die],
    maxHp: 35,
    description: 'Starts with Rose: Pink heals and Frost chills from fight 1.',
    requiredColor: 'white',
  },
  plaguemancer: {
    id: 'plaguemancer',
    name: 'Plaguemancer',
    tier: 2,
    unlockCost: 2500,
    dice: [DICE.standard, VAULT_DICE.void.die],
    maxHp: 35,
    description: 'Starts with Void: Crimson, Blight, and Grey straight off the die.',
    requiredColor: 'black',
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
