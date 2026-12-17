import { describe, expect, it } from 'vitest';
import { defaultRunConfig, runConfigFor } from '../data/run';
import { createSeededRng } from './rng';
import { applyRunAction, createRun } from './run';
import { emptyRunStats } from './stats';
import { botAction } from './testBot';
import type { RunAction, RunConfig, RunState } from './types';

/** Plays a bot run on `seed`, returning its actions and the final state. */
function botRun(seed: number, cfg: RunConfig): { actions: RunAction[]; run: RunState } {
  const rng = createSeededRng(seed);
  let { state: run } = createRun(cfg, rng);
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
  let { state: run } = createRun(cfg, rng);
  for (const action of actions) {
    const result = applyRunAction(run, action, cfg, rng);
    if (!result.ok) throw new Error(result.error);
    run = result.state;
  }
  return run;
}

describe('run stats', () => {
  const cfg = defaultRunConfig();

  it('a new run starts with empty stats', () => {
    expect(createRun(cfg, createSeededRng(1)).state.stats).toEqual(emptyRunStats());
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
  });

  it('counts every turn of every fight, from the opening roll, and a replay rebuilds it', () => {
    for (const seed of [3, 7, 11]) {
      const { actions, run } = botRun(seed, cfg);
      const rng = createSeededRng(seed);
      let state = createRun(cfg, rng).state;
      expect(state.stats.turns).toBe(1);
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
  });

  it('a Reroll rolls the dice again without counting a turn', () => {
    const full = runConfigFor('apprentice');
    const rng = createSeededRng(1);
    const started = createRun(full, rng).state;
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
    let state = createRun(cfg, rng).state;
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
