import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Combatant, DamagePreview, PlayerDamagePreview } from '../engine';
import { HpBar } from './components';

const foe: Combatant = { hp: 20, maxHp: 40, block: 0, armor: 0, statuses: { poison: 0, burn: 0 } };

function preview(direct: number, poison = 0, burn = 0, curse = 0): DamagePreview {
  const total = direct + poison + burn + curse;
  return {
    directDamage: direct,
    poisonDamage: poison,
    burnDamage: burn,
    curseBonusDamage: curse,
    totalPreviewDamage: total,
    remainingHp: foe.hp - total,
    isLethal: total >= foe.hp,
    defeatedBySpell: direct >= foe.hp,
  };
}

const draw = (p?: DamagePreview | PlayerDamagePreview | null) => renderToStaticMarkup(createElement(HpBar, { combatant: foe, playing: false, preview: p }));
const segments = (html: string) => [...html.matchAll(/hp-segment-(\w+)" style="flex-grow:(\d+)"/g)].map(([, source, size]) => `${source} ${size}`);

describe("HpBar's damage preview", () => {
  it('marks the end of the fill, one segment per source in the order it is lost', () => {
    const html = draw(preview(4, 3, 2, 1));
    expect(segments(html)).toEqual(['spell 4', 'poison 3', 'burn 2', 'curse 1']);
    // 20 of 40 HP, less 10: the strip ends at the current HP and covers a quarter of the bar.
    expect(html).toContain('style="right:50%;width:25%"');
    expect(html).not.toContain('hp-lethal');
    expect(html).toContain('HP left: 10');
  });

  it('leaves out sources that take nothing', () => {
    expect(segments(draw(preview(0, 3)))).toEqual(['poison 3']);
  });

  it('marks a kill, and says what does it', () => {
    const spell = draw(preview(20));
    expect(spell).toContain('hp-lethal');
    expect(spell).toContain('hp-skull');
    expect(spell).toContain('Defeated by this spell');
    expect(draw(preview(15, 5))).toContain('Defeated at the end of the turn');
  });

  it('is a plain bar with nothing to focus when no damage is coming', () => {
    for (const none of [null, preview(0)]) {
      const html = draw(none);
      expect(html).not.toContain('hp-preview');
      expect(html).not.toContain('tabindex');
      expect(html).not.toContain('aria-describedby');
    }
  });

  it('marks the enemies\' attacks on yours, with your healing and what happens to you', () => {
    const yours = { ...preview(0, 3), attackDamage: 6, healing: 2, totalPreviewDamage: 7, remainingHp: 13 };
    const html = draw(yours);
    expect(segments(html)).toEqual(['poison 3', 'attack 6']);
    for (const line of ['Enemy attacks: 6 damage', 'Healing: 2 HP', 'HP left: 13']) expect(html).toContain(line);
    const dead = draw({ ...yours, attackDamage: 30, isLethal: true, remainingHp: 0, totalPreviewDamage: 20 });
    expect(dead).toContain('hp-lethal');
    expect(dead).toContain('You will be defeated');
  });

  it('never wraps a bar outside a fight', () => {
    expect(draw()).not.toContain('tip-anchor');
  });
});
