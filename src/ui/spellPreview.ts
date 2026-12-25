import { useCallback, useEffect, useRef, useState } from 'react';
import type { BattleEvent, EnemyState } from '../engine';

/*
 * Which spell the enemies' HP bars preview (DESIGN.md §5, Damage preview). Craftable spell cards carry `data-preview`;
 * one listener on the page reads it, so a card that goes away or moves under a still mouse leaves nothing behind.
 */

/** The cards the player is on, by spell id; each null when there's none. */
export interface PreviewSources {
  /** Under the mouse (never a touch or a pen). */
  hovered: string | null;
  /** Tapped on a touch screen, until a tap elsewhere, another tap on it, or an action. */
  tapped: string | null;
  /** Holds the keyboard's focus. */
  focused: string | null;
}

export const NO_SOURCES: PreviewSources = { hovered: null, tapped: null, focused: null };

/** The spell to preview: the first source whose card is still listed, the keyboard's cursor last. */
export function previewedSpell({ hovered, tapped, focused }: PreviewSources, cursor: string | null, listed: readonly string[]): string | null {
  return [hovered, tapped, focused, cursor].find((id) => id !== null && listed.includes(id)) ?? null;
}

/**
 * Enemy `i` as beat `index` shows it, less what this turn's ticks already did, so its bar never counts them twice: on its
 * own tick's beat only the ticks after it are to come (`burned` counts its Burn ticks that landed, for `previewTicks`),
 * and once they're done its Curse is over.
 */
export function stillToTick(enemy: EnemyState, i: number, events: readonly BattleEvent[], index: number): { enemy: EnemyState; burned: number } {
  const ticks = (source: 'poison' | 'burn') => (e: BattleEvent) => e.type === 'damaged' && e.target === 'enemy' && e.enemy === i && e.source === source;
  const isTick = (e: BattleEvent) => ticks('poison')(e) || ticks('burn')(e);
  const played = events.slice(0, index + 1);
  if (!played.some(isTick)) return { enemy, burned: 0 };
  if (!isTick(events[index]!)) return { enemy: { ...enemy, cursed: false }, burned: 0 };
  // An Ignited enemy's Burn stays until its last tick.
  return { enemy: { ...enemy, statuses: { ...enemy.statuses, poison: 0 } }, burned: played.filter(ticks('burn')).length };
}

type Update = (change: (sources: PreviewSources) => PreviewSources) => void;

const elementOf = (target: EventTarget | null) => (target && 'closest' in target ? (target as Element) : null);
const cardOf = (el: Element | null) => el?.closest('[data-preview]')?.getAttribute('data-preview') ?? null;

/**
 * Follows the mouse, taps, and focus on `target` (the document). `lifted` says whether a paint drop is lifted, whose
 * tap on a card places it rather than hiding the card's preview. Returns what stops it. Apart from the hook so it's
 * tested without a page.
 */
export function listenForPreview(target: EventTarget, lifted: () => boolean, update: Update): () => void {
  // A click doesn't say what made it in every browser, so the press before it does.
  let mouse = true;
  const onDown = (e: Event) => {
    mouse = (e as PointerEvent).pointerType === 'mouse';
    if (!mouse) update((s) => ({ ...s, hovered: null }));
  };
  const onOver = (e: Event) => {
    if ((e as PointerEvent).pointerType !== 'mouse') return;
    const hovered = cardOf(elementOf(e.target));
    update((s) => (s.hovered === hovered ? s : { ...s, hovered }));
  };
  /** The mouse left the window. */
  const onOut = (e: Event) => {
    const { pointerType, relatedTarget } = e as PointerEvent;
    if (pointerType === 'mouse' && relatedTarget === null) update((s) => ({ ...s, hovered: null }));
  };
  const onClick = (e: Event) => {
    // Enter or Space on a button clicks it too.
    if ((e as MouseEvent).detail === 0) return;
    const el = elementOf(e.target);
    // Tapping an enemy (to aim at it, or to read its bar) keeps the preview.
    if (el?.closest('.enemy')) return;
    const card = cardOf(el);
    const placing = lifted();
    // A control on the card does its own job, so only the card itself hides its preview again.
    const onControl = el?.closest('button') != null;
    update((s) => {
      if (card === null) return { ...s, tapped: null };
      if (mouse) return s.tapped === card ? s : { ...s, tapped: null };
      return { ...s, tapped: s.tapped === card && !placing && !onControl ? null : card };
    });
  };
  const onFocus = (e: Event) => {
    const el = elementOf(e.target);
    // A click focuses a button too; only the keyboard's focus shows a ring, and a preview.
    const focused = el?.matches(':focus-visible') ? cardOf(el) : null;
    update((s) => (s.focused === focused ? s : { ...s, focused }));
  };
  const onBlur = (e: Event) => {
    if ((e as FocusEvent).relatedTarget === null) update((s) => ({ ...s, focused: null }));
  };
  // Capture, since a card's buttons stop their clicks from going further.
  // Spelled out: Node 24's `removeEventListener`, which the release's tests run on, ignores a plain `true`.
  const capture = { capture: true };
  const listeners = [
    ['pointerdown', onDown],
    ['pointerover', onOver],
    ['pointerout', onOut],
    ['click', onClick],
    ['focusin', onFocus],
    ['focusout', onBlur],
  ] as const;
  for (const [type, listener] of listeners) target.addEventListener(type, listener, capture);
  return () => {
    for (const [type, listener] of listeners) target.removeEventListener(type, listener, capture);
  };
}

/** The cards the player is on, and what forgets the tapped and focused ones (an action was taken). */
export function usePreviewSources(chipLifted: boolean): { sources: PreviewSources; release: () => void } {
  const [sources, setSources] = useState(NO_SOURCES);
  const lifted = useRef(chipLifted);
  useEffect(() => {
    lifted.current = chipLifted;
  });
  useEffect(() => listenForPreview(document, () => lifted.current, setSources), []);
  const release = useCallback(() => setSources((s) => ({ ...s, tapped: null, focused: null })), []);
  return { sources, release };
}
