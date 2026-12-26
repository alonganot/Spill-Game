import { preprocessCSS, resolveConfig } from 'vite';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain JS build script, no type declarations
import { hoverOnlyWithPointer } from './hover-css.mjs';

/** `css` as the build writes it, on one line, its braces spaced evenly. */
async function built(css: string): Promise<string> {
  const config = await resolveConfig({ configFile: false, css: { postcss: { plugins: [hoverOnlyWithPointer()] } } }, 'build');
  return (await preprocessCSS(css, 'test.css', config)).code.replace(/\s*([{}])\s*/g, ' $1 ').replace(/\s+/g, ' ').trim();
}

describe('hoverOnlyWithPointer', () => {
  it('puts a hover look behind a pointer that can hover', async () => {
    expect(await built('.a:hover { color: red }')).toBe('@media (hover: hover) { .a:hover { color: red } }');
  });

  it("keeps a rule's other selectors for touch and keyboard", async () => {
    expect(await built('.a:hover, .a:focus-visible { color: red }')).toBe(
      '.a:focus-visible { color: red } @media (hover: hover) { .a:hover { color: red } }',
    );
  });

  it('works inside a media query, and leaves a rule that already asks alone', async () => {
    expect(await built('@media (min-width: 900px) { .a:hover { color: red } }')).toBe(
      '@media (min-width: 900px) { @media (hover: hover) { .a:hover { color: red } } }',
    );
    const asked = '@media (hover: hover) and (pointer: fine) { .a:hover { color: red } }';
    expect(await built(asked)).toBe(asked);
  });

  it('leaves everything else as it was', async () => {
    expect(await built('.a { color: red }')).toBe('.a { color: red }');
  });
});
