import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { fillExtra, fitCaps, GRID_GAP, leadPages, paginate, toUnits, uniformRowHeights, type BookBlock, type BookUnit, type UnitSize } from './bookPages';

/** The `data-measure` key of a table's head row, measured on its own. */
export const headKey = (blockKey: string) => `${blockKey}:head`;

export interface BookPagesResult<N> {
  /** The units of the layout in use. */
  units: BookUnit<N>[];
  /** Every unit any layout tried may use (`fit` grids try several column counts), to measure. */
  measureUnits: BookUnit<N>[];
  /** Unit indexes per page; null until every unit is measured. */
  pages: number[][] | null;
  /** The page body to size the pages by. */
  bodyRef: RefObject<HTMLDivElement | null>;
  /** The hidden layer that renders every unit once, to measure it. */
  measureRef: RefObject<HTMLDivElement | null>;
  /** The page body's width, which the measuring layer takes too. */
  width: number;
  /** Each `uniform` grid's row height, by block index: every row of it is drawn this tall. */
  rowHeights: ReadonlyMap<number, number>;
  /** The least height of a `fit` grid's rows that grow to fill the spread, by unit key. */
  rowMinHeights: ReadonlyMap<string, number>;
}

/**
 * Lays `blocks` out on pages the size of the book's page body (DESIGN.md §7, Book). Each unit is
 * rendered once in a hidden layer (`[data-measure]`) and measured, again whenever the page resizes,
 * the content or language changes, or a font loads (the layer's own size changes). With `fit` grids
 * (`bookPages.ts`) it lays the book out at each column count, fewest first, and keeps the first that
 * stays within `perSpread` pages.
 */
export function useBookPages<N>(blocks: readonly BookBlock<N>[], perSpread = 2): BookPagesResult<N> {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [heights, setHeights] = useState<ReadonlyMap<string, number>>(new Map());

  const layouts = useMemo(
    () => (size.width > 0 ? fitCaps(blocks, size.width).map((cap) => toUnits(blocks, size.width, cap)) : []),
    [blocks, size.width],
  );
  const measureUnits = useMemo(() => {
    const seen = new Map<string, BookUnit<N>>();
    for (const layout of layouts) for (const unit of layout) if (!seen.has(unit.key)) seen.set(unit.key, unit);
    return [...seen.values()];
  }, [layouts]);

  // The page body's size.
  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const read = () => {
      const { clientWidth: width, clientHeight: height } = body;
      setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(body);
    return () => observer.disconnect();
  }, []);

  // Every unit's height, after each render (cheap: a few dozen boxes), kept only when one changed.
  const measure = () => {
    const layer = measureRef.current;
    if (!layer) return;
    const next = new Map<string, number>();
    for (const el of layer.querySelectorAll<HTMLElement>('[data-measure]')) {
      next.set(el.dataset.measure!, el.getBoundingClientRect().height);
    }
    setHeights((old) => (sameHeights(old, next) ? old : next));
  };
  useLayoutEffect(measure);

  // A font that loads late changes the layer's height without a render.
  useEffect(() => {
    const layer = measureRef.current;
    if (!layer) return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(layer);
    return () => observer.disconnect();
  }, []);

  // The first layout that fits a spread (or the last, the widest), paginated. Null until all is measured.
  const chosen = useMemo(() => {
    if (size.height <= 0 || layouts.length === 0) return null;
    let last: { units: BookUnit<N>[]; pages: number[][]; rowHeights: Map<number, number>; rowMinHeights: Map<string, number> } | null = null;
    for (const units of layouts) {
      const rowHeights = uniformRowHeights(blocks, units, heights);
      const sizes = unitSizes(blocks, units, heights, rowHeights);
      if (!sizes) return null;
      let pages = paginate(sizes, size.height);
      const rowMinHeights = new Map<string, number>();
      const fits = leadPages(sizes, pages) <= perSpread;
      if (fits) {
        // It fits: grow the fit grids' rows into the room left, so both pages are used.
        const grows = units.map((u) => {
          const block = blocks[u.block];
          return block?.kind === 'grid' && block.fit === true;
        });
        const extra = fillExtra(sizes, grows, size.height, perSpread);
        if (extra > 0) {
          pages = paginate(sizes.map((u, i) => (grows[i] ? { ...u, height: u.height + extra } : u)), size.height);
          units.forEach((u, i) => {
            if (grows[i]) rowMinHeights.set(u.key, sizes[i]!.height + extra);
          });
        }
      }
      last = { units, pages, rowHeights, rowMinHeights };
      if (fits) break;
    }
    return last;
  }, [layouts, heights, blocks, size.height, perSpread]);

  const units = chosen?.units ?? layouts.at(-1) ?? [];
  const pages = chosen?.pages ?? null;
  const rowHeights = chosen?.rowHeights ?? NO_ROWS;
  const rowMinHeights = chosen?.rowMinHeights ?? NO_MIN_HEIGHTS;
  return { units, measureUnits, pages, bodyRef, measureRef, width: size.width, rowHeights, rowMinHeights };
}

const NO_ROWS: ReadonlyMap<number, number> = new Map();
const NO_MIN_HEIGHTS: ReadonlyMap<string, number> = new Map();

/** Each unit's size for `paginate`; null while a unit isn't measured yet. */
function unitSizes<N>(
  blocks: readonly BookBlock<N>[],
  units: readonly BookUnit<N>[],
  heights: ReadonlyMap<string, number>,
  rowHeights: ReadonlyMap<number, number>,
): UnitSize[] | null {
  const sizes: UnitSize[] = [];
  for (const unit of units) {
    const height = heights.get(unit.key);
    if (height === undefined) return null;
    const block = blocks[unit.block]!;
    const head = block.kind === 'table' ? heights.get(headKey(block.key)) : 0;
    if (head === undefined) return null;
    sizes.push({
      height: block.kind === 'table' ? height - head : (rowHeights.get(unit.block) ?? height),
      keepWithNext: unit.keepWithNext,
      startPage: unit.startPage,
      block: unit.block,
      groupGap: block.kind === 'grid' ? GRID_GAP : 0,
      headHeight: head,
      together: unit.together,
    });
  }
  return sizes;
}

function sameHeights(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean {
  if (a.size !== b.size) return false;
  for (const [key, height] of b) if (Math.abs((a.get(key) ?? -1) - height) > 0.5) return false;
  return true;
}
