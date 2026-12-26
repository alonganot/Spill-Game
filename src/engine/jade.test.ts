import { describe, expect, it } from 'vitest';
import { MIX_HINT_MAX_MIXES } from '../data/balance';
import { PALETTE_ATTACKS, TERTIARY_ATTACKS } from '../data/attacks';
import { MIX_RECIPES, paintTiersFor } from '../data/colors';
import { BASE_PALETTE, paintUnlockFloor, unlockedColorsFor } from '../data/floors';
import { defaultRunConfig, runConfigFor } from '../data/run';
import { applyAction, createBattle } from './battle';
import { findMixPlan } from './mixing';
import { applyRunAction, createRun } from './run';
import { createSeededRng } from './rng';
import { botAction } from './testBot';
import { fixedDie, noopRng, sequenceRng, testConfig, withState } from './testUtils';
import type { BattleAction, BattleConfig, BattleState, Color, DieDefinition, EnemyDefinition, Rng, RunConfig, RunState } from './types';

// Milestone 23 (issue #72): Jade (Green + White) and its spell, Cleanse Die (RULES.md §2).
// The test config: player 20 HP, Dummy 30 HP attacking for 6 every turn, max pool 6.

const base = testConfig();
const CLEANSE = PALETTE_ATTACKS.cleanseDie;
const config: BattleConfig = {
  ...base,
  attacks: [...base.attacks, CLEANSE, TERTIARY_ATTACKS.echoCast],
  recipes: MIX_RECIPES,
};
const plus = (cfg: BattleConfig): BattleConfig => ({
  ...cfg,
  attacks: cfg.attacks.map((a) => (a.id === 'cleanseDie' ? { ...a, effects: CLEANSE.upgrade.effects, upgraded: true as const } : a)),
});

const dirtyDice: DieDefinition[] = [{ id: 'd', faces: ['dirty', 'blue', 'dirty'] }];
const stained: BattleConfig = {
  ...config,
  dice: dirtyDice,
  stains: [
    { dieIndex: 0, faceIndex: 0, from: 'red' as Color },
    { dieIndex: 0, faceIndex: 2, from: 'green' as Color },
  ],
};

function start(cfg: BattleConfig = config, rng: Rng = noopRng): BattleState {
  return createBattle(cfg, rng).state;
}

function act(state: BattleState, action: BattleAction, cfg: BattleConfig = config, rng: Rng = noopRng) {
  const result = applyAction(state, action, cfg, rng);
  if (!result.ok) throw new Error(`Action failed: ${result.error}`);
  return result;
}

const cast = (state: BattleState, cfg: BattleConfig, rng?: Rng) => act(state, { type: 'trigger', attackId: 'cleanseDie' }, cfg, rng);
const cleanedIn = (events: readonly { type: string }[]) => events.filter((e) => e.type === 'cleaned');

