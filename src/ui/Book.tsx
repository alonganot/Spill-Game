import { Fragment, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { BOOK_CORNER_SPRITE, BOOK_FLOURISH_SPRITE } from '../data/sprites';
import { playSfx } from '../audio/audioEngine';
import { t } from '../i18n';
import { useReducedMotion } from './anim';
import { pageOfUnit, readProgress, spreadCount, spreadPages, toUnits, type BookBlock, type BookUnit } from './bookPages';
import { PixelSprite } from './PixelSprite';
import { Tabs, type TabItem } from './Tabs';
import { useDesktop } from './useMediaQuery';
import { headKey, useBookPages } from './useBookPages';

/** One page turning, in ms; a riffle's leaves turn faster, `RIFFLE_STAGGER_MS` apart. */
export const FLIP_MS = 760;
const RIFFLE_LEAF_MS = 520;
const RIFFLE_STAGGER_MS = 90;
/** A tab switch riffles one leaf per tab it passes, at most this many. */
const MAX_LEAVES = 3;
/** A turning leaf is cut into this many strips, each hinged on the last, so it can curl. */
const STRIPS = 6;
/** The most page edges stacked under one side of the open book. */
const MAX_STACK = 5;

export interface BookTabs<Id extends string> {
  label: string;
  items: readonly TabItem<Id>[];
  selected: Id;
  onSelect: (id: Id) => void;
}

interface BookProps<Id extends string> {
  blocks: readonly BookBlock<ReactNode>[];
  /** Bookmarks on the book's top edge (the Journal); switching one flips to its first page. */
  tabs?: BookTabs<Id>;
  /** Back to the first page, with no flip, when this changes (a filter, Unavailable only). */
  resetKey?: string;
  /** At the top of every left and right page (a title; buttons), kept still while pages turn. */
  leftHead?: ReactNode;
  rightHead?: ReactNode;
  className?: string;
  /**
   * Turn pages by keys pressed anywhere, not only inside the book: for a book that is a modal dialog
   * (the fight's Spellbook), whose focus starts on the dialog around it.
   */
  documentKeys?: boolean;
}

type Side = 'left' | 'right';

/** Where the reader is: the first piece of the spread's first page, kept across a re-layout. */
interface Anchor {
  block: number;
  entry: string;
}

interface Flip {
  id: number;
  dir: 'forward' | 'back';
  leaves: number;
  /** What the page under the turning leaf shows until the leaf covers it, and its page number. */
  held: ReactNode;
  heldNumber: string;
  /** The face turning away. */
  turning: ReactNode;
  /** The heights of the head and foot rows when it started, for the leaf's faces to match the pages. */
  rows: { head: number; foot: number };
}

let nextFlipId = 1;

/**
 * An open book (DESIGN.md §7, Book): a framed cover, two pages on a spine (one on phones), and the
 * content laid out page after page, never scrolling. Turning a page, by the corner arrows, ← → /
 * PageUp PageDown / Home End, or a bookmark, flips a leaf over with a paper sound.
 */
export function Book<Id extends string>({ blocks, tabs, resetKey, leftHead, rightHead, className, documentKeys = false }: BookProps<Id>) {
  const perSpread = useDesktop() ? 2 : 1;
  const reduced = useReducedMotion();
  const { units, measureUnits, pages, bodyRef, measureRef, width, rowHeights: uniformRows, rowMinHeights } = useBookPages(blocks, perSpread);
  const coverRef = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const [flip, setFlip] = useState<Flip | null>(null);
  const [announce, setAnnounce] = useState('');

  // New content from the parent: back to the first page.
  const [lastReset, setLastReset] = useState(resetKey);
  if (resetKey !== lastReset) {
    setLastReset(resetKey);
    setAnchor(null);
  }

  const pageCount = pages?.length ?? 1;
  const spreads = spreadCount(pageCount, perSpread);
  const anchorUnit = anchor ? units.findIndex((u) => u.block === anchor.block && u.entries.some((e) => e.key === anchor.entry)) : -1;
  const spread = pages && anchorUnit >= 0 ? Math.min(spreads - 1, Math.floor(pageOfUnit(pages, anchorUnit) / perSpread)) : 0;
  const leftPage = spread * perSpread;
  const rightPage = perSpread === 2 ? leftPage + 1 : null;

  // A flip ends on its own; a newer one replaces it (and so finishes it at once).
  useEffect(() => {
    if (!flip) return;
    const total = flip.leaves > 1 ? RIFFLE_LEAF_MS + (flip.leaves - 1) * RIFFLE_STAGGER_MS : FLIP_MS;
    const timer = setTimeout(() => setFlip((f) => (f?.id === flip.id ? null : f)), total);
    return () => clearTimeout(timer);
  }, [flip]);

  const body = (page: number | null) => (page !== null && pages ? <PageContent blocks={blocks} units={units} ids={pages[page] ?? []} rowHeights={uniformRows} rowMinHeights={rowMinHeights} /> : null);
  const number = (page: number | null) => (page !== null && pages && page < pages.length ? t('pages.number', { page: page + 1, total: pages.length }) : '');
  const face = (page: number | null, side: Side) => (
    <PageFace head={side === 'left' || perSpread === 1 ? leftHead : rightHead} extraHead={perSpread === 1 ? rightHead : undefined} number={number(page)}>
      {body(page)}
    </PageFace>
  );

  /** Starts the leaf (or leaves) turning from the spread shown now, and plays the sound. */
  const startFlip = (dir: Flip['dir'], leaves: number) => {
    playSfx(leaves > 1 ? 'pageRiffle' : 'pageFlip');
    if (reduced) return;
    const single = perSpread === 1;
    // Spread forward: the old left page stays put; the old right page turns over. Back is the mirror.
    // One page: forward turns the old page away; back holds it while the new one turns in over it.
    const heldPage = single ? (dir === 'back' ? leftPage : null) : dir === 'forward' ? leftPage : rightPage;
    const held = body(heldPage);
    const turning = single ? face(leftPage, 'left') : dir === 'forward' ? face(rightPage, 'right') : face(leftPage, 'left');
    setFlip({ id: nextFlipId++, dir, leaves, held, heldNumber: number(heldPage), turning, rows: rowHeights(bodyRef.current) });
  };

  /**
   * Keeps focus in the book when the element holding it is about to go: a page turning away, or the
   * turn arrow that the end of the book disables.
   */
  const keepFocus = (target: number) => {
    const active = document.activeElement;
    if (!coverRef.current?.contains(active) || !active) return;
    const arrowEnds = active.classList.contains('book-turn') && (target === 0 || target === spreads - 1);
    if (active.closest('.book-body') || arrowEnds) coverRef.current.focus();
  };

  const turnTo = (target: number) => {
    if (!pages || target < 0 || target >= spreads || target === spread) return;
    keepFocus(target);
    startFlip(target > spread ? 'forward' : 'back', 1);
    const first = pages[target * perSpread]?.[0];
    const unit = first === undefined ? undefined : units[first];
    setAnchor(unit ? { block: unit.block, entry: unit.entries[0]!.key } : null);
    const { from, to, total } = spreadPages(target, perSpread, pages.length);
    setAnnounce(from === to ? t('pages.single', { page: from, total }) : t('pages.spread', { from, to, total }));
  };

  const selectTab = (id: Id) => {
    if (!tabs || id === tabs.selected) return;
    const from = tabs.items.findIndex((tab) => tab.id === tabs.selected);
    const to = tabs.items.findIndex((tab) => tab.id === id);
    startFlip(to > from ? 'forward' : 'back', Math.min(MAX_LEAVES, Math.abs(to - from)));
    setAnchor(null);
    setAnnounce('');
    tabs.onSelect(id);
  };

  const onKeyDown = (e: KeyboardEvent | globalThis.KeyboardEvent) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const target = e.target instanceof Element ? e.target : null;
    if (target?.closest('[role="tablist"], input, select, textarea')) return;
    const next = { ArrowRight: spread + 1, PageDown: spread + 1, ArrowLeft: spread - 1, PageUp: spread - 1, Home: 0, End: spreads - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    turnTo(next);
  };
  // The latest handler, for the document listener (keys pressed inside the book reach it first).
  const keyHandler = useRef(onKeyDown);
  keyHandler.current = onKeyDown;
  useEffect(() => {
    if (!documentKeys) return;
    const onDocumentKey = (e: globalThis.KeyboardEvent) => keyHandler.current(e);
    document.addEventListener('keydown', onDocumentKey);
    return () => document.removeEventListener('keydown', onDocumentKey);
  }, [documentKeys]);

  const dir = flip?.dir;
  const single = perSpread === 1;
  // The page slots: the live spread, except a page the leaf hasn't covered yet.
  const leftBody = flip && ((!single && dir === 'forward') || (single && dir === 'back')) ? flip.held : body(leftPage);
  const rightBody = flip && !single && dir === 'back' ? flip.held : body(rightPage);
  const leftNumber = flip && leftBody === flip.held ? flip.heldNumber : number(leftPage);
  const rightNumber = flip && rightBody === flip.held ? flip.heldNumber : number(rightPage);

  // Which page shape each face of a leaf has (spread only: a single page is square).
  const shape = (side: Side): Side | null => (single ? null : side);
  const leaves = flip
    ? Array.from({ length: flip.leaves }, (_, i) => {
        const last = i === flip.leaves - 1;
        const blank = <PageFace head={null} number="" />;
        let front: ReactNode = i === 0 ? flip.turning : blank;
        let back: ReactNode = blank;
        if (single && dir === 'back') {
          // Turning in from the left: the last leaf to land shows the new page.
          front = last ? face(leftPage, 'left') : blank;
        } else if (!single) {
          back = last ? (dir === 'forward' ? face(leftPage, 'left') : face(rightPage, 'right')) : blank;
        }
        // Forward, the right page turns onto the left; back, the left onto the right.
        const frontShape = shape(dir === 'back' && !single ? 'left' : 'right');
        const backShape = shape(dir === 'back' && !single ? 'right' : 'left');
        return (
          <div
            key={`${flip.id}:${i}`}
            className={`book-leaf${flip.leaves > 1 ? ' book-leaf-riffle' : ''}`}
            style={{ '--leaf': i } as CSSProperties}
            aria-hidden="true"
            inert
          >
            <Strip index={0} rtl={!single && dir === 'back'} front={front} back={back} frontShape={frontShape} backShape={backShape} />
          </div>
        );
      })
    : null;

  // The pages under the open ones: thick on the side still to read, thin on the side read.
  // With bookmarks, the stacks follow the reader through the whole book, not just this tab.
  const section = tabs ? Math.max(0, tabs.items.findIndex((tab) => tab.id === tabs.selected)) : 0;
  const progress = readProgress(spread, spreads, section, tabs ? tabs.items.length : 1);
  const stackLeft = 1 + Math.round((MAX_STACK - 1) * progress);
  const stackRight = 1 + Math.round((MAX_STACK - 1) * (1 - progress));

  const prev = (
    <button type="button" className="carousel-arrow book-turn book-turn-prev" aria-label={t('pages.previous')} disabled={spread === 0} onClick={() => turnTo(spread - 1)}>
      <span className="carousel-arrow-icon" aria-hidden="true" />
    </button>
  );
  const next = (
    <button
      type="button"
      className="carousel-arrow carousel-arrow-next book-turn book-turn-next"
      aria-label={t('pages.next')}
      disabled={spread >= spreads - 1}
      onClick={() => turnTo(spread + 1)}
    >
      <span className="carousel-arrow-icon" aria-hidden="true" />
    </button>
  );

  const cover = (
    <div className={`book-cover${single ? ' book-single' : ''}`} ref={coverRef} tabIndex={-1}>
      {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
        <span key={corner} className={`book-corner book-corner-${corner}`} aria-hidden="true">
          <PixelSprite sprite={BOOK_CORNER_SPRITE} frame="corner" size={33} label="" />
        </span>
      ))}
      <div
        className="book-spread"
        style={flip ? ({ '--head-row': `${flip.rows.head}px`, '--foot-row': `${flip.rows.foot}px` } as CSSProperties) : undefined}
      >
        <Paper side="left" shape={shape('left')} layers={single ? stackRight : stackLeft} peels={single ? ['prev', 'next'] : ['prev']} />
        {!single && <div className="book-spine" aria-hidden="true" />}
        {!single && <Paper side="right" shape="right" layers={stackRight} peels={['next']} />}

        {(leftHead || (single && rightHead)) && (
          <div className="book-head book-head-left">
            {leftHead}
            {single && rightHead}
          </div>
        )}
        {!single && rightHead && <div className="book-head book-head-right">{rightHead}</div>}

        <div className="book-body book-body-left" ref={bodyRef} inert={flip !== null && leftBody === flip.held}>
          {leftBody}
        </div>
        {!single && (
          <div className="book-body book-body-right" inert={flip !== null && rightBody === flip.held}>
            {rightBody}
          </div>
        )}

        <div className="book-foot book-foot-left">
          {prev}
          <span className="book-number" aria-hidden="true">
            {leftNumber}
          </span>
          {single && next}
        </div>
        {!single && (
          <div className="book-foot book-foot-right">
            <span className="book-number" aria-hidden="true">
              {rightNumber}
            </span>
            {next}
          </div>
        )}
        {flip && (
          <div className={`book-leaves book-leaves-${flip.dir}`} aria-hidden="true">
            {/* The shadow the lifted leaf casts on the page it uncovers, then on the one it lands on. */}
            <span className="book-cast book-cast-reveal" />
            <span className="book-cast book-cast-land" />
            {leaves}
          </div>
        )}
      </div>
      <span className="book-ribbon" aria-hidden="true" />
      <p className="sr-only" aria-live="polite">
        {announce}
      </p>
      {/* Every piece once, out of sight, to measure it at the page's width. */}
      <div className="book-measure" ref={measureRef} style={{ width }} aria-hidden="true" inert>
        {measureUnits.map((unit) => (
          <div key={unit.key} data-measure={unit.key}>
            <BlockGroup block={blocks[unit.block]!} units={[unit]} />
          </div>
        ))}
        {blocks.map(
          (block) =>
            block.kind === 'table' && (
              <div key={headKey(block.key)} data-measure={headKey(block.key)}>
                <table className={block.className}>
                  <thead>{block.head}</thead>
                </table>
              </div>
            ),
        )}
      </div>
    </div>
  );

  return (
    <div className={`book${className ? ` ${className}` : ''}`} onKeyDown={onKeyDown}>
      {tabs ? (
        <Tabs label={tabs.label} tabs={tabs.items} selected={tabs.selected} onSelect={selectTab} variant="book">
          {cover}
        </Tabs>
      ) : (
        cover
      )}
    </div>
  );
}

