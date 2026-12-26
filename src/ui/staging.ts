import { isBaseColor, mixOptions, payment, type Color, type ColorCost, type MixRecipe } from '../engine';

/**
 * Colors the player has dragged out of the pool, but not yet used: into the
 * mixing bowl, or onto a spell's cost slots. UI-only; nothing reaches the
 * engine until Mix or Cast. Values are pool indices, each used at most once.
 */
export interface Staging {
  bowl: readonly number[];
  spells: Readonly<Record<string, readonly number[]>>;
}

/** Where a chip can go. */
export type StageTarget = { kind: 'bowl' } | { kind: 'spell'; attackId: string };

export type PlaceResult = { ok: true; staging: Staging } | { ok: false; reason: 'full' | 'not-needed' | 'unknown' | 'dirty' };

export const EMPTY_STAGING: Staging = { bowl: [], spells: {} };

export const BOWL_SIZE = 2;

/** One color per cost unit, in a stable order: the slots a spell card shows. */
export function costSlots(cost: ColorCost): Color[] {
  const slots: Color[] = [];
  for (const [color, n] of Object.entries(cost) as [Color, number][]) {
    for (let i = 0; i < n; i++) slots.push(color);
  }
  return slots;
}

/** Every pool index currently staged somewhere. */
export function stagedIndices(staging: Staging): Set<number> {
  return new Set([...staging.bowl, ...Object.values(staging.spells).flat()]);
}

/** The chip's index taken out of wherever it's staged. */
export function remove(staging: Staging, chipIndex: number): Staging {
  const spells: Record<string, readonly number[]> = {};
  for (const [id, chips] of Object.entries(staging.spells)) {
    const left = chips.filter((c) => c !== chipIndex);
    if (left.length > 0) spells[id] = left;
  }
  return { bowl: staging.bowl.filter((c) => c !== chipIndex), spells };
}

/** Colors a spell still needs, after the chips already staged on it: the exact ones, then each Rainbow for a base color left. */
export function missingColors(cost: ColorCost, staged: readonly Color[]): Color[] {
  const missing = costSlots(cost);
  const take = (at: number) => at >= 0 && missing.splice(at, 1);
  for (const color of staged) if (color !== 'rainbow') take(missing.indexOf(color));
  for (const color of staged) if (color === 'rainbow') take(missing.findIndex(isBaseColor));
  return missing;
}

/** The base colors a Rainbow would pay for if the pool cast this spell now, none if it can't. */
export function rainbowCovers(pool: readonly Color[], cost: ColorCost): Color[] {
  const paid = payment(pool, cost);
  return paid ? missingColors(cost, paid.filter((c) => c !== 'rainbow')) : [];
}

/**
 * A spell's slots with the chip in each. Exact chips take the slots of their color; a Rainbow then takes an empty base
 * slot, first one whose color no free chip is left for, so the slots still empty are ones the pool can fill.
 */
export function fillSlots(
  staging: Staging,
  attackId: string,
  cost: ColorCost,
  pool: readonly Color[],
): { color: Color; chip?: number }[] {
  const slots: { color: Color; chip?: number }[] = costSlots(cost).map((color) => ({ color }));
  const chips = staging.spells[attackId] ?? [];
  for (const chip of chips) {
    const slot = slots.find((s) => s.chip === undefined && s.color === pool[chip]);
    if (slot) slot.chip = chip;
  }
  const staged = stagedIndices(staging);
  const free = pool.filter((_, i) => !staged.has(i));
  // The empty base slots in the order Rainbows take them: those the free chips can't fill, then the rest.
  const short: typeof slots = [];
  const rest: typeof slots = [];
  for (const slot of slots) {
    if (slot.chip !== undefined || !isBaseColor(slot.color)) continue;
    const at = free.indexOf(slot.color);
    if (at >= 0) free.splice(at, 1);
    (at >= 0 ? rest : short).push(slot);
  }
  const order = [...short, ...rest];
  for (const chip of chips) {
    if (pool[chip] !== 'rainbow') continue;
    const slot = order.shift();
    if (slot) slot.chip = chip;
  }
  return slots;
}