describe('Jade paint', () => {
  it('mixes from Green and White, in either order', () => {
    const jade = (inputs: [Color, Color]) => {
      const s = withState(start(), { pool: inputs });
      return act(s, { type: 'mix', colors: inputs }).state.pool;
    };
    expect(jade(['green', 'white'])).toEqual(['jade']);
    expect(jade(['white', 'green'])).toEqual(['jade']);
  });

  it('is planned by the ⚗ hint for a Jade cost', () => {
    const outputs = (pool: Color[]) => findMixPlan(pool, { jade: 1 }, MIX_RECIPES, MIX_HINT_MAX_MIXES)?.map((r) => r.output);
    expect(outputs(['green', 'white'])).toEqual(['jade']);
    expect(outputs(['white', 'red', 'green'])).toEqual(['jade']);
    expect(findMixPlan(['green', 'blue'], { jade: 1 }, MIX_RECIPES, MIX_HINT_MAX_MIXES)).toBeNull();
  });

  it('opens with White (Floor 2): a Secondary paint and repaint color then, never on Floor 1', () => {
    expect(paintUnlockFloor('jade')).toBe(2);
    const secondary = (unlocked: Parameters<typeof paintTiersFor>[0]) => paintTiersFor(unlocked).find((t) => t.tier === 'secondary')!.colors;
    expect(secondary(BASE_PALETTE)).not.toContain('jade');
    expect(secondary(['red', 'blue', 'green', 'white'])).toContain('jade');
    for (const tier of paintTiersFor(['red', 'blue', 'green', 'white', 'black', 'gold'])) {
      if (tier.tier !== 'secondary') expect(tier.colors).not.toContain('jade');
    }

    const floor1 = runConfigFor('apprentice', 1, unlockedColorsFor(0), [], null, []);
    expect(floor1.battle.recipes.map((r) => r.output)).not.toContain('jade');
    expect(floor1.battle.attacks.map((a) => a.id)).not.toContain('cleanseDie');
    const floor3 = runConfigFor('apprentice', 3, unlockedColorsFor(2), [], null, []);
    expect(floor3.battle.recipes.map((r) => r.output)).toContain('jade');
    expect(floor3.battle.attacks.map((a) => a.id)).toContain('cleanseDie');
    // The Healer's own White faces open Jade, even on the base palette.
    expect(runConfigFor('healer', 1, BASE_PALETTE, [], null, []).battle.attacks.map((a) => a.id)).toContain('cleanseDie');
  });
});

describe('Cleanse Die', () => {
  it('gives 4 Block and cleans 1 Dirty face, drawn from the RNG, back to its color before the Stain', () => {
    const s = withState(start(stained), { pool: ['jade'] });
    const { state, events } = cast(s, stained, sequenceRng([0.9]));
    expect(state.player.block).toBe(4);
    expect(state.pool).toEqual([]);
    expect(cleanedIn(events)).toEqual([{ type: 'cleaned', die: 0, face: 2, to: 'green' }]);
    // The same draw picks the same face; another draw the other one.
    expect(cleanedIn(cast(s, stained, sequenceRng([0.9])).events)).toEqual(cleanedIn(events));
    expect(cleanedIn(cast(s, stained, sequenceRng([0])).events)).toEqual([{ type: 'cleaned', die: 0, face: 0, to: 'red' }]);
  });

  it('with no Dirty face, still gives its Block and cleans nothing', () => {
    const { state, events } = cast(withState(start(), { pool: ['jade'] }), config);
    expect(state.player.block).toBe(4);
    expect(cleanedIn(events)).toEqual([]);
  });

  it('Cleanse Die+ gives 6 Block and cleans 2 faces, or the one there is', () => {
    const two = cast(withState(start(plus(stained)), { pool: ['jade'] }), plus(stained));
    expect(two.state.player.block).toBe(6);
    expect(cleanedIn(two.events)).toHaveLength(2);
    const oneStain = { ...stained, stains: [stained.stains![0]!] };
    const one = cast(withState(start(plus(oneStain)), { pool: ['jade'] }), plus(oneStain));
    expect(cleanedIn(one.events)).toEqual([{ type: 'cleaned', die: 0, face: 0, to: 'red' }]);
  });

  it('Amped doubles its Block, not the faces it cleans', () => {
    const { state, events } = cast(withState(start(stained), { pool: ['jade'], amped: true }), stained);
    expect(state.player.block).toBe(8);
    expect(cleanedIn(events)).toHaveLength(1);
  });

  it('an Echo Cast copy cleans again', () => {
    const first = cast(withState(start(stained), { pool: ['jade', 'violet', 'white'] }), stained);
    expect(cleanedIn(first.events)).toHaveLength(1);
    const echo = act(first.state, { type: 'trigger', attackId: 'echoCast' }, stained);
    expect(echo.state.player.block).toBe(8);
    expect(cleanedIn(echo.events)).toHaveLength(1);
  });
});

