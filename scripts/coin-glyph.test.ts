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

/**
 * The lines of `source` that aren't comment lines (`//`, `/*`, ` *`, `{/*`), so a comment may still name
 * the emoji. Only whole comment lines are skipped: text after `//` inside a string still counts.
 */
function codeLines(source: string): string[] {
  return source.split('\n').filter((line) => !/^\s*(\/\/|\/\*|\*|\{\/\*)/.test(line));
}

describe('coin glyph', () => {
  it('no screen, style, or catalog uses the 🪙 emoji (missing from some Windows fonts); CoinIcon draws the coin', () => {
    const files = DIRS.flatMap(sources);
    expect(files.length).toBeGreaterThan(10);
    const offenders = files.filter((file) => codeLines(readFileSync(file, 'utf8')).some((line) => line.includes('🪙')));
    expect(offenders).toEqual([]);
  });
});
