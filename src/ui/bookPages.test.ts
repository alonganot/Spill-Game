import { describe, expect, it } from 'vitest';
import { BLOCK_GAP, fillExtra, fitCaps, MAX_FILL, GRID_GAP, gridColumns, leadPages, pageOfUnit, paginate, readProgress, spreadCount, spreadPages, toUnits, uniformRowHeights, type BookBlock, type UnitSize } from './bookPages';

const unit = (height: number, extra: Partial<UnitSize> = {}, block = Math.random()): UnitSize => ({
  height,
  block,
  groupGap: GRID_GAP,
  headHeight: 0,
  ...extra,
});

describe('gridColumns', () => {
  it('fits as many columns as the width allows, at least one and at most the cap', () => {
    expect(gridColumns(560, 230)).toBe(2);
    expect(gridColumns(468, 230)).toBe(2);
    expect(gridColumns(467, 230)).toBe(1);
    expect(gridColumns(100, 230)).toBe(1);
    expect(gridColumns(2000, 230, 3)).toBe(3);
  });
});

describe('fit grids', () => {
  const fit: BookBlock<string>[] = [
    { kind: 'item', key: 'title', node: 'Title' },
    { kind: 'grid', key: 'cards', minWidth: 160, maxColumns: 3, fit: true, items: ['a', 'b', 'c', 'd', 'e', 'f'].map((k) => ({ key: k, node: k })) },
    { kind: 'grid', key: 'other', minWidth: 160, items: ['x', 'y', 'z'].map((k) => ({ key: k, node: k })) },
  ];

  it('tries every column count up to the most a fit grid takes, fewest first', () => {
    expect(fitCaps(fit, 600)).toEqual([1, 2, 3]);
    expect(fitCaps(fit, 340)).toEqual([1, 2]);
    expect(fitCaps(fit.filter((b) => !(b.kind === 'grid' && b.fit)), 600)).toEqual([Infinity]);
  });

  it('grows the marked units by the most that keeps the book in its pages', () => {
    // Two 100px rows of one grid (8px apart) and a 50px item (12px after): 270px, on a 300px page.
    const sizes = [unit(100, {}, 1), unit(100, {}, 1), unit(50, {}, 2)];
    expect(fillExtra(sizes, [true, true, false], 300, 1)).toBe(15);
    // Room for more than the cap: it stops at MAX_FILL.
    expect(fillExtra(sizes, [true, true, false], 1000, 1)).toBe(MAX_FILL);
    // Doesn't fit as it is, or nothing grows: no extra.
    expect(fillExtra(sizes, [true, true, false], 200, 1)).toBe(0);
    expect(fillExtra(sizes, [false, false, false], 300, 1)).toBe(0);
  });

  it('caps only the fit grids', () => {
    const units = toUnits(fit, 600, 2);
    expect(units.filter((u) => u.block === 1).map((u) => u.columns)).toEqual([2, 2, 2]);
    expect(units.filter((u) => u.block === 2).map((u) => u.columns)).toEqual([3]);
    expect(toUnits(fit, 600).filter((u) => u.block === 1)).toHaveLength(2);
  });
});

describe('toUnits', () => {
  const blocks: BookBlock<string>[] = [
    { kind: 'item', key: 'title', node: 'Title', keepWithNext: true },
    { kind: 'grid', key: 'cards', minWidth: 200, items: ['a', 'b', 'c', 'd', 'e'].map((k) => ({ key: k, node: k })) },
    { kind: 'table', key: 'table', head: 'head', rows: ['x', 'y'].map((k) => ({ key: k, node: k })) },
  ];

  it('cuts grids into rows of the columns that fit, and tables into rows', () => {
    const units = toUnits(blocks, 420);
    expect(units.map((u) => u.entries.map((e) => e.node).join(''))).toEqual(['Title', 'ab', 'cd', 'e', 'x', 'y']);
    expect(units.map((u) => u.block)).toEqual([0, 1, 1, 1, 2, 2]);
    expect(units[0]!.keepWithNext).toBe(true);
    expect(units[1]!.columns).toBe(2);
  });

  it('marks the first row of a grid kept together with its row count', () => {
    const units = toUnits([{ kind: 'grid', key: 'g', minWidth: 200, keepTogether: true, items: ['a', 'b', 'c'].map((k) => ({ key: k, node: k })) }], 420);
    expect(units.map((u) => u.together)).toEqual([2, undefined]);
  });

  it('gives every unit its own key, and new ones when the columns change', () => {
    const wide = toUnits(blocks, 420).map((u) => u.key);
    const narrow = toUnits(blocks, 300).map((u) => u.key);
    expect(new Set(wide).size).toBe(wide.length);
    expect(narrow).toHaveLength(8);
    expect(narrow.filter((k) => wide.includes(k))).toEqual(['title', 'table:x', 'table:y']);
  });
});

