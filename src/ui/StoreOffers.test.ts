import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRODUCTS } from '../data/gems';
import { setPurchaseSource, type Shop } from '../mobile/purchases';
import { DEFAULT_META } from './metaSave';
import { formatAmounts, StoreOffers } from './StoreOffers';
import { StoreScreen } from './StoreScreen';

vi.mock('../mobile/sound', () => ({ onAppActive: () => () => undefined }));

const nothing = () => undefined;
const store = () =>
  renderToStaticMarkup(
    createElement(StoreScreen, { meta: DEFAULT_META, today: 20261227, onConvert: nothing, onAdEarned: nothing, onAdClosed: nothing, onBuy: nothing, onBack: nothing }),
  );

afterEach(() => setPurchaseSource(null));

describe('the Store', () => {
  it('shows no Gems, card, or notice without a shop', () => {
    expect(store()).not.toMatch(/gem-(balance|amount)|store-offer|store-notice|Bundle|Gems/);
  });

  it('shows the balance and every product with one', () => {
    setPurchaseSource({ prices: async () => ({}), buy: async () => ({ result: 'cancelled' }), purchases: async () => [], finish: async () => undefined });
    const html = store();
    expect(html).toContain('gem-balance');
    // No price yet, so each button is named by what it sells.
    expect(html).toContain('aria-label="Small Bundle"');
    expect(html).toContain('aria-label="20 Gems"');
    expect(html.match(/class="store-offer"/g)).toHaveLength(Object.keys(PRODUCTS).length);
  });

  it('leaves out what the store does not list, and names the price and contents', () => {
    const shop: Shop = { status: 'ready', prices: { bundleSmall: '4,99 €' }, buying: null, notice: null };
    const html = renderToStaticMarkup(createElement(StoreOffers, { shop, onBuy: nothing }));
    expect(html.match(/class="store-offer"/g)).toHaveLength(1);
    expect(html).toContain('aria-label="Buy Small Bundle for 4,99 €: 1,000 ✦, 2,000 Chroma and 50 Gems"');
  });

  it('lists only the currencies there are', () => {
    expect(formatAmounts({ essence: 0, chroma: 0, gems: 1 })).toBe('1 Gem');
  });
});
