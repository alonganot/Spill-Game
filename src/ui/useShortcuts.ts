import { useEffect, useRef } from 'react';
import { keyOutcome, type KeyPress, type Shortcut, type ShortcutContext } from './shortcuts';

export interface ShortcutOptions extends Pick<ShortcutContext, 'paused' | 'dialogOpen' | 'locked' | 'only'> {
  run: (shortcut: Shortcut) => void;
  /** The player went back to the mouse or touch. */
  onPointer: () => void;
}

/** The focused element, as far as the keys care (null when it's the page itself). */
export interface Focused {
  matches(selector: string): boolean;
  blur(): void;
}

const FIELDS = 'input, select, textarea, [contenteditable]';
const PRESSABLE = 'button, a[href]';

/**
 * Listens on `target` (the window) for the fight's keys and plays them with the latest options.
 * Returns what stops it. Apart from the hook so it's tested without a page.
 */
export function listenForShortcuts(target: EventTarget, focusedNow: () => Focused | null, latest: () => ShortcutOptions): () => void {
  // Focus counts as moved by the keyboard only when the browser's own Tab moved it: a click, or
  // focus handed back by a closing dialog, doesn't.
  let tabbing = false;
  let byKeyboard = false;
  const onKeyFirst = () => {
    tabbing = false;
  };
  const onFocus = () => {
    byKeyboard = tabbing;
  };
  const onPointer = () => {
    tabbing = false;
    byKeyboard = false;
    latest().onPointer();
  };
  const onKey = (e: Event) => {
    // A layer on top (the Spellbook, the battle log) took it.
    if (e.defaultPrevented) return;
    const press = e as Event & KeyPress;
    const options = latest();
    const focused = focusedNow();
    const outcome = keyOutcome(press, {
      paused: options.paused,
      dialogOpen: options.dialogOpen,
      locked: options.locked,
      typing: focused?.matches(FIELDS) ?? false,
      onButton: byKeyboard && (focused?.matches(PRESSABLE) ?? false),
      only: options.only,
    });
    if (outcome.kind === 'ignore') {
      tabbing = press.key === 'Tab';
      return;
    }
    e.preventDefault();
    if (outcome.kind === 'swallow') return;
    // The keyboard is on the fight now, not on a button focused earlier.
    focused?.blur();
    options.run(outcome.shortcut);
  };
  target.addEventListener('keydown', onKeyFirst, true);
  // Bubble phase, so on the window the layers listening on document go first.
  target.addEventListener('keydown', onKey);
  target.addEventListener('focusin', onFocus);
  target.addEventListener('pointerdown', onPointer, true);
  return () => {
    target.removeEventListener('keydown', onKeyFirst, true);
    target.removeEventListener('keydown', onKey);
    target.removeEventListener('focusin', onFocus);
    target.removeEventListener('pointerdown', onPointer, true);
  };
}

/** Plays the fight's keys (`shortcuts.ts`) while the screen using it is mounted and `enabled` (default on). */
export function useShortcuts(options: ShortcutOptions, enabled = true): void {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });
  useEffect(() => {
    if (!enabled) return;
    const focusedNow = () => {
      const el = document.activeElement;
      return el instanceof HTMLElement && el !== document.body ? el : null;
    };
    return listenForShortcuts(window, focusedNow, () => latest.current);
  }, [enabled]);
}
