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
    expect(at('paint-collection-title')).toBeLessThan(at('journal-mixes-title'));
    expect(at('journal-mixes-title')).toBeLessThan(at('journal-spells-title'));
  });

  it('lists every spell and mix once Floor 10 is cleared', () => {
    const html = render(10);
    expect(html.match(/<article/g)).toHaveLength(STARTING_ATTACKS.length);
    for (const attack of STARTING_ATTACKS) expect(html).toContain(`<article class="journal-card" aria-label="${spellName(attack)}"`);
    for (const recipe of MIX_RECIPES) expect(html).toContain(recipeText(recipe));
    expect(html).not.toContain('journal-locked');
  });

  it('shows a spell or mix still locked as a blank card with a lock, naming its Floor only to screen readers', () => {
    const html = render(0);
    const locked = html.match(/<article class="journal-card journal-locked"[^>]*>.*?<\/article>/gs)!;
    expect(locked.length).toBeGreaterThan(0);
    expect(html).toContain('<article class="journal-card journal-locked" aria-label="Locked: clear Floor 8 to unlock"><span class="journal-lock" aria-hidden="true">🔒</span></article>');
    expect(html).not.toContain('aria-label="Echo Cast"');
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