/** Every block whole, one after the other, as one long page: for tests, which have no layout to measure. */
export function BookFlat({ blocks }: { blocks: readonly BookBlock<ReactNode>[] }) {
  const units = toUnits(blocks, 1000);
  return <PageContent blocks={blocks} units={units} ids={units.map((_, i) => i)} />;
}

/** The heights of the spread's head and foot rows, read off the page body's place in it. */
function rowHeights(body: HTMLElement | null): { head: number; foot: number } {
  const spread = body?.parentElement;
  if (!body || !spread) return { head: 0, foot: 0 };
  const head = body.offsetTop - parseFloat(getComputedStyle(body).marginTop);
  const foot = spread.clientHeight - body.offsetTop - body.offsetHeight;
  return { head: Math.max(0, head), foot: Math.max(0, foot) };
}

/**
 * One strip of a turning leaf, holding the next one at its outer edge: each hinge bends a little as
 * the leaf turns, so the page curls (DESIGN.md §9). Both faces show their slice of the whole page.
 * `rtl`: the chain runs from the spine leftward (a left page turning back).
 */
function Strip({
  index,
  rtl,
  front,
  back,
  frontShape,
  backShape,
}: {
  index: number;
  rtl: boolean;
  front: ReactNode;
  back: ReactNode;
  frontShape: Side | null;
  backShape: Side | null;
}) {
  // The slice of each page under this strip, counted in strip widths from the page's left edge. The
  // back face is mirrored, so its slice counts from the other end.
  const frontSlice = rtl ? STRIPS - 1 - index : index;
  const backSlice = STRIPS - 1 - frontSlice;
  return (
    <div className={`book-strip${index > 0 ? ' book-strip-joint' : ''}`} style={{ '--i': index } as CSSProperties}>
      <div className="book-strip-face book-face-front">
        <div className={`book-strip-page${frontShape ? ` book-shape-${frontShape}` : ''}`} style={{ '--slice': frontSlice } as CSSProperties}>
          {front}
        </div>
      </div>
      <div className="book-strip-face book-face-back">
        <div className={`book-strip-page${backShape ? ` book-shape-${backShape}` : ''}`} style={{ '--slice': backSlice } as CSSProperties}>
          {back}
        </div>
      </div>
      {index < STRIPS - 1 && <Strip index={index + 1} rtl={rtl} front={front} back={back} frontShape={frontShape} backShape={backShape} />}
    </div>
  );
}

