import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CHARACTER_ORDER } from '../data/characters';
import { CareerTab } from './CareerTab';
import { DEFAULT_META, type Codex } from './metaSave';

describe('CareerTab', () => {
  const render = (codex: Codex, dailiesWon = 0) => renderToStaticMarkup(createElement(CareerTab, { codex, bestEndless: {}, dailiesWon }));
  const rows = (html: string) => html.match(/<tbody>.*<\/tbody>/s)![0].split('</tr>').slice(0, -1);

  it('shows every character, with a dash for the win rate before their first run', () => {
    const all = rows(render(DEFAULT_META.codex));
    expect(all).toHaveLength(CHARACTER_ORDER.length);
    for (const row of all) {
      expect(row).toContain('<span aria-hidden="true">—</span><span class="sr-only">No runs yet</span>');
      expect(row).not.toContain('%');
    }
  });

  it('shows runs, wins, and the win rate, and the totals', () => {
    const { totals } = DEFAULT_META.codex;
    const html = render({ totals: { ...totals, gold: 12345, damage: 678, poison: 90 }, runs: { tank: 3, venom: 2 }, wins: { tank: 1 } }, 4);
    const row = (id: (typeof CHARACTER_ORDER)[number]) => rows(html)[CHARACTER_ORDER.indexOf(id)];
    expect(row('tank')).toContain('<td>3</td><td>1</td><td class="career-rate">33%</td>');
    expect(row('venom')).toContain('<td>2</td><td>0</td><td class="career-rate">0%</td>');
    for (const n of ['12,345', '678', '90', '4']) expect(html).toContain(`<dd>${n}</dd>`);
  });
});
