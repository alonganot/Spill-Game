import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ART, decodePng, encodePng, floorStone, nebula, nebulaCrucible, stars, starsCrucible } from './art.mjs';

type Image = ReturnType<typeof nebula>;

const STAR_LAYERS = ['stars.png', 'stars-crucible.png'];

/**
 * How much the picture changes across the line left of column `x`, wrapping around the sides: the average
 * color difference between the 4×4 blocks on either side of it, so the 4×4 dithering doesn't count.
 */
function change({ width, height, pixels }: Image, x: number): number {
  const block = (left: number, top: number, channel: number) => {
    let sum = 0;
    for (let dy = 0; dy < 4; dy++) {
      for (let dx = 0; dx < 4; dx++) sum += pixels[((top + dy) * width + ((left + dx + width) % width)) * 4 + channel]!;
    }
    return sum / 16;
  };
  let total = 0;
  for (let top = 0; top < height; top += 4) {
    for (const channel of [0, 1, 2]) total += Math.abs(block(x - 4, top, channel) - block(x, top, channel));
  }
  return total / (height / 4);
}

describe('generated art', () => {
  it('draws the same pixels every time', () => {
    expect(nebula().pixels).toEqual(nebula().pixels);
    expect(floorStone().pixels).toEqual(floorStone().pixels);
  });

  it('round-trips through the PNG codec', () => {
    const img = floorStone();
    expect(decodePng(encodePng(img))).toEqual(img);
  });

  it('fills every pixel (no transparent holes), except in the star layers', () => {
    for (const [name, draw] of Object.entries(ART)) {
      if (STAR_LAYERS.includes(name)) continue;
      const { pixels } = draw();
      // One check per image: one per pixel is slow enough to time out on a busy machine.
      const holes = pixels.filter((value, i) => i % 4 === 3 && value !== 255).length;
      expect(holes, name).toBe(0);
    }
  });

  // The skies drift sideways in a loop, so their right edge must run on into their left one.
  it.each([
    ['nebula', nebula],
    ['nebulaCrucible', nebulaCrucible],
  ])('%s joins its left and right edges with no seam', (_name, draw) => {
    const img = draw();
    // The dithering repeats every 4 pixels, so it only carries on across the edge if the width does too.
    expect(img.width % 4).toBe(0);
    const inside: number[] = [];
    for (let x = 4; x < img.width; x += 4) inside.push(change(img, x));
    const average = inside.reduce((sum, value) => sum + value, 0) / inside.length;
    // A seam stands out several times over the average (the old skies, which had one, were at 6 to 8 times).
    expect(change(img, 0)).toBeLessThan(average * 1.5);
  });

  it('draws the star layers at the size of their sky, on a clear background', () => {
    for (const [layer, sky] of [
      [stars(), nebula()],
      [starsCrucible(), nebulaCrucible()],
    ] as const) {
      expect([layer.width, layer.height]).toEqual([sky.width, sky.height]);
      const drawn = layer.pixels.filter((value, i) => i % 4 === 3 && value > 0).length;
      expect(drawn).toBeGreaterThan(100);
      expect(drawn).toBeLessThan(300);
    }
  });

  // Compares pixels, not bytes, so a different zlib build can't fail it.
  it.each(Object.entries(ART))('the committed %s matches the generator (run `npm run art`)', (name, draw) => {
    const file = readFileSync(fileURLToPath(new URL(`../src/assets/ui/${name}`, import.meta.url)));
    expect(decodePng(file)).toEqual(draw());
  });
});
