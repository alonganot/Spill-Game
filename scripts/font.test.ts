import { readFileSync } from 'node:fs';
import fontverter from 'fontverter';
import { describe, expect, it } from 'vitest';
import { ZH_FONT, missingFrom, zhCharacters } from './font.mjs';

describe('the Simplified Chinese font', () => {
  it('draws every character the zh-Hans catalog uses (run `npm run font:subset` if not)', async () => {
    const sfnt = await fontverter.convert(readFileSync(ZH_FONT), 'sfnt');
    expect(missingFrom(sfnt, zhCharacters())).toEqual([]);
    // A character the catalog never uses is cut, so the check can fail.
    expect(missingFrom(sfnt, ['龘'])).toEqual(['龘']);
  });

  it('stays small', () => {
    expect(readFileSync(ZH_FONT).length).toBeLessThan(300 * 1024);
  });
});
