import { useEffect, useLayoutEffect, useState, type ReactNode, type RefObject } from 'react';
import { tId } from '../i18n';
import { enemySprite } from '../data/sprites';
import { TUTORIAL_GUIDE_ID } from '../data/tutorial';
import { PixelSprite } from './PixelSprite';
import { chooseDock, type Dock, type Targets } from './tutorial';
import { useDesktop } from './useMediaQuery';
import { coinText } from './CoinIcon';
import './speech.css';

const GUIDE = enemySprite(TUTORIAL_GUIDE_ID);
/** The guide is the tower's final boss, so it goes by that enemy's name. */
const GUIDE_NAME = () => tId(`enemy.${TUTORIAL_GUIDE_ID}.name`);

/** A box on screen, in viewport pixels. */
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** How long the page has to stop scrolling before the bubble picks its corner again. */
const SCROLL_SETTLE_MS = 150;

/** How far a spotlight hole (and its holo frame) reaches past the element. */
const HOLE_PAD = 6;

/** The result popup. */
const POPUP_SELECTOR = '.overlay';

/** Layers the spotlight steps aside for: the Spellbook, a dialog, the result popup (unless what it frames is in it), or beats still playing. */
const SUSPEND_SELECTOR = '.spellbook, .overlay, .skip-layer';

function boxOf(root: Element, anchor: string): Box | null {
  const node = root.querySelector(`[data-tutorial="${CSS.escape(anchor)}"]`);
  if (!node) return null;
  const r = node.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  return { x: r.left - HOLE_PAD, y: r.top - HOLE_PAD, w: r.width + HOLE_PAD * 2, h: r.height + HOLE_PAD * 2 };
}

const sameBox = (a: Box | null, b: Box | null) =>
  a === b || (a !== null && b !== null && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h);

interface Layout {
  click: Box | null;
  lit: Box[];
  /** Another layer is on top (or beats are playing): no dim for now. */
  suspended: boolean;
  /** What's spotlit is on the result popup: framed only, as the popup dims the screen itself and its button stays in use. */
  onPopup: boolean;
}

const EMPTY_LAYOUT: Layout = { click: null, lit: [], suspended: false, onPopup: false };

function sameLayout(a: Layout, b: Layout): boolean {
  return (
    a.suspended === b.suspended &&
    a.onPopup === b.onPopup &&
    sameBox(a.click, b.click) &&
    a.lit.length === b.lit.length &&
    a.lit.every((box, i) => sameBox(box, b.lit[i]!))
  );
}

/**
 * Where the tutorial's targets are on screen. Only looks inside `root` (the
 * tutorial's own battle), since the hidden run underneath carries the same
 * anchors. Re-measures on any change inside it, on resize, and on scroll.
 */
