import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { COIN_ICON } from '../data/sprites';
import { COIN_TEXT_SIZE, CoinIcon } from './CoinIcon';

describe('CoinIcon', () => {
  it('draws the coin as an SVG pixel sprite, not a font glyph', () => {
    const html = renderToStaticMarkup(createElement(CoinIcon));
    expect(html).toContain('<svg');
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('🪙');
    // Whole-pixel scale: 2 CSS px per sprite pixel beside text.
    const side = COIN_ICON.frames.coin.length;
    expect(COIN_TEXT_SIZE % side).toBe(0);
    expect(html).toContain(`width="${COIN_TEXT_SIZE}"`);
  });

  it('scales by whole pixels at a larger size', () => {
    const html = renderToStaticMarkup(createElement(CoinIcon, { size: 35 }));
    expect(html).toContain('width="35"');
  });

});
