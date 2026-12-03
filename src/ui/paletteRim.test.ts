import { describe, expect, it } from 'vitest';
import { rimSpots } from './paletteRim';

const ASPECT = 280 / 98;
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot((b.x - a.x) * ASPECT, b.y - a.y);

describe('rimSpots', () => {
  it('gives one place per color, inside the palette box', () => {
    for (const count of [0, 1, 4, 10, 14]) {
      const spots = rimSpots(count);
      expect(spots).toHaveLength(count);
      for (const { x, y } of spots) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(100);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(100);
      }
    }
  });

  it('runs from the top, down the left, to the right', () => {
    const spots = rimSpots(10);
    expect(spots[0]!.y).toBeLessThan(50);
    expect(Math.min(...spots.map((s) => s.x))).toBeLessThan(spots[0]!.x);
    expect(spots[9]!.x).toBeGreaterThan(80);
  });

  it('spaces neighbors evenly along the rim', () => {
    const spots = rimSpots(10);
    const gaps = spots.slice(1).map((s, i) => gap(spots[i]!, s));
    const shortest = Math.min(...gaps);
    const longest = Math.max(...gaps);
    expect(longest / shortest).toBeLessThan(1.1);
  });
});