/**
 * A page's paper: the sheet (its edges stepping up toward the spine), the edges of the pages under it,
 * and the corners that peel up when a turn arrow is pointed at.
 */
function Paper({ side, shape, layers, peels }: { side: Side; shape: Side | null; layers: number; peels: readonly ('prev' | 'next')[] }) {
  return (
    <div className={`book-paper book-paper-${side}`} aria-hidden="true">
      {Array.from({ length: layers }, (_, i) => (
        <span key={i} className={`book-stack${shape ? ` book-shape-${shape}` : ''}`} style={{ '--n': layers - i } as CSSProperties} />
      ))}
      <div className={`book-sheet${shape ? ` book-shape-${shape}` : ''}`}>
        <Flourishes />
        {peels.map((peel) => (
          <span key={peel} className={`book-peel book-peel-${peel}`} />
        ))}
      </div>
    </div>
  );
}

/** A page as a leaf face shows it: the head again, the content, and the page number. */
function PageFace({ head, extraHead, number, children }: { head: ReactNode; extraHead?: ReactNode; number: string; children?: ReactNode }) {
  return (
    <>
      {(head || extraHead) && (
        <div className="book-head">
          {head}
          {extraHead}
        </div>
      )}
      <div className="book-body">{children}</div>
      <div className="book-foot">
        <span className="book-number">{number}</span>
      </div>
      <Flourishes />
    </>
  );
}

