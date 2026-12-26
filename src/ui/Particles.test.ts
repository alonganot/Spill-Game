import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ENEMIES } from '../data/enemies';
import { enemySprite } from '../data/sprites';
import type { BattleEvent } from '../engine';
import { beatDuration } from './anim';
import { BURST_MS } from './Fighters';
import { RAINBOW_BANDS } from './fx';
import { HIT_STOP_MS } from './hitStop';
import { ARMOR_BITS, breakBits, FLASK_BITS, lightness, paintBits, Particles, SHARD_BITS, SPIT_BITS, SPLASH_BITS } from './Particles';
import { MIX_BURST_MS } from './workbench';

const hit: BattleEvent = { type: 'damaged', target: 'enemy', enemy: 0, amount: 5, blocked: 0, source: 'attack' };
const status: BattleEvent = { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'poison', stacks: 1 };
const mixed: BattleEvent = { type: 'mixed', inputs: ['red', 'blue'], output: 'purple' };

describe('paintBits', () => {
  it('spits Rainbow in its bands, and leaves any other paint to the burst color', () => {
    expect(paintBits(SPIT_BITS, 'red')).toBe(SPIT_BITS);
    expect(paintBits(SPIT_BITS, 'rainbow').map((b) => b.color)).toEqual(RAINBOW_BANDS.slice(0, SPIT_BITS.length));
  });
});

describe('breakBits', () => {
  it('breaks every enemy into a few pieces of its own palette', () => {
    for (const id of Object.keys(ENEMIES)) {
      const sheet = enemySprite(id)!;
      const bits = breakBits(sheet, 'criticalBlink');
      expect(bits.length, id).toBeGreaterThanOrEqual(6);
      expect(bits.length, id).toBeLessThanOrEqual(16);
      for (const b of bits) expect(Object.values(sheet.palette), id).toContain(b.color);
      // Even the darkest enemy has a few pieces that show on the dark arena.
      expect(bits.filter((b) => lightness(b.color!) > 60).length, id).toBeGreaterThanOrEqual(3);
    }
  });

  it('skips empty parts, takes the most common color then the lightest, and flies outward', () => {
    const row = 'aab.....';
    const sheet = { palette: { a: '#111111', b: '#222222', k: '#000000' }, frames: { x: [row, row, ...Array<string>(6).fill('........')] } };
    const bits = breakBits(sheet, 'x');
    expect(bits.map((b) => b.color)).toEqual(['#111111', '#222222']);
    expect(bits[0]!.dx).toBeLessThan(0);
  });

  it('is the same every time', () => {
    const sheet = enemySprite(Object.keys(ENEMIES)[0]!)!;
    expect(breakBits(sheet, 'critical')).toEqual(breakBits(sheet, 'critical'));
  });
});

describe('Particles', () => {
  afterEach(() => vi.unstubAllGlobals());
  const draw = () => renderToStaticMarkup(createElement(Particles, { bits: SPLASH_BITS, color: '#ef4b4b', px: 3, ms: 300 }));

  it('draws one hidden-from-readers square per bit, in the color given', () => {
    const html = draw();
    expect(html).toContain('aria-hidden="true"');
    expect(html.match(/class="particle"/g)).toHaveLength(SPLASH_BITS.length);
    expect(html.match(/background:#ef4b4b/g)).toHaveLength(SPLASH_BITS.length);
  });

  it('keeps each burst small', () => {
    expect([SPIT_BITS, FLASK_BITS, SPLASH_BITS, SHARD_BITS, ARMOR_BITS].map((b) => b.length)).toEqual([4, 6, 8, 8, 8]);
  });

  it('fits every burst inside its beat, the longest hit-stop included', () => {
    expect(MIX_BURST_MS).toBeLessThan(beatDuration(mixed));
    expect(BURST_MS.statusSplash).toBeLessThan(beatDuration(status));
    for (const ms of [BURST_MS.splash, BURST_MS.shards, BURST_MS.defeat]) {
      expect(ms + HIT_STOP_MS.defeat).toBeLessThan(beatDuration(hit));
    }
  });
});
