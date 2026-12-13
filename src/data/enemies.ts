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

  // ---------- Arena 2 (Milestone 18.3): Floors 6-10, with the Drag, Hide, Scramble, and Thorns intents ----------
  // Tuned in 18.3 Stage 4 (the Arena 2 band in balance.sim.test.ts). Every Stain comes second or later in its cycle (Issue #47).

  // ---------- Floor 6: the Shifting Sands (Hide and Scramble) ----------
  /** Burrows (Hides), then bites. */
  dustScarab: {
    id: 'dustScarab',
    maxHp: 18,
    intents: [
      { type: 'attack', amount: 6 },
      { type: 'hide' },
      { type: 'attack', amount: 3, hits: 2 },
    ],
  },
  /** Blows sand through the pool (Scramble). */
  sandWisp: {
    id: 'sandWisp',
    maxHp: 16,
    intents: [
      { type: 'attack', amount: 4 },
      { type: 'scramble', drops: 2 },
      { type: 'attack', amount: 4 },
    ],
  },
  /** Elite: Scrambles, Hides, Stains, and hits. */
  sandstormDjinn: {
    id: 'sandstormDjinn',
    maxHp: 36,
    intents: [
      { type: 'scramble', drops: 2 },
      { type: 'attack', amount: 5, hits: 2 },
      { type: 'stain' },
      { type: 'hide' },
      { type: 'attack', amount: 9 },
    ],
  },
  /** Floor 6 boss: Hides and Scrambles, Stains, and heals its weakest. */
  pharaohOfSands: {
    id: 'pharaohOfSands',
    maxHp: 150,
    intents: [
      { type: 'attack', amount: 13 },
      { type: 'stain' },
      { type: 'scramble', drops: 2 },
      { type: 'hide' },
      { type: 'attack', amount: 5, hits: 3 },
      { type: 'heal', amount: 12, target: 'lowest' },
      { type: 'block', amount: 12 },
    ],
  },

  // ---------- Floor 7: the Crucible (Thorns and Burn) ----------
  /** Grows Thorns behind its Block, then pinches hard. */
  magmaCrab: {
    id: 'magmaCrab',
    maxHp: 24,
    intents: [
      { type: 'block', amount: 8 },
      { type: 'thorns' },
      { type: 'attack', amount: 9 },
    ],
  },
  /** Burns, nips, ducks into the slag (Hides), and bites. */
  emberMite: {
    id: 'emberMite',
    maxHp: 15,
    intents: [
      { type: 'burn' },
      { type: 'attack', amount: 4, hits: 2 },
      { type: 'hide' },
      { type: 'attack', amount: 5 },
    ],
  },
  /** Elite: Thorns, Burn, Stain, and heavy Block. */
  moltenSentinel: {
    id: 'moltenSentinel',
    maxHp: 44,
    intents: [
      { type: 'thorns' },
      { type: 'attack', amount: 10 },
      { type: 'stain' },
      { type: 'burn' },
      { type: 'block', amount: 10 },
      { type: 'attack', amount: 4, hits: 3 },
    ],
  },
  /** Floor 7 boss: heavy Burn and hits behind Thorns, and Stains. */
  ignisCrucibleKing: {
    id: 'ignisCrucibleKing',
    maxHp: 160,
    intents: [
      { type: 'attack', amount: 14 },
      { type: 'burn' },
      { type: 'stain' },
      { type: 'thorns' },
      { type: 'attack', amount: 6, hits: 3 },
      { type: 'burn' },
      { type: 'block', amount: 14 },
    ],
  },

  // ---------- Floor 8: the Aether (Drag) ----------
  /** Weighs your hand down (Drag), then strikes. */
  hourglassMite: {
    id: 'hourglassMite',
    maxHp: 14,
    intents: [
      { type: 'drag' },
      { type: 'attack', amount: 5 },
      { type: 'attack', amount: 3, hits: 2 },
    ],
  },
  /** Poisons, fades from sight (Hides), then stings. */
  aetherJelly: {
    id: 'aetherJelly',
    maxHp: 16,
    intents: [
      { type: 'poison', stacks: 3 },
      { type: 'hide' },
      { type: 'attack', amount: 6 },
    ],
  },
  /** Elite: Drags, Scrambles, Stains, and heals the weakest. */
  chronoWeaver: {
    id: 'chronoWeaver',
    maxHp: 42,
    intents: [
      { type: 'drag' },
      { type: 'attack', amount: 5, hits: 2 },
      { type: 'stain' },
      { type: 'scramble', drops: 2 },
      { type: 'attack', amount: 10 },
      { type: 'heal', amount: 8, target: 'lowest' },
    ],
  },
  /** Floor 8 boss: Drags, Hides, Stains, and heals the whole group. */
  aetherArchon: {
    id: 'aetherArchon',
    maxHp: 165,
    intents: [
      { type: 'drag' },
      { type: 'attack', amount: 14 },
      { type: 'stain' },
      { type: 'hide' },
      { type: 'heal', amount: 10, target: 'all' },
      { type: 'attack', amount: 5, hits: 3 },
      { type: 'poison', stacks: 5 },
    ],
  },

  // ---------- Floor 9: the Gilded Vault (Thorns and Block) ----------
  /** Thorns, then a flurry, then Block. */
  brassAutomaton: {
    id: 'brassAutomaton',
    maxHp: 22,
    intents: [
      { type: 'thorns' },
      { type: 'attack', amount: 4, hits: 2 },
      { type: 'block', amount: 6 },
      { type: 'attack', amount: 8 },
    ],
  },
  /** Hides among the coins, then bites hard. */
  coinMimic: {
    id: 'coinMimic',
    maxHp: 16,
    intents: [
      { type: 'hide' },
      { type: 'attack', amount: 8 },
      { type: 'attack', amount: 3 },
    ],
  },
  /** Elite: huge Block and Thorns, and Stains. */
  gildedBastion: {
    id: 'gildedBastion',
    maxHp: 50,
    intents: [
      { type: 'block', amount: 14 },
      { type: 'thorns' },
      { type: 'stain' },
      { type: 'attack', amount: 11 },
      { type: 'attack', amount: 5, hits: 2 },
      { type: 'block', amount: 10 },
    ],
  },
  /** Floor 9 boss: the tankiest of Arena 2, with Thorns, Drag, Stain, and heals its weakest. */
  ironSovereign: {
    id: 'ironSovereign',
    maxHp: 175,
    intents: [
      { type: 'block', amount: 16 },
      { type: 'attack', amount: 15 },
      { type: 'stain' },
      { type: 'thorns' },
      { type: 'drag' },
      { type: 'attack', amount: 6, hits: 3 },
      { type: 'heal', amount: 14, target: 'lowest' },
    ],
  },

  // ---------- Floor 10: the Summit (everything) ----------
  /** Scrambles the pool and poisons. */
  quicksilverOoze: {
    id: 'quicksilverOoze',
    maxHp: 20,
    intents: [
      { type: 'scramble', drops: 2 },
      { type: 'poison', stacks: 2 },
      { type: 'attack', amount: 6 },
    ],
  },
  /** Hides, strikes, Drags, strikes. */
  prismShade: {
    id: 'prismShade',
    maxHp: 18,
    intents: [
      { type: 'hide' },
      { type: 'attack', amount: 5, hits: 2 },
      { type: 'drag' },
      { type: 'attack', amount: 7 },
    ],
  },
  /** Elite: Scramble, Poison, Burn, Stain, and heals the whole group. */
  grandAlchemist: {
    id: 'grandAlchemist',
    maxHp: 46,
    intents: [
      { type: 'scramble', drops: 2 },
      { type: 'poison', stacks: 4 },
      { type: 'stain' },
      { type: 'burn' },
      { type: 'heal', amount: 8, target: 'all' },
      { type: 'attack', amount: 11 },
    ],
  },
  /** Floor 10 boss, the summit: every new intent, Stain, heavy hits, and heals its weakest. */
  chromaLeviathan: {
    id: 'chromaLeviathan',
    maxHp: 200,
    intents: [
      { type: 'attack', amount: 16 },
      { type: 'scramble', drops: 2 },
      { type: 'stain' },
      { type: 'thorns' },
      { type: 'attack', amount: 6, hits: 3 },
      { type: 'drag' },
      { type: 'heal', amount: 14, target: 'lowest' },
      { type: 'hide' },
      { type: 'poison', stacks: 5 },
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
