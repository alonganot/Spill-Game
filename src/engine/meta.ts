import { runLength, runWon } from './run';
import type { EssenceConfig, EssenceReward, ProgressCount, ProgressionSummary, RunConfig, RunState } from './types';

/**
 * The Essence a finished run pays (RULES.md §4, Characters & Essence):
 * remaining gold ÷ divisor (rounded down), plus an amount per step cleared on the map
 * (per fight won without one), plus a bonus for winning the run, all times the Floor's multiplier (rounded
 * down). Null while the run is still going, and for seeded runs, which never pay.
 * A run that goes on to Endless was won by its `enterEndless`: pass the run right after it. Once Endless
 * is over this is null, since the win was already paid and `runEndlessEssence` pays the rest.
 */
export function runEssence(
  run: Pick<RunState, 'phase' | 'endless' | 'gold' | 'stageIndex'> & Partial<Pick<RunState, 'route'>>,
  config: Pick<RunConfig, 'essenceMultiplier' | 'encounters' | 'map'>,
  essence: EssenceConfig,
  seeded: boolean,
): EssenceReward | null {
  if (seeded) return null;
  const won = runWon(run);
  const over = run.phase === 'victory' || run.phase === 'defeat';
  if (run.endless ? over : !over) return null;
  // A won run cleared every step. A lost one stops at the fight it lost: on the map every step before it was
  // cleared, and without one every earlier fight was won.
  const steps = won ? runLength(config) : (run.route?.steps ?? run.stageIndex);
  const goldHeld = Math.max(0, run.gold);
  const gold = Math.floor(goldHeld / essence.goldDivisor);
  const fromSteps = steps * essence.perStep;
  const victory = won ? essence.victoryBonus : 0;
  const multiplier = config.essenceMultiplier;
  const total = Math.floor((gold + fromSteps + victory) * multiplier);
  return { steps, goldHeld, gold, fromSteps, victory, multiplier, total };
}

/**
 * The Essence Endless pays when it ends (RULES.md §4, Endless Mode): an amount per Endless step cleared (fight won
 * without a map), times the Floor's multiplier (rounded down). The win before it was already paid (`runEssence`).
 * Null while the run is still going, for runs that never went on to Endless, and for seeded runs.
 */
export function runEndlessEssence(
  run: Pick<RunState, 'phase' | 'endless'>,
  config: Pick<RunConfig, 'essenceMultiplier'>,
  essence: EssenceConfig,
  seeded: boolean,
): EssenceReward | null {
  if (seeded || !run.endless || (run.phase !== 'victory' && run.phase !== 'defeat')) return null;
  const steps = run.endless.won;
  const fromSteps = steps * essence.perStep;
  const multiplier = config.essenceMultiplier;
  return { steps, goldHeld: 0, gold: 0, fromSteps, victory: 0, multiplier, total: Math.floor(fromSteps * multiplier) };
}

/** What the player has finished, read from their saved progress. */
export interface ProgressionInput {
  /** The highest Floor won (0: none); every Floor up to it counts as cleared. */
  floorsCleared: number;
  /** Unlocked character ids (the free starter is ignored, as it isn't in the catalog). */
  unlocked: readonly string[];
  /** Unlocked vault die ids. */
  unlockedDice: readonly string[];
  /** The Floors won with each character: its medals. */
  characterFloorClears: Readonly<Partial<Record<string, readonly number[]>>>;
  /** Earned achievement ids. */
  achievements: readonly string[];
  /** Pet ids bought with Essence. */
  unlockedPets: readonly string[];
}

/** Everything there is to finish, passed in from the data so new content raises the total. */
export interface ProgressionCatalogs {
  /** How many Floors the tower has. */
  floors: number;
  /** The characters bought with Essence (not the free starter). */
  characters: readonly string[];
  /** The vault dice. */
  dice: readonly string[];
  /** Every character that can earn medals (the starter too): one medal per medal slot each. */
  medalCharacters: readonly string[];
  /**
   * Medal slots per character (Floors 1..medalFloors earn them). Floors medalFloors + 1 up to twice that
   * (and no higher than the tower) Flame-forge them, each counted on its own.
   */
  medalFloors: number;
  /** The achievements Completion counts (all but the one for reaching 100%, which couldn't count itself). */
  achievements: readonly string[];
  /** The pets. */
  pets: readonly string[];
}

