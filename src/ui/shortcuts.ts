/**
 * The fight's keys (DESIGN.md §6.7), as pure rules: which key does what, and when it does nothing.
 * `useShortcuts.ts` listens for them and `BattleScreen` plays them. Kept to plain keys, so Steam
 * Input can map a controller to them.
 */

import type { BattleAction } from '../engine';

export type Shortcut = 'spellPrev' | 'spellNext' | 'targetPrev' | 'targetNext' | 'spell' | 'endTurn' | 'book' | 'armPet' | 'freeReroll';

/** What a shortcut is about to do in the fight, for the tutorial to judge before anything moves or is staged. */
export interface ShortcutMove {
  shortcut: Shortcut;
  /** Enter: the spell under the cursor; null while the cursor is hidden (the press only shows it). */
  spell: string | null;
  /** The battle action it plays or works toward (loading the bowl counts as its mix); null when it has none. */
  action: BattleAction | null;
}

/** The parts of a `KeyboardEvent` the rules read. */
export interface KeyPress {
  key: string;
  code: string;
  shiftKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  metaKey: boolean;
  repeat: boolean;
}

export interface ShortcutContext {
  /** Settings or the menu is on top of the fight. */
  paused: boolean;
  /** The Spellbook or the result popup is open: it has the keyboard to itself. */
  dialogOpen: boolean;
  /** Beats are playing (or the fight is over), so no move is accepted. */
  locked: boolean;
  /** Focus is in a field that takes keys of its own (an input or a select). */
  typing: boolean;
  /** Focus is on a button the player moved to with the keyboard, not one they clicked. */
  onButton: boolean;
  /** The only shortcuts listened for, outside a fight; the browser keeps the other keys. Default all. */
  only?: ReadonlySet<Shortcut>;
}

/**
 * What to do with a key press: `ignore` leaves it to the browser, `swallow` stops the browser from
 * using it too (so a held Space can't press the last clicked button), and `run` plays a shortcut.
 */
export type KeyOutcome = { kind: 'ignore' } | { kind: 'swallow' } | { kind: 'run'; shortcut: Shortcut };

const IGNORE: KeyOutcome = { kind: 'ignore' };
const SWALLOW: KeyOutcome = { kind: 'swallow' };

const KEYS: ReadonlyMap<string, Shortcut> = new Map([
  ['ArrowUp', 'spellPrev'],
  ['ArrowDown', 'spellNext'],
  ['ArrowLeft', 'targetPrev'],
  ['ArrowRight', 'targetNext'],
  ['Enter', 'spell'],
  [' ', 'endTurn'],
  ['Tab', 'book'],
  ['p', 'armPet'],
  ['r', 'freeReroll'],
]);

/** The shortcut on a key. Letters go by the letter typed, or by the key's place on layouts without it (Russian). */
function shortcutOn({ key, code }: KeyPress): Shortcut | undefined {
  const named = KEYS.get(key);
  if (named) return named;
  const letter = /^[a-z]$/i.test(key) ? key : code.startsWith('Key') ? code.slice('Key'.length) : '';
  return KEYS.get(letter.toLowerCase());
}

export function keyOutcome(press: KeyPress, context: ShortcutContext): KeyOutcome {
  const shortcut = shortcutOn(press);
  // Shift+Tab moves focus back and opens the Steam overlay, so nothing with Shift is ever bound.
  if (!shortcut || press.shiftKey || press.ctrlKey || press.altKey || press.metaKey) return IGNORE;
  if (context.paused || context.typing || (context.only && !context.only.has(shortcut))) return IGNORE;
  const presses = shortcut === 'spell' || shortcut === 'endTurn';
  // A key still held from the last move never presses a button, the result popup's included.
  if (press.repeat && presses) return SWALLOW;
  if (context.dialogOpen) return IGNORE;
  if (presses && context.onButton) return IGNORE;
  if (press.repeat || context.locked) return SWALLOW;
  return { kind: 'run', shortcut };
}

/** The spell the keyboard is on: its id, and its place in the list for when it leaves. */
export interface SpellCursor {
  id: string;
  index: number;
}

/**
 * Where the cursor is in the spells now shown. It follows its spell (a mix moves the card up the
 * list); once that spell is gone, it takes the card in its place. Null with no spells.
 */
export function resolveCursor(cursor: SpellCursor | null, ids: readonly string[]): SpellCursor | null {
  if (!cursor || ids.length === 0) return null;
  const at = ids.indexOf(cursor.id);
  const index = at >= 0 ? at : Math.min(cursor.index, ids.length - 1);
  return { id: ids[index]!, index };
}

/** The cursor one card on (1) or back (-1), wrapping around. A hidden cursor first shows on the first card. */
export function stepCursor(cursor: SpellCursor | null, ids: readonly string[], step: 1 | -1): SpellCursor | null {
  if (ids.length === 0) return null;
  const now = resolveCursor(cursor, ids);
  const index = now ? (now.index + step + ids.length) % ids.length : 0;
  return { id: ids[index]!, index };
}

/** The next enemy that can be aimed at in a direction, wrapping around; the same one when there's no other. */
export function stepTarget(target: number, canAim: readonly boolean[], step: 1 | -1): number {
  const n = canAim.length;
  for (let i = 1; i < n; i++) {
    const next = (target + step * i + n * i) % n;
    if (canAim[next]) return next;
  }
  return target;
}

/**
 * On the map (DESIGN.md §7, Map): ← and → move between the stops you can go to (Enter or Space presses
 * the focused one, as any button). Null for any other key, or with a modifier held.
 */
export function mapKeyStep(press: Pick<KeyPress, 'key' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>): 1 | -1 | null {
  if (press.shiftKey || press.ctrlKey || press.altKey || press.metaKey) return null;
  if (press.key === 'ArrowLeft') return -1;
  if (press.key === 'ArrowRight') return 1;
  return null;
}

/**
 * At a Mystery Event (DESIGN.md §7, Event): ← → (or ↑ ↓) move between the choices you can take (Enter or Space
 * takes the focused one, as any button). Null for any other key, or with a modifier held.
 */
export function choiceKeyStep(press: Pick<KeyPress, 'key' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>): 1 | -1 | null {
  if (press.key === 'ArrowUp') return mapKeyStep({ ...press, key: 'ArrowLeft' });
  if (press.key === 'ArrowDown') return mapKeyStep({ ...press, key: 'ArrowRight' });
  return mapKeyStep(press);
}

/** A button's `onKeyDown`: an Enter still held from the last screen (or the card it replaced) doesn't press it. */
export function ignoreHeldKey(e: { repeat: boolean; preventDefault: () => void }): void {
  if (e.repeat) e.preventDefault();
}