/**
 * Puts a pool chip into the bowl or onto a spell. A chip already staged
 * elsewhere moves. A spell only takes colors its cost still needs, or a Rainbow
 * for a base color it still needs. Dirty paint can't be mixed or spent (RULES.md §1), so it goes nowhere.
 */
export function place(
  staging: Staging,
  chipIndex: number,
  target: StageTarget,
  pool: readonly Color[],
  costs: Readonly<Record<string, ColorCost>>,
): PlaceResult {
  const color = pool[chipIndex];
  if (color === undefined) return { ok: false, reason: 'unknown' };
  if (color === 'dirty') return { ok: false, reason: 'dirty' };
  const without = remove(staging, chipIndex);

  if (target.kind === 'bowl') {
    if (without.bowl.length >= BOWL_SIZE) return { ok: false, reason: 'full' };
    return { ok: true, staging: { ...without, bowl: [...without.bowl, chipIndex] } };
  }

  const cost = costs[target.attackId];
  if (!cost) return { ok: false, reason: 'unknown' };
  const current = without.spells[target.attackId] ?? [];
  const on = current.map((i) => pool[i]!);
  const needed = missingColors(cost, on).length;
  // Counted with the chip on it, since an exact color can move a Rainbow to another base slot.
  if (missingColors(cost, [...on, color]).length === needed) return { ok: false, reason: needed === 0 ? 'full' : 'not-needed' };
  return { ok: true, staging: { ...without, spells: { ...without.spells, [target.attackId]: [...current, chipIndex] } } };
}

/** What the bowl would make: nothing yet, one color or a pick of several (a Rainbow drop, RULES.md §2), or two colors that don't mix. */
export function bowlResult(
  staging: Staging,
  pool: readonly Color[],
  recipes: readonly MixRecipe[],
): { kind: 'waiting' } | { kind: 'mix'; inputs: [Color, Color]; outputs: Color[] } | { kind: 'no-mix' } {
  const [a, b] = staging.bowl.map((i) => pool[i]);
  if (a === undefined || b === undefined) return { kind: 'waiting' };
  const outputs = mixOptions(recipes, a, b);
  return outputs.length > 0 ? { kind: 'mix', inputs: [a, b], outputs } : { kind: 'no-mix' };
}

/**
 * Where a tapped empty slot of `color` takes its paint from: the Mixing Bowl
 * first (a drop in it, then the bowl's mixed result), then the first free pool
 * chip. A drop that's part of a ready mix stays in the bowl when a free pool
 * chip of that color can fill the slot instead. Only when none has that color
 * does a base slot take a Rainbow, found the same way. Null when nothing fits.
 */
export function slotSource(
  staging: Staging,
  pool: readonly Color[],
  color: Color,
  recipes: readonly MixRecipe[],
): { kind: 'chip'; chip: number } | { kind: 'mixed' } | null {
  const exact = colorSource(staging, pool, color, recipes);
  return exact ?? (isBaseColor(color) ? colorSource(staging, pool, 'rainbow', recipes) : null);
}

/** `slotSource` for one paint only: the exact color, or Rainbow. */
function colorSource(
  staging: Staging,
  pool: readonly Color[],
  color: Color,
  recipes: readonly MixRecipe[],
): ReturnType<typeof slotSource> {
  const staged = stagedIndices(staging);
  const free = pool.findIndex((c, i) => c === color && !staged.has(i));
  const bowl = bowlResult(staging, pool, recipes);
  const inBowl = staging.bowl.find((i) => pool[i] === color);
  if (inBowl !== undefined) return bowl.kind === 'mix' && free >= 0 ? { kind: 'chip', chip: free } : { kind: 'chip', chip: inBowl };
  if (bowl.kind === 'mix' && bowl.outputs.includes(color)) return { kind: 'mixed' };
  return free >= 0 ? { kind: 'chip', chip: free } : null;
}

/**
 * Whether staging made for the pool `staged` still points at the same drops in `pool`: nothing changed, or drops only
 * joined at its end (Prism Beetle's after a mix, Tidal Recycle's after a cast).
 */
export function samePlaces(staged: readonly Color[], pool: readonly Color[]): boolean {
  return staged.every((c, i) => c === pool[i]);
}

