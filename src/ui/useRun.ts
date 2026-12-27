import { useCallback, useRef, useState } from 'react';
import { playSfx } from '../audio/audioEngine';
import { runActionSfx } from '../audio/sfxFor';
import type { CharacterId } from '../data/characters';
import { ESSENCE } from '../data/economy';
import type { FloorId } from '../data/floors';
import type { PetId } from '../data/pets';
import { GEM_REVIVE } from '../data/run';
import type { VaultDieId } from '../data/vault';
import { ACHIEVEMENT_GOALS } from '../data/achievements';
import { addJournalTally, clearFloor, floorOpens, grantAchievements, grantDailyEssence, grantEssence, payGemRevive, recordJournalRun, recordEndlessStep, recordHeroClear, recordLastFoe, type Journal, type FloorClear, type MetaSave } from './metaSave';
import {
  clearRun,
  findRoll,
  loadRun,
  petCleansIn,
  petUpgradesIn,
  replayRun,
  saveRun,
  saveSetup,
  setupConfig,
  type DailyStart,
  type EndlessStart,
  type PetCleaning,
  type RolledEvent,
  type RunSetup,
} from './runSave';
import { randomSeed } from './seed';
import { changeMeta, getMeta } from './useMeta';
import { todayKey } from './useToday';
import {
  applyRunAction,
  createRun,
  createSeededRng,
  dailyPays,
  onFinalFight,
  runLength,
  runStep,
  recordDailyWin,
  reviveHp,
  runAchievements,
  runEndlessEssence,
  runEssence,
  runFoe,
  runWon,
  trustedDaily,
  type BattleEvent,
  type BattleState,
  type EssenceReward,
  type BaseColor,
  type Rng,
  type RunAction,
  type RunConfig,
  type RunError,
  type RunState,
  type TertiaryColor,
} from '../engine';

export interface RunView {
  /** Unique per started run, so a restart on the same seed still gets fresh screens. */
  runId: number;
  seed: number;
  /** True when the player chose the seed, rather than getting a random one. */
  seeded: boolean;
  /** The character the run started as. */
  characterId: CharacterId;
  /** The Floor the run climbs. */
  floor: FloorId;
  /** The paints unlocked when the run started; the run keeps them (RULES.md §4, Floors). */
  unlockedColors: readonly BaseColor[];
  /** The vault dice unlocked when the run started; they can show up in its shops. */
  unlockedDice: readonly VaultDieId[];
  /** The run's pet; null for none. */
  pet: PetId | null;
  /** The Tertiary colors open when the run started; the run keeps them. */
  unlockedTertiaries: readonly TertiaryColor[];
  /** Whether Rainbow was unlocked when the run started; the run keeps it. */
  rainbowUnlocked: boolean;
  /** The Daily Challenge this run is; left out for any other run. */
  daily?: DailyStart;
  /** The run's config: shared rules, the character's starting dice and HP, the Floor, the unlocked paints, and a daily's modifier. */
  config: RunConfig;
  /** When this run was started or restored (ms); part of its Essence grant key. */
  startedAt: number;
  rng: Rng;
  run: RunState;
  /** Battle events from the most recent action, for the battle log and playback. */
  events: BattleEvent[];
  /** The current fight's latest dice roll, even when it came from an earlier action (or before a reload). */
  lastRoll: RolledEvent | null;
  /** The battle as it was before the most recent action, when that action was a battle action or a revive. */
  prevBattle: BattleState | null;
  /**
   * The spells the pet upgraded for free with the most recent action (Quill, as an elite fight's
   * win is confirmed), for the Reward screen. Rebuilt by the replay after a reload, so the save needn't keep it.
   */
  petUpgrades: string[];
  /** The faces the pet cleaned with the most recent action (Suds, as a win is confirmed), for the Reward screen; rebuilt like `petUpgrades`. */
  petCleans: PetCleaning[];
  error: RunError | null;
  /** Increments on every successful action; used to replay feedback animations. */
  actionCount: number;
  /** Every successful action this run, in order: with the seed, enough to rebuild it. */
  actions: RunAction[];
  /**
   * The Essence the run paid when it was won (going on to Endless included) or lost; null before then, for
   * seeded runs, and for a daily whose day already paid.
   */
  essence: EssenceReward | null;
  /** The Essence Endless paid when it ended, on top of the win's; null before then, and for seeded runs. */
  endlessEssence: EssenceReward | null;
  /** What winning this run opened the first time its Floor was cleared; null otherwise (and for seeded runs). */
  floorClear: FloorClear | null;
  /** The player's progress as the run went on to Endless, saved with it; null before then. */
  endlessStart: EndlessStart | null;
  /** What the run's Gem revive is charged under (`RunSave.reviveCharge`); null until it's bought. */
  reviveCharge: string | null;
}

