import type { DieDefinition, DieForSale } from '../engine/types';

export const DICE = {
  /** Even split of the three base colors. */
  standard: { id: 'standard', faces: ['red', 'red', 'blue', 'blue', 'green', 'green'] },

  // Lean hard toward one color.
  ember: { id: 'ember', faces: ['red', 'red', 'red', 'red', 'blue', 'green'] },
  tide: { id: 'tide', faces: ['blue', 'blue', 'blue', 'blue', 'red', 'green'] },
  moss: { id: 'moss', faces: ['green', 'green', 'green', 'green', 'red', 'blue'] },

  // Two colors only: good for one specific mix.
  dusk: { id: 'dusk', faces: ['red', 'red', 'red', 'blue', 'blue', 'blue'] },
  lagoon: { id: 'lagoon', faces: ['blue', 'blue', 'blue', 'green', 'green', 'green'] },
  ash: { id: 'ash', faces: ['red', 'red', 'red', 'green', 'green', 'green'] },

  // White and Black (Milestone 8).
  cleric: { id: 'cleric', faces: ['white', 'white', 'white', 'red', 'red', 'blue'] },
  occult: { id: 'occult', faces: ['black', 'black', 'black', 'green', 'green', 'red'] },
  monochrome: { id: 'monochrome', faces: ['white', 'white', 'white', 'black', 'black', 'black'] },

  // Starting dice for the Demon and Healer (Milestone 10); not sold in the shop.
  shade: { id: 'shade', faces: ['black', 'black', 'black', 'black', 'red', 'green'] },
  halo: { id: 'halo', faces: ['white', 'white', 'white', 'white', 'red', 'blue'] },
  // The Spillmaster's (Milestone 32), the only die made with Rainbow faces; not sold either.
  gildedPrism: { id: 'gildedPrism', faces: ['gold', 'gold', 'gold', 'rainbow', 'rainbow', 'rainbow'] },
} as const satisfies Record<string, DieDefinition>;

export const STANDARD_DIE: DieDefinition = DICE.standard;

export const STARTING_DICE: readonly DieDefinition[] = [DICE.standard, DICE.standard];

/** Dice the shop can offer, with prices. */
export const SHOP_DICE: readonly DieForSale[] = [
  { die: DICE.standard, price: 35 },
  { die: DICE.ember, price: 45 },
  { die: DICE.tide, price: 45 },
  { die: DICE.moss, price: 45 },
  { die: DICE.dusk, price: 50 },
  { die: DICE.lagoon, price: 50 },
  { die: DICE.ash, price: 50 },
  // White and Black
  { die: DICE.cleric, price: 55 },
  { die: DICE.occult, price: 55 },
  { die: DICE.monochrome, price: 60 },
];
