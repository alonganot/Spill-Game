import { describe, expect, it } from 'vitest';
import type { AttackDefinition, Color, DieDefinition } from '../engine/types';
import { ATTACKS, GOLD_ATTACKS, PALETTE_ATTACKS, STARTING_ATTACKS, TERTIARY_ATTACKS, SCALING_ATTACKS } from './attacks';
import { BASE_COLORS, MIX_RECIPES, paintTiersFor, PAINT_TIERS, SECONDARY_COLORS, TERTIARY_COLORS } from './colors';
import { CHARACTER_ORDER, CHARACTERS } from './characters';
import { DICE, SHOP_DICE, STARTING_DICE } from './dice';

const ALL_COLORS: readonly Color[] = [...BASE_COLORS, ...SECONDARY_COLORS, ...TERTIARY_COLORS];
const isTertiary = (c: Color) => (TERTIARY_COLORS as readonly Color[]).includes(c);
const pairKey = ([a, b]: readonly [Color, Color]) => [a, b].sort().join('+');

describe('color recipes', () => {
  it('mixes two different base colors into a secondary color', () => {
    for (const { inputs, output } of MIX_RECIPES.filter((r) => !isTertiary(r.output))) {
      expect(BASE_COLORS).toContain(inputs[0]);
      expect(BASE_COLORS).toContain(inputs[1]);
      expect(inputs[0]).not.toBe(inputs[1]);
      expect(SECONDARY_COLORS).toContain(output);
    }
  });

  it('mixes a secondary color and a base paint into a Tertiary color (Milestone 18)', () => {
    const tertiary = MIX_RECIPES.filter((r) => isTertiary(r.output));
    expect(tertiary).toHaveLength(TERTIARY_COLORS.length);
    for (const { inputs } of tertiary) {
      expect(SECONDARY_COLORS).toContain(inputs[0]);
      expect(BASE_COLORS).toContain(inputs[1]);
    }
    // A Tertiary color is never an input: it can't be mixed again.
    for (const { inputs } of MIX_RECIPES) for (const c of inputs) expect(isTertiary(c)).toBe(false);
  });

  it('uses Gold only in Amber: it has no mixes of its own', () => {
    expect(BASE_COLORS).toContain('gold');
    for (const { inputs, output } of MIX_RECIPES) {
      if (output !== 'amber') expect(inputs).not.toContain('gold');
      expect(output).not.toBe('gold');
    }
  });

  it('has one recipe per pair and per mixed color: 10 secondary and 5 Tertiary', () => {
    expect(new Set(MIX_RECIPES.map((r) => pairKey(r.inputs))).size).toBe(MIX_RECIPES.length);
    expect(new Set(MIX_RECIPES.map((r) => r.output))).toEqual(new Set([...SECONDARY_COLORS, ...TERTIARY_COLORS]));
    expect(MIX_RECIPES).toHaveLength(15);
  });

  it.each([
    ['red', 'white', 'pink'],
    ['white', 'black', 'grey'],
    ['red', 'black', 'crimson'],
    ['green', 'black', 'blight'],
    ['blue', 'white', 'frost'],
    ['blue', 'black', 'navy'],
    ['orange', 'white', 'yellow'],
    ['blight', 'blue', 'teal'],
    ['crimson', 'gold', 'amber'],
    ['purple', 'white', 'violet'],
    ['grey', 'white', 'silver'],
  ] as const)('%s + %s -> %s', (a, b, out) => {
    expect(MIX_RECIPES.find((r) => pairKey(r.inputs) === pairKey([a, b]))?.output).toBe(out);
  });
});

describe('paint tiers', () => {
  it('put Navy in the Secondary tier once Black is unlocked, and never a Tertiary color', () => {
    const tiers = PAINT_TIERS.flatMap((t) => t.colors);
    for (const c of TERTIARY_COLORS) expect(tiers).not.toContain(c);
    const secondary = (unlocked: Parameters<typeof paintTiersFor>[0]) =>
      paintTiersFor(unlocked).find((t) => t.tier === 'secondary')!.colors;
    expect(secondary(['red', 'blue', 'green', 'white'])).not.toContain('navy');
    expect(secondary(['red', 'blue', 'green', 'black'])).toContain('navy');
    const all = paintTiersFor(BASE_COLORS).flatMap((t) => t.colors);
    for (const c of TERTIARY_COLORS) expect(all).not.toContain(c);
  });
});

describe('spells', () => {
  const all: [string, AttackDefinition][] = [
    ...Object.entries(ATTACKS),
    ...Object.entries(PALETTE_ATTACKS),
    ...Object.entries(GOLD_ATTACKS),
    ...Object.entries(TERTIARY_ATTACKS),
    ...Object.entries(SCALING_ATTACKS),
  ];

  it('have unique ids matching their keys', () => {
    for (const [key, attack] of all) expect(attack.id).toBe(key);
    expect(new Set(all.map(([key]) => key)).size).toBe(all.length);
  });

  it('cost only known colors, in positive amounts, and do something', () => {
    for (const [, attack] of all) {
      const cost = Object.entries(attack.cost);
      expect(cost.length).toBeGreaterThan(0);
      for (const [color, count] of cost) {
        expect(ALL_COLORS).toContain(color);
        expect(count).toBeGreaterThan(0);
      }
      expect(attack.effects.length).toBeGreaterThan(0);
    }
  });

  it('are all in play, the White/Pink/Black and Gold ones included', () => {
    expect(STARTING_ATTACKS.map((a) => a.id)).toEqual(all.map(([key]) => key));
  });

  it('make Hush cost Navy (Milestone 18)', () => {
    expect(PALETTE_ATTACKS.hush.cost).toEqual({ navy: 1 });
  });

  it('give every secondary color at least one spell', () => {
    for (const color of SECONDARY_COLORS) {
      expect(STARTING_ATTACKS.some((a) => (a.cost[color] ?? 0) > 0)).toBe(true);
    }
  });
});

describe('dice', () => {
  it("have 6 base-color faces, but for the Gilded Prism's Rainbow ones", () => {
    for (const die of Object.values(DICE)) {
      expect(die.faces).toHaveLength(6);
      const allowed: readonly Color[] = die.id === 'gildedPrism' ? [...BASE_COLORS, 'rainbow'] : BASE_COLORS;
      for (const face of die.faces) expect(allowed, die.id).toContain(face);
    }
  });

  it('starter dice stay Red/Blue/Green', () => {
    for (const die of STARTING_DICE) {
      for (const face of die.faces) expect(['red', 'blue', 'green']).toContain(face);
    }
  });

  it("only the Spillmaster's Gilded Prism has Gold or Rainbow faces: no other starter, character, or shop die does", () => {
    const special = (die: DieDefinition) => die.faces.some((f) => f === 'gold' || f === 'rainbow');
    expect(Object.values(DICE).filter(special).map((d) => d.id)).toEqual(['gildedPrism']);
    expect([...STARTING_DICE, ...SHOP_DICE.map((d) => d.die)].filter(special)).toEqual([]);
    expect(CHARACTER_ORDER.filter((id) => CHARACTERS[id].dice.some(special))).toEqual(['spillmaster']);
  });

  it('the shop sells White and Black dice', () => {
    const ids = SHOP_DICE.map((d) => d.die.id);
    expect(ids).toEqual(expect.arrayContaining(['cleric', 'occult', 'monochrome']));
    for (const color of ['white', 'black'] as const) {
      expect(SHOP_DICE.some((d) => d.die.faces.includes(color))).toBe(true);
    }
  });
});
