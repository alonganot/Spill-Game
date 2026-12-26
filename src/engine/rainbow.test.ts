import { describe, expect, it } from 'vitest';
import { MIX_HINT_MAX_MIXES } from '../data/balance';
import { MIX_RECIPES } from '../data/colors';
import { EVENTS } from '../data/events';
import { runMasteryConfig } from '../data/mastery';
import { runConfigFor } from '../data/run';
import { applyAction, createBattle } from './battle';
import { countedDrops } from './mastery';
import { findMixPlan, mixColors, mixOptions } from './mixing';
import { canAfford, payment, spendColors } from './pool';
import { createSeededRng } from './rng';
import { applyRunAction, createRun, victoryGold } from './run';
import { emptyRunStats, foldStats } from './stats';
import { countingRng, fixedDie, noopRng, testConfig, testPet, withState } from './testUtils';
import type { BattleAction, BattleConfig, BattleState, Color, CleanColor, MixRecipe, RunState } from './types';

// Rainbow paint (Milestone 30, RULES.md §1–4): what it pays for and mixes into, and what leaves it alone.

const start = (config: BattleConfig, pool: Color[]): BattleState => withState(createBattle(config, noopRng).state, { pool });
const steps = (plan: readonly MixRecipe[] | null) => plan?.map((r) => [...r.inputs, r.output]);

/** Mixes a plan step by step, as the UI and the bot do, and returns the pool it leaves. */
function follow(pool: readonly Color[], plan: readonly MixRecipe[]): Color[] {
  return plan.reduce<Color[]>((left, { inputs, output }) => {
    const mixed = mixColors(left, MIX_RECIPES, inputs[0], inputs[1], output);
    if (!mixed.ok) throw new Error(mixed.error);
    return mixed.pool;
  }, [...pool]);
}

describe('paying with Rainbow', () => {
  it('spends the exact colors first, then Rainbow for the base colors still missing', () => {
    expect(payment(['rainbow', 'red', 'blue'], { red: 1 })).toEqual(['red']);
    expect(payment(['rainbow', 'red'], { red: 2 })).toEqual(['red', 'rainbow']);
    expect(payment(['rainbow', 'rainbow'], { gold: 1, black: 1 })).toEqual(['rainbow', 'rainbow']);
    expect(spendColors(['rainbow', 'red', 'green', 'rainbow'], { red: 2 })).toEqual(['green', 'rainbow']);
  });

  it('needs one Rainbow per missing color', () => {
    expect(payment(['rainbow'], { red: 2 })).toBeNull();
    expect(payment(['rainbow'], { red: 1, blue: 1 })).toBeNull();
  });

  it('never pays for a Secondary or Tertiary color', () => {
    expect(canAfford(['rainbow', 'rainbow'], { purple: 1 })).toBe(false);
    expect(canAfford(['rainbow'], { yellow: 1 })).toBe(false);
    expect(payment(['purple', 'rainbow'], { purple: 1, white: 1 })).toEqual(['purple', 'rainbow']);
  });
});

