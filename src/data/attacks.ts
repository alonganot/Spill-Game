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

/** White, Pink, and Black spells (Milestone 8): heal, cleanse, curse, silence, chill; Jade's cleaning (Milestone 23). */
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
    cost: { navy: 1 },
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

  // Jade (Milestone 23): cleaning. With no Dirty face the clean does nothing, like Sanctuary's.
  cleanseDie: {
    id: 'cleanseDie',
    cost: { jade: 1 },
    effects: [{ type: 'block', amount: 4 }, { type: 'cleanDice', faces: 1 }],
    upgrade: { effects: [{ type: 'block', amount: 6 }, { type: 'cleanDice', faces: 2 }] },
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

/**
 * Milestone 18 spells that act on enemies (RULES.md §2): each costs a Tertiary color, so it joins a
 * run only once that color is open (`runConfigFor`). Starting numbers, tuned in the balance stages.
 */
/** Tidal Recycle's drops are drawn among Teal's base paints (RULES.md §2). */
const RECYCLE_COLORS = ['green', 'black', 'blue'] as const;

export const TERTIARY_ATTACKS = {
  // Yellow: time and nerve
  slow: {
    id: 'slow',
    cost: { yellow: 1 },
    effects: [{ type: 'slow' }],
    upgrade: { effects: [{ type: 'slow' }, { type: 'damage', amount: 4 }] },
  },
  scare: {
    id: 'scare',
    cost: { yellow: 1, black: 1 },
    effects: [{ type: 'scare', actions: 1 }],
    upgrade: { effects: [{ type: 'scare', actions: 2 }] },
  },
  // Navy + Pink: no Tertiary in its cost, but it belongs with Slow and Scare.
  confuse: {
    id: 'confuse',
    cost: { navy: 1, pink: 1 },
    effects: [{ type: 'confuse' }],
    upgrade: { effects: [{ type: 'confuse' }, { type: 'damage', amount: 5 }] },
  },
  // Yellow + Blue: Amp up doesn't double itself; its Amped doubles your next spell.
  ampUp: {
    id: 'ampUp',
    cost: { yellow: 1, blue: 1 },
    effects: [{ type: 'amp' }],
    upgrade: { effects: [{ type: 'block', amount: 4 }, { type: 'amp' }] },
  },
  // Teal: contagion
  pandemic: {
    id: 'pandemic',
    cost: { teal: 1 },
    effects: [{ type: 'spreadPoison' }],
    upgrade: { effects: [{ type: 'poison', stacks: 2 }, { type: 'spreadPoison' }] },
  },
  // Teal + Blue: recycling. The drops are new paint among Teal's base paints, not a refund.
  tidalRecycle: {
    id: 'tidalRecycle',
    cost: { teal: 1, blue: 1 },
    effects: [{ type: 'damage', amount: 8 }, { type: 'recycle', drops: 2, colors: RECYCLE_COLORS }],
    upgrade: { effects: [{ type: 'damage', amount: 11 }, { type: 'recycle', drops: 3, colors: RECYCLE_COLORS }] },
  },
  // Amber: molten fire
  pyroclasm: {
    id: 'pyroclasm',
    cost: { amber: 1 },
    effects: [{ type: 'burn', area: true }, { type: 'burn', area: true }, { type: 'ignite', stacks: 1, area: true }],
    upgrade: {
      effects: [{ type: 'burn', area: true }, { type: 'burn', area: true }, { type: 'burn', area: true }, { type: 'ignite', stacks: 1, area: true }],
    },
  },
  steamForge: {
    id: 'steamForge',
    cost: { amber: 1, blue: 1 },
    // The damage lands first; the Burn left on the target then becomes Block.
    effects: [{ type: 'damage', amount: 6 }, { type: 'burnToBlock', perStack: 3 }],
    upgrade: { effects: [{ type: 'damage', amount: 9 }, { type: 'burnToBlock', perStack: 4 }] },
  },
  // Violet: chance and echoes
  reroll: {
    id: 'reroll',
    cost: { violet: 1 },
    effects: [{ type: 'reroll' }],
    upgrade: { effects: [{ type: 'reroll' }, { type: 'block', amount: 4 }] },
  },
  echoCast: {
    id: 'echoCast',
    cost: { violet: 1, white: 1 },
    effects: [{ type: 'echo' }],
    upgrade: { effects: [{ type: 'echo', upgraded: true }] },
  },
  // Silver: sanctuary
  spikeChestplate: {
    id: 'spikeChestplate',
    cost: { silver: 1 },
    effects: [{ type: 'spikes' }],
    upgrade: { effects: [{ type: 'spikes' }, { type: 'block', amount: 5 }] },
  },
  sanctuary: {
    id: 'sanctuary',
    cost: { silver: 1, pink: 1 },
    effects: [{ type: 'cleanse' }, { type: 'heal', amount: 6 }, { type: 'cleanDice', faces: 1 }],
    upgrade: { effects: [{ type: 'cleanse' }, { type: 'heal', amount: 9 }, { type: 'cleanDice', faces: 2 }] },
  },
  scapegoat: {
    id: 'scapegoat',
    cost: { silver: 1, red: 1 },
    effects: [{ type: 'scapegoat' }],
    upgrade: { effects: [{ type: 'scapegoat' }, { type: 'curse' }] },
  },
} as const satisfies Record<string, AttackDefinition>;

/**
 * Bleed and Ignite spells (Milestone 27, RULES.md §2). Each deals its damage before its Bleed lands, so a
 * cast never boosts itself. Pyroclasm (above) Ignites too.
 */
export const SCALING_ATTACKS = {
  rend: {
    id: 'rend',
    cost: { purple: 2 },
    effects: [{ type: 'damage', amount: 8 }, { type: 'bleed', stacks: 1 }],
    upgrade: { effects: [{ type: 'damage', amount: 11 }, { type: 'bleed', stacks: 2 }] },
  },
  bloodletting: {
    id: 'bloodletting',
    cost: { crimson: 1, red: 1 },
    effects: [{ type: 'damage', amount: 8 }, { type: 'heal', amount: 4 }, { type: 'bleed', stacks: 1 }],
    upgrade: { effects: [{ type: 'damage', amount: 11 }, { type: 'heal', amount: 6 }, { type: 'bleed', stacks: 2 }] },
  },
  stoke: {
    id: 'stoke',
    cost: { orange: 2 },
    effects: [{ type: 'burn' }, { type: 'burn' }, { type: 'ignite', stacks: 1 }],
    upgrade: { effects: [{ type: 'burn' }, { type: 'burn' }, { type: 'burn' }, { type: 'ignite', stacks: 1 }] },
  },
} as const satisfies Record<string, AttackDefinition>;

export const STARTING_ATTACKS: readonly AttackDefinition[] = [
  ...Object.values(ATTACKS),
  ...Object.values(PALETTE_ATTACKS),
  ...Object.values(GOLD_ATTACKS),
  ...Object.values(TERTIARY_ATTACKS),
  ...Object.values(SCALING_ATTACKS),
];
