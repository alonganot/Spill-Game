/** Builds a symmetric frame from left halves: each row is mirrored onto the right. */
export function mirror(halves: readonly string[]): string[] {
  return halves.map((half) => half + [...half].reverse().join(''));
}

/** Copy of `rows` with some rows replaced, for frames that differ only slightly. */
export function withRows(rows: readonly string[], changes: Readonly<Record<number, string>>): string[] {
  return rows.map((row, i) => changes[i] ?? row);
}
