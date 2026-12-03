import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ART, decodePng, encodePng, floorStone, nebula } from './art.mjs';

describe('generated art', () => {
  it('draws the same pixels every time', () => {
    expect(nebula().pixels).toEqual(nebula().pixels);
    expect(floorStone().pixels).toEqual(floorStone().pixels);
  });

  it('round-trips through the PNG codec', () => {
    const img = floorStone();
    expect(decodePng(encodePng(img))).toEqual(img);
  });

  it('fills every pixel (no transparent holes)', () => {
    for (const draw of Object.values(ART)) {
      const { pixels } = draw();
      for (let i = 3; i < pixels.length; i += 4) expect(pixels[i]).toBe(255);
    }
  });

  // Compares pixels, not bytes, so a different zlib build can't fail it.
  it.each(Object.entries(ART))('the committed %s matches the generator (run `npm run art`)', (name, draw) => {
    const file = readFileSync(fileURLToPath(new URL(`../src/assets/ui/${name}`, import.meta.url)));
    expect(decodePng(file)).toEqual(draw());
  });
});