/** True once a spell's slots are all filled. */
export function spellReady(staging: Staging, attackId: string, cost: ColorCost, pool: readonly Color[]): boolean {
  const staged = (staging.spells[attackId] ?? []).map((i) => pool[i]!);
  return staged.length > 0 && missingColors(cost, staged).length === 0;
}

/** Drops anything that no longer points at a chip in `pool` (e.g. after the pool changed). */
export function prune(staging: Staging, pool: readonly Color[]): Staging {
  const valid = (i: number) => i >= 0 && i < pool.length;
  const spells: Record<string, readonly number[]> = {};
  for (const [id, chips] of Object.entries(staging.spells)) {
    const kept = chips.filter(valid);
    if (kept.length > 0) spells[id] = kept;
  }
  return { bowl: staging.bowl.filter(valid), spells };
}

/**
 * Drops the chips staged on spells not in `keep` (e.g. spells now out of
 * reach), which sends them back to the pool. Same object when nothing drops.
 */
export function keepSpells(staging: Staging, keep: ReadonlySet<string>): Staging {
  const ids = Object.keys(staging.spells);
  if (ids.every((id) => keep.has(id))) return staging;
  const spells: Record<string, readonly number[]> = {};
  for (const id of ids) if (keep.has(id)) spells[id] = staging.spells[id]!;
  return { bowl: staging.bowl, spells };
}

/**
 * Keeps what's staged after a Cast or Mix changes the pool, instead of
 * clearing it. `spent` is the drops the engine really took (a cast's `payment`,
 * or the bowl's two), and `used` is where they were meant for (the cast spell,
 * or the bowl), so its own staging goes; everything else follows its chips to
 * their new indices in `after`. The engine takes the first chips of each color
 * in the pool (`takeDrops`), which may be chips staged elsewhere: those move to
 * another free chip of the same color. If none is left, a spell's base slot
 * takes a free Rainbow (a cast spends the exact color first, even when a
 * Rainbow was put on it), and any other chip drops.
 */
export function carryStaging(
  staging: Staging,
  before: readonly Color[],
  spent: readonly Color[],
  after: readonly Color[],
  used: StageTarget,
): Staging {
  // Old index -> new index, for chips the engine keeps (in order, mixes append after them).
  const left = [...spent];
  const moved: (number | undefined)[] = [];
  let next = 0;
  for (const color of before) {
    const at = left.indexOf(color);
    if (at >= 0) {
      left.splice(at, 1);
      moved.push(undefined);
    } else {
      moved.push(next++);
    }
  }

  const groups: [StageTarget, readonly number[]][] = [
    [{ kind: 'bowl' }, used.kind === 'bowl' ? [] : staging.bowl],
    ...Object.entries(staging.spells)
      .filter(([id]) => !(used.kind === 'spell' && used.attackId === id))
      .map(([attackId, chips]): [StageTarget, readonly number[]] => [{ kind: 'spell', attackId }, chips]),
  ];

  // First every chip that survived keeps its place; then lost chips take a free chip of their color; then a free Rainbow.
  const taken = new Set<number>();
  const kept = groups.map(([, chips]) =>
    chips.map((chip) => {
      const to = moved[chip];
      if (to === undefined || after[to] !== before[chip]) return undefined;
      taken.add(to);
      return to;
    }),
  );
  const refill = (stand: (color: Color, target: StageTarget) => Color | null) =>
    groups.forEach(([target, chips], g) =>
      chips.forEach((chip, i) => {
        if (kept[g]![i] !== undefined) return;
        const color = stand(before[chip]!, target);
        const free = after.findIndex((c, j) => c === color && !taken.has(j));
        if (free < 0) return;
        taken.add(free);
        kept[g]![i] = free;
      }),
    );
  refill((color) => color);
  refill((color, target) => (target.kind === 'spell' && isBaseColor(color) ? 'rainbow' : null));

  const carried: { bowl: number[]; spells: Record<string, number[]> } = { bowl: [], spells: {} };
  groups.forEach(([target], g) => {
    const placed = kept[g]!.filter((to) => to !== undefined);
    if (target.kind === 'bowl') carried.bowl = placed;
    else if (placed.length > 0) carried.spells[target.attackId] = placed;
  });
  return carried;
}
