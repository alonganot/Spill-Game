import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRODUCTS } from '../data/gems';
import { setPurchaseSource, type Shop } from '../mobile/purchases';
import { DEFAULT_META, payPurchase, type MetaSave } from './metaSave';
import { formatAmounts, StoreOffers } from './StoreOffers';
import { StoreScreen } from './StoreScreen';

vi.mock('../mobile/sound', () => ({ onAppActive: () => () => undefined }));

const nothing = () => undefined;
const store = (meta: MetaSave = DEFAULT_META) =>
  renderToStaticMarkup(
    createElement(StoreScreen, { meta, today: 20261227, onConvert: nothing, onConvertGems: nothing, onAdEarned: nothing, onAdClosed: nothing, onBuy: nothing, onRedeem: nothing, onBack: nothing }),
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
    expect(html.match(/<li class="store-offer /g)).toHaveLength(Object.keys(PRODUCTS).length);
    // Nothing to compare yet, so nothing is claimed.
    expect(html).not.toMatch(/Save|Best value/);
  });

  it('has a Redeem code button only where the store takes codes', () => {
    const source = { prices: async () => ({}), buy: async () => ({ result: 'cancelled' as const }), purchases: async () => [], finish: async () => undefined };
    expect(store()).not.toContain('Redeem code');
    setPurchaseSource(source);
    expect(store()).not.toContain('Redeem code');
    setPurchaseSource({ ...source, redeemCode: async () => undefined });
    expect(store()).toContain('Redeem code</button>');
  });

  it('has one Convert card, which offers Gems only with a shop', () => {
    expect(store()).toContain('Convert Essence to Chroma</h3>');
    expect(store()).not.toContain('convert-picks');
    setPurchaseSource({ prices: async () => ({}), buy: async () => ({ result: 'cancelled' }), purchases: async () => [], finish: async () => undefined });
    // Without Gems it starts on Essence, with all three there to pick.
    expect(store()).toContain('1 Essence = 10 Chroma.');
    expect(store().match(/aria-label="Convert \w+ to \w+"/g)).toHaveLength(3);
    const html = store(payPurchase(DEFAULT_META, 'a', { product: 'gems20', essence: 0, chroma: 0, gems: 20 }));
    expect(html.match(/id="store-convert/g)).toHaveLength(1);
    expect(html).toContain('1 Gem = 10 Essence.');
    // It starts on 10 Gems, into Essence.
    expect(html).toContain('You will have 10 Gems and 100 ✦.');
  });

  it('leaves out what the store does not list, and names the price and contents', () => {
    const shop: Shop = { status: 'ready', prices: { bundleSmall: { text: '4,99 €', amount: 4.99 } }, buying: null, notice: null, codes: false };
    const html = renderToStaticMarkup(createElement(StoreOffers, { shop, onBuy: nothing }));
    expect(html.match(/<li class="store-offer /g)).toHaveLength(1);
    expect(html).not.toMatch(/Save|Best value/);
    expect(html).toContain('aria-label="Buy Small Bundle for 4,99 €: 1,000 ✦, 2,000 Chroma and 50 Gems"');
  });

  it('shows the biggest first, with what each saves and one best value a card', () => {
    const prices = Object.fromEntries(Object.entries(PRODUCTS).map(([id, { usd }]) => [id, { text: `$${usd}`, amount: usd }]));
    const html = renderToStaticMarkup(createElement(StoreOffers, { shop: { status: 'ready', prices, buying: null, notice: null, codes: false }, onBuy: nothing }));
    expect(html.indexOf('Giant Bundle')).toBeLessThan(html.indexOf('Small Bundle'));
    expect(html.match(/Save \d+%/g)).toEqual(['Save 42%', 'Save 38%', 'Save 31%', 'Save 23%', 'Save 22%', 'Save 15%', 'Save 8%']);
    expect(html.match(/Best value/g)).toHaveLength(2);
  });

  it('lists only the currencies there are', () => {
    expect(formatAmounts({ essence: 0, chroma: 0, gems: 1 })).toBe('1 Gem');
  });
});
