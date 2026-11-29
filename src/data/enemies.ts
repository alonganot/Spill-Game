import type { EnemyDefinition, EnemyIntent } from '../engine/types';

// Starting numbers for the 15-fight run; tuned with the run simulation test.
export const ENEMIES = {
  // ---------- Act 1 ----------
  puddleSlime: {
    id: 'puddleSlime',
    name: 'Puddle Slime',
    maxHp: 16,
    intents: [
      { type: 'attack', amount: 4 },
      { type: 'attack', amount: 4 },
      { type: 'block', amount: 4 },
    ],
  },
  thornSprite: {
    id: 'thornSprite',
    name: 'Thorn Sprite',
    maxHp: 18,
    intents: [
      { type: 'attack', amount: 3 },
      { type: 'attack', amount: 6 },
    ],
  },
  /** Minion: weak alone, dangerous in numbers. */
  drip: {
    id: 'drip',
    name: 'Drip',
    maxHp: 9,
    intents: [
      { type: 'attack', amount: 4 },
      { type: 'attack', amount: 3 },
      { type: 'block', amount: 3 },
    ],
  },
  /** Elite. */
  inkBlob: {
    id: 'inkBlob',
    name: 'Ink Blob',
    maxHp: 30,
    intents: [
      { type: 'attack', amount: 6 },
      { type: 'block', amount: 5 },
      { type: 'attack', amount: 9 },
    ],
  },
  /** Act 1 boss. */
  rustGolem: {
    id: 'rustGolem',
    name: 'Rust Golem',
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
    name: 'Mold Puff',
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
    name: 'Cinder Imp',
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
    name: 'Gnat Swarm',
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
    name: 'Varnish Shell',
    maxHp: 24,
    intents: [
      { type: 'block', amount: 10 },
      { type: 'attack', amount: 7 },
    ],
  },
  /** Elite. */
  smearKnight: {
    id: 'smearKnight',
    name: 'Smear Knight',
    maxHp: 44,
    intents: [
      { type: 'attack', amount: 8 },
      { type: 'block', amount: 8 },
      { type: 'attack', amount: 4, hits: 2 },
    ],
  },
  /** Act 2 boss. */
  grandSmudge: {
    id: 'grandSmudge',
    name: 'Grand Smudge',
    maxHp: 58,
    intents: [
      { type: 'attack', amount: 9 },
      { type: 'poison', stacks: 3 },
      { type: 'block', amount: 8 },
      { type: 'attack', amount: 5, hits: 2 },
    ],
  },

  // ---------- Act 3 ----------
  /** Final boss. */
  theBlot: {
    id: 'theBlot',
    name: 'The Blot',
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
    name: 'Turp Bat',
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
    name: 'Lacquer Beetle',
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
    name: 'Glaze Golem',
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
    name: 'Varnish Colossus',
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
    name: 'Spore Moth',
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
    name: 'Ember Newt',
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
    name: 'Mildew Knight',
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
    name: 'Mildew Queen',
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
    name: 'Leech Drip',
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
    name: 'Thinner Slug',
    maxHp: 22,
    intents: [
      { type: 'attack', amount: 5 },
      { type: 'heal', amount: 5, target: 'lowest' },
      { type: 'block', amount: 4 },
    ],
  },
  /** Elite: heals the whole group. */
  solventWraith: {
    id: 'solventWraith',
    name: 'Solvent Wraith',
    maxHp: 42,
    intents: [
      { type: 'attack', amount: 4, hits: 2 },
      { type: 'heal', amount: 6, target: 'all' },
      { type: 'attack', amount: 9 },
      { type: 'poison', stacks: 3 },
    ],
  },
  /** Floor 4 boss: drains and heals its weakest. */
  solventLeech: {
    id: 'solventLeech',
    name: 'Solvent Leech',
    maxHp: 125,
    intents: [
      { type: 'attack', amount: 4, hits: 3 },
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
    name: 'Shard Golem',
    maxHp: 26,
    intents: [
      { type: 'block', amount: 8 },
      { type: 'attack', amount: 10 },
      { type: 'attack', amount: 4 },
    ],
  },
  /** Burns and snaps. */
  crackleHound: {
    id: 'crackleHound',
    name: 'Crackle Hound',
    maxHp: 18,
    intents: [
      { type: 'attack', amount: 6 },
      { type: 'burn' },
      { type: 'attack', amount: 2, hits: 3 },
    ],
  },
  /** Elite: Poison, hits, and heals the weakest. */
  voidPainter: {
    id: 'voidPainter',
    name: 'Void Painter',
    maxHp: 34,
    intents: [
      { type: 'poison', stacks: 3 },
      { type: 'attack', amount: 4, hits: 2 },
      { type: 'heal', amount: 8, target: 'lowest' },
      { type: 'attack', amount: 9 },
    ],
  },
  /** Floor 5 boss: heavy hits, Burn, and heals. */
  theErasure: {
    id: 'theErasure',
    name: 'The Erasure',
    maxHp: 135,
    intents: [
      { type: 'attack', amount: 14 },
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
 * Heal scale like damage; Burn stays as it is.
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
      case 'burn':
        return intent;
    }
  });
  return { ...enemy, maxHp: Math.round(enemy.maxHp * hpScale), intents };
}
