import type { AttackDefinition } from '../engine/types';

/** Gold that Mint adds to the run's gold (RULES.md §2). */
export const GOLD_SPELL_PAYOUT = 2;

// Every spell has a `+` form (`upgrade`): stronger effects, same cost (RULES.md §2).
// Area spells roughly double, since they cost two colors and hit every enemy.

export const ATTACKS = {
  // Single base color
  ember: {
    id: 'ember',
    cost: { red: 1 },
    effects: [{ type: 'damage', amount: 4 }],
    upgrade: { effects: [{ type: 'damage', amount: 6 }] },
  },
  ripple: {
    id: 'ripple',
    cost: { blue: 1 },
    effects: [{ type: 'block', amount: 4 }],
    upgrade: { effects: [{ type: 'block', amount: 6 }] },
  },
  thorn: {
    id: 'thorn',
    cost: { green: 1 },
    effects: [{ type: 'poison', stacks: 2 }],
    upgrade: { effects: [{ type: 'poison', stacks: 4 }] },
  },

  // Stack combos (same color, several times)
  inferno: {
    id: 'inferno',
    cost: { red: 2 },
    effects: [{ type: 'damage', amount: 6 }, { type: 'burn' }],
    upgrade: { effects: [{ type: 'damage', amount: 8 }, { type: 'burn' }, { type: 'burn' }] },
  },
  tidalWall: {
    id: 'tidalWall',
    cost: { blue: 2 },
    effects: [{ type: 'block', amount: 10 }],
    upgrade: { effects: [{ type: 'block', amount: 14 }] },
  },
  sporeCloud: {
    id: 'sporeCloud',
    cost: { green: 2 },
    effects: [{ type: 'poison', stacks: 2, area: true }],
    upgrade: { effects: [{ type: 'poison', stacks: 3, area: true }] },
  },

  // Secondary colors
  steamBurst: {
    id: 'steamBurst',
    cost: { purple: 1 },
    effects: [{ type: 'damage', amount: 7 }, { type: 'block', amount: 3 }],
    upgrade: { effects: [{ type: 'damage', amount: 10 }, { type: 'block', amount: 3 }] },
  },
  toxicTide: {
    id: 'toxicTide',
    cost: { cyan: 1 },
    effects: [{ type: 'poison', stacks: 3 }, { type: 'block', amount: 4 }],
    upgrade: { effects: [{ type: 'poison', stacks: 4 }, { type: 'block', amount: 6 }] },
  },
  wildfire: {
    id: 'wildfire',
    cost: { orange: 1 },
    effects: [{ type: 'burn' }, { type: 'poison', stacks: 3 }],
    upgrade: { effects: [{ type: 'burn' }, { type: 'burn' }, { type: 'poison', stacks: 4 }] },
  },

  // Area spells: hit every enemy
  splash: {
    id: 'splash',
    cost: { purple: 1, red: 1 },
    effects: [{ type: 'damage', amount: 4, area: true }],
    upgrade: { effects: [{ type: 'damage', amount: 8, area: true }] },
  },
  miasma: {
    id: 'miasma',
    cost: { cyan: 1, green: 1 },
    // Spore Cloud's area Poison plus Block, for the extra mix it costs; the upgrade only adds Poison.
    effects: [{ type: 'poison', stacks: 2, area: true }, { type: 'block', amount: 5 }],
    upgrade: { effects: [{ type: 'poison', stacks: 4, area: true }, { type: 'block', amount: 5 }] },
  },
  // Multi-color combo
  prism: {
    id: 'prism',
    cost: { purple: 1, cyan: 1, orange: 1 },
    effects: [{ type: 'damage', amount: 20 }, { type: 'block', amount: 20 }],
    upgrade: { effects: [{ type: 'damage', amount: 20 }, { type: 'block', amount: 20 }, { type: 'chill' }] },
  },
} as const satisfies Record<string, AttackDefinition>;

