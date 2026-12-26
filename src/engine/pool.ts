import type { BaseColor, Color, ColorCost } from './types';

/** Adds colors in order until the pool is full; the rest are discarded. */
export function addToPool(
  pool: readonly Color[],
  colors: readonly Color[],
  maxPoolSize: number,
): { pool: Color[]; discarded: Color[] } {
  const room = Math.max(0, maxPoolSize - pool.length);
  return {
    pool: [...pool, ...colors.slice(0, room)],
    discarded: colors.slice(room),
  };
}

export function countColor(pool: readonly Color[], color: Color): number {
  return pool.filter((c) => c === color).length;
}

/** The colors Rainbow can stand in for (RULES.md §2). */
const BASE: Readonly<Record<BaseColor, true>> = { red: true, blue: true, green: true, white: true, black: true, gold: true };

/** Whether Rainbow can stand in for `color`: a base paint, never a mixed one. */
export function isBaseColor(color: Color): color is BaseColor {
  return color in BASE;
}

/** The pool without exactly these drops (the first of each color), in order. Null if it doesn't hold them all. */
export function takeDrops(pool: readonly Color[], drops: readonly Color[]): Color[] | null {
  const left = [...drops];
  const rest = pool.filter((color) => {
    const at = left.indexOf(color);
    if (at >= 0) left.splice(at, 1);
    return at < 0;
  });
  return left.length === 0 ? rest : null;
}

/**
 * The drops that really pay `cost`: the exact colors first, then a Rainbow for each base color still missing
 * (RULES.md §2). Null if the pool can't cover it.
 */
export function payment(pool: readonly Color[], cost: ColorCost): Color[] | null {
  const exact: Color[] = [];
  let wild = 0;
  for (const [color, n] of costEntries(cost)) {
    const have = Math.min(n, countColor(pool, color));
    if (have < n && !isBaseColor(color)) return null;
    for (let i = 0; i < have; i++) exact.push(color);
    wild += n - have;
  }
  if (wild > countColor(pool, 'rainbow')) return null;
  return [...exact, ...Array<Color>(wild).fill('rainbow')];
}

export function canAfford(pool: readonly Color[], cost: ColorCost): boolean {
  return payment(pool, cost) !== null;
}

/** Removes what pays the cost (`payment`) from the pool. Returns null if the pool can't cover it. */
export function spendColors(pool: readonly Color[], cost: ColorCost): Color[] | null {
  const paid = payment(pool, cost);
  return paid && takeDrops(pool, paid);
}

function costEntries(cost: ColorCost): [Color, number][] {
  return (Object.entries(cost) as [Color, number | undefined][])
    .filter((entry): entry is [Color, number] => (entry[1] ?? 0) > 0);
}
