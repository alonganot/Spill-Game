import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as anim from './anim';
import { COIN_FLIGHT_MS, FlyingCoins } from './Fighters';
import { coinCount } from './fx';

const draw = (amount: number) => renderToStaticMarkup(createElement(FlyingCoins, { from: { current: null }, to: { current: null }, amount }));
const coins = (html: string) => html.match(/class="flying-coin"/g)?.length ?? 0;

describe('FlyingCoins', () => {
  afterEach(() => vi.restoreAllMocks());

  it('draws a few coins, hidden from readers, however big the payout', () => {
    expect(draw(3)).toContain('aria-hidden="true"');
    expect([1, 3, 6, 50].map((n) => coins(draw(n)))).toEqual([1, 3, 6, 6]);
  });

  it('draws nothing under reduced motion', () => {
    vi.spyOn(anim, 'useReducedMotion').mockReturnValue(true);
    expect(draw(3)).toBe('');
  });

  it('lands the last coin inside the beat', () => {
    const last = COIN_FLIGHT_MS.flight + (coinCount(Infinity) - 1) * COIN_FLIGHT_MS.stagger;
    expect(last).toBeLessThan(anim.beatDuration({ type: 'goldGained', amount: 9, source: 'spell' }));
  });
});