function Flourishes() {
  return (
    <>
      {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => (
        <span key={corner} className={`book-flourish book-flourish-${corner}`} aria-hidden="true">
          <PixelSprite sprite={BOOK_FLOURISH_SPRITE} frame="flourish" size={14} label="" />
        </span>
      ))}
    </>
  );
}

/** A page's content: its units, neighbors from one block sharing that block's container. */
function PageContent({
  blocks,
  units,
  ids,
  rowHeights,
  rowMinHeights,
}: {
  blocks: readonly BookBlock<ReactNode>[];
  units: readonly BookUnit<ReactNode>[];
  ids: readonly number[];
  /** A `uniform` grid's row height, by block index (none when unmeasured: rows keep their own height). */
  rowHeights?: ReadonlyMap<number, number>;
  /** A `fit` grid row's least height, by unit key, when its rows grow to fill the spread. */
  rowMinHeights?: ReadonlyMap<string, number>;
}) {
  const groups: BookUnit<ReactNode>[][] = [];
  for (const id of ids) {
    const unit = units[id];
    if (!unit) continue;
    const last = groups.at(-1);
    if (last && last[0]!.block === unit.block) last.push(unit);
    else groups.push([unit]);
  }
  return (
    <>
      {groups.map((group) => (
        <BlockGroup
          key={group[0]!.key}
          block={blocks[group[0]!.block]!}
          units={group}
          rowHeight={rowHeights?.get(group[0]!.block)}
          rowMinHeights={rowMinHeights}
        />
      ))}
    </>
  );
}