let nextRunId = 1;

/** The setup a run was started with, to restart or replay it as it was. */
export function viewSetup(view: RunView): RunSetup {
  return saveSetup(view);
}

/** A new run with `setup`, on `chosenSeed` or a random one. */
export function startView(setup: RunSetup, chosenSeed?: number): RunView {
  const seed = chosenSeed ?? randomSeed();
  const rng = createSeededRng(seed);
  const config = setupConfig(setup);
  const { state, events } = createRun(config, rng, seed);
  return {
    runId: nextRunId++,
    seed,
    // A daily's seed is its day, not one the player chose.
    seeded: chosenSeed !== undefined && !setup.daily,
    ...setup,
    config,
    startedAt: Date.now(),
    rng,
    run: state,
    events,
    lastRoll: findRoll(events),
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
  };
}

/** The run saved from an earlier visit, rebuilt; or null (clearing a save that no longer replays). */
export function restoreView(): RunView | null {
  const save = loadRun();
  if (save === null) return null;
  const setup = saveSetup(save);
  const config = setupConfig(setup);
  const replayed = replayRun(save, config);
  if (replayed === null || isOver(replayed.run)) {
    clearRun();
    return null;
  }
  // A restored run shows its current state; nothing plays back.
  return {
    runId: nextRunId++,
    seed: save.seed,
    seeded: save.seeded,
    ...setup,
    config,
    startedAt: Date.now(),
    rng: replayed.rng,
    run: replayed.run,
    events: [],
    lastRoll: replayed.lastRoll,
    prevBattle: null,
    petUpgrades: replayed.petUpgrades,
    petCleans: replayed.petCleans,
    error: null,
    actionCount: save.actions.length,
    actions: save.actions,
    // An Endless run's win was paid before the reload: shown again at Run End, never paid again.
    essence: replayed.winState && runEssence(replayed.winState, config, ESSENCE, save.seeded),
    endlessEssence: null,
    floorClear: save.endless?.firstClear ? floorOpens(save.floor) : null,
    endlessStart: save.endless ?? null,
    reviveCharge: save.reviveCharge ?? null,
  };
}

function isOver(run: RunState): boolean {
  return run.phase === 'victory' || run.phase === 'defeat';
}

/**
 * The Journal to display: the saved one plus the run in progress (RULES.md §4, Journal). A seeded run never
 * counts, and a finished one is already in the saved totals.
 */
export function journalWithRun({ journal }: Pick<MetaSave, 'journal'>, view: Pick<RunView, 'run' | 'seeded'> | null): Journal {
  return view === null || view.seeded || isOver(view.run) ? journal : addJournalTally(journal, view.run.stats.tally);
}

/** Keeps the saved run in step with the one on screen. A finished run isn't kept. */
export function persist(view: RunView | null): void {
  if (view === null || isOver(view.run)) clearRun();
  else {
    const { seed, seeded, actions, endlessStart, reviveCharge } = view;
    saveRun({ version: 17, seed, seeded, ...viewSetup(view), actions, ...(endlessStart && { endless: endlessStart }), ...(reviveCharge !== null && { reviveCharge }) });
  }
}

/**
 * Whether this run set its character's best Endless fight (RULES.md §4, Endless Mode). It compares with
 * the best from before the run: a tie keeps the older best, so the saved best alone can't tell.
 */
