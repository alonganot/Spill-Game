import type { StatusConfig } from '../engine/types';

export const MAX_POOL_SIZE = 10;
export const PLAYER_MAX_HP = 40;

/** Gold a defeated enemy pays per Bounty stack (RULES.md §2). */
export const BOUNTY_GOLD_PER_STACK = 3;

export const STATUS_CONFIG: StatusConfig = {
  burnDamage: 4,
  poisonDecay: 1,
  curseBonus: 3,
  /** Bleed (Milestone 27): damage each stack adds to every spell damage effect on the enemy. */
  bleedBonus: 1,
  chillMultiplier: 0.5,
  bountyGold: BOUNTY_GOLD_PER_STACK,
  confusedStainDamage: 1,
  scapegoatMinEnemies: 2,
  ampMultiplier: 2,
  /** Thorns (an enemy intent, Milestone 18): this share of a spell's damage on the enemy comes back to you. */
  thornsShare: 0.5,
  /** Fury (Milestone 22.4): from turn 30 every enemy Attack hit deals +1, +2 on turn 31, and so on, so a stalemate ends. */
  furyFromTurn: 30,
  furyDamagePerTurn: 1,
};

/** How many mixes ahead the Spellbook looks when marking a spell craftable. */
export const MIX_HINT_MAX_MIXES = 3;