/**
 * Medals for wins on Floors `from`..`to`: each listed character's distinct Floors won there. A
 * character has one slot per Floor in the range (none when it's empty).
 */
function countFloorWins(progress: ProgressionInput, characters: readonly string[], from: number, to: number): ProgressCount {
  let done = 0;
  for (const id of characters) {
    const won = new Set(progress.characterFloorClears[id] ?? []);
    for (const floor of won) if (Number.isInteger(floor) && floor >= from && floor <= to) done++;
  }
  return { done, total: characters.length * Math.max(0, to - from + 1) };
}

function countIn(catalog: readonly string[], owned: readonly string[]): ProgressCount {
  const have = new Set(owned);
  return { done: catalog.filter((id) => have.has(id)).length, total: catalog.length };
}

/**
 * Overall completion (RULES.md §4, Progression): every Floor cleared, character unlocked, vault die
 * unlocked, Floor medal and Flame-forged medal earned, achievement earned, and pet unlocked is one
 * item, all weighted the same. The percentage is rounded down, so it only reads 100 once everything is done.
 */
export function calculateProgressionSummary(progress: ProgressionInput, catalogs: ProgressionCatalogs): ProgressionSummary {
  const floors: ProgressCount = {
    done: Math.min(catalogs.floors, Math.max(0, Math.floor(progress.floorsCleared))),
    total: catalogs.floors,
  };
  const characters = countIn(catalogs.characters, progress.unlocked);
  const dice = countIn(catalogs.dice, progress.unlockedDice);
  const { medalCharacters, medalFloors } = catalogs;
  const medalTop = Math.min(medalFloors, catalogs.floors);
  const medals = countFloorWins(progress, medalCharacters, 1, medalTop);
  const flameForged = countFloorWins(progress, medalCharacters, medalTop + 1, Math.min(2 * medalTop, catalogs.floors));
  const achievements = countIn(catalogs.achievements, progress.achievements);
  const pets = countIn(catalogs.pets, progress.unlockedPets);
  const parts = [floors, characters, dice, medals, flameForged, achievements, pets];
  const completedCount = parts.reduce((sum, p) => sum + p.done, 0);
  const totalCount = parts.reduce((sum, p) => sum + p.total, 0);
  return {
    completedCount,
    totalCount,
    percentage: totalCount === 0 ? 0 : Math.floor((100 * completedCount) / totalCount),
    breakdown: { floors, characters, dice, medals, flameForged, achievements, pets },
  };
}

/** What a pet needs before the Vault sells it (RULES.md §4, Pets): its achievement, and maybe a paint. */
export interface PetGate {
  unlockAchievement: string;
  requiredColor?: string;
}

/**
 * Whether a pet is available to buy (RULES.md §4, Pets): its achievement is earned and, for a
 * pet whose effect needs a paint, that paint is unlocked. Essence is checked separately.
 */
export function petAvailable(gate: PetGate, earned: readonly string[], unlockedColors: readonly string[]): boolean {
  if (!earned.includes(gate.unlockAchievement)) return false;
  return gate.requiredColor === undefined || unlockedColors.includes(gate.requiredColor);
}

/** The Floors won with each character (its medals), never changed in place. */
export type FloorClears<C extends string, F extends number> = Readonly<Partial<Record<C, readonly F[]>>>;

/**
 * Adds a Floor won with a character to its medals (RULES.md §4, Progression):
 * each character's Floors stay unique and sorted. Unchanged (the same object)
 * when that Floor was already won with it.
 */
export function recordCharacterFloorClear<C extends string, F extends number>(
  clears: FloorClears<C, F>,
  characterId: C,
  floor: F,
): FloorClears<C, F> {
  const current: readonly F[] = clears[characterId] ?? [];
  if (current.includes(floor)) return clears;
  const next: Partial<Record<C, readonly F[]>> = { ...clears };
  next[characterId] = [...current, floor].sort((a, b) => a - b);
  return next;
}
