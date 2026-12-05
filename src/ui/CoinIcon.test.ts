import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { COIN_ICON } from '../data/sprites';
import { COIN_TEXT_SIZE, CoinIcon, GoldPrice, coinText, spokenCoins } from './CoinIcon';
import { t } from '../i18n';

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

  it('writes a price as the coin and the number, read aloud as gold', () => {
    const html = renderToStaticMarkup(createElement(GoldPrice, { amount: 1250 }));
    expect(html).toContain('<svg');
    expect(html).toContain('<span aria-hidden="true">1,250</span>');
    expect(html).toContain('<span class="sr-only">1,250 gold</span>');
    expect(html).not.toMatch(/\dg\b/);
  });

  it('draws each {coin} in a message as the coin, heard as the word for gold', () => {
    const text = t('tip.bounty', { stacks: 2, name: 'Ink Blob', total: 6, per: 3 });
    const html = renderToStaticMarkup(createElement('p', null, coinText(text)));
    expect(html).not.toContain('{coin}');
    expect(html.match(/<svg/g)).toHaveLength(2);
    expect(html).toContain('+6<span class="coin-icon coin-inline" aria-hidden="true">');
    expect(html).toContain('<span class="sr-only"> gold</span>');
    expect(spokenCoins(text)).toBe('Bounty (2): defeating Ink Blob awards +6 gold (3 gold per stack). Stacks add up and never fade.');
  });

  it('leaves text without a coin alone', () => {
    expect(coinText('Sold')).toBe('Sold');
    expect(spokenCoins('Sold')).toBe('Sold');
  });
});
