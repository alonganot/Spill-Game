import type { BaseColor, Color, HazardColor, MixRecipe, PaintTierPool, SecondaryColor } from '../engine/types';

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
];

/** Paint only enemies put on faces (Issue #36): never mixed, spent, drawn for Repaint, or unlocked. */
export const HAZARD_COLORS: readonly HazardColor[] = ['dirty'];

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
];

/**
 * Repaint's rarity tiers (RULES.md §4): a paint tube, a Spotlight, or a Draft rolls a tier by
 * weight, then one of its colors evenly. A tier with nothing to draw shares its weight out.
 * Secondary was 10 in Issue #18's plan; 5 keeps the White/Black characters in the balance band
 * (a Secondary face is two paints in one roll).
 */
export const PAINT_TIERS: readonly PaintTierPool[] = [
  { tier: 'primary', weight: 60, colors: ['red', 'blue', 'green'] },
  { tier: 'cosmic', weight: 30, colors: ['white', 'black', 'gold'] },
  { tier: 'secondary', weight: 5, colors: SECONDARY_COLORS },
];

/** Whether Repaint may use `color` with these paints unlocked: a base paint, or a mix of two of them. */
function paintUnlocked(color: Color, unlocked: readonly BaseColor[]): boolean {
  if ((unlocked as readonly Color[]).includes(color)) return true;
  const recipe = MIX_RECIPES.find((r) => r.output === color);
  return recipe !== undefined && recipe.inputs.every((c) => (unlocked as readonly Color[]).includes(c));
}

/** The paint tiers with only the colors these unlocked paints allow (a tier may end up empty). */
export function paintTiersFor(unlocked: readonly BaseColor[]): PaintTierPool[] {
  return PAINT_TIERS.map((tier) => ({ ...tier, colors: tier.colors.filter((c) => paintUnlocked(c, unlocked)) }));
}
