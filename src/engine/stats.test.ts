import { describe, expect, it } from 'vitest';
import { defaultRunConfig, runConfigFor } from '../data/run';
import { createSeededRng } from './rng';
import { applyRunAction, createRun, nextNodes } from './run';
import { EMPTY_TALLY, emptyRunStats } from './stats';
import { botAction } from './testBot';
import type { BattleAction, BattleEvent, BattleState, EnemyDefinition, RunAction, RunConfig, RunState } from './types';

/** Plays a bot run on `seed`, returning its actions and the final state. */
function botRun(seed: number, cfg: RunConfig): { actions: RunAction[]; run: RunState } {
  const rng = createSeededRng(seed);
  let { state: run } = createRun(cfg, rng, seed);
  const actions: RunAction[] = [];
  for (let guard = 0; guard < 20000 && run.phase !== 'victory' && run.phase !== 'defeat'; guard++) {
    const action = botAction(run, cfg);
    const result = applyRunAction(run, action, cfg, rng);
    if (!result.ok) throw new Error(`${JSON.stringify(action)} failed with ${result.error}`);
    actions.push(action);
    run = result.state;
  }
  return { actions, run };
}

function replay(seed: number, cfg: RunConfig, actions: readonly RunAction[]): RunState {
  const rng = createSeededRng(seed);
  let { state: run } = createRun(cfg, rng, seed);
  for (const action of actions) {
    const result = applyRunAction(run, action, cfg, rng);
    if (!result.ok) throw new Error(result.error);
    run = result.state;
  }
  return run;
}

