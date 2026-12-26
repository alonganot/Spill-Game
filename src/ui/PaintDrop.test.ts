import { describe, expect, it } from 'vitest';
import { STAIN_SPRITE } from '../data/sprites';
import { DIRTY_DROP_ROWS, DROP_ROWS, dropPalette, dropRows, livePalette, RAINBOW_DROP_ROWS } from './PaintDrop';
import { COLOR_HEX, DIRTY_RIM, DIRTY_SPECK, RAINBOW_BANDS } from './fx';

describe('Rainbow paint sprite (Milestone 30)', () => {
  it('is the plain drop with every band in its paint, the outline and highlight kept', () => {
    RAINBOW_DROP_ROWS.forEach((row, y) => expect(row.replace(/[1-6]/g, 'c')).toBe(DROP_ROWS[y]!.replaceAll('d', 'c')));
    expect(new Set(RAINBOW_DROP_ROWS.join('').match(/\d/g))).toEqual(new Set(['1', '2', '3', '4', '5', '6']));
    expect(dropRows('rainbow')).toBe(RAINBOW_DROP_ROWS);
  });

  it('has literal colors for the run card, and moving ones on the page', () => {
    RAINBOW_BANDS.forEach((hex, i) => {
      expect(dropPalette('rainbow')[String(i + 1)]).toBe(hex);
      expect(livePalette('rainbow')[String(i + 1)]).toBe(`var(--rainbow-${i + 1}, ${hex})`);
    });
    expect(livePalette('red')).toEqual(dropPalette('red'));
  });
});

describe('Dirty paint sprites (Issue #36)', () => {
  it('is the plain drop with tar specks only where the paint was', () => {
    expect(DIRTY_DROP_ROWS).toHaveLength(DROP_ROWS.length);
    DIRTY_DROP_ROWS.forEach((row, y) => {
      const plain = DROP_ROWS[y]!;
      expect(row).toHaveLength(plain.length);
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== plain[x]) expect([plain[x], row[x]], `row ${y}, col ${x}`).toEqual(['c', 'x']);
      }
    });
    expect(DIRTY_DROP_ROWS.join('')).toContain('x');
    expect(dropRows('dirty')).toBe(DIRTY_DROP_ROWS);
    expect(dropRows('red')).toBe(DROP_ROWS);
  });

  it("draws the drop and the Stain splat in Dirty's token colors", () => {
    expect(dropPalette('dirty')).toMatchObject({ k: DIRTY_RIM, c: COLOR_HEX.dirty, x: DIRTY_SPECK });
    expect(STAIN_SPRITE.palette).toMatchObject({ k: DIRTY_RIM, c: COLOR_HEX.dirty, x: DIRTY_SPECK });
  });
});
