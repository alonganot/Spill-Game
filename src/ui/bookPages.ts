/**
 * Pages for the book (DESIGN.md §7, Book): a list of blocks laid out page after page, never scrolling.
 * Pure, so the packing is tested without a browser; `useBookPages.ts` measures and `Book.tsx` draws.
 */

/** Space between two blocks on a page, in px. */
export const BLOCK_GAP = 12;
/** Space between two rows of one grid, in px. */
export const GRID_GAP = 8;

/** One child of a grid or a table. */
export interface BookEntry<N> {
  key: string;
  node: N;
}

/**
 * What a book page holds, top to bottom:
 * - `item`: one piece kept whole (a heading, a note, a panel). A heading sets `keepWithNext`, so it never ends a page.
 *   `startPage` puts it on a new page (the Spellbook's Mastery), and `fit` then only counts the pages before it.
 * - `grid`: cards in as many columns as fit the page (`minWidth` each, at most `maxColumns`), cut into rows.
 *   `keepTogether` keeps its rows on one page when they fit one (a Bestiary Floor), else they run on.
 *   `uniform` makes every row as tall as its tallest (the achievement cards), so the cards all match.
 *   `fit` takes the fewest columns that still keep the whole book on one spread (the fight's Spellbook),
 *   so a short book spreads over both pages in wider cards; when no count fits, as many as fit the width.
 *   Its rows then grow by the most that still fits the spread (`fillExtra`), so both pages are used.
 * - `table`: rows under a head row, which each page repeats.
 */
export type BookBlock<N> =
  | { kind: 'item'; key: string; node: N; keepWithNext?: boolean; startPage?: boolean }
  | {
      kind: 'grid';
      key: string;
      items: readonly BookEntry<N>[];
      minWidth: number;
      maxColumns?: number;
      keepTogether?: boolean;
      uniform?: boolean;
      fit?: boolean;
      className?: string;
      label?: string;
    }
  | { kind: 'table'; key: string; head: N; rows: readonly BookEntry<N>[]; className?: string; label?: string };

/** One piece of a page: an item, a grid row, or a table row. */
export interface BookUnit<N> {
  /** Unique across the book; the measured heights are kept by it. */
  key: string;
  /** The block it came from. Neighbors from one block share its container on a page. */
  block: number;
  entries: readonly BookEntry<N>[];
  /** A grid row's column count. */
  columns?: number;
  keepWithNext?: boolean;
  startPage?: boolean;
  /** On a `keepTogether` grid's first row: how many rows the grid has, to keep on one page. */
  together?: number;
}

/** How many columns of `minWidth` fit `width`, with `GRID_GAP` between them. */
export function gridColumns(width: number, minWidth: number, maxColumns = Infinity): number {
  const fit = Math.floor((width + GRID_GAP) / (minWidth + GRID_GAP));
  return Math.max(1, Math.min(maxColumns, fit));
}

/**
 * The column caps to try for the `fit` grids, fewest first: 1 up to the most any of them fits at
 * `width`. A book with no `fit` grid has one layout, uncapped.
 */
export function fitCaps<N>(blocks: readonly BookBlock<N>[], width: number): number[] {
  let most = 0;
  for (const block of blocks) {
    if (block.kind === 'grid' && block.fit) most = Math.max(most, gridColumns(width, block.minWidth, block.maxColumns));
  }
  return most === 0 ? [Infinity] : Array.from({ length: most }, (_, i) => i + 1);
}

/** The blocks cut into units for a page `width` px wide; `fit` grids take at most `columnCap` columns. */
export function toUnits<N>(blocks: readonly BookBlock<N>[], width: number, columnCap = Infinity): BookUnit<N>[] {
  return blocks.flatMap((block, index): BookUnit<N>[] => {
    switch (block.kind) {
      case 'item':
        return [{ key: block.key, block: index, entries: [{ key: block.key, node: block.node }], keepWithNext: block.keepWithNext, startPage: block.startPage }];
      case 'grid': {
        const widest = gridColumns(width, block.minWidth, block.maxColumns);
        const columns = block.fit ? Math.min(widest, columnCap) : widest;
        const rows: BookUnit<N>[] = [];
        for (let i = 0; i < block.items.length; i += columns) {
          rows.push({ key: `${block.key}:${columns}:${i}`, block: index, entries: block.items.slice(i, i + columns), columns });
        }
        if (block.keepTogether && rows.length > 1) rows[0]!.together = rows.length;
        return rows;
      }
      case 'table':
        return block.rows.map((row) => ({ key: `${block.key}:${row.key}`, block: index, entries: [row] }));
    }
  });
}

/** A unit's size, as measured. */
export interface UnitSize {
  height: number;
  keepWithNext?: boolean;
  /** Always begins a page. */
  startPage?: boolean;
  /** Units of one block, side by side on a page, are `groupGap` apart instead of `BLOCK_GAP`. */
  block: number;
  groupGap: number;
  /** Added once per page for the block's first unit there (a table's head row). */
  headHeight: number;
  /** This unit and the next `together - 1` go on one page when they fit one. */
  together?: number;
}

/**
 * Packs units into pages of `pageHeight` px, greedily and in order. A unit marked `keepWithNext`
 * (and any run of them) moves to the next page rather than end one. A run of units marked `together`
 * (and the headings before it) moves on whole when it fits a page; one taller than a page runs on.
 * A unit taller than a page gets a page of its own, where it is clipped.
 */