describe('mixing with Rainbow', () => {
  it('stands in for any base paint, so several colors can fit', () => {
    expect(mixOptions(MIX_RECIPES, 'rainbow', 'red')).toEqual(['purple', 'orange', 'pink', 'crimson']);
    expect(mixOptions(MIX_RECIPES, 'white', 'rainbow')).toEqual(['pink', 'grey', 'frost', 'jade']);
  });

  it.each([
    ['orange', 'yellow'],
    ['blight', 'teal'],
    ['crimson', 'amber'],
    ['purple', 'violet'],
    ['grey', 'silver'],
  ] as const)('stands in for the base paint of a Tertiary mix: %s -> %s', (secondary, tertiary) => {
    expect(mixColors([secondary, 'rainbow'], MIX_RECIPES, 'rainbow', secondary)).toEqual({ ok: true, pool: [tertiary], output: tertiary });
  });

  it.each(['rainbow', 'gold', 'cyan', 'yellow', 'dirty'] as const)('makes nothing with %s', (other) => {
    expect(mixColors(['rainbow', 'rainbow', other], MIX_RECIPES, 'rainbow', other)).toEqual({ ok: false, error: 'no_recipe' });
  });

  it("makes only what the run's own recipes make", () => {
    const early = MIX_RECIPES.filter((r) => ['purple', 'cyan', 'orange'].includes(r.output));
    expect(mixOptions(early, 'rainbow', 'red')).toEqual(['purple', 'orange']);
    expect(mixOptions(early, 'rainbow', 'white')).toEqual([]);
    expect(mixColors(['rainbow', 'red'], early, 'rainbow', 'red', 'pink')).toEqual({ ok: false, error: 'no_recipe' });
  });

  it('asks for the color when several fit, and takes the one picked', () => {
    const config = testConfig();
    const state = start(config, ['green', 'rainbow', 'red']);
    const mix = (output?: Color): BattleAction => ({ type: 'mix', colors: ['red', 'rainbow'], ...(output && { output }) });
    expect(applyAction(state, mix(), config, noopRng)).toEqual({ ok: false, state, error: 'choose_output' });
    const mixed = applyAction(state, mix('crimson'), config, noopRng);
    expect(mixed).toMatchObject({ ok: true, state: { pool: ['green', 'crimson'], mixesThisFight: 1 } });
    expect(mixed.ok && mixed.events).toEqual([{ type: 'mixed', inputs: ['red', 'rainbow'], output: 'crimson' }]);
  });

  it('refuses a color the drops cannot make, with or without Rainbow', () => {
    expect(mixColors(['rainbow', 'red'], MIX_RECIPES, 'rainbow', 'red', 'cyan')).toEqual({ ok: false, error: 'no_recipe' });
    expect(mixColors(['blue', 'red'], MIX_RECIPES, 'blue', 'red', 'cyan')).toEqual({ ok: false, error: 'no_recipe' });
    expect(mixColors(['blue', 'red'], MIX_RECIPES, 'blue', 'red', 'purple')).toMatchObject({ ok: true, output: 'purple' });
  });

  it('takes the exact drops named: two Rainbows never pass as Rainbow + Blue, or as Red + Blue', () => {
    expect(mixColors(['rainbow', 'rainbow'], MIX_RECIPES, 'rainbow', 'blue', 'purple')).toEqual({ ok: false, error: 'missing_colors' });
    expect(mixColors(['rainbow', 'rainbow'], MIX_RECIPES, 'red', 'blue')).toEqual({ ok: false, error: 'missing_colors' });
    expect(mixColors(['rainbow', 'blue'], MIX_RECIPES, 'red', 'blue')).toEqual({ ok: false, error: 'missing_colors' });
    // And a Rainbow named is a Rainbow taken, though the exact color is there too.
    expect(mixColors(['red', 'blue', 'rainbow'], MIX_RECIPES, 'rainbow', 'blue', 'purple')).toMatchObject({ pool: ['red', 'purple'] });
  });
});

