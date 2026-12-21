import { describe, expect, it } from 'vitest';
import { FINISH_ORDER, FINISHES } from '../data/cosmetics';
import type { Color } from '../engine';
import { applyFinish, finishStyle } from './dieFinish';
import { COLOR_HEX } from './fx';
import { dropPalette } from './PaintDrop';
import { DIE_ROWS } from './PixelDie';

/** WCAG relative luminance of a `#rrggbb` color. */
function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

/** How well a paint's drop stands out on a die face: its paint, or its rim for the dark paints (Black, Navy, Dirty). */
function readability(color: Color, face: string): number {
  const { c, k } = dropPalette(color);
  return Math.max(contrast(c, face), contrast(k, face));
}

const PAINTS = Object.keys(COLOR_HEX) as Color[];
/** Arena 1's die face (DESIGN.md §6.1), what every paint was drawn to read on. */
const ARENA_1_FACE = '#1c2440';
/** Crimson on Arena 1's die (2.3:1) is the lowest any paint reads today; a finish may not go under it by more than a hair. */
const FLOOR = 2.2;

describe('dice finishes', () => {
  it('keep every paint readable on the face and its shade', () => {
    expect(Math.min(...PAINTS.map((p) => readability(p, ARENA_1_FACE)))).toBeGreaterThanOrEqual(FLOOR);
    for (const id of FINISH_ORDER) {
      const { tokens } = FINISHES[id];
      if (!tokens) continue;
      for (const paint of PAINTS) {
        expect(readability(paint, tokens.face), `${paint} on ${id}`).toBeGreaterThanOrEqual(FLOOR);
      }
      // The die stays a dark die: its edge stands out from its face, its shade is darker still.
      expect(contrast(tokens.edge, tokens.face), `${id} edge`).toBeGreaterThanOrEqual(3);
      expect(luminance(tokens.shade)).toBeLessThan(luminance(tokens.face));
    }
  });

  it('keep their texture pixels off the paint drop', () => {
    // The glint (`l`) and grain (`w`) never touch the drop, so the paint always reads against the plain face.
    const drop = new Set(['k', 'c', 'h', 'd', 'x']);
    DIE_ROWS.forEach((row, y) => {
      [...row].forEach((px, x) => {
        if (px !== 'l' && px !== 'w') return;
        const around = [DIE_ROWS[y - 1]?.[x], DIE_ROWS[y + 1]?.[x], row[x - 1], row[x + 1]];
        expect(around.some((n) => n !== undefined && drop.has(n)), `${px} at ${x},${y}`).toBe(false);
      });
    });
  });

  it('style the Vault preview, the default naming the Arena look', () => {
    expect(finishStyle('wood')).toEqual({
      '--die-edge': '#a8743f',
      '--die-face': '#33200f',
      '--die-shade': '#22140a',
      '--die-glint': '#d8a468',
      '--die-grain': '#4c3019',
    });
    expect(finishStyle('arcane')).toEqual({
      '--die-edge': 'var(--arena-die-edge)',
      '--die-face': 'var(--arena-die-face)',
      '--die-shade': 'var(--arena-die-shade)',
      '--die-glint': 'var(--arena-die-edge)',
      '--die-grain': 'var(--arena-die-face)',
    });
  });

  it('go on <body> when worn and come off for the default', () => {
    const props = new Map<string, string>();
    const body = {
      style: { setProperty: (k: string, v: string) => props.set(k, v), removeProperty: (k: string) => props.delete(k) },
    } as unknown as HTMLElement;
    applyFinish('gold', body);
    expect(Object.fromEntries(props)).toEqual({
      '--die-edge': '#e2b84a',
      '--die-face': '#33250a',
      '--die-shade': '#211804',
      '--die-glint': '#fff1a8',
      '--die-grain': '#4a3712',
    });
    applyFinish('arcane', body);
    expect(props.size).toBe(0);
  });
});