function useTargetLayout(root: RefObject<HTMLElement | null>, targets: Targets): Layout {
  const [layout, setLayout] = useState<Layout>(EMPTY_LAYOUT);
  const key = JSON.stringify(targets);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    let frame = 0;
    const read = () => {
      const popup = el.querySelector(POPUP_SELECTOR);
      const onPopup = popup !== null && targets.lit.some((a) => boxOf(popup, a) !== null);
      const next: Layout = {
        click: targets.click ? boxOf(el, targets.click) : null,
        lit: targets.lit.flatMap((a) => boxOf(el, a) ?? []),
        suspended: !onPopup && el.querySelector(SUSPEND_SELECTOR) !== null,
        onPopup,
      };
      setLayout((prev) => (sameLayout(prev, next) ? prev : next));
    };
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
    };
    read();
    const mutations = new MutationObserver(measure);
    mutations.observe(el, { subtree: true, childList: true, attributes: true });
    const sizes = new ResizeObserver(measure);
    sizes.observe(el);
    // The result popup animates in, which no observer sees end.
    el.addEventListener('animationend', measure);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      cancelAnimationFrame(frame);
      mutations.disconnect();
      sizes.disconnect();
      el.removeEventListener('animationend', measure);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
    // `key` stands for `targets`.
  }, [root, key]);

  // The thing to click, or on an explain-only step the first thing it explains (the shop scrolls on phones).
  const focus = targets.click ?? targets.lit[0] ?? null;
  useEffect(() => {
    if (!focus) return;
    root.current?.querySelector(`[data-tutorial="${CSS.escape(focus)}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [root, focus]);

  return layout;
}

/** The dim layer's shape: the whole window, minus a hole per box (even-odd fill). */
function holesPath(boxes: readonly Box[]): string {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const outer = `M0 0H${w}V${h}H0Z`;
  return [outer, ...boxes.map((b) => `M${b.x} ${b.y}h${b.w}v${b.h}h${-b.w}Z`)].join(' ');
}

interface TutorialSpotlightProps {
  root: RefObject<HTMLElement | null>;
  targets: Targets;
  /** An explain-only step: what it explains gets the calm holo. Action steps frame the next click (or, with none, each choice). */
  soft: boolean;
  /** A tap or click on the dimmed area. */
  onBlocked: () => void;
}

/**
 * Dims the screen except the target holes. The dim also takes every click and
 * drop outside them (hit-testing follows its clip-path), so only the spotlit
 * elements can be used. The element to click gets the holo frame.
 */
export function TutorialSpotlight({ root, targets, soft, onBlocked }: TutorialSpotlightProps) {
  const layout = useTargetLayout(root, targets);
  const holes = [...(layout.click ? [layout.click] : []), ...layout.lit];
  if (layout.suspended || holes.length === 0) return null;
  // The one thing to click; with no single one, everything lit is a choice (the reward cards) or,
  // on an explain-only step, what's explained (calmer holo).
  const framed = layout.click ? [layout.click] : layout.lit;
  return (
    <>
      {!layout.onPopup && (
        <div
          className="tutorial-dim"
          style={{ clipPath: `path(evenodd, "${holesPath(holes)}")` }}
          // A click, not a press: a swipe to scroll the page (phones) starts on the dim too, and
          // shouldn't earn a retort. Taps still never reach anything under the dim.
          onClick={onBlocked}
          aria-hidden="true"
        />
      )}
      {framed.map((box, i) => (
        <span
          key={i}
          className={`tutorial-holo${!layout.click && soft ? ' tutorial-holo-soft' : ''}`}
          style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
          aria-hidden="true"
        />
      ))}
    </>
  );
}

/**
 * Docks in the corner that covers the least of the elements at `anchors` inside
 * `root`, using the guide's real height (long lines wrap taller). `text` is the
 * line on show, so a new line is placed again.
 */
export function useDock(root: RefObject<HTMLElement | null>, anchors: readonly string[], text: string): Dock {
  const [dock, setDock] = useState<Dock>({ vertical: 'bottom', horizontal: 'right' });
  const key = `${anchors.join('|')}\n${text}`;
  useLayoutEffect(() => {
    const place = () => {
      const boxes = anchors.flatMap((a) => {
        const node = root.current?.querySelector(`[data-tutorial="${CSS.escape(a)}"]`);
        if (!node) return [];
        const r = node.getBoundingClientRect();
        return [{ x: r.left, y: r.top, w: r.width, h: r.height }];
      });
      if (boxes.length === 0) return;
      const guide = document.querySelector('.tutorial-guide:not(.tutorial-guide-finale)')?.getBoundingClientRect();
      const next = chooseDock(boxes, window.innerWidth, window.innerHeight, guide?.height);
      setDock((prev) => (prev.vertical === next.vertical && prev.horizontal === next.horizontal ? prev : next));
    };
    place();
    // Also once the page settles after scrolling: bringing a target into view (phones) moves it under
    // where the bubble was placed. Only the page's own scroll counts (not the battle log scrolling
    // inside), and only after it stops, so the bubble doesn't flip under a moving finger.
    let settle = 0;
    const onScroll = () => {
      clearTimeout(settle);
      settle = window.setTimeout(place, SCROLL_SETTLE_MS);
    };
    window.addEventListener('resize', place);
    window.addEventListener('scroll', onScroll);
    return () => {
      clearTimeout(settle);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', onScroll);
    };
    // `key` stands for `anchors` and `text`.
  }, [root, key]);
  return dock;
}

interface TutorialGuideProps {
  line: string;
  /** The guide's retort to an off-script move; it shakes the bubble once per new `nudgeKey`. */
  nudge: string | null;
  nudgeKey: number;
  dock: Dock;
  /** Centered over everything, for the closing words. */
  finale?: boolean;
  /** Smaller bubble during free play. */
  compact?: boolean;
  /** "Step 3 / 8". */
  progress?: string;
  children?: ReactNode;
}

/** The Erasure, the tower's final boss, talking from a pixel speech bubble. */
export function TutorialGuide({ line, nudge, nudgeKey, dock, finale = false, compact = false, progress, children }: TutorialGuideProps) {
  const desktop = useDesktop();
  // Free play has nothing to point at; the guide waits in the arena's empty middle, out of the fight's way.
  const place = finale
    ? 'tutorial-guide-finale'
    : compact
      ? 'tutorial-guide-free'
      : `tutorial-guide-${dock.vertical} tutorial-guide-${dock.horizontal}`;
  return (
    <aside className={`tutorial-guide ${place}${compact ? ' tutorial-guide-compact' : ''}`} aria-label={GUIDE_NAME()}>
      {GUIDE && (
        <div className="tutorial-guide-sprite bob" aria-hidden="true">
          <PixelSprite sprite={GUIDE} frame="idle" size={desktop && !compact ? 88 : 48} label="" />
        </div>
      )}
      <div key={nudge ? nudgeKey : 'line'} className={`speech-bubble tutorial-bubble${nudge ? ' tutorial-bubble-nudge' : ''}`}>
        <p className="speech-speaker tutorial-speaker">
          {GUIDE_NAME()}{progress && <span className="tutorial-progress muted">{progress}</span>}
        </p>
        <p className="speech-line tutorial-line" aria-live="polite">
          {coinText(nudge ?? line)}
        </p>
        {children && <div className="tutorial-actions">{children}</div>}
      </div>
    </aside>
  );
}