export function isNewEndlessBest({ run, seeded, endlessStart, config }: Pick<RunView, 'run' | 'seeded' | 'endlessStart' | 'config'>): boolean {
  const step = runStep(run);
  if (seeded || !run.endless || !endlessStart || step <= runLength(config)) return false;
  return step > endlessStart.bestBefore;
}

/** Identifies one finished run, so its Essence is paid once. */
export function essenceGrantKey(view: Pick<RunView, 'seed' | 'startedAt' | 'actionCount'>): string {
  return `${view.seed}:${view.startedAt}:${view.actionCount}`;
}

/**
 * The action that ends a run left now, and its result: Endless ends wherever it is, and a lost fight
 * (or the won final one) ends it even though the player hasn't pressed See results / Finish run
 * yet. Null when leaving it just abandons it, and once it's already over.
 */
export function endIfLeft(run: RunState, config: RunConfig) {
  if (isOver(run)) return null;
  const ended = run.endless !== null || run.battle?.phase === 'defeat' || unconfirmedVictory(run);
  if (!ended) return null;
  const action: RunAction = { type: run.endless ? 'endRun' : 'continue' };
  // Neither action draws from the rng here, so a dummy one leaves nothing out.
  const result = applyRunAction(run, action, config, () => 0);
  return result.ok ? { action, result } : null;
}

/**
 * Records a won (not seeded, not daily) run's Floor as cleared; the first clear opens the
 * next Floor and maybe a paint (RULES.md §4, Floors). Every win also gives the
 * run's character that Floor's medal (§4, Progression). Returns what it opened.
 */
export function recordFloorClear(view: Pick<RunView, 'floor' | 'seeded' | 'characterId' | 'daily'>): FloorClear | null {
  if (view.seeded || view.daily) return null;
  let opened: FloorClear | null = null;
  changeMeta((meta) => {
    const result = clearFloor(meta, view.floor);
    opened = result.cleared;
    return recordHeroClear(result.meta, view.characterId, view.floor);
  });
  return opened;
}

/** Whether the run's final fight is won but its `continue` (Finish run) hasn't been pressed yet. */
export function unconfirmedVictory(run: RunState): boolean {
  return !isOver(run) && run.battle?.phase === 'victory' && onFinalFight(run);
}

/** The Floor medal a won final fight earns, shown on its Victory popup (RULES.md §4, Progression). */
export interface PendingMedal {
  floor: FloorId;
  characterId: CharacterId;
  /** The character didn't have this medal yet. */
  isNew: boolean;
}

/**
 * The medal the run's won final fight earns, before Finish run records it:
 * null until that fight is won, and for seeded and daily runs, which earn none.
 */
export function pendingMedal(
  view: Pick<RunView, 'run' | 'floor' | 'seeded' | 'characterId' | 'daily'>,
  clears: MetaSave['characterFloorClears'],
): PendingMedal | null {
  if (view.seeded || view.daily || !unconfirmedVictory(view.run)) return null;
  const isNew = !(clears[view.characterId] ?? []).includes(view.floor);
  return { floor: view.floor, characterId: view.characterId, isNew };
}

/**
 * What the action that wins or ends a run does: pays its Essence (none for a seeded
 * run), counts it in the Journal and, on a win, clears its Floor and gives the character its medal. Going on to
 * Endless settles the win there and then; Endless's own end only pays for its fights.
 * A daily has its own end (`settleDaily`). Returns the view with the Essence and what the clear opened.
 */
export function settleFinishedRun(next: RunView): RunView {
  const { run, config, seeded } = next;
  // The main menu shows the enemy the run ended on (seeded runs too: it's only the title scene).
  if (isOver(run)) changeMeta((meta) => recordLastFoe(meta, runFoe(run)));
  const endlessOver = run.endless !== null && isOver(run);
  if (!seeded) {
    changeMeta((meta) => {
      // Going on to Endless already counted the run and its win; its totals wait until it's over.
      const counted = endlessOver ? meta : recordJournalRun(meta, next.characterId, runWon(run));
      return isOver(run) ? { ...counted, journal: addJournalTally(counted.journal, run.stats.tally) } : counted;
    });
  }
  if (next.daily) return settleDaily(next, next.daily);
  const essence = endlessOver ? runEndlessEssence(run, config, ESSENCE, seeded) : runEssence(run, config, ESSENCE, seeded);
  if (essence) changeMeta((meta) => grantEssence(meta, essenceGrantKey(next), essence.total));
  if (endlessOver) return { ...next, endlessEssence: essence };
  const floorClear = runWon(run) ? recordFloorClear(next) : next.floorClear;
  const bestBefore = getMeta().bestEndless[next.characterId]?.step ?? 0;
  const endlessStart = run.endless && { bestBefore, firstClear: floorClear !== null };
  return { ...next, essence, floorClear, endlessStart };
}

