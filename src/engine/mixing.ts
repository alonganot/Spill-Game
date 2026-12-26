import { countColor, isBaseColor, payment, takeDrops } from './pool';
import type { Color, ColorCost, MixRecipe } from './types';

/** Finds the recipe for two colors, regardless of order. Rainbow has none of its own: see `mixOptions`. */
export function findRecipe(recipes: readonly MixRecipe[], a: Color, b: Color): MixRecipe | undefined {
  return recipes.find(
    ({ inputs: [x, y] }) => (x === a && y === b) || (x === b && y === a),
  );
}

/**
 * What two drops can make: their recipe's color, or, for a Rainbow and another drop, every color whose recipe takes that
 * drop and a base paint for the Rainbow to stand in for (RULES.md §2). In recipe order; empty when they don't mix.
 */
export function mixOptions(recipes: readonly MixRecipe[], a: Color, b: Color): Color[] {
  if (a !== 'rainbow' && b !== 'rainbow') {
    const recipe = findRecipe(recipes, a, b);
    return recipe ? [recipe.output] : [];
  }
  // Two Rainbows leave `other` a Rainbow, which no recipe takes.
  const other = a === 'rainbow' ? b : a;
  return recipes
    .filter(({ inputs: [x, y] }) => (x === other && isBaseColor(y)) || (y === other && isBaseColor(x)))
    .map((r) => r.output);
}

export type MixResult =
  | { ok: true; pool: Color[]; output: Color }
  | { ok: false; error: 'no_recipe' | 'missing_colors' | 'choose_output' };

/** The colors a mix of `a` and `b` takes from the pool (two of one color when they're the same). */
export function mixCost(a: Color, b: Color): ColorCost {
  return a === b ? { [a]: 2 } : { [a]: 1, [b]: 1 };
}

/**
 * Consumes both inputs from the pool and adds the mixed color: `output`, which only a mix that could make several colors
 * needs. It takes exactly the drops named, so a Rainbow in the pool never fills in for a missing one.
 */
export function mixColors(
  pool: readonly Color[],
  recipes: readonly MixRecipe[],
  a: Color,
  b: Color,
  output?: Color,
): MixResult {
  const options = mixOptions(recipes, a, b);
  if (options.length === 0 || (output !== undefined && !options.includes(output))) return { ok: false, error: 'no_recipe' };
  const rest = takeDrops(pool, [a, b]);
  if (!rest) return { ok: false, error: 'missing_colors' };
  const made = output ?? (options.length === 1 ? options[0] : undefined);
  if (made === undefined) return { ok: false, error: 'choose_output' };
  return { ok: true, pool: [...rest, made], output: made };
}

/** Each way to make `recipe`, with the drops it really takes: its own colors, then a Rainbow for either base paint. */
function mixVersions(recipe: MixRecipe): MixRecipe[] {
  const [a, b] = recipe.inputs;
  const versions = [recipe];
  if (isBaseColor(b)) versions.push({ inputs: [a, 'rainbow'], output: recipe.output });
  if (isBaseColor(a)) versions.push({ inputs: ['rainbow', b], output: recipe.output });
  return versions;
}

/**
 * The fewest mixes (at most `maxMixes`) that would let the pool pay `cost`, each with the drops it really takes, and among
 * equally short plans the one that uses the fewest Rainbows, the payment's included.
 * Returns [] when the pool can already pay, or null when no mix sequence helps.
 */
export function findMixPlan(
  pool: readonly Color[],
  cost: ColorCost,
  recipes: readonly MixRecipe[],
  maxMixes: number,
): MixRecipe[] | null {
  // Only mixes that make a color the cost needs, or an input of one: a shortest plan never holds any other. (A Set visits
  // what's added while it's walked.)
  const needed = new Set(Object.keys(cost) as Color[]);
  for (const color of needed) for (const r of recipes) if (r.output === color) r.inputs.forEach((c) => needed.add(c));
  const useful = recipes.filter((r) => needed.has(r.output));
  const steps = pool.includes('rainbow') ? useful.flatMap(mixVersions) : useful;
  let frontier: { pool: readonly Color[]; plan: MixRecipe[] }[] = [{ pool, plan: [] }];
  for (let depth = 0; depth <= maxMixes; depth++) {
    let best: { plan: MixRecipe[]; rainbows: number } | null = null;
    for (const node of frontier) {
      const paid = payment(node.pool, cost);
      if (!paid) continue;
      // Every Rainbow gone from the pool once the cost is paid, into a mix or the payment.
      const rainbows = countColor(pool, 'rainbow') - countColor(node.pool, 'rainbow') + countColor(paid, 'rainbow');
      if (!best || rainbows < best.rainbows) best = { plan: node.plan, rainbows };
      if (rainbows === 0) break;
    }
    if (best) return best.plan;
    if (depth === maxMixes) break;
    const next: typeof frontier = [];
    // Pools already reached at this depth (as sorted colors): a later twin can't find a better plan,
    // so skipping it keeps the result while the three-mix search stays small.
    const seen = new Set<string>();
    for (const node of frontier) {
      for (const step of steps) {
        const mixed = mixColors(node.pool, recipes, step.inputs[0], step.inputs[1], step.output);
        if (!mixed.ok) continue;
        const key = [...mixed.pool].sort().join(',');
        if (seen.has(key)) continue;
        seen.add(key);
        next.push({ pool: mixed.pool, plan: [...node.plan, step] });
      }
    }
    frontier = next;
  }
  return null;
}
