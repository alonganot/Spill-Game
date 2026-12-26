import type { BaseColor, Color, HazardColor, MixRecipe, PaintTierPool, SecondaryColor, TertiaryColor, WildColor } from '../engine/types';

export const BASE_COLORS: readonly BaseColor[] = ['red', 'blue', 'green', 'white', 'black', 'gold'];
export const SECONDARY_COLORS: readonly SecondaryColor[] = [
  'purple',
  'cyan',
  'orange',
  'pink',
  'grey',
  'crimson',
  'blight',
  'frost',
  'navy',
  'jade',
];

/** Two-step mixes (Milestone 18), each opened by a Floor's first clear. Mix only: never on a face or a Repaint draw. */
export const TERTIARY_COLORS: readonly TertiaryColor[] = ['yellow', 'teal', 'amber', 'violet', 'silver'];

export function isTertiaryColor(color: Color): color is TertiaryColor {
  return (TERTIARY_COLORS as readonly Color[]).includes(color);
}

/** Paint only enemies put on faces (Issue #36): never mixed, spent, drawn for Repaint, or unlocked. */
export const HAZARD_COLORS: readonly HazardColor[] = ['dirty'];

/** Paint that stands in for one base color (Milestone 30): in no recipe or cost, and only ever on a face or in the pool. */
export const WILD_COLORS: readonly WildColor[] = ['rainbow'];

export const MIX_RECIPES: readonly MixRecipe[] = [
  { inputs: ['red', 'blue'], output: 'purple' },
  { inputs: ['blue', 'green'], output: 'cyan' },
  { inputs: ['red', 'green'], output: 'orange' },
  // White and Black
  { inputs: ['red', 'white'], output: 'pink' },
  { inputs: ['white', 'black'], output: 'grey' },
  { inputs: ['red', 'black'], output: 'crimson' },
  { inputs: ['green', 'black'], output: 'blight' },
  { inputs: ['blue', 'white'], output: 'frost' },
  { inputs: ['blue', 'black'], output: 'navy' },
  { inputs: ['green', 'white'], output: 'jade' },
  // Tertiary (Milestone 18): a Secondary color plus a base paint, in a run only once opened (`runConfigFor`).
  { inputs: ['orange', 'white'], output: 'yellow' },
  { inputs: ['blight', 'blue'], output: 'teal' },
  { inputs: ['crimson', 'gold'], output: 'amber' },
  { inputs: ['purple', 'white'], output: 'violet' },
  { inputs: ['grey', 'white'], output: 'silver' },
];

/**
 * Repaint's rarity tiers (RULES.md §4): a paint tube, a Spotlight, or a Draft rolls a tier by
 * weight, then one of its colors evenly. A tier with nothing to draw shares its weight out.
 * Secondary was 10 in Issue #18's plan; 5 keeps the White/Black characters in the balance band
 * (a Secondary face is two paints in one roll). Mythic has no weight: Rainbow is rolled for on its own, before the tier.
 */
export const PAINT_TIERS: readonly PaintTierPool[] = [
  { tier: 'primary', weight: 60, colors: ['red', 'blue', 'green'] },
  { tier: 'cosmic', weight: 30, colors: ['white', 'black', 'gold'] },
  { tier: 'secondary', weight: 5, colors: SECONDARY_COLORS },
  { tier: 'mythic', weight: 0, colors: WILD_COLORS },
];

/** The chance that a repaint draw (a paint tube, a Spotlight, a Draft's paint, or Polish) is Rainbow (RULES.md §4, Paint rarity). */
export const RAINBOW_REPAINT_CHANCE = 0.025;

/**
 * Whether Repaint may use `color` with these paints unlocked: a base paint, a mix of two of them, or Rainbow (always:
 * while it's locked, `runConfigFor` turns its rolls off instead).
 * Never a Tertiary color (mix only, RULES.md §2), even though its recipe's inputs are colors.
 */
function paintUnlocked(color: Color, unlocked: readonly BaseColor[]): boolean {
  if ((unlocked as readonly Color[]).includes(color) || (WILD_COLORS as readonly Color[]).includes(color)) return true;
  if (isTertiaryColor(color)) return false;
  const recipe = MIX_RECIPES.find((r) => r.output === color);
  return recipe !== undefined && recipe.inputs.every((c) => (unlocked as readonly Color[]).includes(c));
}

/** The paint tiers with only the colors these unlocked paints allow (a tier may end up empty). */
export function paintTiersFor(unlocked: readonly BaseColor[]): PaintTierPool[] {
  return PAINT_TIERS.map((tier) => ({ ...tier, colors: tier.colors.filter((c) => paintUnlocked(c, unlocked)) }));
}
