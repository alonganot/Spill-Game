import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { GRID_GAP, paginate, toUnits, uniformRowHeights, type BookBlock, type BookUnit, type UnitSize } from './bookPages';

/** The `data-measure` key of a table's head row, measured on its own. */
export const headKey = (blockKey: string) => `${blockKey}:head`;

export interface BookPagesResult<N> {
  units: BookUnit<N>[];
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
}

/**
 * Lays `blocks` out on pages the size of the book's page body (DESIGN.md §7, Book). Each unit is
 * rendered once in a hidden layer (`[data-measure]`) and measured, again whenever the page resizes,
 * the content or language changes, or a font loads (the layer's own size changes).
 */
export function useBookPages<N>(blocks: readonly BookBlock<N>[]): BookPagesResult<N> {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [heights, setHeights] = useState<ReadonlyMap<string, number>>(new Map());

  const units = useMemo(() => (size.width > 0 ? toUnits(blocks, size.width) : []), [blocks, size.width]);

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

  const rowHeights = useMemo(() => uniformRowHeights(blocks, units, heights), [blocks, units, heights]);

  const pages = useMemo(() => {
    if (size.height <= 0) return null;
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
        block: unit.block,
        groupGap: block.kind === 'grid' ? GRID_GAP : 0,
        headHeight: head,
        together: unit.together,
      });
    }
    return paginate(sizes, size.height);
  }, [units, heights, blocks, size.height, rowHeights]);

  return { units, pages, bodyRef, measureRef, width: size.width, rowHeights };
}

function sameHeights(a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean {
  if (a.size !== b.size) return false;
  for (const [key, height] of b) if (Math.abs((a.get(key) ?? -1) - height) > 0.5) return false;
  return true;
}
