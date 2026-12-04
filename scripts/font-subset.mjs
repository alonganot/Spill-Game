// `npm run font:subset`: cut the Chinese pixel font down to the characters the zh-Hans catalog
// uses, so the game ships a few dozen KB instead of the whole font. Run it after changing
// `src/i18n/catalogs/zh-Hans.ts`; `scripts/font.test.ts` fails until you do.
//
// It downloads the pinned Fusion Pixel Font release once (cached in node_modules/.cache) and
// writes src/assets/fonts/fusion-pixel-zh-hans.woff2 and the font's license beside it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';
import fontverter from 'fontverter';
import subsetFont from 'subset-font';
import { ZH_FONT, ZH_RELEASE, missingFrom, zhCharacters } from './font.mjs';

const cacheDir = fileURLToPath(new URL('../node_modules/.cache/fusion-pixel-font/', import.meta.url));
const cached = join(cacheDir, `${ZH_RELEASE.version}.zip`);

if (!existsSync(cached)) {
  console.log(`Downloading Fusion Pixel Font ${ZH_RELEASE.version}…`);
  const response = await fetch(ZH_RELEASE.url);
  if (!response.ok) throw new Error(`Download failed: ${response.status} ${response.statusText}`);
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cached, Buffer.from(await response.arrayBuffer()));
}

const files = unzipSync(readFileSync(cached));
const pick = (pattern) => {
  const name = Object.keys(files).find((n) => pattern.test(n));
  if (!name) throw new Error(`No ${pattern} in the release zip`);
  return Buffer.from(files[name]);
};
const source = pick(ZH_RELEASE.face);

const chars = zhCharacters();
const missing = missingFrom(await fontverter.convert(source, 'sfnt'), chars);
if (missing.length > 0) {
  console.error(`The font has no glyph for: ${missing.join(' ')}. Reword those messages.`);
  process.exit(1);
}

const subset = await subsetFont(source, chars.join(''), { targetFormat: 'woff2' });
mkdirSync(dirname(ZH_FONT), { recursive: true });
writeFileSync(ZH_FONT, subset);
writeFileSync(join(dirname(ZH_FONT), 'fusion-pixel-OFL.txt'), pick(ZH_RELEASE.license));
console.log(`Wrote ${ZH_FONT}: ${chars.length} characters, ${(subset.length / 1024).toFixed(1)} KB.`);
