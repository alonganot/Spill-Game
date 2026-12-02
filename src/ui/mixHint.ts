import type { Color, MixRecipe } from '../engine';

/**
 * Pool indices of the chips a mix plan would use, one distinct chip per recipe
 * input, in plan order. Inputs the pool can't supply are skipped. Chips in
 * `avoid` (e.g. ones already staged on a spell) are used only when no other
 * chip of that color is left.
 */
export function chipsForPlan(
  pool: readonly Color[],
  plan: readonly MixRecipe[],
  avoid: ReadonlySet<number> = new Set(),
): number[] {
  const used: number[] = [];
  const pick = (color: Color, skipAvoided: boolean) =>
    pool.findIndex((c, i) => c === color && !used.includes(i) && !(skipAvoided && avoid.has(i)));
  for (const recipe of plan) {
    for (const color of recipe.inputs) {
      const free = pick(color, true);
      const index = free >= 0 ? free : pick(color, false);
      if (index >= 0) used.push(index);
    }
  }
  return used;
}