/**
 * Settles a finished daily (RULES.md §4, Daily Challenge) for the day it started for, even past midnight: the
 * day's first finished attempt pays, and the day's first win counts as a daily won. It clears no Floor and earns no medal.
 */
function settleDaily(next: RunView, { day }: DailyStart): RunView {
  const { run, config, seeded } = next;
  const reward = runEssence(run, config, ESSENCE, seeded);
  let essence: EssenceReward | null = null;
  const today = todayKey();
  changeMeta((saved) => {
    const meta = { ...saved, daily: trustedDaily(saved.daily, today) };
    essence = reward && dailyPays(meta.daily, day) ? reward : null;
    const paid = reward ? grantDailyEssence(meta, day, essenceGrantKey(next), reward.total) : meta;
    const daily = runWon(run) ? recordDailyWin(paid.daily, day) : paid.daily;
    return daily === paid.daily ? paid : { ...paid, daily };
  });
  return { ...next, essence };
}

/** Grants the achievements one run action earned; a seeded run earns none (RULES.md §4, Achievements). */
export function grantRunAchievements(
  view: Pick<RunView, 'seeded' | 'config'>,
  before: RunState,
  action: RunAction,
  result: { state: RunState; events: readonly BattleEvent[] },
): void {
  if (view.seeded) return;
  const earned = runAchievements({ before, after: result.state, action, events: result.events }, view.config, ACHIEVEMENT_GOALS);
  if (earned.length > 0) changeMeta((meta) => grantAchievements(meta, earned, Date.now()));
}

/**
 * Settles a run that is being left (abandoned, restarted, replaced). If leaving it ends it (see `endIfLeft`),
 * that's its end; otherwise an unfinished run only adds its totals to the Journal, not a run played.
 * Call it once per run left: the Journal doesn't remember which runs it has counted.
 */
export function payUnconfirmedEnd(view: RunView | null): void {
  if (view === null || isOver(view.run)) return;
  const end = endIfLeft(view.run, view.config);
  if (!end) {
    if (!view.seeded) changeMeta((meta) => ({ ...meta, journal: addJournalTally(meta.journal, view.run.stats.tally) }));
    return;
  }
  grantRunAchievements(view, view.run, end.action, end.result);
  // Same grant key the ending action itself would use, so the run can never pay twice.
  settleFinishedRun({ ...view, run: end.result.state, actionCount: view.actionCount + 1 });
}

/** The view after `action` went through, with everything it earned (achievements, Essence, Floor clear, Endless best) saved. */
export function advanceView(current: RunView, action: RunAction, result: { state: RunState; events: BattleEvent[] }): RunView {
  grantRunAchievements(current, current.run, action, result);
  const next: RunView = {
    ...current,
    run: result.state,
    events: result.events,
    lastRoll: result.state.battle ? (findRoll(result.events) ?? current.lastRoll) : null,
    // Only a battle action or a revive continues the same fight; anything else starts a new one.
    prevBattle: action.type === 'battle' || action.type === 'revive' ? current.run.battle : null,
    petUpgrades: petUpgradesIn(result.events),
    petCleans: petCleansIn(result.events),
    error: null,
    actionCount: current.actionCount + 1,
    actions: [...current.actions, action],
  };
  const { run, characterId, floor } = next;
  // An Endless fight counts as reached as soon as it starts, so quitting never loses the best. On the map the
  // best is the step reached (Milestone 22): the fight's node.
  if (!next.seeded && run.endless && run.battle && !current.run.battle) {
    changeMeta((meta) => recordEndlessStep(meta, characterId, floor, runStep(run)));
  }
  // The action that wins or ends the run pays its Essence and records its win.
  const settles = (!isOver(current.run) && isOver(run)) || (!runWon(current.run) && runWon(run));
  return settles ? settleFinishedRun(next) : next;
}