function BlockGroup({
  block,
  units,
  rowHeight,
  rowMinHeights,
}: {
  block: BookBlock<ReactNode>;
  units: readonly BookUnit<ReactNode>[];
  rowHeight?: number;
  rowMinHeights?: ReadonlyMap<string, number>;
}) {
  switch (block.kind) {
    case 'item':
      return <div className="book-block">{block.node}</div>;
    case 'grid':
      return (
        <ul
          className={`book-grid${block.className ? ` ${block.className}` : ''}`}
          aria-label={block.label}
          style={{
            gridTemplateColumns: `repeat(${units[0]?.columns ?? 1}, minmax(0, 1fr))`,
            gridAutoRows: rowHeight === undefined ? undefined : `${rowHeight}px`,
          }}
        >
          {units.flatMap((unit) => {
            // A row grown to fill the spread: each card in it at least this tall.
            const minHeight = rowMinHeights?.get(unit.key);
            return unit.entries.map((entry) => (
              <li key={entry.key} style={minHeight === undefined ? undefined : { minHeight }}>
                {entry.node}
              </li>
            ));
          })}
        </ul>
      );
    case 'table':
      return (
        <table className={block.className} aria-label={block.label}>
          <thead>{block.head}</thead>
          <tbody>
            {units.flatMap((unit) => unit.entries.map((entry) => <Fragment key={entry.key}>{entry.node}</Fragment>))}
          </tbody>
        </table>
      );
  }
}
