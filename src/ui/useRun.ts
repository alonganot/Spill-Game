import { useCallback, useRef, useState } from 'react';
import { playSfx } from '../audio/audioEngine';
import { runActionSfx } from '../audio/sfxFor';
import type { CharacterId } from '../data/characters';
import { ESSENCE } from '../data/economy';
import type { FloorId } from '../data/floors';
import type { PetId } from '../data/pets';
import type { VaultDieId } from '../data/vault';
import { ACHIEVEMENT_GOALS } from '../data/achievements';
import { clearFloor, grantAchievements, grantEssence, recordHeroClear, recordLastFoe, type FloorClear, type MetaSave } from './metaSave';
import {
  clearRun,
  findRoll,
  loadRun,
  petUpgradesIn,
  replayRun,
  saveRun,
  saveSetup,
  setupConfig,
  type RolledEvent,
  type RunSetup,
} from './runSave';
import { randomSeed } from './seed';
import { changeMeta } from './useMeta';
import {
  applyRunAction,
  createRun,
  createSeededRng,
  runAchievements,
  runEssence,
  runFoe,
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
  /** The run's config: shared rules, the character's starting dice and HP, the Floor, and the unlocked paints. */
  config: RunConfig;
  /** When this run was started or restored (ms); part of its Essence grant key. */
  startedAt: number;
  rng: Rng;
  run: RunState;
  /** Battle events from the most recent action, for the battle log and playback. */
  events: BattleEvent[];
  /** The current fight's latest dice roll, even when it came from an earlier action (or before a reload). */
  lastRoll: RolledEvent | null;
  /** The battle as it was before the most recent action, when that action was a battle action. */
  prevBattle: BattleState | null;
  /**
   * The spells the pet upgraded for free with the most recent action (Quill, as an elite fight's
   * win is confirmed), for the Reward screen. Rebuilt by the replay after a reload, so the save needn't keep it.
   */
  petUpgrades: string[];
  error: RunError | null;
  /** Increments on every successful action; used to replay feedback animations. */
  actionCount: number;
  /** Every successful action this run, in order: with the seed, enough to rebuild it. */
  actions: RunAction[];
  /** The Essence the run paid when it ended; null before then, and for seeded runs. */
  essence: EssenceReward | null;
  /** What winning this run opened the first time its Floor was cleared; null otherwise (and for seeded runs). */
  floorClear: FloorClear | null;
}

let nextRunId = 1;

/** The setup a run was started with, to restart or replay it as it was. */
export function viewSetup({ characterId, floor, unlockedColors, unlockedDice, pet, unlockedTertiaries }: RunView): RunSetup {
  return { characterId, floor, unlockedColors, unlockedDice, pet, unlockedTertiaries };
}

function startView(setup: RunSetup, chosenSeed?: number): RunView {
  const seed = chosenSeed ?? randomSeed();
  const rng = createSeededRng(seed);
  const config = setupConfig(setup);
  const { state, events } = createRun(config, rng);
  return {
    runId: nextRunId++,
    seed,
    seeded: chosenSeed !== undefined,
    ...setup,
    config,
    startedAt: Date.now(),
    rng,
    run: state,
    events,
    lastRoll: findRoll(events),
    prevBattle: null,
    petUpgrades: [],
    error: null,
    actionCount: 0,
    actions: [],
    essence: null,
    floorClear: null,
  };
}

/** The run saved from an earlier visit, rebuilt; or null (clearing a save that no longer replays). */
function restoreView(): RunView | null {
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
    error: null,
    actionCount: save.actions.length,
    actions: save.actions,
    essence: null,
    floorClear: null,
  };
}

function isOver(run: RunState): boolean {
  return run.phase === 'victory' || run.phase === 'defeat';
}

/** Keeps the saved run in step with the one on screen. A finished run isn't kept. */
function persist(view: RunView | null): void {
  if (view === null || isOver(view.run)) clearRun();
  else saveRun({ version: 13, seed: view.seed, seeded: view.seeded, ...viewSetup(view), actions: view.actions });
}

/** Identifies one finished run, so its Essence is paid once. */
export function essenceGrantKey(view: Pick<RunView, 'seed' | 'startedAt' | 'actionCount'>): string {
  return `${view.seed}:${view.startedAt}:${view.actionCount}`;
}

/**
 * The Essence a run would pay if its finished fight were confirmed: the fight is
 * lost (or the final fight won) but the player hasn't pressed See results /
 * Finish run yet. Null when the run is still going, already over, or seeded.
 */