/** White, Pink, and Black spells (Milestone 8): heal, cleanse, curse, silence, chill. */
export const PALETTE_ATTACKS = {
  // White: purity
  purify: {
    id: 'purify',
    cost: { white: 1 },
    effects: [{ type: 'cleanse' }, { type: 'block', amount: 3 }],
    upgrade: { effects: [{ type: 'cleanse' }, { type: 'block', amount: 5 }] },
  },
  aegis: {
    id: 'aegis',
    cost: { white: 2 },
    effects: [{ type: 'block', amount: 12, cleanAmount: 16 }],
    upgrade: { effects: [{ type: 'block', amount: 16, cleanAmount: 20 }] },
  },
  radiantBurst: {
    id: 'radiantBurst',
    cost: { white: 1, red: 1 },
    effects: [{ type: 'damage', amount: 6, area: true }, { type: 'cleanse', stacks: 1 }],
    upgrade: { effects: [{ type: 'damage', amount: 10, area: true }, { type: 'cleanse', stacks: 2 }] },
  },

  // Pink: heal
  mend: {
    id: 'mend',
    cost: { pink: 1 },
    effects: [{ type: 'heal', amount: 5 }],
    upgrade: { effects: [{ type: 'heal', amount: 7 }] },
  },
  rejuvenate: {
    id: 'rejuvenate',
    cost: { pink: 1, green: 1 },
    effects: [{ type: 'heal', amount: 4 }, { type: 'block', amount: 6 }],
    upgrade: { effects: [{ type: 'heal', amount: 6 }, { type: 'block', amount: 8 }] },
  },
  bloodBloom: {
    id: 'bloodBloom',
    cost: { pink: 1, red: 1 },
    effects: [{ type: 'damage', amount: 10 }, { type: 'heal', amount: 4 }],
    upgrade: { effects: [{ type: 'damage', amount: 14 }, { type: 'heal', amount: 6 }] },
  },

  // Black and its mixes: curse, silence, drain
  hex: {
    id: 'hex',
    cost: { black: 1 },
    effects: [{ type: 'curse' }],
    upgrade: { effects: [{ type: 'curse', area: true }] },
  },
  hush: {
    id: 'hush',
    cost: { black: 1, blue: 1 },
    effects: [{ type: 'silence' }],
    upgrade: { effects: [{ type: 'silence', noImmunity: true }] },
  },
  soulSiphon: {
    id: 'soulSiphon',
    cost: { crimson: 1 },
    effects: [{ type: 'damage', amount: 7 }, { type: 'heal', amount: 3 }],
    upgrade: { effects: [{ type: 'damage', amount: 10 }, { type: 'heal', amount: 4 }] },
  },
  eclipse: {
    id: 'eclipse',
    cost: { grey: 1 },
    effects: [{ type: 'silence' }, { type: 'block', amount: 8 }],
    upgrade: { effects: [{ type: 'silence' }, { type: 'block', amount: 12 }] },
  },
  plagueBurst: {
    id: 'plagueBurst',
    cost: { blight: 1 },
    effects: [{ type: 'poison', stacks: 2 }, { type: 'multiplyPoison', factor: 2 }],
    upgrade: { effects: [{ type: 'poison', stacks: 3 }, { type: 'multiplyPoison', factor: 3 }] },
  },

  // Frost: chill
  frostbite: {
    id: 'frostbite',
    cost: { frost: 1 },
    effects: [{ type: 'damage', amount: 5 }, { type: 'chill' }],
    upgrade: { effects: [{ type: 'damage', amount: 7 }, { type: 'chill' }] },
  },
} as const satisfies Record<string, AttackDefinition>;

/** Gold spells (Issue #12): gold for the run mid-fight, and Bounty on enemies. Gold comes only from Repaint. */
export const GOLD_ATTACKS = {
  mint: {
    id: 'mint',
    cost: { gold: 1 },
    effects: [{ type: 'gold', amount: GOLD_SPELL_PAYOUT }],
    upgrade: { effects: [{ type: 'gold', amount: GOLD_SPELL_PAYOUT + 1 }] },
  },
  bounty: {
    id: 'bounty',
    cost: { gold: 1, green: 1 },
    // Bounty first, so a killing hit pays out the new stack too.
    effects: [{ type: 'bounty', stacks: 1 }, { type: 'damage', amount: 3 }],
    upgrade: { effects: [{ type: 'bounty', stacks: 2 }, { type: 'damage', amount: 4 }] },
  },
  gildedWard: {
    id: 'gildedWard',
    cost: { gold: 1, blue: 1 },
    effects: [{ type: 'block', amount: 5 }, { type: 'gold', amount: 1 }],
    upgrade: { effects: [{ type: 'block', amount: 7 }, { type: 'gold', amount: 2 }] },
  },
} as const satisfies Record<string, AttackDefinition>;

export const STARTING_ATTACKS: readonly AttackDefinition[] = [
  ...Object.values(ATTACKS),
  ...Object.values(PALETTE_ATTACKS),
  ...Object.values(GOLD_ATTACKS),
];
