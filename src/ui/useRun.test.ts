import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ESSENCE } from '../data/economy';
import { CHROMA } from '../data/cosmetics';
import { AD_REVIVE, GEM_REVIVE, runConfigFor } from '../data/run';
import { applyRunAction, createRun, createSeededRng, nextNodes, onFinalFight, reviveHp, runEssence, runStep, type RunAction, type RunConfig, type RunState, type RunTally } from '../engine';
import { botAction } from '../engine/testBot';
import { DEFAULT_META, gemBalance, isFloorUnlocked, isGemRevivePaid, META_KEY, progressionSummary } from './metaSave';
import { changeMeta, getMeta, resetMetaStore } from './useMeta';
import { dailySetup, setupConfig, type RunSetup } from './runSave';
import { currentAchievementToast, resetAchievementToasts } from './achievementToasts';
import { advanceView, chargeGemRevive, journalWithRun, endIfLeft, grantRunAchievements, isNewEndlessBest, persist, payUnconfirmedEnd, pendingMedal, recordFloorClear, restoreView, settleFinishedRun, startView, unconfirmedVictory, viewSetup, type RunView } from './useRun';

const config = runConfigFor('apprentice');

/** Plays with the bot until `stop` says so (or the run ends). */
function playUntil(seed: number, cfg: RunConfig, stop: (run: RunState) => boolean): RunState {
  const rng = createSeededRng(seed);
  let run = createRun(cfg, rng, seed).state;
  for (let i = 0; i < 20000 && !stop(run) && run.phase !== 'victory' && run.phase !== 'defeat'; i++) {
    run = applyRunAction(run, botAction(run, cfg), cfg, rng).state;
  }
  return run;
}

/** A run left at its defeat popup: the first seed the bot loses, so a balance change can't turn it into a win. */
function lostRun(cfg: RunConfig): RunState {
  for (let seed = 1; seed <= 50; seed++) {
    const run = playUntil(seed, cfg, (r) => r.battle?.phase === 'defeat');
    if (run.battle?.phase === 'defeat') return run;
  }
  throw new Error('the bot lost none of 50 runs');
}

/** The Essence leaving `run` now would pay. */
function unconfirmedEssence(run: RunState, cfg: RunConfig, seeded: boolean) {
  const ended = endIfLeft(run, cfg);
  return ended && runEssence(ended.result.state, cfg, ESSENCE, seeded);
}

