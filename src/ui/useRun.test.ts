import { afterEach, describe, expect, it, vi } from 'vitest';
import { runConfigFor } from '../data/run';
import { applyRunAction, createRun, createSeededRng, type RunConfig, type RunState } from '../engine';
import { botAction } from '../engine/testBot';
import { DEFAULT_META, META_KEY } from './metaSave';
import { getMeta, resetMetaStore } from './useMeta';
import { recordFloorClear, unconfirmedEssence, unconfirmedVictory } from './useRun';

const config = runConfigFor('apprentice');

/** Plays with the bot until `stop` says so (or the run ends). */
function playUntil(seed: number, cfg: RunConfig, stop: (run: RunState) => boolean): RunState {
  const rng = createSeededRng(seed);
  let run = createRun(cfg, rng).state;
  for (let i = 0; i < 20000 && !stop(run) && run.phase !== 'victory' && run.phase !== 'defeat'; i++) {
    run = applyRunAction(run, botAction(run, cfg), cfg, rng).state;
  }
  return run;
}

describe('unconfirmedEssence', () => {
  it("pays a lost fight left at the defeat popup what See results would pay", () => {
    const lost = playUntil(2, config, (r) => r.battle?.phase === 'defeat');
    expect(lost.battle?.phase).toBe('defeat');
    const confirmed = applyRunAction(lost, { type: 'continue' }, config, () => 0);
    if (!confirmed.ok) throw new Error(confirmed.error);
    const reward = unconfirmedEssence(lost, config, false);
    expect(reward).not.toBeNull();
    expect(reward!.fightsWon).toBe(lost.stageIndex);
    expect(reward!.total).toBe(Math.floor(lost.gold / 5) + lost.stageIndex * 3);
  });

  it('pays nothing while a fight is going, after a fight that was won mid-run, or for a seeded run', () => {
    const fresh = createRun(config, createSeededRng(1)).state;
    expect(unconfirmedEssence(fresh, config, false)).toBeNull();
    const wonFight1 = playUntil(1, config, (r) => r.battle?.phase === 'victory');
    expect(wonFight1.battle?.phase).toBe('victory');
    expect(unconfirmedEssence(wonFight1, config, false)).toBeNull();
    const lost = playUntil(2, config, (r) => r.battle?.phase === 'defeat');
    expect(unconfirmedEssence(lost, config, true)).toBeNull();
  });

  it('pays nothing once the run is over (See results already paid it)', () => {
    const over = playUntil(2, config, () => false);
    expect(['victory', 'defeat']).toContain(over.phase);
    expect(unconfirmedEssence(over, config, false)).toBeNull();
  });
});

describe('Floor clears', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetMetaStore();
  });

  function stubStorage(meta: object = DEFAULT_META) {
    const items = new Map<string, string>([[META_KEY, JSON.stringify(meta)]]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    });
    resetMetaStore();
  }

  it('a won run clears its Floor once, opening the next one', () => {
    stubStorage();
    expect(recordFloorClear({ floor: 1, seeded: false })).toEqual({ floor: 1, openedFloor: 2 });
    expect(getMeta()).toMatchObject({ highestFloorCleared: 1, selectedFloor: 2 });
    expect(recordFloorClear({ floor: 1, seeded: false })).toBeNull();
    expect(recordFloorClear({ floor: 2, seeded: false })).toEqual({ floor: 2, openedFloor: 3, color: 'white' });
    expect(getMeta().highestFloorCleared).toBe(2);
  });

  it('a seeded run clears nothing', () => {
    stubStorage();
    expect(recordFloorClear({ floor: 1, seeded: true })).toBeNull();
    expect(getMeta().highestFloorCleared).toBe(0);
  });

  it('keeps Essence and unlocks when clearing', () => {
    stubStorage({ ...DEFAULT_META, essence: 777, unlocked: ['apprentice', 'tank'] });
    recordFloorClear({ floor: 1, seeded: false });
    expect(getMeta()).toMatchObject({ essence: 777, unlocked: ['apprentice', 'tank'], highestFloorCleared: 1 });
  });

  it('spots a won final fight that was left before Finish run, and nothing else', () => {
    // A run with a single, weak fight: winning it is the final fight.
    const one: RunConfig = {
      ...config,
      encounters: [{ kind: 'boss', act: 1, groups: [[{ id: 'puddleSlime', name: 'Slime', maxHp: 1, intents: [{ type: 'attack', amount: 1 }] }]] }],
    };
    const won = playUntil(3, one, (r) => r.battle?.phase === 'victory');
    expect(won.battle?.phase).toBe('victory');
    expect(unconfirmedVictory(won)).toBe(true);
    const finished = applyRunAction(won, { type: 'continue' }, one, () => 0);
    if (!finished.ok) throw new Error(finished.error);
    expect(finished.state.phase).toBe('victory');
    expect(unconfirmedVictory(finished.state)).toBe(false);
    // Winning fight 1 of a 15-fight run is not the end.
    const wonFight1 = playUntil(1, config, (r) => r.battle?.phase === 'victory');
    expect(unconfirmedVictory(wonFight1)).toBe(false);
    expect(unconfirmedVictory(createRun(config, createSeededRng(1)).state)).toBe(false);
  });
});
