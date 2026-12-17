import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { STARTING_ATTACKS } from '../data/attacks';
import { MIX_RECIPES } from '../data/colors';
import { recipeText } from './format';
import { spellName } from './names';
import { SpellbookTab } from './SpellbookTab';

describe('SpellbookTab', () => {
  const render = (highestFloorCleared = 0, casts = {}, mixes = {}) =>
    renderToStaticMarkup(createElement(SpellbookTab, { casts, mixes, highestFloorCleared }));
  const card = (html: string, text: string) => html.match(/<li>.*?<\/li>/gs)!.find((li) => li.includes(text))!;

  it('shows the paints, then the mixes, then the spells', () => {
    const html = render();
    const at = (id: string) => html.indexOf(`id="${id}"`);
    expect(at('paint-collection-title')).toBeGreaterThan(-1);
    expect(at('paint-collection-title')).toBeLessThan(at('codex-mixes-title'));
    expect(at('codex-mixes-title')).toBeLessThan(at('codex-spells-title'));
  });

  it('lists every spell and mix from the start', () => {
    const html = render();
    expect(html.match(/<article/g)).toHaveLength(STARTING_ATTACKS.length);
    for (const attack of STARTING_ATTACKS) expect(html).toContain(`<article class="codex-card" aria-label="${spellName(attack)}"`);
    for (const recipe of MIX_RECIPES) expect(html).toContain(recipeText(recipe));
  });

  it('says which Floor a spell and a mix need, and whether it is cleared', () => {
    const echo = 'aria-label="Echo Cast"';
    expect(card(render(0), echo)).toContain('Clear Floor 8');
    expect(card(render(7), echo)).toContain('Clear Floor 8');
    expect(card(render(8), echo)).toContain('Opened by Floor 8');
    expect(card(render(0), 'aria-label="Ember"')).toContain('Open from the start');
    expect(card(render(2), 'Red + White → Pink')).toContain('Opened by Floor 2');
    expect(card(render(2), 'White + Black → Grey')).toContain('Clear Floor 3');
  });

  it('counts casts and mixes', () => {
    const html = render(0, { ember: 1500 }, { purple: 7 });
    expect(card(html, 'aria-label="Ember"')).toContain('Times cast: 1,500');
    expect(card(html, 'aria-label="Ripple"')).toContain('Times cast: 0');
    expect(card(html, 'Red + Blue → Purple')).toContain('Times mixed: 7');
  });
});
