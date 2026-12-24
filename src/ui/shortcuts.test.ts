import { describe, expect, it } from 'vitest';
import { keyOutcome, mapKeyStep, choiceKeyStep, resolveCursor, stepCursor, stepTarget, type KeyPress, type ShortcutContext } from './shortcuts';

const press = (key: string, change: Partial<KeyPress> = {}): KeyPress => ({
  key,
  code: '',
  shiftKey: false,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  repeat: false,
  ...change,
});
const FREE: ShortcutContext = { paused: false, dialogOpen: false, locked: false, typing: false, onButton: false };
const outcome = (key: string, context: Partial<ShortcutContext> = {}, change: Partial<KeyPress> = {}) => {
  const result = keyOutcome(press(key, change), { ...FREE, ...context });
  return result.kind === 'run' ? result.shortcut : result.kind;
};
const ALL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Tab', 'p', 'r'];

describe('keyOutcome', () => {
  it('maps each key to its move', () => {
    expect(ALL.map((key) => outcome(key))).toEqual([
      'spellPrev', 'spellNext', 'targetPrev', 'targetNext', 'spell', 'endTurn', 'book', 'armPet', 'freeReroll',
    ]);
  });

  it('leaves other keys alone', () => {
    for (const key of ['1', 'a', 'Escape', 'F11', 'constructor']) expect(outcome(key)).toBe('ignore');
  });

  it('finds P with Caps Lock on, and by its place on a keyboard without the letter', () => {
    expect(outcome('P')).toBe('armPet');
    expect(outcome('з', {}, { code: 'KeyP' })).toBe('armPet');
    // Dvorak: the key in P's place types L.
    expect(outcome('l', {}, { code: 'KeyP' })).toBe('ignore');
  });

  it('never binds Shift (Shift+Tab) or a Ctrl, Alt, or Meta combination', () => {
    for (const key of ALL)
      for (const mod of ['shiftKey', 'ctrlKey', 'altKey', 'metaKey']) expect(outcome(key, {}, { [mod]: true })).toBe('ignore');
  });

  it('leaves every key to the browser while paused, with a dialog open, or in a field', () => {
    for (const key of ALL)
      for (const at of ['paused', 'dialogOpen', 'typing']) expect(outcome(key, { [at]: true })).toBe('ignore');
  });

  it('swallows keys while beats play, and held keys', () => {
    for (const key of ALL) {
      expect(outcome(key, { locked: true })).toBe('swallow');
      expect(outcome(key, {}, { repeat: true })).toBe('swallow');
    }
  });

  it('lets Space and Enter press a button reached by keyboard, and only those two', () => {
    expect(outcome(' ', { onButton: true })).toBe('ignore');
    expect(outcome('Enter', { onButton: true, locked: true })).toBe('ignore');
    expect(outcome('ArrowDown', { onButton: true })).toBe('spellNext');
  });

  it('never lets a held Space or Enter press a button, the result popup included', () => {
    for (const key of [' ', 'Enter']) {
      expect(outcome(key, { onButton: true }, { repeat: true })).toBe('swallow');
      expect(outcome(key, { dialogOpen: true }, { repeat: true })).toBe('swallow');
    }
  });
});

describe('the spell cursor', () => {
  it('shows on the first card, then steps and wraps', () => {
    const ids = ['a', 'b', 'c'];
    expect(stepCursor(null, ids, 1)).toEqual({ id: 'a', index: 0 });
    expect(stepCursor(null, ids, -1)).toEqual({ id: 'a', index: 0 });
    expect(stepCursor({ id: 'a', index: 0 }, ids, 1)).toEqual({ id: 'b', index: 1 });
    expect(stepCursor({ id: 'a', index: 0 }, ids, -1)).toEqual({ id: 'c', index: 2 });
    expect(stepCursor({ id: 'c', index: 2 }, ids, 1)).toEqual({ id: 'a', index: 0 });
    expect(stepCursor(null, [], 1)).toBeNull();
  });

  it('follows its spell when a mix moves the card', () => {
    expect(resolveCursor({ id: 'c', index: 2 }, ['c', 'a', 'b'])).toEqual({ id: 'c', index: 0 });
  });

  it('takes the card in its place once its spell is gone', () => {
    expect(resolveCursor({ id: 'b', index: 1 }, ['a', 'c'])).toEqual({ id: 'c', index: 1 });
    expect(resolveCursor({ id: 'c', index: 2 }, ['a'])).toEqual({ id: 'a', index: 0 });
    expect(resolveCursor({ id: 'c', index: 2 }, [])).toBeNull();
    expect(resolveCursor(null, ['a'])).toBeNull();
  });
});

describe('stepTarget', () => {
  it('skips enemies that cannot be aimed at, and wraps', () => {
    expect(stepTarget(0, [true, false, true], 1)).toBe(2);
    expect(stepTarget(0, [true, true, true], -1)).toBe(2);
    expect(stepTarget(2, [true, true, true], 1)).toBe(0);
  });

  it('stays put with no other enemy', () => {
    expect(stepTarget(1, [false, true, false], 1)).toBe(1);
    expect(stepTarget(0, [true], -1)).toBe(0);
  });
});

describe('only some shortcuts', () => {
  it('leaves the other keys to the browser (the tutorial, outside its fight)', () => {
    const only = new Set(['spell', 'endTurn'] as const);
    expect(outcome('Enter', { only })).toBe('spell');
    expect(outcome(' ', { only })).toBe('endTurn');
    for (const key of ['Tab', 'ArrowDown', 'ArrowLeft', 'p']) {
      expect(outcome(key, { only })).toBe('ignore');
      expect(outcome(key, { only }, { repeat: true })).toBe('ignore');
    }
  });
});

describe('map keys', () => {
  const press = (key: string, mods: Partial<{ shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {}) =>
    mapKeyStep({ key, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, ...mods });

  it('moves between the stops with ← and →', () => {
    expect(press('ArrowLeft')).toBe(-1);
    expect(press('ArrowRight')).toBe(1);
  });

  it('leaves every other key, and any key with a modifier, alone', () => {
    for (const key of ['ArrowUp', 'ArrowDown', 'Enter', ' ', 'Tab']) expect(press(key)).toBeNull();
    expect(press('ArrowLeft', { shiftKey: true })).toBeNull();
    expect(press('ArrowRight', { altKey: true })).toBeNull();
  });
});

describe('event choice keys', () => {
  const press = (key: string, mods: Partial<{ shiftKey: boolean; ctrlKey: boolean; altKey: boolean; metaKey: boolean }> = {}) =>
    choiceKeyStep({ key, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, ...mods });

  it('moves between the choices with the arrows', () => {
    expect(press('ArrowLeft')).toBe(-1);
    expect(press('ArrowUp')).toBe(-1);
    expect(press('ArrowRight')).toBe(1);
    expect(press('ArrowDown')).toBe(1);
  });

  it('leaves every other key, and any arrow with a modifier, alone', () => {
    for (const key of ['Enter', ' ', 'Tab', 'a']) expect(press(key)).toBeNull();
    expect(press('ArrowUp', { shiftKey: true })).toBeNull();
    expect(press('ArrowDown', { ctrlKey: true })).toBeNull();
  });
});
