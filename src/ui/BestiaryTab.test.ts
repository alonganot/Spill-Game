import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../data/enemies';
import { bestiaryBlocks, bestiaryCount } from './BestiaryTab';
import { BookFlat } from './Book';
import { toUnits } from './bookPages';
import { enemiesByFloor } from './journalGroups';
import { describeIntent } from './format';
import { enemyName } from './names';

describe('bestiaryBlocks', () => {
  const blocks = (met: Record<string, number>, defeated: Record<string, number> = {}) => bestiaryBlocks({ met, defeated });
  const render = (met: Record<string, number>, defeated: Record<string, number> = {}) =>
    renderToStaticMarkup(createElement(BookFlat, { blocks: blocks(met, defeated) }));
  const all = enemiesByFloor().flatMap((g) => g.enemies);
  const cards = (html: string) => html.match(/<article.*?<\/article>/gs)!;
  const everyMet = Object.fromEntries(all.map((e) => [e.id, 1]));

  it('pages every enemy exactly once, at any page width, for an empty and a full Bestiary', () => {
    for (const met of [{}, everyMet]) {
      for (const width of [300, 560, 1000]) {
        const entries = toUnits(blocks(met), width).flatMap((unit) => unit.entries.map((e) => e.key));
        const enemies = entries.filter((key) => key in ENEMIES);
        expect(enemies.sort()).toEqual(all.map((e) => e.id).sort());
        expect(new Set(entries).size).toBe(entries.length);
      }
    }
    expect(cards(render({}))).toHaveLength(all.length);
    expect(cards(render(everyMet))).toHaveLength(all.length);
  });

  it('heads each Floor, and keeps the heading with its cards, all on one page when they fit', () => {
    const groups = enemiesByFloor();
    const list = blocks({});
    // No note before the first Floor: the count is on the bookmark.
    expect(list[0]!.key).toBe(`floor-${groups[0]!.floor}`);
    expect(list).toHaveLength(groups.length * 2);
    for (const { floor } of groups) {
      const at = list.findIndex((b) => b.key === `floor-${floor}`);
      expect(list[at]).toMatchObject({ kind: 'item', keepWithNext: true });
      expect(list[at + 1]).toMatchObject({ kind: 'grid', key: `enemies-${floor}`, keepTogether: true });
    }
  });

  it('gives nothing away about unmet enemies, to the eye or a screen reader: no name, number, action, or paint', () => {
    const html = render({});
    for (const enemy of all) {
      expect(html).not.toContain(enemyName(enemy));
      expect(html).not.toContain(enemy.id);
    }
    // Each card is the same but for its shape.
    const texts = cards(html).map((card) => card.replace(/<svg.*?<\/svg>/s, ''));
    expect(new Set(texts).size).toBe(1);
    expect(texts[0]).toContain('aria-label="Unknown enemy"');
    expect(texts[0]).toContain('<h4 aria-hidden="true">???</h4>');
    expect(html).not.toContain('class="intent');
    expect(html).not.toContain(' id="');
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
    expect(bestiaryCount({ puddleSlime: 1234 })).toEqual({ done: 1, total: all.length });
    expect(bestiaryCount({ puddleSlime: 0 })).toEqual({ done: 0, total: all.length });
  });

  it('shows a whole Bestiary with no silhouette left', () => {
    const html = render(everyMet);
    for (const enemy of all) expect(html).toContain(enemyName(enemy));
    expect(html).not.toContain('???');
  });
});
