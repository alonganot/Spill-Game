import { afterEach, describe, expect, it, vi } from 'vitest';
import { runConfigFor } from '../data/run';
import { applyRunAction, createRun, createSeededRng, type RunConfig, type RunState } from '../engine';
import { botAction } from '../engine/testBot';
import { DEFAULT_META, isFloorUnlocked, META_KEY, progressionSummary } from './metaSave';
import { getMeta, resetMetaStore } from './useMeta';
import { currentAchievementToast, resetAchievementToasts } from './achievementToasts';
import { grantRunAchievements, payUnconfirmedEnd, pendingMedal, recordFloorClear, settleFinishedRun, unconfirmedEssence, unconfirmedVictory, type RunView } from './useRun';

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
    const lost = playUntil(3, config, (r) => r.battle?.phase === 'defeat');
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
    const lost = playUntil(3, config, (r) => r.battle?.phase === 'defeat');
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
    expect(recordFloorClear({ floor: 1, seeded: false, characterId: 'apprentice' })).toEqual({ floor: 1, openedFloor: 2 });
    expect(getMeta()).toMatchObject({ highestFloorCleared: 1, selectedFloor: 2 });
    expect(recordFloorClear({ floor: 1, seeded: false, characterId: 'apprentice' })).toBeNull();
    expect(recordFloorClear({ floor: 2, seeded: false, characterId: 'apprentice' })).toEqual({ floor: 2, openedFloor: 3, color: 'white' });
    expect(getMeta().highestFloorCleared).toBe(2);
  });

  it('every won run gives its character that Floor medal, once', () => {
    stubStorage({ ...DEFAULT_META, highestFloorCleared: 2 });
    recordFloorClear({ floor: 1, seeded: false, characterId: 'warrior' });
    recordFloorClear({ floor: 1, seeded: false, characterId: 'warrior' });
    recordFloorClear({ floor: 2, seeded: false, characterId: 'tank' });
    expect(getMeta().characterFloorClears).toEqual({ warrior: [1], tank: [2] });
    recordFloorClear({ floor: 3, seeded: true, characterId: 'warrior' });
    expect(getMeta().characterFloorClears).toEqual({ warrior: [1], tank: [2] });
  });

  it('climbs Arena 2: Floors 6-10 open, can be picked, and their wins Flame-forge medals (Milestone 18)', () => {
    stubStorage({ ...DEFAULT_META, highestFloorCleared: 5, selectedFloor: 6 });
    for (const floor of [6, 7, 8, 9] as const) {
      expect(isFloorUnlocked(getMeta(), floor)).toBe(true);
      expect(isFloorUnlocked(getMeta(), (floor + 1) as 7)).toBe(false);
      expect(recordFloorClear({ floor, seeded: false, characterId: 'warrior' })).toMatchObject({ floor, openedFloor: floor + 1 });
      expect(getMeta().selectedFloor).toBe(floor + 1);
    }
    expect(recordFloorClear({ floor: 10, seeded: false, characterId: 'warrior' })).toEqual({ floor: 10 });
    expect(getMeta()).toMatchObject({ highestFloorCleared: 10, selectedFloor: 10 });
    expect(getMeta().characterFloorClears).toEqual({ warrior: [6, 7, 8, 9, 10] });
    expect(progressionSummary(getMeta()).breakdown.flameForged).toEqual({ done: 5, total: 45 });
    expect(progressionSummary(getMeta()).breakdown.medals.done).toBe(0);
  });

  it('a seeded run clears nothing', () => {
    stubStorage();
    expect(recordFloorClear({ floor: 1, seeded: true, characterId: 'apprentice' })).toBeNull();
    expect(getMeta().highestFloorCleared).toBe(0);
  });

  it('keeps Essence and unlocks when clearing', () => {
    stubStorage({ ...DEFAULT_META, essence: 777, unlocked: ['apprentice', 'tank'] });
    recordFloorClear({ floor: 1, seeded: false, characterId: 'apprentice' });
    expect(getMeta()).toMatchObject({ essence: 777, unlocked: ['apprentice', 'tank'], highestFloorCleared: 1 });
  });

  it('spots a won final fight that was left before Finish run, and nothing else', () => {
    // A run with a single, weak fight: winning it is the final fight.
    const one: RunConfig = {
      ...config,
      encounters: [{ kind: 'boss', act: 1, groups: [[{ id: 'puddleSlime', maxHp: 1, intents: [{ type: 'attack', amount: 1 }] }]] }],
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

  it('names the medal a won final fight earns, new or already held; none for seeded runs or other fights', () => {
    const one: RunConfig = {
      ...config,
      encounters: [{ kind: 'boss', act: 1, groups: [[{ id: 'puddleSlime', maxHp: 1, intents: [{ type: 'attack', amount: 1 }] }]] }],
    };
    const won = playUntil(3, one, (r) => r.battle?.phase === 'victory');
    const view = { run: won, floor: 3 as const, seeded: false, characterId: 'warrior' as const };
    expect(pendingMedal(view, {})).toEqual({ floor: 3, characterId: 'warrior', isNew: true });
    expect(pendingMedal(view, { tank: [3], warrior: [1] })?.isNew).toBe(true);
    expect(pendingMedal(view, { warrior: [1, 3] })).toEqual({ floor: 3, characterId: 'warrior', isNew: false });
    expect(pendingMedal({ ...view, seeded: true }, {})).toBeNull();
    const wonFight1 = playUntil(1, config, (r) => r.battle?.phase === 'victory');
    expect(pendingMedal({ ...view, run: wonFight1 }, {})).toBeNull();
  });

  describe('medals on the real run-end paths', () => {
    const one: RunConfig = {
      ...config,
      encounters: [{ kind: 'boss', act: 1, groups: [[{ id: 'puddleSlime', maxHp: 1, intents: [{ type: 'attack', amount: 1 }] }]] }],
    };
    /** A view of a one-fight run whose final fight is won but not finished. */
    function wonView(seeded = false): RunView {
      const run = playUntil(3, one, (r) => r.battle?.phase === 'victory');
      return { run, config: one, seed: 3, seeded, startedAt: 1, actionCount: 9, floor: 2, characterId: 'tank', floorClear: null, essence: null } as unknown as RunView;
    }

    it('leaving a won final fight before Finish run still gives the medal', () => {
      stubStorage({ ...DEFAULT_META, highestFloorCleared: 1 });
      payUnconfirmedEnd(wonView());
      expect(getMeta().characterFloorClears).toEqual({ tank: [2] });
    });

    it('the action that ends the run gives the medal and reports the clear', () => {
      stubStorage({ ...DEFAULT_META, highestFloorCleared: 1 });
      const view = wonView();
      const finished = applyRunAction(view.run, { type: 'continue' }, one, () => 0);
      if (!finished.ok) throw new Error(finished.error);
      const settled = settleFinishedRun({ ...view, run: finished.state });
      expect(getMeta().characterFloorClears).toEqual({ tank: [2] });
      expect(settled.floorClear).toEqual({ floor: 2, openedFloor: 3, color: 'white' });
      expect(settled.essence?.total).toBeGreaterThan(0);
    });

    it('remembers the enemy the run ended on, for the main menu, whether or not the end is confirmed', () => {
      stubStorage({ ...DEFAULT_META, highestFloorCleared: 1 });
      payUnconfirmedEnd(wonView());
      expect(getMeta().lastFoe).toBe('puddleSlime');
      stubStorage({ ...DEFAULT_META, lastFoe: 'theBlot' });
      const view = wonView();
      const finished = applyRunAction(view.run, { type: 'continue' }, one, () => 0);
      if (!finished.ok) throw new Error(finished.error);
      settleFinishedRun({ ...view, run: finished.state });
      expect(getMeta().lastFoe).toBe('puddleSlime');
    });

    it('a seeded run gives no medal either way', () => {
      stubStorage({ ...DEFAULT_META, highestFloorCleared: 1 });
      payUnconfirmedEnd(wonView(true));
      const view = wonView(true);
      const finished = applyRunAction(view.run, { type: 'continue' }, one, () => 0);
      if (!finished.ok) throw new Error(finished.error);
      settleFinishedRun({ ...view, run: finished.state });
      expect(getMeta().characterFloorClears).toEqual({});
    });
  });
});

describe('run achievements (Milestone 16)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetMetaStore();
    resetAchievementToasts();
  });

  function stubStorage() {
    // Earlier tests' Floor clears queued toasts of their own.
    resetAchievementToasts();
    const items = new Map<string, string>([[META_KEY, JSON.stringify(DEFAULT_META)]]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    });
  }

  /** A fight where the next End turn fills the pool (Palette Overflow). */
  function overflowStep() {
    const run = createRun(config, createSeededRng(4)).state;
    const full = { ...run, battle: { ...run.battle!, pool: Array(config.battle.maxPoolSize).fill('red') } };
    const action = { type: 'battle', action: { type: 'endTurn' } } as const;
    const result = applyRunAction(full, action, config, createSeededRng(4));
    if (!result.ok) throw new Error(result.error);
    return { full, action, result };
  }

  it('grants what an action earns, once, and queues its toast', () => {
    stubStorage();
    const { full, action, result } = overflowStep();
    grantRunAchievements({ seeded: false, config }, full, action, result);
    const at = getMeta().achievements.palette_overflow;
    expect(at).toBeTypeOf('number');
    expect(currentAchievementToast()).toBe('palette_overflow');
    grantRunAchievements({ seeded: false, config }, full, action, result);
    expect(getMeta().achievements.palette_overflow).toBe(at);
  });

  it('a seeded run earns nothing', () => {
    stubStorage();
    const { full, action, result } = overflowStep();
    grantRunAchievements({ seeded: true, config }, full, action, result);
    expect(getMeta().achievements).toEqual({});
    expect(currentAchievementToast()).toBeNull();
  });
});