export function paginate(units: readonly UnitSize[], pageHeight: number): number[][] {
  const pages: number[][] = [];
  let page: number[] = [];
  let used = 0;

  /** What placing unit `i` costs after the units already on `onPage`. */
  const cost = (i: number, onPage: readonly number[]) => {
    const unit = units[i]!;
    const last = onPage.at(-1);
    const sameBlock = last !== undefined && units[last]!.block === unit.block;
    const gap = last === undefined ? 0 : sameBlock ? unit.groupGap : BLOCK_GAP;
    return gap + unit.height + (sameBlock ? 0 : unit.headHeight);
  };

  units.forEach((_, i) => {
    // A heading needs room for what it heads: check the run of kept units and the one after it.
    let end = i;
    while (units[end]?.keepWithNext && end + 1 < units.length) end++;
    /** What units `i` to `last` cost after the units on `onPage`. */
    const span = (last: number, onPage: readonly number[]) => {
      let sum = 0;
      const trial = [...onPage];
      for (let j = i; j <= last; j++) {
        sum += cost(j, trial);
        trial.push(j);
      }
      return sum;
    };
    // A run kept together, when it would fit a page of its own. Right after its heading, the heading's
    // own check already decided where the run starts: moving it now would leave the heading behind.
    const together = units[end]?.together;
    const afterHeading = page.length > 0 && units[page.at(-1)!]!.keepWithNext;
    if (together !== undefined && !afterHeading) {
      const last = Math.min(units.length - 1, end + together - 1);
      if (span(last, []) <= pageHeight) end = last;
    }
    const need = span(end, page);
    if (page.length > 0 && (units[i]!.startPage || used + need > pageHeight)) {
      pages.push(page);
      page = [];
      used = 0;
    }
    used += cost(i, page);
    page.push(i);
  });
  if (page.length > 0 || pages.length === 0) pages.push(page);
  return pages;
}

/** How many pages come before the first unit that starts its own (all of them without one): what `fit` keeps on a spread. */
export function leadPages(units: readonly UnitSize[], pages: readonly (readonly number[])[]): number {
  const at = pages.findIndex((page, i) => i > 0 && units[page[0]!]?.startPage);
  return at < 0 ? pages.length : at;
}

/** The most a `fit` grid's rows grow to fill a spread, in px. */
export const MAX_FILL = 48;

/**
 * How many px every unit marked in `grows` can be made taller with the book (up to a `startPage` unit) still in `maxPages` pages
 * (0 when it doesn't fit even as it is), at most `MAX_FILL`.
 */
export function fillExtra(units: readonly UnitSize[], grows: readonly boolean[], pageHeight: number, maxPages: number): number {
  const fits = (extra: number) => leadPages(units, paginate(units.map((u, i) => (grows[i] ? { ...u, height: u.height + extra } : u)), pageHeight)) <= maxPages;
  if (!grows.some(Boolean) || !fits(0)) return 0;
  let low = 0;
  let high = MAX_FILL;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (fits(mid)) low = mid;
    else high = mid - 1;
  }
  return low;
}

/**
 * The row height of each `uniform` grid, by block index: the tallest of its rows as measured.
 * A grid with a row not measured yet is left out.
 */
export function uniformRowHeights<N>(
  blocks: readonly BookBlock<N>[],
  units: readonly BookUnit<N>[],
  heights: ReadonlyMap<string, number>,
): Map<number, number> {
  const rows = new Map<number, number>();
  const missing = new Set<number>();
  for (const unit of units) {
    const block = blocks[unit.block];
    if (block?.kind !== 'grid' || !block.uniform) continue;
    const height = heights.get(unit.key);
    if (height === undefined) missing.add(unit.block);
    else rows.set(unit.block, Math.max(rows.get(unit.block) ?? 0, height));
  }
  for (const block of missing) rows.delete(block);
  return rows;
}

/** The page holding unit `unit` (0 when none does). */
export function pageOfUnit(pages: readonly (readonly number[])[], unit: number): number {
  const found = pages.findIndex((page) => page.includes(unit));
  return Math.max(0, found);
}

/** How many spreads `pageCount` pages make, `perSpread` pages each (at least one). */
export function spreadCount(pageCount: number, perSpread: number): number {
  return Math.max(1, Math.ceil(pageCount / perSpread));
}

/** The page numbers a spread shows, counted from 1: `{ from: 3, to: 4, total: 8 }`. */
export function spreadPages(spread: number, perSpread: number, pageCount: number): { from: number; to: number; total: number } {
  const total = Math.max(1, pageCount);
  const from = Math.min(total, spread * perSpread + 1);
  const to = Math.min(total, from + perSpread - 1);
  return { from, to, total };
}

/**
 * How far through the whole book the reader is, 0 (first page) to 1 (last), for the stacks of sheets
 * under the open pages. A book of several sections (the Journal's tabs) gives each an equal share,
 * since only the open one is laid out; the spreads move the reader through its share. A section that
 * fits one spread sits at its place among the sections, so the first starts the book and the last ends it.
 */
export function readProgress(spread: number, spreads: number, section = 0, sections = 1): number {
  const within = spreads > 1 ? spread / (spreads - 1) : sections > 1 ? section / (sections - 1) : 0;
  return Math.min(1, Math.max(0, (section + within) / sections));
}
