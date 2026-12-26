/** Builds a symmetric frame from left halves: each row is mirrored onto the right. */
export function mirror(halves: readonly string[]): string[] {
  return halves.map((half) => half + [...half].reverse().join(''));
}

/** Copy of `rows` with some rows replaced, for frames that differ only slightly. */
export function withRows(rows: readonly string[], changes: Readonly<Record<number, string>>): string[] {
  return rows.map((row, i) => changes[i] ?? row);
}

/** How many bands Rainbow paint has (`RAINBOW_BANDS` in src/ui/fx.ts holds their colors). */
const BANDS = 6;

/** One row of a sprite with its `paint` pixels in Rainbow's slanted bands (1 to 6), two pixels wide. */
export function bandRow(row: string, y: number, paint: string): string {
  return [...row].map((px, x) => (paint.includes(px) ? String((Math.floor((x + y) / 2) % BANDS) + 1) : px)).join('');
}
