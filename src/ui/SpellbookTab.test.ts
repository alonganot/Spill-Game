import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { STARTING_ATTACKS } from '../data/attacks';
import { BASE_COLORS, MIX_RECIPES, SECONDARY_COLORS, TERTIARY_COLORS } from '../data/colors';
import { BookFlat } from './Book';
import { toUnits } from './bookPages';
import { recipeText } from './format';
import { colorName, spellName } from './names';
import { spellbookBlocks } from './SpellbookTab';

describe('spellbookBlocks', () => {
  const blocks = (highestFloorCleared = 0, casts = {}, mixes = {}) => spellbookBlocks({ casts, mixes, highestFloorCleared });
  const render = (highestFloorCleared = 0, casts = {}, mixes = {}) =>
    renderToStaticMarkup(createElement(BookFlat, { blocks: blocks(highestFloorCleared, casts, mixes) }));
  const card = (html: string, text: string) => html.match(/<li>.*?<\/li>/gs)!.find((li) => li.includes(text))!;
  const paints = [...BASE_COLORS, 'rainbow' as const, ...SECONDARY_COLORS, ...TERTIARY_COLORS];

  it('shows the paints, then the mixes, then the spells', () => {
    const keys = blocks().map((b) => b.key);
    expect(keys.indexOf('paints')).toBeLessThan(keys.indexOf('mixes'));
    expect(keys.indexOf('mixes')).toBeLessThan(keys.indexOf('spells'));
    for (const key of ['paints', 'mixes', 'spells']) expect(blocks().find((b) => b.key === key)).toMatchObject({ keepWithNext: true });
  });

  it('pages every spell, mix, and paint exactly once, at any page width, for an empty and a full save', () => {
    for (const floor of [0, 10]) {
      for (const width of [300, 560, 1000]) {
        const units = toUnits(blocks(floor), width);
        const entries = units.flatMap((unit) => unit.entries.map((e) => e.key));
        expect(new Set(units.map((u) => u.key)).size).toBe(units.length);
        const spellKeys = units.filter((u) => u.key.startsWith('spells:')).flatMap((u) => u.entries.map((e) => e.key));
        expect(spellKeys.sort()).toEqual(STARTING_ATTACKS.map((a) => a.id).sort());
        const mixKeys = units.filter((u) => u.key.startsWith('mixes-')).flatMap((u) => u.entries.map((e) => e.key));
        expect(mixKeys.sort()).toEqual(MIX_RECIPES.map((r) => r.output).sort());
        expect(new Set(entries).size).toBe(entries.length);
      }
      const html = render(floor);
      expect(html.match(/<li>/g)).toHaveLength(STARTING_ATTACKS.length + MIX_RECIPES.length);
      expect(html.match(/<li class="paint-item/g)).toHaveLength(paints.length);
      for (const color of paints) expect(html.split(`>${colorName(color)}</span>`)).toHaveLength(2);
    }
  });

  it('tells each paint’s Mastery in its tooltip, locked or not', () => {
    const paint = (floor: number, color: string) => render(floor).match(/<li class="paint-item.*?<\/li>/gs)!.find((li) => li.includes(`>${color}</span>`))!;
    expect(paint(0, 'Red')).toContain('Power');
    expect(paint(0, 'Violet')).toMatch(/paint-item locked.*Luck.*3 leftover drops per level/s);
    expect(paint(10, 'Violet')).toContain('Luck');
  });

  it('lists every spell and mix once Floor 10 is cleared', () => {
    const html = render(10);
    expect(html.match(/<article/g)).toHaveLength(STARTING_ATTACKS.length);
    for (const attack of STARTING_ATTACKS) expect(html).toContain(`<article class="journal-card spell-entry" aria-label="${spellName(attack)}"`);
    for (const recipe of MIX_RECIPES) expect(html).toContain(recipeText(recipe));
    expect(html).not.toContain('journal-locked');
    // The book draws its pieces more than once, so an id may only come from `useId` (the paints' tooltips).
    const ids = [...html.matchAll(/ id="([^"]*)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(paints.length);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('lays a spell card out compactly: name and effects left, cost right, then the + line and the foot', () => {
    const ember = card(render(0), 'aria-label="Ember"');
    expect(ember).toMatch(/<div class="spell-entry-top"><div class="spell-entry-main"><h4>.*Ember.*<\/h4><span class="spell-entry-fx">.*<\/div><span class="upgrade-cost" role="img"/s);
    expect(ember.indexOf('spell-entry-top')).toBeLessThan(ember.indexOf('spell-entry-plus'));
    expect(ember.indexOf('spell-entry-plus')).toBeLessThan(ember.indexOf('journal-card-foot'));
  });

  it('shows a spell or mix still locked as a blank card with a lock, naming only its Floor to screen readers', () => {
    const html = render(0);
    const locked = html.match(/<article class="journal-card journal-locked"[^>]*>.*?<\/article>/gs)!;
    expect(locked.length).toBeGreaterThan(0);
    for (const one of locked) expect(one).toMatch(/^<article class="journal-card journal-locked" aria-label="Locked: clear Floor \d+ to unlock"><span class="journal-lock" aria-hidden="true">🔒<\/span><\/article>$/);
    expect(html).toContain('aria-label="Locked: clear Floor 8 to unlock"');
    expect(html).not.toContain('Echo Cast');
    expect(html).not.toContain('White + Black → Grey');
    // Every card is there, locked or not.
    expect(html.match(/<li>/g)).toHaveLength(STARTING_ATTACKS.length + MIX_RECIPES.length);
  });

  it('says which Floor a spell and a mix need, and whether it is cleared', () => {
    const echo = 'aria-label="Echo Cast"';
    expect(card(render(8), echo)).toContain('Opened by Floor 8');
    expect(card(render(0), 'aria-label="Ember"')).toContain('Open from the start');
    expect(card(render(2), 'Red + White → Pink')).toContain('Opened by Floor 2');
    // Cast before its Floor was cleared (a character's own dice can bring it): shown in full, its Floor still to clear.
    expect(card(render(7, { echoCast: 2 }), echo)).toContain('Clear Floor 8');
    expect(card(render(2, {}, { grey: 1 }), 'White + Black → Grey')).toContain('Clear Floor 3');
  });

  it('counts casts and mixes', () => {
    const html = render(0, { ember: 1500 }, { purple: 7 });
    expect(card(html, 'aria-label="Ember"')).toContain('Times cast: 1,500');
    expect(card(html, 'aria-label="Ripple"')).toContain('Times cast: 0');
    expect(card(html, 'Red + Blue → Purple')).toContain('Times mixed: 7');
  });
});
