import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { STARTING_ATTACKS } from '../data/attacks';
import { multiplySpellEffects, upgradeAttack } from '../engine';
import { EffectLine } from './SpellUpgrade';

const spell = (id: string) => STARTING_ATTACKS.find((a) => a.id === id)!;
/** Each effect's text and highlight on a card whose spell a boost multiplies. */
function marks(attack: ReturnType<typeof spell>, by: number) {
  const html = renderToStaticMarkup(createElement(EffectLine, { effects: multiplySpellEffects(attack.effects, by), base: attack.baseEffects, plain: attack.effects }));
  return [...html.matchAll(/<span(?: class="(stat-[a-z]+)")?>([^<]+)<\/span>/g)].map((m) => [m[2], m[1] ?? null]);
}

describe('EffectLine with a boost (Amped, a charged Hum)', () => {
  it('shows the multiplied numbers, marked; merged Burns count together', () => {
    expect(marks(spell('ember'), 4)).toEqual([['16 dmg', 'stat-boosted']]);
    expect(marks(spell('inferno'), 2)).toEqual([['12 dmg', 'stat-boosted'], ['2 burn', 'stat-boosted']]);
  });

  it('leaves an effect with no number unmarked', () => {
    expect(marks(spell('eclipse'), 2)).toEqual([['silence', null], ['16 block', 'stat-boosted']]);
  });

  it("wins over an upgrade's gold, which stays on what the boost doesn't change", () => {
    expect(marks(upgradeAttack(spell('cleanseDie')), 2)).toEqual([['12 block', 'stat-boosted'], ['clean 2 faces', 'stat-up']]);
  });
});
