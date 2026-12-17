import { describe, expect, it } from 'vitest';
import type { Shortcut } from './shortcuts';
import { listenForShortcuts, type Focused } from './useShortcuts';

/** A page with one focused thing at a time, and what the keys did on it. */
function page() {
  const target = new EventTarget();
  const played: Shortcut[] = [];
  let focused: Focused | null = null;
  let pointers = 0;
  const options = { paused: false, dialogOpen: false, locked: false, run: (s: Shortcut) => played.push(s), onPointer: () => pointers++ };
  const stop = listenForShortcuts(target, () => focused, () => options);
  return {
    played,
    options,
    stop,
    pointers: () => pointers,
    focused: () => focused,
    focus(tag: 'button' | 'input') {
      focused = {
        matches: (selector: string) => selector.split(', ').includes(tag),
        blur: () => {
          focused = null;
        },
      };
      target.dispatchEvent(new Event('focusin'));
    },
    /** Presses a key; false when the browser wouldn't use it. */
    press(key: string, change: object = {}) {
      const event = Object.assign(new Event('keydown', { cancelable: true }), { key, code: '', ...change });
      return target.dispatchEvent(event);
    },
    click: () => target.dispatchEvent(new Event('pointerdown')),
  };
}

describe('listenForShortcuts', () => {
  it('plays a key and keeps it from the browser', () => {
    const p = page();
    expect(p.press(' ')).toBe(false);
    expect(p.played).toEqual(['endTurn']);
  });

  it('never presses a clicked button again: the key plays, and the button loses focus', () => {
    const p = page();
    p.click();
    p.focus('button');
    expect(p.press(' ')).toBe(false);
    expect(p.press('Enter')).toBe(false);
    expect(p.played).toEqual(['endTurn', 'spell']);
    expect(p.focused()).toBeNull();
    expect(p.pointers()).toBe(1);
  });

  it('leaves Space and Enter to a button reached with Shift+Tab, until an arrow key is used', () => {
    const p = page();
    expect(p.press('Tab', { shiftKey: true })).toBe(true);
    p.focus('button');
    expect(p.press('Enter')).toBe(true);
    expect(p.press(' ')).toBe(true);
    expect(p.played).toEqual([]);
    p.press('ArrowDown');
    expect(p.press('Enter')).toBe(false);
    expect(p.played).toEqual(['spellNext', 'spell']);
  });

  it('does not count focus handed back by a closing dialog as reached by keyboard', () => {
    const p = page();
    p.press('Tab', { shiftKey: true });
    p.options.dialogOpen = true;
    p.press('Escape');
    p.options.dialogOpen = false;
    p.focus('button');
    expect(p.press(' ')).toBe(false);
    expect(p.played).toEqual(['endTurn']);
  });

  it('leaves keys to a field', () => {
    const p = page();
    p.focus('input');
    expect(p.press(' ')).toBe(true);
    expect(p.played).toEqual([]);
  });

  it('leaves a key alone once a layer on top took it', () => {
    const target = new EventTarget();
    const played: Shortcut[] = [];
    target.addEventListener('keydown', (e) => e.preventDefault());
    const options = { paused: false, dialogOpen: false, locked: false, run: (s: Shortcut) => played.push(s), onPointer: () => {} };
    listenForShortcuts(target, () => null, () => options);
    target.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key: 'Tab', code: '' }));
    expect(played).toEqual([]);
  });

  it('listens only for the shortcuts asked for, and reads an open dialog at each press', () => {
    const target = new EventTarget();
    const played: Shortcut[] = [];
    let dialog = true;
    const options = {
      paused: false,
      get dialogOpen() {
        return dialog;
      },
      locked: false,
      only: new Set<Shortcut>(['spell']),
      run: (s: Shortcut) => played.push(s),
      onPointer: () => {},
    };
    listenForShortcuts(target, () => null, () => options);
    const press = (key: string) => target.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key, code: '' }));
    expect(press('Enter')).toBe(true);
    dialog = false;
    expect(press('Tab')).toBe(true);
    expect(press('Enter')).toBe(false);
    expect(played).toEqual(['spell']);
  });

  it('uses the latest options, and stops when told', () => {
    const p = page();
    p.options.locked = true;
    expect(p.press(' ')).toBe(false);
    expect(p.played).toEqual([]);
    p.options.locked = false;
    p.stop();
    expect(p.press(' ')).toBe(true);
    expect(p.played).toEqual([]);
  });
});