describe('Cleanse Die in a run', () => {
  // Stains die 0's first face, then hits for 1. It has 1 HP left once the test is done with it.
  const STAINER: EnemyDefinition = { id: 'stainer', maxHp: 60, intents: [{ type: 'stain' }, { type: 'attack', amount: 1 }] };

  function runWith(dice: DieDefinition[]): RunConfig {
    const defaults = defaultRunConfig();
    return {
      ...defaults,
      battle: { ...defaults.battle, attacks: [...defaults.battle.attacks] },
      startingDice: dice,
      map: null,
      encounters: [
        { kind: 'normal', act: 1, groups: [[STAINER]] },
        { kind: 'boss', act: 1, groups: [[STAINER]] },
      ],
    };
  }

  function step(run: RunState, action: Parameters<typeof applyRunAction>[1], cfg: RunConfig, rng: Rng = noopRng) {
    const result = applyRunAction(run, action, cfg, rng);
    if (!result.ok) throw new Error(`Run action failed: ${result.error}`);
    return result.state;
  }
  const battle = (run: RunState, action: BattleAction, cfg: RunConfig) => step(run, { type: 'battle', action }, cfg);

  it('a cleaned face rolls clean the next turn and stays clean in the next fight', () => {
    const cfg = runWith([{ id: 'd', faces: ['red', 'blue'] }, fixedDie('blue')]);
    let run = createRun(cfg, noopRng).state;
    run = battle(run, { type: 'endTurn' }, cfg);
    expect(run.dice[0]!.faces).toEqual(['dirty', 'blue']);

    run = { ...run, battle: { ...run.battle!, pool: ['jade'] } };
    run = battle(run, { type: 'trigger', attackId: 'cleanseDie' }, cfg);
    expect(run.dice[0]!.faces).toEqual(['red', 'blue']);
    expect(run.stains).toEqual([]);

    // The next turn rolls the cleaned face (noopRng rolls face 0).
    run = battle(run, { type: 'endTurn' }, cfg);
    expect(run.battle!.pool).toContain('red');
    expect(run.battle!.pool).not.toContain('dirty');

    // Win the fight, then on to the next one: the face is still clean.
    run = { ...run, battle: { ...run.battle!, enemies: run.battle!.enemies.map((e) => ({ ...e, hp: 1, block: 0 })), pool: ['red'] } };
    const hit = cfg.battle.attacks.find((a) => Object.keys(a.cost).join() === 'red' && a.effects.some((e) => e.type === 'damage'))!;
    run = battle(run, { type: 'trigger', attackId: hit.id }, cfg);
    for (let guard = 0; run.phase !== 'battle' || run.stageIndex === 0; guard++) {
      expect(guard).toBeLessThan(10);
      if (run.phase === 'reward') run = step(run, { type: 'chooseReward', index: 0 }, cfg);
      else if (run.phase === 'shop') run = step(run, { type: 'leaveShop' }, cfg);
      else run = step(run, { type: 'continue' }, cfg);
    }
    expect(run.dice[0]!.faces).toEqual(['red', 'blue']);
    expect(run.battle!.pool[0]).toBe('red');
  });

  it('the bot finishes whole Floor 3 runs with White, mixing Jade and casting Cleanse Die', () => {
    let mixed = 0;
    let casts = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const cfg = runConfigFor('healer', 3, unlockedColorsFor(2), [], null, [], false);
      const rng = createSeededRng(seed);
      let run = createRun(cfg, rng, seed).state;
      for (let n = 0; run.phase !== 'victory' && run.phase !== 'defeat'; n++) {
        expect(n).toBeLessThan(5000);
        run = step(run, botAction(run, cfg), cfg, rng);
      }
      mixed += run.stats.tally.mixes.jade ?? 0;
      casts += run.stats.tally.casts.cleanseDie ?? 0;
    }
    expect(mixed).toBeGreaterThan(0);
    expect(casts).toBeGreaterThan(0);
  }, 60_000);
});