describe('findMixPlan with Rainbow', () => {
  const plan = (pool: Color[], cost: Partial<Record<Color, number>>, max = MIX_HINT_MAX_MIXES) => findMixPlan(pool, cost, MIX_RECIPES, max);

  it('names the real drops', () => {
    expect(steps(plan(['green', 'rainbow', 'blue'], { purple: 1 }))).toEqual([['rainbow', 'blue', 'purple']]);
  });

  it('needs no mix when Rainbow pays for the missing base color', () => {
    expect(plan(['rainbow', 'red'], { red: 2 })).toEqual([]);
  });

  it('makes two Purples from Red, Blue, and 2 Rainbows by keeping Red and Blue apart', () => {
    const pool: Color[] = ['red', 'blue', 'rainbow', 'rainbow'];
    const found = plan(pool, { purple: 2 })!;
    expect(found).toHaveLength(2);
    expect(found.every((r) => r.inputs.includes('rainbow'))).toBe(true);
    expect(follow(pool, found)).toEqual(['purple', 'purple']);
  });

  it('uses the exact mix when that is enough, wherever the Rainbow sits', () => {
    expect(steps(plan(['rainbow', 'red', 'blue'], { purple: 1 }))).toEqual([['red', 'blue', 'purple']]);
    expect(steps(plan(['rainbow', 'red', 'red', 'blue'], { purple: 1, red: 1 }))).toEqual([['red', 'blue', 'purple']]);
  });

  it('counts the Rainbows the payment uses too', () => {
    // Both ways are one mix: Red + Blue leaves two reds for Rainbows to pay; Rainbow + Blue spends just one.
    const pool: Color[] = ['blue', 'red', 'red', 'rainbow', 'rainbow'];
    const found = plan(pool, { purple: 1, red: 2 })!;
    const left = spendColors(follow(pool, found), { purple: 1, red: 2 })!;
    expect(left).toEqual(['rainbow']);
  });

  it('plans both steps of a Tertiary color, with Rainbow in either', () => {
    expect(steps(plan(['red', 'green', 'rainbow'], { yellow: 1 }))).toEqual([
      ['red', 'green', 'orange'],
      ['orange', 'rainbow', 'yellow'],
    ]);
    const first = plan(['red', 'white', 'rainbow'], { yellow: 1 })!;
    expect(follow(['red', 'white', 'rainbow'], first)).toEqual(['yellow']);
    expect(plan(['red', 'white', 'rainbow'], { yellow: 1 }, 1)).toBeNull();
    const both = plan(['green', 'rainbow', 'rainbow'], { yellow: 1 })!;
    expect(follow(['green', 'rainbow', 'rainbow'], both)).toEqual(['yellow']);
  });

  it('finds nothing Rainbows alone could make', () => {
    expect(plan(['rainbow', 'rainbow', 'rainbow'], { purple: 1 })).toBeNull();
  });
});

describe('casting with Rainbow', () => {
  it('pays for the spell, and only the exact drops feed Hum', () => {
    const config = testConfig({ pet: testPet('hum', { meterSize: 4, spellMultiplier: 2, stingHp: 2 }), petColor: 'red' });
    const cast = (pool: Color[]) => applyAction(start(config, pool), { type: 'trigger', attackId: 'scorch' }, config, noopRng);
    expect(cast(['red', 'rainbow'])).toMatchObject({ ok: true, state: { pool: [], petMeter: 1 } });
    expect(cast(['rainbow', 'rainbow'])).toMatchObject({ ok: true, state: { pool: [], petMeter: 0 } });
    expect(cast(['red', 'rainbow', 'red'])).toMatchObject({ ok: true, state: { pool: ['rainbow'], petMeter: 2 } });
    expect(cast(['rainbow', 'blue'])).toMatchObject({ ok: false, error: 'missing_colors' });
  });

  it("isn't the color it stands in for in the run's stats, though a mix with it is a mix", () => {
    const config = testConfig();
    const base = createRun(runConfigFor('apprentice'), createSeededRng(1), 1).state;
    const run = (battle: BattleState): RunState => ({ ...base, battle, stats: emptyRunStats(true) });
    const fold = (pool: Color[], action: BattleAction) => {
      const before = start(config, pool);
      const result = applyAction(before, action, config, noopRng);
      if (!result.ok) throw new Error(result.error);
      return foldStats(run(before), run(result.state), { type: 'battle', action }, result.events);
    };
    expect(fold(['rainbow'], { type: 'trigger', attackId: 'hit' }).colorsSpent).toEqual({ rainbow: 1 });
    const mixed = fold(['rainbow', 'blue'], { type: 'mix', colors: ['rainbow', 'blue'], output: 'purple' });
    expect(mixed).toMatchObject({ colorsSpent: { rainbow: 1, blue: 1 }, mixes: 1 });
    expect(mixed.colorsSpent.red).toBeUndefined();
  });
});

