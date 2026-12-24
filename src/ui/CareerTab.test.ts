import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CHARACTER_ORDER, type CharacterId } from '../data/characters';
import { BookFlat } from './Book';
import { careerBlocks } from './CareerTab';
import { DEFAULT_META, type Journal, type MetaSave } from './metaSave';

describe('careerBlocks', () => {
  const render = (journal: Journal, unlocked: readonly CharacterId[] = CHARACTER_ORDER, clears: MetaSave['characterFloorClears'] = {}) =>
    renderToStaticMarkup(createElement(BookFlat, { blocks: careerBlocks({ journal, bestEndless: {}, unlocked, clears }) }));
  const rows = (html: string) => html.match(/<tbody>.*<\/tbody>/s)![0].split('</tr>').slice(0, -1);

  it('shows every character, with a dash for the win rate before their first run', () => {
    const all = rows(render(DEFAULT_META.journal));
    expect(all).toHaveLength(CHARACTER_ORDER.length);
    for (const row of all) {
      expect(row).toContain('<span aria-hidden="true">—</span><span class="sr-only">No runs yet</span>');
      expect(row).not.toContain('%');
    }
  });

  it('starts with the characters, so they all fit the first page, then the totals', () => {
    const keys = careerBlocks({ journal: DEFAULT_META.journal, bestEndless: {}, unlocked: CHARACTER_ORDER, clears: {} }).map((b) => b.key);
    expect(keys).toEqual(['characters', 'table', 'totals', 'endless']);
  });

  it('puts each Endless best in a grid, so its rows can run on to the next page', () => {
    const bestEndless = Object.fromEntries(CHARACTER_ORDER.map((id) => [id, { step: 30, floor: 1 as const }]));
    const blocks = careerBlocks({ journal: DEFAULT_META.journal, bestEndless, unlocked: CHARACTER_ORDER, clears: {} });
    expect(blocks.at(-2)).toMatchObject({ kind: 'item', key: 'endless', keepWithNext: true });
    const grid = blocks.at(-1)!;
    expect(grid.kind === 'grid' && grid.items.map((i) => i.key)).toEqual(CHARACTER_ORDER);
  });

  it('shows each character medals in its row: a lit tier per Floor won, sockets for the rest', () => {
    const html = render(DEFAULT_META.journal, CHARACTER_ORDER, { tank: [1, 3] });
    const row = (id: CharacterId) => rows(html)[CHARACTER_ORDER.indexOf(id)]!;
    expect(html).toContain('<span class="sr-only">Medals</span>');
    expect(row('tank')).toContain('class="floor-medal tier-1 cleared"');
    expect(row('tank')).toContain('class="floor-medal tier-3 cleared"');
    expect(row('tank')).toContain('class="floor-medal tier-2"');
    expect(row('tank')).toContain('<span class="sr-only">Tank medals: Floors 1, 3 cleared, 3 to go');
    expect(row('venom')).not.toContain('floor-medal tier-1 cleared');
    expect(row('venom')).toContain('class="floor-medal tier-1"');
  });

  it('shows no medals for a locked character never played', () => {
    const html = render({ ...DEFAULT_META.journal, runs: { venom: 1 } }, ['apprentice'], { tank: [1] });
    expect(rows(html)[CHARACTER_ORDER.indexOf('tank')]).not.toContain('floor-medal');
  });

  it('shows runs, wins, and the win rate, and the totals', () => {
    const { totals } = DEFAULT_META.journal;
    const html = render({ totals: { ...totals, gold: 12345, damage: 678, poison: 90, defeated: { inkBlob: 3, puddleSlime: 1 } }, runs: { tank: 3, venom: 2 }, wins: { tank: 1 } });
    const row = (id: (typeof CHARACTER_ORDER)[number]) => rows(html)[CHARACTER_ORDER.indexOf(id)];
    expect(row('tank')).toContain('<td>3</td><td>1</td><td class="career-rate">33%</td>');
    expect(row('venom')).toContain('<td>2</td><td>0</td><td class="career-rate">0%</td>');
    for (const n of ['12,345', '678', '90', '4']) expect(html).toContain(`<dd>${n}</dd>`);
    // Enemies defeated: every enemy's defeats added up.
    expect(html).toContain('<dt>Enemies defeated</dt><dd>4</dd>');
    expect(html).not.toContain('Dailies cleared');
  });

  it('hides a locked character never played as a nameless silhouette, like an unmet enemy', () => {
    const html = render({ ...DEFAULT_META.journal, runs: { venom: 1 } }, ['apprentice']);
    const row = (id: CharacterId) => rows(html)[CHARACTER_ORDER.indexOf(id)]!;
    expect(row('apprentice')).toContain('Apprentice');
    expect(row('tank')).toContain('<tr class="unplayed locked">');
    expect(row('tank')).toContain('<span aria-hidden="true">???</span><span class="sr-only">Locked character</span>');
    expect(row('tank')).not.toContain('Tank');
    // Only the flat silhouette color: none of the hero's paints reach the markup.
    expect(row('tank')).toContain('var(--border)');
    // A daily brought Venom though it's locked: having played it, its row shows in full.
    expect(row('venom')).not.toContain('???');
  });
});