describe('leaving a finished fight unconfirmed', () => {
  it("pays a lost fight left at the defeat popup what See results would pay", () => {
    const lost = lostRun(config);
    expect(lost.battle?.phase).toBe('defeat');
    const confirmed = applyRunAction(lost, { type: 'continue' }, config, () => 0);
    if (!confirmed.ok) throw new Error(confirmed.error);
    const reward = unconfirmedEssence(lost, config, false);
    expect(reward).not.toBeNull();
    expect(reward!.steps).toBe(lost.route!.steps);
    expect(reward!.total).toBe(Math.floor(lost.gold / 5) + lost.route!.steps * 3);
  });

  it('pays nothing while a fight is going, after a fight that was won mid-run, or for a seeded run', () => {
    const fresh = createRun(config, createSeededRng(1)).state;
    expect(unconfirmedEssence(fresh, config, false)).toBeNull();
    const wonFight1 = playUntil(1, config, (r) => r.battle?.phase === 'victory');
    expect(wonFight1.battle?.phase).toBe('victory');
    expect(unconfirmedEssence(wonFight1, config, false)).toBeNull();
    const lost = lostRun(config);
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
    expect(recordFloorClear({ floor: 10, seeded: false, characterId: 'warrior' })).toEqual({ floor: 10, color: 'rainbow' });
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
      map: null,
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
      map: null,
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
      map: null,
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

    it('leaving a won final fight before Finish run still earns the win achievements, except on a seeded run', () => {
      stubStorage({ ...DEFAULT_META, highestFloorCleared: 1 });
      payUnconfirmedEnd(wonView(true));
      expect(getMeta().achievements).not.toHaveProperty('minimalist');
      payUnconfirmedEnd(wonView());
      expect(getMeta().achievements).toHaveProperty('minimalist');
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

    it.each([
      ['leaving first, then finishing', [true, false]],
      ['finishing, then leaving', [false, true]],
    ])('a won run pays its Essence and Chroma once, %s', (_, order) => {
      stubStorage({ ...DEFAULT_META, highestFloorCleared: 1 });
      const view = wonView();
      const finished = applyRunAction(view.run, { type: 'continue' }, one, () => 0);
      if (!finished.ok) throw new Error(finished.error);
      const total = runEssence(finished.state, one, ESSENCE, false)!.total;
      for (const leave of order) {
        if (leave) payUnconfirmedEnd(view);
        else settleFinishedRun({ ...view, run: finished.state, actionCount: view.actionCount + 1 });
      }
      expect(getMeta()).toMatchObject({ essence: total, chroma: total * CHROMA.perRunEssence, lifetimeChroma: total * CHROMA.perRunEssence });
    });

    it('a seeded run pays no Chroma either way', () => {
      stubStorage({ ...DEFAULT_META, highestFloorCleared: 1 });
      payUnconfirmedEnd(wonView(true));
      const view = wonView(true);
      const finished = applyRunAction(view.run, { type: 'continue' }, one, () => 0);
      if (!finished.ok) throw new Error(finished.error);
      settleFinishedRun({ ...view, run: finished.state });
      expect(getMeta()).toMatchObject({ essence: 0, chroma: 0, lifetimeChroma: 0 });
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
    // A run without a map starts in its first fight.
    const run = createRun({ ...config, map: null }, createSeededRng(4)).state;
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

describe('Endless Mode (Milestone 20)', () => {
  const foe = { id: 'puddleSlime', maxHp: 1, intents: [{ type: 'attack' as const, amount: 1 }] };
  const floor2 = runConfigFor('tank', 2);
  // 15 fights of one weak enemy, and the same in Endless, so the bot always gets there. A fixed list of fights (no
  // map), so the fight numbers below are easy to follow; the map's Endless is checked on its own at the end.
  const easy: RunConfig = {
    ...floor2,
    map: null,
    encounters: floor2.encounters.map(({ kind, act }) => ({ kind, act, groups: [[foe]] })),
    endless: { ...floor2.endless!, slots: floor2.endless!.slots.map(({ kind, act }) => ({ kind, act, groups: [[foe]] })) },
  };

  beforeEach(() => {
    const items = new Map<string, string>([[META_KEY, JSON.stringify({ ...DEFAULT_META, highestFloorCleared: 1, selectedFloor: 2 })]]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    });
    resetMetaStore();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    resetMetaStore();
    resetAchievementToasts();
  });

  function firstView(cfg: RunConfig, patch: Partial<RunView> = {}): RunView {
    const rng = createSeededRng(3);
    const { state, events } = createRun(cfg, rng, 3);
    return {
      runId: 1,
      seed: 3,
      seeded: false,
      characterId: 'tank',
      floor: 2,
      unlockedColors: ['red', 'blue', 'green'],
      unlockedDice: [],
      pet: null,
      unlockedTertiaries: [],
      rainbowUnlocked: false,
      config: cfg,
      startedAt: 1,
      rng,
      run: state,
      events,
      lastRoll: null,
      prevBattle: null,
      petUpgrades: [],
      petCleans: [],
      error: null,
      actionCount: 0,
      actions: [],
      essence: null,
      endlessEssence: null,
      floorClear: null,
      endlessStart: null,
      reviveCharge: null,
      ...patch,
    };
  }

  /** What `useRun`'s dispatch does with an action that goes through. */
  function dispatch(view: RunView, action: RunAction): RunView {
    const result = applyRunAction(view.run, action, view.config, view.rng);
    if (!result.ok) throw new Error(`${action.type}: ${result.error}`);
    return advanceView(view, action, result);
  }

  function playView(view: RunView, stop: (run: RunState) => boolean): RunView {
    let next = view;
    for (let i = 0; i < 20000 && !stop(next.run); i++) next = dispatch(next, botAction(next.run, next.config, { endless: true }));
    expect(stop(next.run)).toBe(true);
    return next;
  }

  const wonFight = (n: number) => (run: RunState) => run.stageIndex === n - 1 && run.battle?.phase === 'victory';
  /** Two Endless fights won, the second not confirmed yet. */
  const twoWon = () => playView(firstView(easy), wonFight(17));
  // Floor 2 pays x1.25: 2 fights x 3 = 6, so 7.
  const TWO_WON = 7;

  it('continuing pays the win right then, exactly as finishing would', () => {
    const won = playView(firstView(easy), wonFight(15));
    expect(getMeta().essence).toBe(0);
    const on = dispatch(won, { type: 'enterEndless' });
    const meta = getMeta();
    expect(on.essence).toMatchObject({ steps: 15, victory: 30 });
    expect(meta.essence).toBe(on.essence!.total);
    expect(meta.chroma).toBe(on.essence!.total * CHROMA.perRunEssence);
    expect(meta).toMatchObject({ highestFloorCleared: 2, characterFloorClears: { tank: [2] }, bestEndless: {} });
    expect(on.floorClear).toEqual({ floor: 2, openedFloor: 3, color: 'white' });
    expect(on.endlessEssence).toBeNull();
    const finished = applyRunAction(won.run, { type: 'continue' }, easy, () => 0);
    expect(finished.ok && runEssence(finished.state, easy, ESSENCE, false)).toEqual(on.essence);
  });

  it.each([
    ['End run', (v: RunView) => void dispatch(v, { type: 'endRun' })],
    ['a restart, a new run, or Abandon run', (v: RunView) => payUnconfirmedEnd(v)],
  ])('%s pays the Endless fights once, on top of the win', (_, leave) => {
    const view = twoWon();
    const win = view.essence!.total;
    expect(getMeta().essence).toBe(win);
    leave(view);
    expect(getMeta().essence).toBe(win + TWO_WON);
    expect(getMeta().lastFoe).toBe('puddleSlime');
    leave(view);
    expect(getMeta().essence).toBe(win + TWO_WON);
    expect(getMeta().chroma).toBe((win + TWO_WON) * CHROMA.perRunEssence);
    expect(getMeta().highestFloorCleared).toBe(2);
  });

  it('a run that ended pays nothing more when it is left', () => {
    const over = dispatch(twoWon(), { type: 'endRun' });
    expect(over.endlessEssence).toMatchObject({ steps: 2, total: TWO_WON });
    expect(over.essence).toMatchObject({ steps: 15 });
    const { essence, chroma } = getMeta();
    expect(chroma).toBe(essence * CHROMA.perRunEssence);
    payUnconfirmedEnd(over);
    expect(getMeta()).toMatchObject({ essence, chroma });
  });

  it('a loss pays the same whether or not See results is pressed, and keeps the win', () => {
    const view = playView(firstView(easy), (r) => r.stageIndex === 17 && r.battle?.phase === 'player');
    const lost: RunView = { ...view, run: { ...view.run, battle: { ...view.run.battle!, phase: 'defeat' } } };
    const win = view.essence!.total;
    const over = dispatch(lost, { type: 'continue' });
    expect(over.run.phase).toBe('defeat');
    expect(over.endlessEssence?.total).toBe(TWO_WON);
    expect(over.floorClear).toEqual(view.floorClear);
    payUnconfirmedEnd(lost);
    expect(getMeta().essence).toBe(win + TWO_WON);
    expect(getMeta().chroma).toBe((win + TWO_WON) * CHROMA.perRunEssence);
    expect(getMeta().characterFloorClears).toEqual({ tank: [2] });
  });

  it('saves the best as each Endless fight starts, and shows no Finish run or medal there', () => {
    const shop = playView(firstView(easy), (r) => r.endless !== null && r.phase === 'shop');
    expect(getMeta().bestEndless).toEqual({});
    const fight16 = dispatch(shop, { type: 'leaveShop' });
    expect(getMeta().bestEndless).toEqual({ tank: { step: 16, floor: 2 } });
    const won = playView(fight16, wonFight(16));
    expect(onFinalFight(won.run)).toBe(false);
    expect(unconfirmedVictory(won.run)).toBe(false);
    expect(pendingMedal(won, {})).toBeNull();
    playView(won, (r) => r.stageIndex === 16 && r.battle !== null);
    resetMetaStore();
    expect(getMeta().bestEndless).toEqual({ tank: { step: 17, floor: 2 } });
  });

  it.each([
    ['none', undefined, true],
    ['a lower one', 16, true],
    ['a tie', 17, false],
    ['a higher one', 20, false],
  ])('New best against %s from before the run', (_, fight, expected) => {
    if (fight) changeMeta((m) => ({ ...m, bestEndless: { tank: { step: fight, floor: 1 }, warrior: { step: 30, floor: 1 } } }));
    const over = dispatch(twoWon(), { type: 'endRun' });
    expect(isNewEndlessBest(over)).toBe(expected);
    // The saved best agrees: this run's fight and Floor only when it beat the old one.
    expect(getMeta().bestEndless.tank).toEqual(expected ? { step: 17, floor: 2 } : { step: fight, floor: 1 });
  });

  it('has no New best before the first Endless fight, or for a seeded run', () => {
    const shop = playView(firstView(easy), (r) => r.endless !== null && r.phase === 'shop');
    expect(isNewEndlessBest(dispatch(shop, { type: 'endRun' }))).toBe(false);
    const seeded = dispatch(playView(firstView(easy, { seeded: true }), wonFight(17)), { type: 'endRun' });
    expect(isNewEndlessBest(seeded)).toBe(false);
  });

  it('a seeded run can go Endless, but pays nothing and sets no best', () => {
    const over = dispatch(playView(firstView(easy, { seeded: true }), wonFight(17)), { type: 'endRun' });
    expect(over.essence).toBeNull();
    expect(over.endlessEssence).toBeNull();
    expect(getMeta()).toMatchObject({ essence: 0, chroma: 0, bestEndless: {}, highestFloorCleared: 1, characterFloorClears: {} });
  });

  it('a reload repays nothing, and the run still pays its Endless fights once', () => {
    // A real run, since a reload rebuilds its config from the setup.
    const cfg = runConfigFor('support', 1, ['red', 'blue', 'green'], [], null, [], false);
    let live = firstView(cfg);
    const inEndless = (r: RunState) => (r.endless?.won ?? 0) >= 1 && r.phase === 'map';
    // The bot wins most of these runs, but not every seed.
    for (let seed = 1; seed <= 10 && !inEndless(live.run); seed++) {
      // A new player each time, so the win is always Floor 1's first clear.
      changeMeta(() => DEFAULT_META);
      const rng = createSeededRng(seed);
      const { state: run } = createRun(cfg, rng, seed);
      live = firstView(cfg, { characterId: 'support', floor: 1, seed, rng, run });
      while (!inEndless(live.run) && live.run.phase !== 'defeat') live = dispatch(live, botAction(live.run, cfg, { endless: true }));
    }
    expect(inEndless(live.run)).toBe(true);
    persist(live);
    const before = getMeta();
    resetMetaStore();
    const restored = restoreView()!;
    expect(restored.run).toEqual(live.run);
    expect(restored.essence).toEqual(live.essence);
    // The New best and what the win opened can't be replayed, so the save keeps them.
    expect(restored.endlessStart).toEqual({ bestBefore: 0, firstClear: true });
    expect(restored.floorClear).toEqual(live.floorClear);
    expect(restored.floorClear).toEqual({ floor: 1, openedFloor: 2 });
    expect(getMeta()).toEqual(before);
    const over = dispatch(restored, { type: 'endRun' });
    expect(over.endlessEssence).toMatchObject({ steps: live.run.endless!.won });
    expect(isNewEndlessBest(over)).toBe(true);
    expect(getMeta().essence).toBe(before.essence + over.endlessEssence!.total);
    expect(getMeta().chroma).toBe(getMeta().essence * CHROMA.perRunEssence);
    expect(getMeta().bestEndless).toEqual(before.bestEndless);
    // A finished run isn't kept, so it can't be reloaded and paid again.
    persist(over);
    expect(restoreView()).toBeNull();
  });

  it("on the map, the best is the Endless step reached, saved as its fight starts", () => {
    const weak = <T extends { groups: unknown }>(slots: readonly T[]) => slots.map((s) => ({ ...s, groups: [[foe]] }));
    const mapped: RunConfig = { ...floor2, encounters: weak(floor2.encounters), endless: { ...floor2.endless!, slots: weak(floor2.endless!.slots) } };
    const onMap = playView(firstView(mapped), (r) => r.endless !== null && r.phase === 'map');
    expect(onMap.run.route!.steps).toBe(27);
    expect(onMap.essence).toMatchObject({ steps: 27, victory: 30 });
    expect(getMeta().bestEndless).toEqual({});
    const first = playView(onMap, (r) => r.battle !== null);
    expect(getMeta().bestEndless).toEqual({ tank: { step: runStep(first.run), floor: 2 } });
    expect(runStep(first.run)).toBeGreaterThanOrEqual(28);
    const over = dispatch(first, { type: 'endRun' });
    expect(isNewEndlessBest(over)).toBe(true);
  });
});

describe('Daily Challenge (Milestone 20)', () => {
  const DAY = 20261217;
  const foe = { id: 'puddleSlime', maxHp: 1, intents: [{ type: 'attack' as const, amount: 1 }] };

  /** Sets the player's clock to noon on a day of December 2026. */
  const clockAt = (date: number) => vi.setSystemTime(new Date(2026, 11, date, 12));

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    clockAt(17);
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    });
    resetMetaStore();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    resetMetaStore();
    resetAchievementToasts();
  });

  function dispatch(view: RunView, action: RunAction): RunView {
    const result = applyRunAction(view.run, action, view.config, view.rng);
    if (!result.ok) throw new Error(`${action.type}: ${result.error}`);
    return advanceView(view, action, result);
  }

  /** `day`'s run with a single weak fight, so the bot wins it at once. */
  function shortDaily(day: number): RunView {
    const view = startView(dailySetup(day), day);
    const cfg: RunConfig = { ...view.config, map: null, encounters: [{ kind: 'boss', act: 3, groups: [[foe]] }] };
    return { ...view, config: cfg, run: createRun(cfg, view.rng).state };
  }

  function playFight(view: RunView): RunView {
    let next = view;
    for (let i = 0; i < 2000 && next.run.battle?.phase === 'player'; i++) next = dispatch(next, botAction(next.run, next.config));
    expect(next.run.battle?.phase).toBe('victory');
    return next;
  }

  const lose = (view: RunView): RunView => ({ ...view, run: { ...view.run, battle: { ...view.run.battle!, phase: 'defeat' } } });
  const win = (day: number) => dispatch(playFight(shortDaily(day)), { type: 'continue' });

  it("starts on its day's seed, not marked as a seeded run, and restarts as the same daily", () => {
    const view = startView(dailySetup(DAY), DAY);
    expect(view).toMatchObject({ seed: DAY, seeded: false, daily: { day: DAY, modifier: 'boomTown' } });
    expect(viewSetup(view)).toEqual(dailySetup(DAY));
    expect(startView(viewSetup(view), view.seed).run).toEqual(view.run);
  });

  it('a win pays, counts as a daily won, and clears no Floor, medal, or Endless', () => {
    const won = playFight(shortDaily(DAY));
    expect(unconfirmedVictory(won.run)).toBe(true);
    expect(pendingMedal(won, {})).toBeNull();
    expect(applyRunAction(won.run, { type: 'enterEndless' }, won.config, won.rng).ok).toBe(false);
    const over = dispatch(won, { type: 'continue' });
    expect(over.essence).toMatchObject({ victory: 30 });
    expect(over.floorClear).toBeNull();
    expect(isNewEndlessBest(over)).toBe(false);
    expect(getMeta()).toMatchObject({
      essence: over.essence!.total,
      chroma: over.essence!.total * CHROMA.perRunEssence,
      highestFloorCleared: 0,
      characterFloorClears: {},
      bestEndless: {},
      lastFoe: 'puddleSlime',
      daily: { lastPaid: DAY, lastWon: DAY, daysWon: 1 },
    });
  });

  it('only the first finished attempt pays; a later win still clears the day, once', () => {
    const lost = dispatch(lose(shortDaily(DAY)), { type: 'continue' });
    const { essence } = getMeta();
    expect(lost.essence).not.toBeNull();
    expect(essence).toBe(lost.essence!.total);
    expect(getMeta().daily).toMatchObject({ lastPaid: DAY, lastWon: null, daysWon: 0 });
    expect(win(DAY).essence).toBeNull();
    expect(win(DAY).essence).toBeNull();
    expect(getMeta()).toMatchObject({ essence, chroma: essence * CHROMA.perRunEssence, daily: { lastWon: DAY, daysWon: 1 } });
  });

  it('leaving a fight in progress is not finishing; leaving a finished one unconfirmed is', () => {
    payUnconfirmedEnd(shortDaily(DAY));
    expect(getMeta().daily).toEqual(DEFAULT_META.daily);
    const won = playFight(shortDaily(DAY));
    payUnconfirmedEnd(won);
    const meta = getMeta();
    expect(meta.daily).toMatchObject({ lastPaid: DAY, lastWon: DAY, daysWon: 1 });
    payUnconfirmedEnd(won);
    // The Journal alone counts every call: the hook leaves a run only once.
    expect({ ...getMeta(), journal: meta.journal }).toEqual(meta);
  });

  it('each day won counts, missed days or not, and a clock set back a day pays and adds nothing', () => {
    win(DAY);
    clockAt(20);
    win(DAY + 3);
    const meta = getMeta();
    expect(meta.daily).toEqual({ lastPaid: DAY + 3, lastWon: DAY + 3, daysWon: 2 });
    clockAt(19);
    expect(win(DAY + 2).essence).toBeNull();
    expect(getMeta().daily).toEqual(meta.daily);
    expect(getMeta().essence).toBe(meta.essence);
  });

  it('a daily won while the clock ran ahead never blocks the real days after it', () => {
    vi.setSystemTime(new Date(2027, 11, 17, 12));
    win(DAY + 10_000);
    expect(getMeta().daily).toEqual({ lastPaid: DAY + 10_000, lastWon: DAY + 10_000, daysWon: 1 });
    clockAt(18);
    expect(win(DAY + 1).essence).not.toBeNull();
    expect(getMeta().daily).toEqual({ lastPaid: DAY + 1, lastWon: DAY + 1, daysWon: 2 });
    expect(win(DAY + 1).essence).toBeNull();
    expect(getMeta().daily.daysWon).toBe(2);
  });

  it('comes back after a reload past midnight as the day it started, and counts for it', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 17, 23, 59) });
    let live = startView(dailySetup(DAY), DAY);
    for (let i = 0; i < 10; i++) live = dispatch(live, botAction(live.run, live.config));
    persist(live);
    vi.setSystemTime(new Date(2026, 11, 18, 0, 5));
    const back = restoreView()!;
    expect(back.run).toEqual(live.run);
    expect(back.config).toEqual(setupConfig(dailySetup(DAY)));
    expect(back).toMatchObject({ daily: live.daily, seeded: false });
    dispatch(lose(back), { type: 'continue' });
    expect(getMeta().daily.lastPaid).toBe(DAY);
  });

  it('earns achievements like any random run', () => {
    const won = dispatch(playFight(shortDaily(DAY)), { type: 'continue' });
    expect(won.seeded).toBe(false);
    expect(Object.keys(getMeta().achievements).length).toBeGreaterThan(0);
  });
});

