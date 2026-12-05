import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** Where every player-facing coin could come from: screens, styles, and the text catalogs. */
const DIRS = ['src/ui', 'src/i18n/catalogs'];

function sources(dir: string): string[] {
  return readdirSync(join(ROOT, dir), { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && /\.(ts|tsx|css)$/.test(e.name) && !e.name.endsWith('.test.ts'))
    .map((e) => join(e.parentPath, e.name));
}

/** Code with its comments removed, so a comment may still name the emoji. */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
}

describe('coin glyph', () => {
  it('no screen, style, or catalog uses the 🪙 emoji (missing from some Windows fonts); CoinIcon draws the coin', () => {
    const files = DIRS.flatMap(sources);
    expect(files.length).toBeGreaterThan(10);
    const offenders = files.filter((file) => stripComments(readFileSync(file, 'utf8')).includes('🪙'));
    expect(offenders).toEqual([]);
  });
});
