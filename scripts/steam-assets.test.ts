import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ART_DIR, CAPSULES, SCREENSHOT_DIR, SCREENSHOT_SIZE } from '../src/storeArt/capsules';

/** A PNG's IHDR holds its width and height at bytes 16 and 20. */
function pngSize(file: string) {
  const png = readFileSync(file);
  expect(png.subarray(1, 4).toString('ascii'), `${file} is a PNG`).toBe('PNG');
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}

describe('Steam store images (docs/steam/)', () => {
  it.each(CAPSULES)('$steamName is $width×$height', ({ id, width, height }) => {
    expect(pngSize(join(ART_DIR, `${id}.png`))).toEqual({ width, height });
  });

  it('has at least five screenshots, each 1920×1080', () => {
    const shots = readdirSync(SCREENSHOT_DIR).filter((f) => f.endsWith('.png'));
    expect(shots.length).toBeGreaterThanOrEqual(5);
    for (const shot of shots) expect(pngSize(join(SCREENSHOT_DIR, shot)), shot).toEqual(SCREENSHOT_SIZE);
  });
});

describe('Steam store text (docs/steam/store-page.md)', () => {
  // Normalized: a Windows checkout (the release job) has CRLF line endings.
  const page = readFileSync('docs/steam/store-page.md', 'utf8').replace(/\r\n/g, '\n');
  // Each language section: "## <language>", then "### Short description" and one paragraph.
  const shorts = [...page.matchAll(/^## (.+)\n+### Short description\n+(.+)\n/gm)].map(([, language, text]) => ({
    language: language!,
    text: text!.trim(),
  }));

  it('has a short description in all five languages', () => {
    expect(shorts.map((s) => s.language.replace(' (draft)', ''))).toEqual([
      'English',
      'Español',
      'Português (Brasil)',
      'Русский',
      '简体中文',
    ]);
  });

  it.each(shorts)('the $language short description fits Steam’s 300 characters', ({ text }) => {
    expect(text.length).toBeGreaterThan(50);
    expect([...text].length).toBeLessThanOrEqual(300);
  });
});
