// Shared by `npm run font:subset` (font-subset.mjs) and its coverage test (font.test.ts).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

/** The subset font the game ships for Simplified Chinese (see global.css). */
export const ZH_FONT = root('src/assets/fonts/fusion-pixel-zh-hans.woff2');

/** The pinned Fusion Pixel Font release (SIL OFL 1.1): its 12px proportional faces as WOFF2. */
export const ZH_RELEASE = {
  version: '2026.11.10',
  url: 'https://github.com/TakWolf/fusion-pixel-font/releases/download/2026.11.10/fusion-pixel-font-12px-proportional-ttf.woff2-v2026.11.10.zip',
  face: /zh_hans\.ttf\.woff2$/,
  license: /OFL\.txt$/,
};

/**
 * The characters Chinese adds to the game: everything in the zh-Hans catalog and the language
 * names, except ASCII (Pixelify Sans and the digit face draw those) and the symbols English
 * already shows (✦ ⚗ × …), which render from the fonts that draw them today.
 */
export function zhCharacters() {
  const zh = readFileSync(root('src/i18n/catalogs/zh-Hans.ts'), 'utf8') + readFileSync(root('src/i18n/locales.ts'), 'utf8');
  const en = new Set(readFileSync(root('src/i18n/catalogs/en.ts'), 'utf8'));
  const chars = new Set();
  for (const ch of zh) if (ch.codePointAt(0) > 0x7f && !en.has(ch)) chars.add(ch);
  return [...chars].sort();
}

/** The code points an sfnt (TrueType/OpenType) font maps, read from its `cmap` table (formats 4 and 12). */
export function cmapCodePoints(sfnt) {
  const view = new DataView(sfnt.buffer, sfnt.byteOffset, sfnt.byteLength);
  const tables = view.getUint16(4);
  let cmap = -1;
  for (let i = 0; i < tables; i++) {
    const rec = 12 + i * 16;
    if (String.fromCharCode(...sfnt.subarray(rec, rec + 4)) === 'cmap') cmap = view.getUint32(rec + 8);
  }
  if (cmap < 0) throw new Error('font has no cmap table');
  const points = new Set();
  const subtables = view.getUint16(cmap + 2);
  for (let i = 0; i < subtables; i++) {
    const offset = cmap + view.getUint32(cmap + 4 + i * 8 + 4);
    const format = view.getUint16(offset);
    if (format === 4) {
      const segs = view.getUint16(offset + 6) / 2;
      const ends = offset + 14;
      const starts = ends + segs * 2 + 2;
      const deltas = starts + segs * 2;
      const ranges = deltas + segs * 2;
      for (let s = 0; s < segs; s++) {
        const end = view.getUint16(ends + s * 2);
        const start = view.getUint16(starts + s * 2);
        const delta = view.getUint16(deltas + s * 2);
        const rangeAt = ranges + s * 2;
        const range = view.getUint16(rangeAt);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          const glyph = range === 0 ? (c + delta) & 0xffff : view.getUint16(rangeAt + range + (c - start) * 2);
          if (glyph !== 0) points.add(c);
        }
      }
    } else if (format === 12) {
      const groups = view.getUint32(offset + 12);
      for (let g = 0; g < groups; g++) {
        const at = offset + 16 + g * 12;
        for (let c = view.getUint32(at); c <= view.getUint32(at + 4); c++) points.add(c);
      }
    }
  }
  return points;
}

/** The characters in `chars` that the font does not draw. */
export function missingFrom(sfnt, chars) {
  const points = cmapCodePoints(sfnt);
  return chars.filter((ch) => !points.has(ch.codePointAt(0)));
}