/**
 * Charges the Gem revive of a lost fight (RULES.md §4, Reviving), or null if there's none to buy: none left, a typed
 * seed, or too few Gems. The order keeps a crash from charging twice: the run is saved with the name of its charge
 * first, then the Gems are spent under that name, and only then does the caller revive.
 */
export function chargeGemRevive(view: RunView): RunView | null {
  if (view.seeded || reviveHp(view.run, view.config, GEM_REVIVE) === null) return null;
  const charge = view.reviveCharge ?? essenceGrantKey(view);
  if (payGemRevive(getMeta(), charge) === null) return null;
  const charged: RunView = { ...view, reviveCharge: charge };
  persist(charged);
  let paid = false;
  changeMeta((meta) => {
    const next = payGemRevive(meta, charge);
    paid = next !== null;
    return next ?? meta;
  });
  return paid ? charged : null;
}

export interface RunControls {
  /** The run in progress, or null before the first run and after abandoning one. */
  view: RunView | null;
  dispatch: (action: RunAction) => void;
  /** Buys the lost fight's Gem revive and revives; does nothing if it can't be bought. */
  reviveWithGems: () => void;
  /** Starts a new run with `setup`, on `seed` if given or a random seed otherwise. */
  start: (setup: RunSetup, seed?: number, seeded?: boolean) => void;
  abandon: () => void;
  clearError: () => void;
}

/**
 * Holds a run in React state and exposes run actions to the UI.
 * Actions run in the event handler, not inside a state updater, because
 * StrictMode calls updaters twice and would consume extra random rolls
 * (and, for the action that ends a run, pay its Essence twice).
 */
export function useRun(): RunControls {
  // Picks up a run saved before a reload, so the menu can offer Continue.
  const [view, setView] = useState<RunView | null>(restoreView);
  // Only the callbacks below update it, always together with the state.
  const viewRef = useRef(view);

  const commit = useCallback((next: RunView | null) => {
    // Errors don't change the run, so only real changes touch storage.
    if (next?.actions !== viewRef.current?.actions || next?.seed !== viewRef.current?.seed) persist(next);
    viewRef.current = next;
    setView(next);
  }, []);

  const dispatch = useCallback((action: RunAction) => {
    const current = viewRef.current;
    if (current === null) return;
    const result = applyRunAction(current.run, action, current.config, current.rng);
    playSfx(runActionSfx(action, result.ok, result.ok ? result.state.phase : undefined));
    // Quill's free upgrade and Suds's cleaning (from the `continue` after a win) sound as their notice appears.
    if (result.ok && petUpgradesIn(result.events).length > 0) playSfx('pet');
    if (result.ok && petCleansIn(result.events).length > 0) playSfx('suds');
    if (!result.ok) {
      commit({ ...current, error: result.error });
      return;
    }
    commit(advanceView(current, action, result));
  }, [commit]);

  const reviveWithGems = useCallback(() => {
    const charged = viewRef.current && chargeGemRevive(viewRef.current);
    if (!charged) return;
    viewRef.current = charged;
    dispatch({ type: 'revive', id: GEM_REVIVE });
  }, [dispatch]);

  const start = useCallback(
    (setup: RunSetup, seed?: number, seeded?: boolean) => {
      payUnconfirmedEnd(viewRef.current);
      const next = startView(setup, seed);
      // Restarting a random run on its own seed keeps it unmarked.
      commit(seeded === undefined ? next : { ...next, seeded });
    },
    [commit],
  );

  const abandon = useCallback(() => {
    payUnconfirmedEnd(viewRef.current);
    commit(null);
  }, [commit]);

  const clearError = useCallback(() => {
    const current = viewRef.current;
    if (current !== null && current.error !== null) commit({ ...current, error: null });
  }, [commit]);

  return { view, dispatch, reviveWithGems, start, abandon, clearError };
}