describe('the Journal (Milestone 21)', () => {
  const tank: RunSetup = { characterId: 'tank', floor: 1, unlockedColors: ['red', 'blue', 'green'], unlockedDice: [], pet: null, unlockedTertiaries: [], rainbowUnlocked: false };
  const foe = { id: 'puddleSlime', maxHp: 1, intents: [{ type: 'attack' as const, amount: 1 }] };

  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    });
    resetMetaStore();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    resetMetaStore();
    resetAchievementToasts();
  });

  function dispatch(view: RunView, action: RunAction): RunView {
    const result = applyRunAction(view.run, action, view.config, view.rng);
    if (!result.ok) throw new Error(`${action.type}: ${result.error}`);
    return advanceView(view, action, result);
  }

  function play(view: RunView, stop: (run: RunState) => boolean): RunView {
    let next = view;
    for (let i = 0; i < 20000 && !stop(next.run); i++) next = dispatch(next, botAction(next.run, next.config, { endless: true }));
    expect(stop(next.run)).toBe(true);
    return next;
  }

  /** A Tank run whose every fight, Endless included, is one weak slime, so the bot always wins. */
  function easyView(patch: Partial<RunView> = {}): RunView {
    const view = startView(tank, 3);
    const weak = <T extends { groups: unknown }>(slots: readonly T[]) => slots.map((s) => ({ ...s, groups: [[foe]] }));
    // A fixed list of fights (no map), so each fight is easy to count.
    const cfg: RunConfig = { ...view.config, map: null, encounters: weak(view.config.encounters), endless: { ...view.config.endless!, slots: weak(view.config.endless!.slots) } };
    return { ...view, seeded: false, config: cfg, run: createRun(cfg, view.rng).state, ...patch };
  }

  const wonFight = (n: number) => (run: RunState) => run.stageIndex === n - 1 && run.battle?.phase === 'victory';
  const lose = (view: RunView): RunView => ({ ...view, run: { ...view.run, battle: { ...view.run.battle!, phase: 'defeat' } } });
  const saved = () => getMeta().journal;
  const expectSaved = (totals: RunTally, runs: object, wins: object) => expect(saved()).toEqual({ totals, runs, wins });

  it('a win adds its totals and counts as played and won, once, whether or not Finish run is pressed', () => {
    const won = play(easyView(), wonFight(15));
    expect(saved()).toEqual(DEFAULT_META.journal);
    const over = dispatch(won, { type: 'continue' });
    const { tally } = over.run.stats;
    expect(tally).toMatchObject({ met: { puddleSlime: 15 }, defeated: { puddleSlime: 15 } });
    // The last fight's pay is in the totals too.
    expect(tally.gold).toBeGreaterThan(won.run.stats.tally.gold);
    expectSaved(tally, { tank: 1 }, { tank: 1 });
    payUnconfirmedEnd(over);
    expectSaved(tally, { tank: 1 }, { tank: 1 });
    changeMeta(() => DEFAULT_META);
    payUnconfirmedEnd(won);
    expectSaved(tally, { tank: 1 }, { tank: 1 });
  });

  it('a loss counts as played, not won, whether or not See results is pressed', () => {
    const lost = lose(play(easyView(), (r) => r.stageIndex === 2 && r.battle?.phase === 'player'));
    dispatch(lost, { type: 'continue' });
    const { tally } = lost.run.stats;
    expect(tally).toMatchObject({ met: { puddleSlime: 3 }, defeated: { puddleSlime: 2 } });
    expectSaved(tally, { tank: 1 }, {});
    changeMeta(() => DEFAULT_META);
    payUnconfirmedEnd(lost);
    expectSaved(tally, { tank: 1 }, {});
  });

  it.each([
    ['ended', (v: RunView) => dispatch(v, { type: 'endRun' })],
    ['lost', (v: RunView) => dispatch(lose(v), { type: 'continue' })],
  ])('Endless %s: the run and its win count as it goes on, its totals once, at the end', (_, end) => {
    const on = dispatch(play(easyView(), wonFight(15)), { type: 'enterEndless' });
    expectSaved(DEFAULT_META.journal.totals, { tank: 1 }, { tank: 1 });
    const over = end(play(on, (r) => r.stageIndex === 16 && r.battle?.phase === 'player'));
    expect(over.run.stats.tally).toMatchObject({ met: { puddleSlime: 17 }, defeated: { puddleSlime: 16 } });
    payUnconfirmedEnd(over);
    expectSaved(over.run.stats.tally, { tank: 1 }, { tank: 1 });
  });

  it('an abandoned or restarted run adds its totals, but not a run played', () => {
    const first = play(easyView(), (r) => r.stageIndex === 1 && r.battle?.phase === 'player');
    payUnconfirmedEnd(first);
    expectSaved(first.run.stats.tally, {}, {});
    // Between fights too.
    const shop = play(easyView(), (r) => r.phase === 'shop');
    payUnconfirmedEnd(shop);
    expect(saved().totals.met).toEqual({ puddleSlime: 3 });
    expect(saved().totals.gold).toBe(first.run.stats.tally.gold + shop.run.stats.tally.gold);
    expect(saved().runs).toEqual({});
    // Abandoning pays nothing, Chroma included.
    expect(getMeta()).toMatchObject({ essence: 0, chroma: 0 });
  });

  it('a run reloaded first adds the same totals, once', () => {
    let live: RunView = { ...startView(tank, 5), seeded: false };
    live = play(live, (r) => r.stageIndex === 1 && r.battle !== null);
    persist(live);
    resetMetaStore();
    const back = restoreView()!;
    expect(saved()).toEqual(DEFAULT_META.journal);
    expect(journalWithRun(getMeta(), back)).toEqual(journalWithRun(getMeta(), live));
    payUnconfirmedEnd(back);
    expectSaved(live.run.stats.tally, {}, {});
  });

  it('every daily attempt counts, retries included', () => {
    const attempt = () => {
      const view = startView(dailySetup(20261217), 20261217);
      const fight = dispatch(view, { type: 'chooseNode', nodeId: nextNodes(view.run)[0]!.id });
      return dispatch(lose(fight), { type: 'continue' });
    };
    const { characterId, run } = attempt();
    attempt();
    expect(saved().runs).toEqual({ [characterId]: 2 });
    expect(saved().wins).toEqual({});
    for (const [id, n] of Object.entries(run.stats.tally.met)) expect(saved().totals.met[id]).toBe(2 * n);
  });

  it('a seeded run adds nothing, however it ends', () => {
    const seeded = { seeded: true };
    const won = play(easyView(seeded), wonFight(15));
    dispatch(won, { type: 'continue' });
    dispatch(dispatch(won, { type: 'enterEndless' }), { type: 'endRun' });
    payUnconfirmedEnd(won);
    payUnconfirmedEnd(easyView(seeded));
    dispatch(lose(easyView(seeded)), { type: 'continue' });
    expect(saved()).toEqual(DEFAULT_META.journal);
    expect(journalWithRun(getMeta(), easyView(seeded))).toEqual(DEFAULT_META.journal);
  });

  it('journalWithRun shows the saved totals plus the run in progress, and a finished run only once', () => {
    const first = dispatch(lose(easyView()), { type: 'continue' });
    expect(journalWithRun(getMeta(), first)).toEqual(saved());
    expect(journalWithRun(getMeta(), null)).toEqual(saved());
    const second = easyView();
    expect(journalWithRun(getMeta(), second)).toMatchObject({ totals: { met: { puddleSlime: 2 } }, runs: { tank: 1 } });
    expect(saved().totals.met).toEqual({ puddleSlime: 1 });
    // In Endless the win is saved already, and the totals still come from the run.
    const on = dispatch(play(second, wonFight(15)), { type: 'enterEndless' });
    const shown = journalWithRun(getMeta(), on);
    expect(shown).toMatchObject({ totals: { met: { puddleSlime: 16 } }, runs: { tank: 2 }, wins: { tank: 1 } });
    dispatch(on, { type: 'endRun' });
    expect(saved()).toEqual(shown);
  });
});

