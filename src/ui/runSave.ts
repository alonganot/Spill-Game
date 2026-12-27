import { isCharacterId, type CharacterId } from '../data/characters';
import { mirrorSave } from '../desktop/saves';
import { copySave } from '../mobile/saves';
import { BASE_COLORS, MIX_RECIPES, TERTIARY_COLORS } from '../data/colors';
import { dailyConfig, dailyFor, isDailyModifierId, type DailyModifierId } from '../data/daily';
import { BASE_PALETTE, DEFAULT_FLOOR, isFloorId, rainbowUnlockedFor, unlockedColorsFor, unlockedTertiariesFor, type FloorId } from '../data/floors';
import { isPetId, type PetId } from '../data/pets';
import { runConfigFor } from '../data/run';
import { isVaultDieId, type VaultDieId } from '../data/vault';
import {
  type BaseColor,
  applyRunAction,
  type BattleEvent,
  type Color,
  createRun,
  createSeededRng,
  isDayKey,
  type DayKey,
  type Rng,
  type RunAction,
  type RunConfig,
  type RunState,
  type TertiaryColor,
} from '../engine';

/**
 * What a run starts with besides its seed: the character, the Floor, the pet, and the
 * paints and vault dice unlocked when it started (RULES.md §4, Floors, Vault, and Pets). A run keeps these even
 * if another run unlocks more meanwhile, so its save always replays the same.
 */
export interface RunSetup {
  characterId: CharacterId;
  floor: FloorId;
  unlockedColors: readonly BaseColor[];
  /** Vault dice that may show up in the shop. */
  unlockedDice: readonly VaultDieId[];
  /** The run's pet; null for none. */
  pet: PetId | null;
  /** The Tertiary colors open when the run started (Milestone 18): the run may mix them. */
  unlockedTertiaries: readonly TertiaryColor[];
  /** Whether Rainbow was unlocked when the run started (Milestone 30, Floor 10 cleared): the run may find it. */
  rainbowUnlocked: boolean;
  /** Set for a Daily Challenge run. Optional, so the run save needs no new `SAVE_KEY`. */
  daily?: DailyStart;
}

/**
 * The Daily Challenge a run is (RULES.md §4): the day it started for, which it counts for even past midnight,
 * and its modifier, kept rather than drawn again so a later change to the rotation can't change a saved run.
 */
export interface DailyStart {
  day: DayKey;
  modifier: DailyModifierId;
}

/** The setup of `day`'s run: its character and pet, no vault dice, and the paints reaching its Floor opens, whatever the player has unlocked. */
export function dailySetup(day: DayKey): RunSetup {
  const { characterId, floor, modifier, pet } = dailyFor(day);
  return {
    characterId,
    floor,
    unlockedColors: unlockedColorsFor(floor - 1),
    unlockedDice: [],
    pet,
    unlockedTertiaries: unlockedTertiariesFor(floor - 1),
    rainbowUnlocked: rainbowUnlockedFor(floor - 1),
    daily: { day, modifier },
  };
}

/** Whether a run can be started again `today`: not a past day's daily, which can only be finished. */
export function canRestart({ daily }: Pick<RunSetup, 'daily'>, today: DayKey): boolean {
  return daily === undefined || daily.day === today;
}

/**
 * The setup of a run started from a typed seed: Floor 1, the base paints, and no vault dice,
 * whatever the player has unlocked, so the same seed, character, and pet give
 * everyone the same run.
 */
export function seededSetup(characterId: CharacterId, pet: PetId | null): RunSetup {
  return { characterId, floor: DEFAULT_FLOOR, unlockedColors: BASE_PALETTE, unlockedDice: [], pet, unlockedTertiaries: [], rainbowUnlocked: false };
}

/** The config a run plays with: its character, its Floor, its pet, only the paints and vault dice it had unlocked, and a daily's modifier. */
export function setupConfig(setup: RunSetup): RunConfig {
  const config = runConfigFor(
    setup.characterId,
    setup.floor,
    setup.unlockedColors,
    setup.unlockedDice,
    setup.pet,
    setup.unlockedTertiaries,
    setup.rainbowUnlocked,
  );
  return setup.daily ? dailyConfig(config, setup.daily.modifier) : config;
}

/**
 * A run in progress, saved as its setup and seed plus every action that
 * succeeded. The engine is deterministic, so replaying the actions rebuilds
 * the run exactly, its drawn fights and random rolls included.
 */