describe('Stain and Rainbow faces', () => {
  const stainer = (faces: number) => ({ id: 'stainer', maxHp: 30, intents: [{ type: 'stain' as const, faces }] });

  it('stains around them', () => {
    const config = testConfig({ dice: [{ id: 'a', faces: ['rainbow', 'red'] }, fixedDie('rainbow')], enemies: [stainer(3)] });
    const result = applyAction(start(config, []), { type: 'endTurn' }, config, noopRng);
    expect(result.ok && result.events.filter((e) => e.type === 'stained')).toEqual([{ type: 'stained', enemy: 0, die: 0, face: 1, from: 'red' }]);
  });

  it('fizzles with only Dirty and Rainbow faces left, and draws nothing', () => {
    const config = testConfig({ dice: [fixedDie('rainbow'), fixedDie('dirty')], enemies: [stainer(2)] });
    const rng = countingRng();
    const result = applyAction(start(config, []), { type: 'endTurn' }, config, rng);
    expect(result.ok && result.events).toContainEqual({ type: 'stainFizzled', enemy: 0 });
    expect(result.ok && result.events.some((e) => e.type === 'stained')).toBe(false);
    // Only the next turn's two dice.
    expect(rng.draws()).toBe(2);
  });

  it("an event's Dirty faces skip them too", () => {
    const cfg = runConfigFor('apprentice');
    const run = createRun(cfg, createSeededRng(1), 1).state;
    const at = (faces: Color[]): RunState => ({
      ...run,
      phase: 'event',
      dice: [{ id: 'a', faces }],
      route: { ...run.route!, event: { id: 'ink_well', paint: null, result: null }, seenEvents: ['ink_well'] },
    });
    const index = EVENTS.find((e) => e.id === 'ink_well')!.choices.findIndex((c) => c.id === 'drink');
    const facesAfter = (faces: Color[]) => {
      const result = applyRunAction(at(faces), { type: 'chooseEvent', index }, cfg, noopRng);
      if (!result.ok) throw new Error(result.error);
      return result.state.dice[0]!.faces;
    };
    expect(facesAfter(['rainbow', 'red', 'rainbow'])).toEqual(['rainbow', 'dirty', 'rainbow']);
    expect(facesAfter(['rainbow', 'dirty'])).toEqual(['rainbow', 'dirty']);
  });
});

describe('leftover Rainbow', () => {
  it('counts for no Mastery, while a drop mixed from it does', () => {
    const rules = { ...runMasteryConfig(), colors: ['red', 'purple'] satisfies CleanColor[] };
    expect(countedDrops(['rainbow', 'purple', 'rainbow', 'red'], 1, rules)).toEqual([1, 3]);
    // It uses up none of the limit either (2 drops from turn 11 on).
    expect(countedDrops(['rainbow', 'rainbow', 'red', 'red'], 11, rules)).toEqual([2, 3]);
  });

  it('pays gold like any clean drop', () => {
    const cfg = runConfigFor('apprentice');
    const run = createRun(cfg, createSeededRng(1), 1).state;
    const won = { ...run, battle: start(testConfig(), ['rainbow', 'red', 'dirty']) };
    expect(victoryGold(won, cfg).leftover).toBe(2);
  });
});

describe('Rainbow as a clean drop', () => {
  it('Scramble can change it', () => {
    const config = testConfig({ enemies: [{ id: 'djinn', maxHp: 30, intents: [{ type: 'scramble', drops: 1 }] }] });
    const result = applyAction(start(config, ['dirty', 'rainbow']), { type: 'endTurn' }, config, noopRng);
    expect(result.ok && result.events).toContainEqual({ type: 'scrambled', enemy: 0, drops: [{ index: 1, from: 'rainbow', to: 'red' }] });
  });

  it('Scrape can eat it', () => {
    const config = testConfig({ pet: testPet('scrape', { dropsEaten: 1, usesPerFight: 1 }) });
    const result = applyAction(start(config, ['dirty', 'rainbow']), { type: 'armPet', target: 0 }, config, noopRng);
    expect(result).toMatchObject({ ok: true, state: { pool: ['dirty'] } });
  });

  it('a Reroll throws it away', () => {
    const config = testConfig();
    const state = { ...start(config, ['rainbow', 'dirty']), freeRerolls: 1 };
    const result = applyAction(state, { type: 'freeReroll' }, config, noopRng);
    expect(result).toMatchObject({ ok: true, state: { pool: ['dirty', 'red', 'blue', 'green'] } });
  });
});