describe('reviving (Milestone 31)', () => {
  const setup: RunSetup = { characterId: 'apprentice', floor: 1, unlockedColors: ['red', 'blue', 'green'], unlockedDice: [], pet: null, unlockedTertiaries: [], rainbowUnlocked: false };
  const REVIVE: RunAction = { type: 'revive', id: 'ad' };

  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    });
    resetMetaStore();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    resetMetaStore();
    resetAchievementToasts();
  });

  function step(view: RunView, action: RunAction): RunView {
    const result = applyRunAction(view.run, action, view.config, view.rng);
    if (!result.ok) throw new Error(result.error);
    return advanceView(view, action, result);
  }

  /** The first bot run left on its Defeated popup. */
  function lostView(): RunView {
    for (let seed = 1; seed <= 50; seed++) {
      let view = startView(setup, seed);
      view = { ...view, seeded: false };
      while (view.run.phase !== 'victory' && view.run.battle?.phase !== 'defeat') view = step(view, botAction(view.run, view.config));
      if (view.run.battle?.phase === 'defeat') return view;
    }
    throw new Error('the bot lost none of 50 runs');
  }

  it('a run left on the offer comes back to it, and nothing is paid yet', () => {
    const lost = lostView();
    persist(lost);
    const back = restoreView()!;
    expect(back.run).toEqual(lost.run);
    expect(back.run.battle!.phase).toBe('defeat');
    expect(back.run.revivesUsed).toEqual([]);
    expect(getMeta().grantedRuns).toEqual([]);
  });

  it('plays on in the same fight, and the saved run replays exactly, its use spent', () => {
    const lost = lostView();
    let view = step(lost, REVIVE);
    expect(view.prevBattle).toBe(lost.run.battle);
    expect(view.run.battle).toMatchObject({ phase: 'player', player: { hp: 5 } });
    expect(view.lastRoll).not.toBeNull();
    persist(view);
    expect(restoreView()!.run).toEqual(view.run);
    // Played on until it's over or lost again, with the same dice after a reload.
    for (let i = 0; i < 4 && view.run.battle?.phase === 'player'; i++) view = step(view, botAction(view.run, view.config));
    persist(view);
    const back = restoreView()!;
    expect(back.run).toEqual(view.run);
    expect(back.rng()).toBe(view.rng());
    expect(back.run.revivesUsed).toEqual(['ad']);
  });

  describe('for Gems', () => {
    const GEM: RunAction = { type: 'revive', id: GEM_REVIVE };
    const give = (gems: number) => changeMeta((m) => ({ ...m, purchases: { ...m.purchases, a: { product: 'gems20', essence: 0, chroma: 0, gems } } }));
    /** The app closed and opened again: only what was saved is left. */
    const reopen = () => {
      resetMetaStore();
      return restoreView()!;
    };

    it('spends 10 Gems and revives with 6 HP, once a run', () => {
      give(30);
      const charged = chargeGemRevive(lostView())!;
      const back = step(charged, GEM);
      expect(back.run.battle).toMatchObject({ phase: 'player', player: { hp: 6 } });
      expect(gemBalance(getMeta())).toBe(20);
      // Lost again: the Gem revive is spent, the ad one isn't.
      const again: RunView = { ...back, run: { ...back.run, battle: { ...back.run.battle!, phase: 'defeat' } } };
      expect(chargeGemRevive(again)).toBeNull();
      expect(reviveHp(again.run, again.config, AD_REVIVE)).toBe(5);
      expect(gemBalance(getMeta())).toBe(20);
    });

    it('closed at any step between paying and reviving, it charges once', () => {
      const lost = lostView();
      for (const crash of ['before the charge', 'after the charge', 'after the revive']) {
        changeMeta(() => DEFAULT_META);
        give(10);
        const charged = chargeGemRevive(lost)!;
        if (crash === 'before the charge') {
          changeMeta(() => DEFAULT_META);
          give(10);
        }
        if (crash === 'after the revive') persist(step(charged, GEM));
        const back = reopen();
        expect(back.reviveCharge, crash).toBe(charged.reviveCharge);
        if (crash === 'after the revive') {
          expect(back.run.revivesUsed).toEqual([GEM_REVIVE]);
          expect(chargeGemRevive(back)).toBeNull();
        } else {
          expect(isGemRevivePaid(getMeta(), back.reviveCharge), crash).toBe(crash === 'after the charge');
          const again = chargeGemRevive(back)!;
          expect(step(again, GEM).run.battle!.player.hp).toBe(6);
        }
        expect(getMeta(), crash).toMatchObject({ gemsSpent: 10, gemRevives: [charged.reviveCharge] });
      }
    });

    it("the same seed started again is charged again: another run's payment isn't its own", () => {
      give(30);
      const lost = lostView();
      expect(chargeGemRevive(lost)).not.toBeNull();
      expect(startView(viewSetup(lost), lost.seed).reviveCharge).toBeNull();
      expect(chargeGemRevive({ ...lost, startedAt: lost.startedAt + 1 })).not.toBeNull();
      expect(gemBalance(getMeta())).toBe(10);
    });

    it('with too few Gems, a typed seed, a daily, or a fight not lost, nothing is charged or saved', () => {
      give(9);
      const lost = lostView();
      expect(chargeGemRevive(lost)).toBeNull();
      expect(restoreView()).toBeNull();
      give(30);
      expect(chargeGemRevive({ ...lost, seeded: true })).toBeNull();
      const daily = dailySetup(20261227);
      expect(chargeGemRevive({ ...lost, ...daily, config: setupConfig(daily) })).toBeNull();
      expect(chargeGemRevive(startView(setup))).toBeNull();
      expect(getMeta()).toMatchObject({ gemsSpent: 0, gemRevives: [] });
    });

    it('a run that never bought one is saved as before', () => {
      persist(lostView());
      expect(localStorage.getItem('spill.run.v17')).not.toContain('reviveCharge');
    });
  });

  it('a revived run that wins earns its Floor, medal, and Essence once', () => {
    const revived = step(lostView(), REVIVE);
    const { route, battle } = revived.run;
    // The same run at its won final fight.
    const boss = route!.map.rows.at(-1)![0]!;
    const act3 = { ...route!, map: { ...route!.map, act: route!.acts }, node: boss.id };
    const won: RunView = { ...revived, run: { ...revived.run, route: act3, battle: { ...battle!, phase: 'victory' } } };
    expect(onFinalFight(won.run)).toBe(true);
    const over = step(won, { type: 'continue' });
    expect(over.run.phase).toBe('victory');
    const meta = getMeta();
    expect(meta).toMatchObject({ highestFloorCleared: 1, characterFloorClears: { apprentice: [1] }, essence: over.essence!.total });
    expect(over.essence!.total).toBeGreaterThan(0);
    expect(meta.journal).toMatchObject({ runs: { apprentice: 1 }, wins: { apprentice: 1 } });
    payUnconfirmedEnd(over);
    expect(getMeta()).toEqual(meta);
  });
});
