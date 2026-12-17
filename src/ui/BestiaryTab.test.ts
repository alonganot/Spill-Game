import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../data/enemies';
import { BestiaryTab } from './BestiaryTab';
import { enemiesByFloor } from './journalGroups';
import { describeIntent } from './format';
import { enemyName } from './names';

describe('BestiaryTab', () => {
  const render = (met: Record<string, number>, defeated: Record<string, number> = {}) =>
    renderToStaticMarkup(createElement(BestiaryTab, { met, defeated }));
  const all = enemiesByFloor().flatMap((g) => g.enemies);
  const cards = (html: string) => html.match(/<article.*?<\/article>/gs)!;

  it('gives nothing away about unmet enemies: no name, number, action, or paint', () => {
    const html = render({});
    expect(cards(html)).toHaveLength(all.length);
    for (const enemy of all) {
      expect(html).not.toContain(enemyName(enemy));
      expect(html).not.toContain(enemy.id);
    }
    // Each card is the same but for its shape.
    const texts = cards(html).map((card) => card.replace(/<svg.*?<\/svg>/s, ''));
    expect(new Set(texts).size).toBe(1);
    expect(texts[0]).toContain('Unknown enemy');
    expect(html).not.toContain('class="intent');
    // One flat color for every shape.
    expect(new Set(html.match(/fill:[^"]*/g))).toEqual(new Set(['fill:var(--border)']));
    expect(html).not.toMatch(/ fill="/);
  });

  it('shows a met enemy with its base numbers and counts', () => {
    const html = render({ puddleSlime: 1234 }, { puddleSlime: 56 });
    const card = cards(html).find((c) => c.includes('Puddle Slime'))!;
    expect(card).toContain(`${ENEMIES.puddleSlime.maxHp} HP`);
    expect(card.match(/<li/g)).toHaveLength(ENEMIES.puddleSlime.intents.length);
    for (const intent of ENEMIES.puddleSlime.intents) expect(card).toContain(describeIntent(intent));
    expect(card).toContain('Met: 1,234');
    expect(card).toContain('Defeated: 56');
    expect(html).toContain(`Met 1 of ${all.length} enemies`);
  });

  it('shows a whole Bestiary with no silhouette left', () => {
    const html = render(Object.fromEntries(all.map((e) => [e.id, 1])));
    for (const enemy of all) expect(html).toContain(enemyName(enemy));
    expect(html).not.toContain('???');
  });
});