export interface RunSave extends RunSetup {
  version: 17;
  seed: number;
  seeded: boolean;
  actions: RunAction[];
  /** Set once the run went on to Endless Mode. Optional, so it needs no new `SAVE_KEY`. */
  endless?: EndlessStart;
  /**
   * What the run's Gem revive is charged under (`MetaSave.gemRevives`), saved before the charge: a run closed between
   * paying and reviving comes back knowing it paid. Optional, so it needs no new `SAVE_KEY`.
   */
  reviveCharge?: string;
}

/**
 * What a run can't replay about going on to Endless, since it depends on the player's progress
 * back then: Run End's New best and the Reward screen's new Floor banner need it after a reload.
 */
export interface EndlessStart {
  /** The character's best Endless step (a fight before Milestone 22) before this run; 0 for none. */
  bestBefore: number;
  /** The win was the Floor's first clear. */
  firstClear: boolean;
}

/** Only the setup of a run, on screen or saved: what it replays or restarts with. */
export function saveSetup({ characterId, floor, unlockedColors, unlockedDice, pet, unlockedTertiaries, rainbowUnlocked, daily }: RunSetup): RunSetup {
  return { characterId, floor, unlockedColors, unlockedDice, pet, unlockedTertiaries, rainbowUnlocked, ...(daily && { daily }) };
}

// v5 (Milestone 10): Miasma gained Block and Hush can't target an immune enemy,
// so a v4 save could replay differently or fail partway; v4 saves are dropped.
// v6 (Issue #12): the Gold spells joined the upgrade draws, so reward and shop draws changed.
// v7 (Issue #13): a run draws its fights from the run RNG and has a Floor and unlocked paints.
// v8 (Milestone 14): Repaint became Spotlight/Targeted repaints and a reward paint tube, so the
// repaint actions and the reward and shop draws changed.
// v9 (Issue #18): paint colors are drawn by rarity tier (Secondary colors included), and the
// Draft Repaint replaced Targeted, so the repaint actions and the reward and shop draws changed.
// v10 (Issue #36): Ink Blob and Grand Smudge Stain a die face Dirty, which draws from the run RNG,
// so the fights against them and everything after them replay differently.
// v11 (Milestone 17): a run has a pet, and Hum draws its favorite color from the run RNG at run start.
// v12 (Issue #47): Stain moved earlier in its enemies' cycles, more enemies Stain, and a Stain on
// Floors 3+ stains several faces (more run-RNG draws), so fights replay differently.
// v13 (Milestone 18): the tower has 10 Floors, and the new paints, spells, and enemy intents change
// the run's draws and fights. Nothing ships between 18's stages, so the key moves once, here.
// Endless Mode and the Daily Challenge (Milestone 20) stay on v13: they add run actions and an optional `daily`,
// and a run without them draws as before.
// v14 (Milestone 22): a run moves through a branching map, with new phases and actions (`chooseNode`, Rest's), and
// every fight is drawn as its node is chosen, so a v13 run can't replay. Nothing ships between 22's stages, so the key
// moves once, here. The map isn't saved: it's drawn again from the seed, and the replayed actions find the node.
// Only the run save moves: Essence and unlocks (`spill.meta.v1`) are untouched.
// v15 (Milestone 23): Jade (Green + White) joins the Secondary paints, so Repaint, the event's paint, and Hum's
// favorite color draw from a longer list and a v14 run can't replay.
// v16 (Milestone 27): Rend, Bloodletting, and Stoke join the upgrade draws, and Pyroclasm Ignites, so a v15 run
// can't replay. Paint Mastery (the same milestone) stays on v16: nothing ships between 27's stages.
// v17 (Milestone 30): once it's unlocked, every repaint draw rolls for Rainbow first, and every Event node for the Spillmaster, so a v16 run
// can't replay; `rainbowUnlocked` says whether it does (Floor 10 cleared). A mix may name its `output`, checked on load. Nothing ships between 30's stages, so the key moves once, here.
// Reviving (Milestone 31) stays on v17: it's one more action, and a run without it replays as before.
export const SAVE_KEY = 'spill.run.v17';
/** Saves from earlier versions, which can't be replayed by this engine. */
export const OLD_SAVE_KEYS = [
  'spill.run.v1',
  'spill.run.v2',
  'spill.run.v3',
  'spill.run.v4',
  'spill.run.v5',
  'spill.run.v6',
  'spill.run.v7',
  'spill.run.v8',
  'spill.run.v9',
  'spill.run.v10',
  'spill.run.v11',
  'spill.run.v12',
  'spill.run.v13',
  'spill.run.v14',
  'spill.run.v15',
  'spill.run.v16',
] as const;

/** A saved list of unlocked paints: known base colors, no repeats, Red/Blue/Green always included. */
function isColorList(value: unknown): value is BaseColor[] {
  return (
    Array.isArray(value) &&
    value.every((c) => (BASE_COLORS as readonly unknown[]).includes(c)) &&
    new Set(value).size === value.length &&
    BASE_PALETTE.every((c) => value.includes(c))
  );
}

