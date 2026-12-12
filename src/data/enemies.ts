import type { EnemyDefinition, EnemyIntent } from '../engine/types';

// Starting numbers for the 15-fight run; tuned with the run simulation test.
export const ENEMIES = {
  // ---------- Act 1 ----------
  puddleSlime: {
    id: 'puddleSlime',
    maxHp: 16,
    intents: [
      { type: 'attack', amount: 4 },
      { type: 'attack', amount: 4 },
      { type: 'block', amount: 4 },
    ],
  },
  thornSprite: {
    id: 'thornSprite',
    maxHp: 18,
    intents: [
      { type: 'attack', amount: 3 },
      { type: 'attack', amount: 6 },
    ],
  },
  /** Minion: weak alone, dangerous in numbers. */
  drip: {
    id: 'drip',
    maxHp: 9,
    intents: [
      { type: 'attack', amount: 4 },
      { type: 'attack', amount: 3 },
      { type: 'block', amount: 3 },
    ],
  },
  /** Elite. Stains die faces Dirty (Issue #36), as its second action (Issue #47). */
  inkBlob: {
    id: 'inkBlob',
    maxHp: 28,
    intents: [
      { type: 'attack', amount: 6 },
      { type: 'stain' },
      { type: 'block', amount: 5 },
      { type: 'attack', amount: 9 },
    ],
  },
  /** Act 1 boss. */
  rustGolem: {
    id: 'rustGolem',
    maxHp: 40,
    intents: [
      { type: 'block', amount: 8 },
      { type: 'attack', amount: 9 },
      { type: 'attack', amount: 5 },
    ],
  },

  // ---------- Act 2 ----------
  /** Poisons the player. */
  moldPuff: {
    id: 'moldPuff',
    maxHp: 16,
    intents: [
      { type: 'poison', stacks: 3 },
      { type: 'attack', amount: 3 },
      { type: 'attack', amount: 4 },
    ],
  },
  /** Sets the player on fire. */
  cinderImp: {
    id: 'cinderImp',
    maxHp: 15,
    intents: [
      { type: 'burn' },
      { type: 'attack', amount: 5 },
      { type: 'attack', amount: 3 },
    ],
  },
  /** Many small bites: weak against Block. */
  gnatSwarm: {
    id: 'gnatSwarm',
    maxHp: 14,
    intents: [
      { type: 'attack', amount: 2, hits: 3 },
      { type: 'block', amount: 3 },
      { type: 'attack', amount: 2, hits: 4 },
    ],
  },
  /** Hides behind thick Block. */
  varnishShell: {
    id: 'varnishShell',
    maxHp: 24,
    intents: [
      { type: 'block', amount: 10 },
      { type: 'attack', amount: 7 },
    ],
  },
  /** Elite. */
  smearKnight: {
    id: 'smearKnight',
    maxHp: 44,
    intents: [
      { type: 'attack', amount: 8 },
      { type: 'block', amount: 8 },
      { type: 'attack', amount: 4, hits: 2 },
    ],
  },
  /** Act 2 boss. Stains die faces Dirty (Issue #36), as its second action (Issue #47). */
  grandSmudge: {
    id: 'grandSmudge',
    maxHp: 54,
    intents: [
      { type: 'attack', amount: 9 },
      { type: 'stain' },
      { type: 'poison', stacks: 3 },
      { type: 'block', amount: 8 },
      { type: 'attack', amount: 5, hits: 2 },
    ],
  },

  // ---------- Act 3 ----------
  /** Final boss. */
  theBlot: {
    id: 'theBlot',
    maxHp: 100,
    intents: [
      { type: 'attack', amount: 12 },
      { type: 'block', amount: 12 },
      { type: 'burn' },
      { type: 'attack', amount: 5, hits: 3 },
      { type: 'poison', stacks: 4 },
    ],
  },
  // ---------- Floor 2 (Milestone 10.7) ----------
  /** Flurries of small bites. */
  turpBat: {
    id: 'turpBat',
    maxHp: 14,
    intents: [
      { type: 'attack', amount: 2, hits: 3 },
      { type: 'attack', amount: 4 },
      { type: 'attack', amount: 2, hits: 2 },
    ],
  },
  /** Hides in its shell, then bites hard. */
  lacquerBeetle: {
    id: 'lacquerBeetle',
    maxHp: 18,
    intents: [
      { type: 'block', amount: 6 },
      { type: 'attack', amount: 8 },
      { type: 'attack', amount: 3 },
    ],
  },
  /** Elite. */
  glazeGolem: {
    id: 'glazeGolem',
    maxHp: 32,
    intents: [
      { type: 'block', amount: 8 },
      { type: 'attack', amount: 8 },
      { type: 'attack', amount: 3, hits: 2 },
      { type: 'block', amount: 5 },
    ],
  },
  /** Floor 2 boss: tanky, huge HP and Block. */
  varnishColossus: {
    id: 'varnishColossus',
    maxHp: 130,
    intents: [
      { type: 'block', amount: 16 },
      { type: 'attack', amount: 12 },
      { type: 'block', amount: 12 },
      { type: 'attack', amount: 6, hits: 3 },
      { type: 'attack', amount: 16 },
    ],
  },

  // ---------- Floor 3 ----------
  /** Spreads Poison. */
  sporeMoth: {
    id: 'sporeMoth',
    maxHp: 14,
    intents: [
      { type: 'poison', stacks: 2 },
      { type: 'attack', amount: 3 },
      { type: 'poison', stacks: 2 },
    ],
  },
  /** Burns, then bites. */
  emberNewt: {
    id: 'emberNewt',
    maxHp: 16,
    intents: [
      { type: 'attack', amount: 5 },
      { type: 'burn' },
      { type: 'attack', amount: 3 },
    ],
  },
  /** Elite. */
  mildewKnight: {
    id: 'mildewKnight',
    maxHp: 38,
    intents: [
      { type: 'poison', stacks: 3 },
      { type: 'block', amount: 8 },
      { type: 'attack', amount: 8 },
      { type: 'attack', amount: 4, hits: 2 },
    ],
  },
  /** Floor 3 boss: heavy Poison. */
  mildewQueen: {
    id: 'mildewQueen',
    maxHp: 90,
    intents: [
      { type: 'poison', stacks: 4 },
      { type: 'attack', amount: 9 },
      { type: 'block', amount: 10 },
      { type: 'poison', stacks: 5 },
      { type: 'attack', amount: 4, hits: 3 },
    ],
  },

  // ---------- Floor 4 ----------
  /** Minion that patches itself up. */
  leechDrip: {
    id: 'leechDrip',
    maxHp: 10,
    intents: [
      { type: 'attack', amount: 3 },
      { type: 'heal', amount: 4 },
      { type: 'attack', amount: 3 },
    ],
  },
  /** Mends whichever enemy is lowest. */
  thinnerSlug: {
    id: 'thinnerSlug',
    maxHp: 22,
    intents: [
      { type: 'attack', amount: 5 },
      { type: 'heal', amount: 5, target: 'lowest' },
      { type: 'block', amount: 4 },
    ],
  },
  /** Elite: heals the whole group, and Stains (Issue #47). */
  solventWraith: {
    id: 'solventWraith',
    maxHp: 42,
    intents: [
      { type: 'attack', amount: 4, hits: 2 },
      { type: 'stain' },
      { type: 'heal', amount: 6, target: 'all' },
      { type: 'attack', amount: 9 },
      { type: 'poison', stacks: 3 },
    ],
  },
  /** Floor 4 boss: drains and heals its weakest, and Stains (Issue #47). */
  solventLeech: {
    id: 'solventLeech',
    maxHp: 125,
    intents: [
      { type: 'attack', amount: 4, hits: 3 },
      { type: 'stain' },
      { type: 'heal', amount: 14, target: 'lowest' },
      { type: 'attack', amount: 12 },
      { type: 'burn' },
      { type: 'block', amount: 10 },
    ],
  },

  // ---------- Floor 5 ----------
  /** Slow, heavy hits behind crystal Block. */
  shardGolem: {
    id: 'shardGolem',
    maxHp: 24,
    intents: [
      { type: 'block', amount: 8 },
      { type: 'attack', amount: 9 },
      { type: 'attack', amount: 3 },
    ],
  },
  /** Burns and snaps. */
  crackleHound: {
    id: 'crackleHound',
    maxHp: 16,
    intents: [
      { type: 'attack', amount: 5 },
      { type: 'burn' },
      { type: 'attack', amount: 2, hits: 2 },
    ],
  },
  /** Elite: Poison, Stain (Issue #47), hits, and heals the weakest. */
  voidPainter: {
    id: 'voidPainter',
    maxHp: 34,
    intents: [
      { type: 'poison', stacks: 3 },
      { type: 'stain' },
      { type: 'attack', amount: 4, hits: 2 },
      { type: 'heal', amount: 8, target: 'lowest' },
      { type: 'attack', amount: 9 },
    ],
  },
  /** Floor 5 boss: heavy hits, Stain (Issue #47), Burn, and heals. */
  theErasure: {
    id: 'theErasure',
    maxHp: 135,
    intents: [
      { type: 'attack', amount: 14 },
      { type: 'stain' },
      { type: 'burn' },
      { type: 'heal', amount: 12, target: 'lowest' },
      { type: 'attack', amount: 5, hits: 3 },
      { type: 'block', amount: 12 },
      { type: 'poison', stacks: 4 },
    ],
  },
} as const satisfies Record<string, EnemyDefinition>;

/**
 * A tougher version of an enemy for later acts: same id (so the same sprite)
 * and name, more HP, and harder-hitting intents. Poison stacks, Block, and
 * Heal scale like damage; Burn and Stain stay as they are (a Floor sets Stain's face count, `floorEncounters`).
 */
export function toughened(enemy: EnemyDefinition, hpScale: number, powerScale: number): EnemyDefinition {
  const scale = (n: number) => Math.round(n * powerScale);
  const intents = enemy.intents.map((intent): EnemyIntent => {
    switch (intent.type) {
      case 'attack':
        return { ...intent, amount: scale(intent.amount) };
      case 'block':
      case 'heal':
        return { ...intent, amount: scale(intent.amount) };
      case 'poison':
        return { ...intent, stacks: scale(intent.stacks) };
      // Burn, Stain, and the Milestone 18 intents have no amount to scale (a Scramble's drops are a count).
      case 'burn':
      case 'stain':
      case 'drag':
      case 'hide':
      case 'scramble':
      case 'thorns':
        return intent;
    }
  });
  return { ...enemy, maxHp: Math.round(enemy.maxHp * hpScale), intents };
}