/** A map run on `seed`, in the fight of its first row 1 node. */
function firstFight(cfg: RunConfig, seed = 1): RunState {
  const rng = createSeededRng(seed);
  const { state } = createRun(cfg, rng, seed);
  const result = applyRunAction(state, { type: 'chooseNode', nodeId: nextNodes(state)[0]!.id }, cfg, rng);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

/** How many of each enemy id. */
function idCounts(enemies: readonly Pick<EnemyDefinition, 'id'>[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const { id } of enemies) counts[id] = (counts[id] ?? 0) + 1;
  return counts;
}

describe('run stats', () => {
  const cfg = defaultRunConfig();

  it('a new run starts with empty stats, on turn 0 until its first fight rolls', () => {
    const { state } = createRun(cfg, createSeededRng(1), 1);
    expect(state.stats).toEqual({ ...emptyRunStats(true), turns: 0 });
    const fight = firstFight(cfg);
    expect(fight.stats.turns).toBe(1);
    expect(fight.stats.tally.met).toEqual(idCounts(fight.stages[0]!.enemies));
  });

  it('a run without a map is already on turn 1, its first fight met', () => {
    const fixed = { ...cfg, map: null };
    const { state } = createRun(fixed, createSeededRng(1));
    expect(state.stats).toEqual({ ...emptyRunStats(), tally: { ...EMPTY_TALLY, met: idCounts(state.stages[0]!.enemies) } });
  });

  it('count mixes, dice bought, and cap upgrades from the actions, and a replay rebuilds them', () => {
    for (const seed of [3, 7, 11]) {
      const { actions, run } = botRun(seed, cfg);
      const mixes = actions.filter((a) => a.type === 'battle' && a.action.type === 'mix').length;
      expect(run.stats.mixes).toBe(mixes);
      expect(run.stats.diceBought).toBe(actions.filter((a) => a.type === 'buyDie').length);
      expect(run.stats.capUpgrades).toBe(actions.filter((a) => a.type === 'buyCapUpgrade').length);
      const spent = Object.values(run.stats.colorsSpent).reduce((sum, n) => sum + (n ?? 0), 0);
      expect(spent).toBeGreaterThanOrEqual(2 * mixes);
      expect(replay(seed, cfg, actions).stats).toEqual(run.stats);
    }
  }, 30_000); // Whole bot runs, a shop after every fight.

  it('counts every turn of every fight, from the opening roll, and a replay rebuilds it', () => {
    for (const seed of [3, 7, 11]) {
      const { actions, run } = botRun(seed, cfg);
      const rng = createSeededRng(seed);
      let state = createRun(cfg, rng, seed).state;
      expect(state.stats.turns).toBe(0);
      let past = 0;
      for (const action of actions) {
        const before = state;
        state = (applyRunAction(state, action, cfg, rng) as { state: RunState }).state;
        if (before.battle && !state.battle) past += before.battle.turn;
        expect(state.stats.turns).toBe(past + (state.battle?.turn ?? 0));
      }
      expect(run.stageIndex).toBeGreaterThan(0);
      expect(replay(seed, cfg, actions).stats.turns).toBe(run.stats.turns);
    }
  }, 30_000); // Whole bot runs, a shop after every fight.

  it('a Reroll rolls the dice again without counting a turn', () => {
    const full = runConfigFor('apprentice');
    const rng = createSeededRng(1);
    const started = firstFight(full);
    const run: RunState = { ...started, battle: { ...started.battle!, pool: ['violet'] } };
    const rerolled = applyRunAction(run, { type: 'battle', action: { type: 'trigger', attackId: 'reroll', target: 0 } }, full, rng);
    if (!rerolled.ok) throw new Error(rerolled.error);
    expect(rerolled.events.some((e) => e.type === 'rerolled')).toBe(true);
    expect(rerolled.state.stats.turns).toBe(1);
    const ended = applyRunAction(rerolled.state, { type: 'battle', action: { type: 'endTurn' } }, full, rng);
    if (!ended.ok) throw new Error(ended.error);
    expect(ended.state.stats.turns).toBe(2);
  });

  it('a fight restarts its own counters; Block and shop gold add up over the run', () => {
    const { actions, run } = botRun(5, cfg);
    const rng = createSeededRng(5);
    let state = createRun(cfg, rng, 5).state;
    let gold = 0;
    for (const action of actions) {
      const before = state;
      state = (applyRunAction(state, action, cfg, rng) as { state: RunState }).state;
      if (before.phase === 'shop') gold += before.gold - state.gold;
      if (before.battle === null && state.battle) expect(state.stats.battle.mixes).toBe(0);
    }
    expect(run.stats.shopGoldSpent).toBe(gold);
    expect(run.stats.blockGained).toBeGreaterThanOrEqual(0);
  });
});

describe('the Journal tally (Milestone 21)', () => {
  const sum = (counts: Readonly<Record<string, number | undefined>>) => Object.values(counts).reduce<number>((n, c) => n + (c ?? 0), 0);

  it.each([
    ['no pet', runConfigFor('apprentice', 1)],
    ['Smear', runConfigFor('venom', 1, undefined, [], 'smear')],
    ['Gilt on Floor 6', runConfigFor('warrior', 6, undefined, [], 'gilt')],
  ])('matches a separate count of whole bot runs, and a replay rebuilds it (%s)', (_, cfg) => {
    for (const seed of [3, 7, 11]) {
      const { actions, run } = botRun(seed, cfg);
      const rng = createSeededRng(seed);
      const started = createRun(cfg, rng, seed);
      let state = started.state;
      const events: BattleEvent[] = [...started.events];
      const met = [...(state.stages[0]?.enemies ?? [])];
      const beaten: EnemyDefinition[] = [];
      let hpLost = 0;
      let gold = 0;
      for (const action of actions) {
        const before = state;
        const result = applyRunAction(state, action, cfg, rng);
        if (!result.ok) throw new Error(result.error);
        state = result.state;
        events.push(...result.events);
        // An event's choice counts what it nets, never less than nothing (a lost bet gains no gold).
        if (before.phase === 'event') gold += Math.max(0, state.gold - before.gold);
        else if (before.phase !== 'shop') gold += state.gold - before.gold;
        if (!before.battle && state.battle) met.push(...state.stages[state.stageIndex]!.enemies);
        if (before.battle && !state.battle) {
          // The fight is over: whoever is at 0 HP was defeated, and the HP gone was lost.
          const { enemies } = before.battle;
          beaten.push(...before.stages[before.stageIndex]!.enemies.filter((_, i) => enemies[i]!.hp <= 0));
          hpLost += enemies.reduce((n, e) => n + e.maxHp - e.hp, 0);
        }
      }
      const healed = events.reduce((n, e) => (e.type === 'healed' && e.target === 'enemy' ? n + e.amount : n), 0);
      const poison = events.reduce((n, e) => (e.type === 'statusApplied' && e.target === 'enemy' && e.status === 'poison' ? n + e.stacks : n), 0);
      const { tally } = run.stats;
      expect(tally.met).toEqual(idCounts(met));
      expect(tally.defeated).toEqual(idCounts(beaten));
      expect(tally).toMatchObject({ gold, damage: hpLost + healed, poison });
      expect(sum(tally.mixes)).toBe(run.stats.mixes);
      expect(sum(tally.casts)).toBe(events.filter((e) => e.type === 'triggered' || e.type === 'echoed').length);
      expect(replay(seed, cfg, actions).stats.tally).toEqual(tally);
    }
  }, 30_000); // Whole bot runs, a shop after every fight.

  const full = runConfigFor('apprentice');
  /** Fight 1 with `patch` on its battle, then `actions`, one by one. */
  function fight(patch: (battle: BattleState) => Partial<BattleState>, actions: readonly BattleAction[], run: Partial<RunState> = {}): RunState {
    const started = firstFight(full);
    let state: RunState = { ...started, ...run, battle: { ...started.battle!, ...patch(started.battle!) } };
    for (const action of actions) {
      const result = applyRunAction(state, { type: 'battle', action }, full, createSeededRng(1));
      if (!result.ok) throw new Error(result.error);
      state = result.state;
    }
    return state;
  }
  const cast = (attackId: string): BattleAction => ({ type: 'trigger', attackId, target: 0 });

  it('a + cast counts for its spell, and Echo Cast for itself and its copy', () => {
    const echo = full.battle.attacks.find((a) => a.effects.some((e) => e.type === 'echo'))!;
    const pool = [...Object.entries(echo.cost).flatMap(([c, n]) => Array(n).fill(c)), 'green'];
    const { tally } = fight(() => ({ pool }), [cast('thorn'), cast(echo.id)], { upgradedSpells: ['thorn'] }).stats;
    expect(tally.casts).toEqual({ thorn: 2, [echo.id]: 1 });
    expect(tally.poison).toBeGreaterThan(0);
  });

  it('keeps the colors mixed for the fight, and the enemies your spells hit for the turn (Milestone 29)', () => {
    const tough = (b: BattleState) => ({ pool: ['red', 'blue', 'red', 'blue', 'red'] as BattleState['pool'], enemies: b.enemies.map((e) => ({ ...e, hp: 500, maxHp: 500 })) });
    const mix: BattleAction = { type: 'mix', colors: ['red', 'blue'] };
    const turn = fight(tough, [mix, mix, cast('ember')]).stats.battle;
    expect(turn).toMatchObject({ colorsMixed: ['purple'], spellHitThisTurn: [0] });
    const next = fight(tough, [mix, mix, cast('ember'), { type: 'endTurn' }]).stats.battle;
    expect(next).toMatchObject({ colorsMixed: ['purple'], spellHitThisTurn: [] });
  });

  it('counts a mix by the color it makes', () => {
    const { tally } = fight(() => ({ pool: ['red', 'blue'] }), [{ type: 'mix', colors: ['red', 'blue'] }]).stats;
    expect(tally.mixes).toEqual({ purple: 1 });
  });

  it('counts a kill by a Poison tick, and only the HP it really took', () => {
    const { tally } = fight(
      (b) => ({ enemies: b.enemies.map((e) => ({ ...e, hp: 2, statuses: { poison: 9, burn: 0 } })) }),
      [{ type: 'endTurn' }],
    ).stats;
    expect(tally.defeated).toEqual(tally.met);
    expect(tally.damage).toBe(2 * sum(tally.met));
  });

  it("counts Smear's Poison on fight 1's first turn", () => {
    const smear = runConfigFor('apprentice', 1, undefined, [], 'smear');
    const state = firstFight(smear);
    expect(state.stats.tally.poison).toBe(state.battle!.enemies.reduce((n, e) => n + e.statuses.poison, 0));
    expect(state.stats.tally.poison).toBeGreaterThan(0);
  });
});