/** A saved list of open Tertiary colors: known ones, no repeats. */
function isTertiaryList(value: unknown): value is TertiaryColor[] {
  return (
    Array.isArray(value) &&
    value.every((c) => (TERTIARY_COLORS as readonly unknown[]).includes(c)) &&
    new Set(value).size === value.length
  );
}

/** A saved list of vault dice: known ids, no repeats. */
function isDieList(value: unknown): value is VaultDieId[] {
  return Array.isArray(value) && value.every(isVaultDieId) && new Set(value).size === value.length;
}

const ACTION_TYPES = new Set<RunAction['type']>([
  'battle',
  'continue',
  'revive',
  'enterEndless',
  'endRun',
  'chooseReward',
  'buyDie',
  'buySpotlightRepaint',
  'buyDraftRepaint',
  'pickDraftRepaint',
  'cancelDraftRepaint',
  'buyHeal',
  'buyCapUpgrade',
  'buySpotlightUpgrade',
  'buyDraftUpgrade',
  'pickDraftUpgrade',
  'buyTargetedUpgrade',
  'buyBrush',
  'leaveShop',
  'chooseNode',
  'restHeal',
  'restPolish',
  'chooseEvent',
  'leaveEvent',
]);

function isAction(value: unknown): value is RunAction {
  if (typeof value !== 'object' || value === null) return false;
  const { type, action, id } = value as { type?: unknown; action?: unknown; id?: unknown };
  if (type === 'revive' && typeof id !== 'string') return false;
  return ACTION_TYPES.has(type as RunAction['type']) && (type !== 'battle' || hasValidOutput(action));
}

/** Whether a saved fight action names no color to make, or, for a mix, one that mixes make (Rainbow's choice, RULES.md §2). */
function hasValidOutput(action: unknown): boolean {
  if (typeof action !== 'object' || action === null) return false;
  const { type, output } = action as { type?: unknown; output?: unknown };
  return output === undefined || (type === 'mix' && MIX_RECIPES.some((r) => r.output === output));
}

/** A saved Endless start, or undefined if there is none or it's malformed: the run itself still replays. */
function parseEndlessStart(value: unknown): EndlessStart | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { bestBefore, firstClear } = value as Record<string, unknown>;
  if (typeof bestBefore !== 'number' || !Number.isSafeInteger(bestBefore) || bestBefore < 0) return undefined;
  return typeof firstClear === 'boolean' ? { bestBefore, firstClear } : undefined;
}

/** A saved daily, or null if it isn't one this version knows: without its modifier the run can't replay. */
function parseDailyStart(value: unknown): DailyStart | null {
  if (typeof value !== 'object' || value === null) return null;
  const { day, modifier } = value as Record<string, unknown>;
  return isDayKey(day) && isDailyModifierId(modifier) ? { day, modifier } : null;
}