describe('uniformRowHeights', () => {
  const items = (keys: string[]) => keys.map((k) => ({ key: k, node: k }));
  const blocks: BookBlock<string>[] = [
    { kind: 'grid', key: 'even', minWidth: 200, uniform: true, items: items(['a', 'b', 'c', 'd']) },
    { kind: 'grid', key: 'free', minWidth: 200, items: items(['e', 'f']) },
  ];
  const units = toUnits(blocks, 420);

  it("gives a uniform grid's rows its tallest row's height, and leaves other grids alone", () => {
    const heights = new Map(units.map((u, i) => [u.key, [90, 130, 70][i]!]));
    expect(uniformRowHeights(blocks, units, heights)).toEqual(new Map([[0, 130]]));
  });

  it('waits until every row of the grid is measured', () => {
    expect(uniformRowHeights(blocks, units, new Map([[units[0]!.key, 90]]))).toEqual(new Map());
  });
});

describe('paginate', () => {
  it('fills a page before starting the next, counting the gaps between blocks', () => {
    // 100 + 12 + 100 + 12 + 100 = 324: three fit 330, a fourth doesn't.
    expect(paginate([unit(100), unit(100), unit(100), unit(100)], 330)).toEqual([[0, 1, 2], [3]]);
    expect(paginate([unit(100), unit(100), unit(100)], 100 * 3 + BLOCK_GAP * 2 - 1)).toEqual([[0, 1], [2]]);
  });

  it('uses the grid gap between rows of one block', () => {
    const rows = [unit(100, {}, 1), unit(100, {}, 1), unit(100, {}, 1)];
    expect(paginate(rows, 100 * 3 + GRID_GAP * 2)).toEqual([[0, 1, 2]]);
  });

  it("repeats a table's head on each page it reaches", () => {
    const rows = Array.from({ length: 6 }, () => unit(50, { groupGap: 0, headHeight: 30 }, 1));
    // 30 + 50 × 4 = 230 on a page of 240: four rows a page, the head again on the second.
    expect(paginate(rows, 240)).toEqual([[0, 1, 2, 3], [4, 5]]);
  });

  it('never ends a page on a heading, even a run of them', () => {
    const units = [unit(200), unit(30, { keepWithNext: true }), unit(30, { keepWithNext: true }), unit(100)];
    const pages = paginate(units, 300);
    expect(pages).toEqual([[0], [1, 2, 3]]);
    for (const page of pages.slice(0, -1)) expect(units[page.at(-1)!]!.keepWithNext).toBeFalsy();
  });

  it('places every unit exactly once, in order, a too-tall one on a page of its own', () => {
    const units = [unit(80), unit(500), unit(80), unit(80, { keepWithNext: true }), unit(80), unit(10)];
    const pages = paginate(units, 200);
    expect(pages.flat()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(pages).toContainEqual([1]);
  });

  it('keeps a grid kept together on one page, with its heading, when it fits one', () => {
    const heading = unit(20, { keepWithNext: true }, 1);
    const rows = [unit(100, { together: 3 }, 2), unit(100, {}, 2), unit(100, {}, 2)];
    // 20 + 12 + 100 × 3 + 8 × 2 = 348: after a 100 unit (460) it moves on whole, heading too.
    expect(paginate([unit(100, {}, 0), heading, ...rows], 400)).toEqual([[0], [1, 2, 3, 4]]);
    // Room for it all: it stays.
    expect(paginate([unit(40, {}, 0), heading, ...rows], 400)).toEqual([[0, 1, 2, 3, 4]]);
  });

  it('never leaves a heading behind when only its grid, without it, would fit a page', () => {
    const heading = unit(30, { keepWithNext: true }, 1);
    const rows = [unit(88, { together: 3 }, 2), unit(88, {}, 2), unit(88, {}, 2)];
    // The grid alone is 280; with its heading 322, over the 300 page: they run on together.
    const pages = paginate([unit(100, {}, 0), heading, ...rows], 300);
    expect(pages.flat()).toEqual([0, 1, 2, 3, 4]);
    for (const page of pages.slice(0, -1)) expect(page.at(-1)).not.toBe(1);
  });

  it('lets a grid kept together run on when it is taller than a page', () => {
    const rows = [unit(100, { together: 4 }, 2), unit(100, {}, 2), unit(100, {}, 2), unit(100, {}, 2)];
    expect(paginate([unit(100, {}, 0), ...rows], 330)).toEqual([[0, 1, 2], [3, 4]]);
  });

  it('starts a page at a unit marked so, and counts only the pages before it as the lead', () => {
    const units = [unit(50), unit(20, { startPage: true, keepWithNext: true }), unit(50), unit(50)];
    const pages = paginate(units, 100);
    expect(pages).toEqual([[0], [1, 2], [3]]);
    expect(leadPages(units, pages)).toBe(1);
    // First in the book, it needs no page before it.
    expect(paginate(units.slice(1), 300)).toEqual([[0, 1, 2]]);
    expect(leadPages([unit(50), unit(60)], [[0], [1]])).toBe(2);
    // Rows still grow to fill the spread, whatever comes after.
    expect(fillExtra(units, [true, false, false, false], 100, 1)).toBe(MAX_FILL);
  });

  it('gives one empty page for no content', () => {
    expect(paginate([], 300)).toEqual([[]]);
  });
});

describe('spreads', () => {
  it("keeps the reader's place: the page holding the first unit they were on", () => {
    const before = paginate(Array.from({ length: 10 }, () => unit(100)), 230);
    const anchor = before[3]![0]!;
    const after = paginate(Array.from({ length: 10 }, () => unit(100)), 450);
    expect(after[pageOfUnit(after, anchor)]).toContain(anchor);
    expect(pageOfUnit(after, 99)).toBe(0);
  });

  it('counts spreads and names their pages', () => {
    expect(spreadCount(0, 2)).toBe(1);
    expect(spreadCount(7, 2)).toBe(4);
    expect(spreadCount(7, 1)).toBe(7);
    expect(spreadPages(1, 2, 8)).toEqual({ from: 3, to: 4, total: 8 });
    expect(spreadPages(3, 2, 7)).toEqual({ from: 7, to: 7, total: 7 });
    expect(spreadPages(0, 1, 0)).toEqual({ from: 1, to: 1, total: 1 });
  });
});

describe('readProgress', () => {
  it('runs through one book from its first spread to its last', () => {
    expect(readProgress(0, 5)).toBe(0);
    expect(readProgress(2, 5)).toBe(0.5);
    expect(readProgress(4, 5)).toBe(1);
    expect(readProgress(0, 1)).toBe(0);
  });

  it('gives each section an equal share of the whole book', () => {
    // Four tabs: the second tab's spreads cover a quarter to a half.
    expect(readProgress(0, 3, 1, 4)).toBe(0.25);
    expect(readProgress(2, 3, 1, 4)).toBe(0.5);
    // The first tab starts the book and the last ends it, even on one spread.
    expect(readProgress(0, 5, 0, 4)).toBe(0);
    expect(readProgress(0, 1, 3, 4)).toBe(1);
    // A one-spread tab in the middle sits at its place.
    expect(readProgress(0, 1, 2, 4)).toBeCloseTo((2 + 2 / 3) / 4);
  });
});
