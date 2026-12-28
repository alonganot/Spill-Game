import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CHARACTER_ORDER } from '../data/characters';
import { HERO_SPRITES } from '../data/sprites';
import { HeroStage } from './Fighters';
import type { Vitals } from './timeline';
import { isMythic, MythicUnlock } from './Mythic';

const css = readFileSync(new URL('./mythic.css', import.meta.url), 'utf8');

const stage = (aura: boolean, defeated = false) =>
  renderToStaticMarkup(
    createElement(HeroStage, { fx: null, floats: [], beatKey: 'x', defeated, size: 66, vitals: { hp: 50, block: 0, statuses: { poison: 0, burn: 0, curse: 0 } as Vitals['statuses'] }, sprite: HERO_SPRITES.spillmaster, aura }),
  );

describe('Mythic', () => {
  it('is the Spillmaster only', () => {
    expect(CHARACTER_ORDER.filter(isMythic)).toEqual(['spillmaster']);
  });

  it('puts the aura behind him in a fight, gone once he falls', () => {
    expect(stage(false)).not.toContain('mythic');
    const html = stage(true);
    expect(html).toContain('mythic-flow');
    expect(html.indexOf('mythic-aura')).toBeLessThan(html.indexOf('aria-label="You"'));
    expect(stage(true, true)).not.toContain('mythic-aura');
  });

  it('never takes the pointer from the pet behind him', () => {
    // One class more than battle.css's own rule, which loads after it.
    expect(css).toMatch(/\.hero-party\.has-pet \.hero-stage \.mythic-aura > \.sprite rect \{\s*pointer-events: none;/);
  });

  it('names him when he unlocks', () => {
    const html = renderToStaticMarkup(createElement(MythicUnlock, { id: 'spillmaster', onClose: () => {} }));
    expect(html).toContain('Spillmaster joins you!');
    expect(html).toContain('Tier III • Mythic');
  });

  it('stops every loop under reduced motion', () => {
    const [normal, reduced] = css.split('@media (prefers-reduced-motion: reduce)');
    const looping = [...normal!.matchAll(/([^{}]+)\{[^{}]*animation:[^;]*infinite/g)]
      .flatMap((m) => m[1]!.replace(/\/\*[\s\S]*?\*\//g, '').split(','))
      .map((s) => s.trim())
      .filter((s) => !s.includes(':not(.done)')); // The reveal opens as `done`.
    expect(looping.length).toBeGreaterThan(3);
    for (const selector of looping) expect(reduced, selector).toContain(selector);
  });
});