/** A save read back from storage, or null if it isn't one this version understands. */
export function parseSave(text: string | null): RunSave | null {
  if (text === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const { version, seed, seeded, characterId, floor, unlockedColors, pet, rainbowUnlocked, actions, reviveCharge } = data as Record<string, unknown>;
  // Saves from before the Vault have no vault dice: their shops replay unchanged.
  const unlockedDice = (data as Record<string, unknown>).unlockedDice ?? [];
  const unlockedTertiaries = (data as Record<string, unknown>).unlockedTertiaries ?? [];
  if (version !== 17) return null;
  if (typeof seed !== 'number' || !Number.isInteger(seed) || seed < 0) return null;
  if (typeof seeded !== 'boolean') return null;
  // A setup this version doesn't know would start with the wrong dice, fights, or paints, so it can't replay.
  if (!isCharacterId(characterId) || !isFloorId(floor) || !isColorList(unlockedColors)) return null;
  if (!isDieList(unlockedDice) || !isTertiaryList(unlockedTertiaries)) return null;
  if (typeof rainbowUnlocked !== 'boolean') return null;
  // No pet is saved as null; a pet this version doesn't know would replay without its effect.
  if (pet !== null && !isPetId(pet)) return null;
  if (!Array.isArray(actions) || !actions.every(isAction)) return null;
  const savedDaily = (data as Record<string, unknown>).daily;
  const daily = savedDaily === undefined ? undefined : parseDailyStart(savedDaily);
  if (daily === null) return null;
  const endless = parseEndlessStart((data as Record<string, unknown>).endless);
  return {
    version,
    seed,
    seeded,
    characterId,
    floor,
    unlockedColors,
    unlockedDice,
    pet,
    unlockedTertiaries,
    rainbowUnlocked,
    actions,
    ...(daily && { daily }),
    ...(endless && { endless }),
    ...(typeof reviveCharge === 'string' && { reviveCharge }),
  };
}

export type RolledEvent = Extract<BattleEvent, { type: 'rolled' }>;

export interface ReplayedRun {
  rng: Rng;
  run: RunState;
  /** The current fight's latest dice roll, so a restored battle can show the dice as rolled. */
  lastRoll: RolledEvent | null;
  /** The spells the pet upgraded with the last action (Quill, after an elite win), so a restored Reward still shows them. */
  petUpgrades: string[];
  /** The faces the pet cleaned with the last action (Suds, after a won fight), so a restored Reward still shows them. */
  petCleans: PetCleaning[];
  /** The run right after it went on to Endless, so a restored run still knows what its win paid; null otherwise. */
  winState: RunState | null;
}

/** The spells a pet upgraded among `events` (Quill's free upgrades), in order. */
export function petUpgradesIn(events: readonly BattleEvent[]): string[] {
  return events.flatMap((e) => (e.type === 'petUpgraded' ? [e.attackId] : []));
}

/** A face the pet cleaned after a won fight (Suds): die `die`'s face `face` is `to` again, for `fee` gold. */
export interface PetCleaning {
  die: number;
  face: number;
  to: Color;
  fee: number;
}

/** The faces a pet cleaned among `events` (Suds's `petFee`, each followed by its `cleaned`), in order. */
export function petCleansIn(events: readonly BattleEvent[]): PetCleaning[] {
  return events.flatMap((e, i) => {
    const next = events[i + 1];
    return e.type === 'petFee' && next?.type === 'cleaned' ? [{ die: next.die, face: next.face, to: next.to, fee: e.amount }] : [];
  });
}

/**
 * The dice roll among `events`, if any: a turn's roll, or a Reroll (Milestone 18) as the roll it
 * shows (it rolls every die, the same way). An action has at most one of them.
 */
export function findRoll(events: readonly BattleEvent[]): RolledEvent | null {
  const roll = events.find((e) => e.type === 'rolled' || e.type === 'rerolled');
  if (!roll || (roll.type !== 'rolled' && roll.type !== 'rerolled')) return null;
  return roll.type === 'rolled' ? roll : { type: 'rolled', colors: roll.colors, faces: roll.faces, discarded: roll.discarded };
}

/**
 * Rebuilds a saved run by replaying its actions on its seed, with the config
 * of the run's setup (`setupConfig(saveSetup(save))`). Returns null if any
 * action no longer applies (for example after a balance change).
 */
export function replayRun(save: RunSave, config: RunConfig): ReplayedRun | null {
  try {
    const rng = createSeededRng(save.seed);
    const started = createRun(config, rng, save.seed);
    let run = started.state;
    let lastRoll = findRoll(started.events);
    let petUpgrades: string[] = [];
    let petCleans: PetCleaning[] = [];
    let winState: RunState | null = null;
    for (const action of save.actions) {
      const result = applyRunAction(run, action, config, rng);
      if (!result.ok) return null;
      run = result.state;
      lastRoll = run.battle ? (findRoll(result.events) ?? lastRoll) : null;
      petUpgrades = petUpgradesIn(result.events);
      petCleans = petCleansIn(result.events);
      if (action.type === 'enterEndless') winState = run;
    }
    return { rng, run, lastRoll, petUpgrades, petCleans, winState };
  } catch {
    // A malformed action can throw deep in the engine; treat it like a failed replay.
    return null;
  }
}

// Storage access can throw (private mode, blocked site data, full quota). Saving
// is a convenience, so every failure is swallowed and the game carries on.

export function saveRun(save: RunSave): void {
  const json = JSON.stringify(save);
  try {
    localStorage.setItem(SAVE_KEY, json);
  } catch {
    // Ignore: the run just won't survive a reload.
  }
  // The Windows app's save file, which Steam Cloud syncs (src/desktop/saves.ts).
  mirrorSave('run', SAVE_KEY, json);
  // The mobile app's copy, which the system never clears (src/mobile/saves.ts).
  copySave('run', SAVE_KEY, json);
}

export function loadRun(): RunSave | null {
  try {
    for (const key of OLD_SAVE_KEYS) localStorage.removeItem(key);
    return parseSave(localStorage.getItem(SAVE_KEY));
  } catch {
    return null;
  }
}

export function clearRun(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore.
  }
  // Written as cleared rather than deleted, so another PC drops its copy of this run too.
  mirrorSave('run', SAVE_KEY, null);
  copySave('run', SAVE_KEY, null);
}