export function unconfirmedEssence(run: RunState, config: RunConfig, seeded: boolean): EssenceReward | null {
  if (isOver(run) || !run.battle || run.battle.phase === 'player') return null;
  // A lost or final fight's `continue` draws nothing, so a dummy rng leaves nothing out.
  const result = applyRunAction(run, { type: 'continue' }, config, () => 0);
  return result.ok ? runEssence(result.state, config, ESSENCE, seeded) : null;
}

/**
 * Records a won (not seeded) run's Floor as cleared; the first clear opens the
 * next Floor and maybe a paint (RULES.md §4, Floors). Every win also gives the
 * run's character that Floor's medal (§4, Progression). Returns what it opened.
 */
export function recordFloorClear(view: Pick<RunView, 'floor' | 'seeded' | 'characterId'>): FloorClear | null {
  if (view.seeded) return null;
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
  return !isOver(run) && run.battle?.phase === 'victory' && run.stageIndex >= run.stages.length - 1;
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
 * null until that fight is won, and for seeded runs, which earn none.
 */
export function pendingMedal(
  view: Pick<RunView, 'run' | 'floor' | 'seeded' | 'characterId'>,
  clears: MetaSave['characterFloorClears'],
): PendingMedal | null {
  if (view.seeded || !unconfirmedVictory(view.run)) return null;
  const isNew = !(clears[view.characterId] ?? []).includes(view.floor);
  return { floor: view.floor, characterId: view.characterId, isNew };
}

/**
 * What the action that ends a run does: pays its Essence (none for a seeded
 * run) and, on a win, clears its Floor and gives the character its medal.
 * Returns the view with the Essence and what the clear opened.
 */
export function settleFinishedRun(next: RunView): RunView {
  // The main menu shows the enemy the run ended on (seeded runs too: it's only the title scene).
  changeMeta((meta) => recordLastFoe(meta, runFoe(next.run)));
  const essence = runEssence(next.run, next.config, ESSENCE, next.seeded);
  if (essence) changeMeta((meta) => grantEssence(meta, essenceGrantKey(next), essence.total));
  const floorClear = next.run.phase === 'victory' ? recordFloorClear(next) : next.floorClear;
  return { ...next, essence, floorClear };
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

/** Pays a run that is being left (abandoned, restarted, replaced) after it was already lost or won. */
export function payUnconfirmedEnd(view: RunView | null): void {
  if (view === null) return;
  const reward = unconfirmedEssence(view.run, view.config, view.seeded);
  // Same key the confirming `continue` would use, so the run can never pay twice.
  const key = essenceGrantKey({ ...view, actionCount: view.actionCount + 1 });
  if (reward) changeMeta((meta) => grantEssence(meta, key, reward.total));
  // A lost fight, or a won final one, ended the run even if it wasn't confirmed.
  const ended = !isOver(view.run) && (view.run.battle?.phase === 'defeat' || unconfirmedVictory(view.run));
  if (ended) changeMeta((meta) => recordLastFoe(meta, runFoe(view.run)));
  // A won final fight still clears its Floor (clearing twice changes nothing).
  if (unconfirmedVictory(view.run)) recordFloorClear(view);
}

export interface RunControls {
  /** The run in progress, or null before the first run and after abandoning one. */
  view: RunView | null;
  dispatch: (action: RunAction) => void;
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
    playSfx(runActionSfx(action, result.ok));
    // Quill's free upgrade (from the `continue` after an elite win) chirps as its notice appears.
    if (result.ok && petUpgradesIn(result.events).length > 0) playSfx('pet');
    if (!result.ok) {
      commit({ ...current, error: result.error });
      return;
    }
    grantRunAchievements(current, current.run, action, result);
    const next: RunView = {
      ...current,
      run: result.state,
      events: result.events,
      lastRoll: result.state.battle ? (findRoll(result.events) ?? current.lastRoll) : null,
      // Only a battle action continues the same fight; anything else starts a new one.
      prevBattle: action.type === 'battle' ? current.run.battle : null,
      petUpgrades: petUpgradesIn(result.events),
      error: null,
      actionCount: current.actionCount + 1,
      actions: [...current.actions, action],
    };
    // The action that ends the run pays its Essence and records its win.
    commit(!isOver(current.run) && isOver(next.run) ? settleFinishedRun(next) : next);
  }, [commit]);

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

  return { view, dispatch, start, abandon, clearError };
}
