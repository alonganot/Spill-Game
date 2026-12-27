import { mirrorSave } from '../desktop/saves';
import { copySave } from '../mobile/saves';
import type { PaidPurchase } from '../mobile/purchases';
import { CHARACTER_ORDER, characterFloor, CHARACTERS, DEFAULT_CHARACTER, isCharacterId, type CharacterId } from '../data/characters';
import {
  DEFAULT_FLOOR,
  floorPaintUnlock,
  floorTertiaryUnlocks,
  floorUnlocking,
  FLOOR_ORDER,
  isFloorId,
  FLAME_FLOORS,
  MEDAL_FLOORS,
  unlockedColorsFor,
  rainbowUnlockedFor,
  unlockedTertiariesFor,
  type FloorId,
  type LockedColor,
  type UnlockablePaint,
} from '../data/floors';
import { STARTING_ATTACKS } from '../data/attacks';
import { MIX_RECIPES } from '../data/colors';
import { FLOOR_ENCOUNTERS } from '../data/encounters';
import { RUN_MAP } from '../data/map';
import { ENEMIES } from '../data/enemies';
import { isVaultDieId, VAULT_DICE, VAULT_DIE_ORDER, vaultDieFloor, type VaultDieId } from '../data/vault';
import { ACHIEVEMENT_GOALS, COMPLETION_ACHIEVEMENTS, isAchievementId } from '../data/achievements';
import { isPetId, PET_ORDER, PETS, type PetId } from '../data/pets';
import { GEMS, gemsConvertTo, type Amounts, type GemTarget } from '../data/gems';
import { enemySprite } from '../data/sprites';
import {
  CHROMA,
  DEFAULT_FINISH,
  dieFinishKey,
  FINISHES,
  isDieFinishKey,
  isFinishDieId,
  isPaidFinishId,
  isSkinId,
  isSkinOwner,
  parseDieFinishKey,
  SKINS,
  type DieFinishKey,
  type FinishDieId,
  type FinishId,
  type PaidFinishId,
  type SkinId,
  type SkinOwner,
} from '../data/cosmetics';
import {
  addTallies,
  calculateProgressionSummary,
  dailyPays,
  dayNumber,
  EMPTY_TALLY,
  isDayKey,
  metaAchievements,
  NO_DAILY_PROGRESS,
  petAvailable,
  recordCharacterFloorClear,
  recordDailyPaid,
  type AchievementId,
  type BaseColor,
  type DailyProgress,
  type DayKey,
  type FloorClears,
  type ProgressionSummary,
  type RunTally,
  type TertiaryColor,
  type WildColor,
} from '../engine';

/**
 * Progress kept between runs (RULES.md §4, Characters & Essence, and Floors):
 * the Essence balance, unlocked characters, vault dice, and pets, the character picked for the next run,
 * the runs that already paid out, and how far up the tower the player has
 * cleared. Separate from the run save, so dropping one never touches the other.
 */
export interface MetaSave {
  version: 1;
  essence: number;
  /** Always includes the starter. */
  unlocked: CharacterId[];
  /** Always unlocked. */
  selected: CharacterId;
  /** Keys of the finished runs that already paid Essence, newest last. */
  grantedRuns: string[];
  /** The highest Floor won (0: none). Floors up to one above it are open; it also sets the unlocked paints. */
  highestFloorCleared: number;
  /** The Floor picked for the next run; always open. */
  selectedFloor: FloorId;
  /** Vault dice bought with Essence (RULES.md §4, Vault), in the order bought. */
  unlockedDice: VaultDieId[];
  /** The Floors won with each character (RULES.md §4, Progression): its medals, unique and sorted. */
  characterFloorClears: FloorClears<CharacterId, FloorId>;
  /** The tutorial was played or skipped, so New run no longer offers it. */
  tutorialCompleted: boolean;
  /** Achievements earned (RULES.md §4, Achievements), each with when it unlocked (ms since 1970). */
  achievements: Achievements;
  /** All the Essence ever earned, spent or not (Essence Millionaire). Essence bought, or converted from Gems, isn't earned, so it's left out. */
  lifetimeEssence: number;
  /** The enemy the last finished run ended on (the one it lost to, or the final boss), shown on the main menu; null before any. */
  lastFoe: string | null;
  /** Pets bought with Essence (RULES.md §4, Pets), in the order bought. */
  unlockedPets: PetId[];
  /** The pet picked for the next run, or none (null); always unlocked. */
  selectedPet: PetId | null;
  /** The best Endless step reached with each character (RULES.md §4, Endless Mode). */
  bestEndless: BestEndless;
  /** The last days paid and won, and how many were won (RULES.md §4, Daily Challenge). */
  daily: DailyProgress;
  /** What the Journal shows about every run so far, seeded runs left out (RULES.md §4, Journal). */
  journal: Journal;
  /** The Chroma balance (RULES.md §4, Chroma & Cosmetics): cosmetic only. */
  chroma: number;
  /** All the Chroma ever earned, converted, or bought, spent or not. */
  lifetimeChroma: number;
  /** Skins bought with Chroma, in the order bought. */
  ownedSkins: SkinId[];
  /** The skin each character or pet wears; none listed wears its default look. Always owned. */
  equippedSkins: EquippedSkins;
  /** Dice finishes bought, each for one die (`standard.wood`), in the order bought. Arcane Crystal is every die's. */
  ownedFinishes: DieFinishKey[];
  /** The finish each die wears; a die not listed wears Arcane Crystal. Always owned. */
  equippedFinishes: EquippedFinishes;
  /** The last day an ad paid Chroma, and how many did that day (RULES.md §4, Chroma & Cosmetics); null before any. */
  chromaAds: ChromaAds | null;
  /**
   * Every purchase paid, by the store's own ID, with what it gave (RULES.md §4, Gems & Purchases). Never trimmed: an ID
   * here is never paid again. The Gems and Essence bought are added up from it, so two saves merge by joining the lists.
   */
  purchases: Purchases;
  /** All the Gems ever spent, converted or on revives. It only grows; the balance is `gemBalance`. */
  gemsSpent: number;
  /** All the Essence ever converted from Gems. It only grows, and keeps that Essence out of `lifetimeEssence`. */
  essenceFromGems: number;
  /**
   * The runs whose Gem revive is paid (`RunSave.reviveCharge`), oldest first, so none is ever charged twice; the Gems
   * themselves are in `gemsSpent`. Never trimmed: two saves merge by joining the lists.
   */
  gemRevives: string[];
}

export type Purchases = Readonly<Record<string, PaidPurchase>>;

export interface ChromaAds {
  day: DayKey;
  count: number;
}

export type EquippedFinishes = Readonly<Partial<Record<FinishDieId, PaidFinishId>>>;

export type EquippedSkins = Readonly<Partial<Record<SkinOwner, SkinId>>>;

export interface Journal {
  /** Every run's tally added up, abandoned runs included. */
  totals: RunTally;
  /** Runs finished with each character, won or lost. */
  runs: CharacterCounts;
  /** Those of them that were won. */
  wins: CharacterCounts;
}

export type CharacterCounts = Readonly<Partial<Record<CharacterId, number>>>;

const NO_JOURNAL: Journal = { totals: EMPTY_TALLY, runs: {}, wins: {} };

/** The highest Endless fight a character reached, and the Floor it was on. */
export interface EndlessBest {
  /** The Endless step reached (the first is 28, RULES.md §4, Endless Mode). */
  step: number;
  floor: FloorId;
}

export type BestEndless = Readonly<Partial<Record<CharacterId, EndlessBest>>>;

export type Achievements = Readonly<Partial<Record<AchievementId, number>>>;

const TOP_FLOOR: number = FLOOR_ORDER[FLOOR_ORDER.length - 1]!;

export const META_KEY = 'spill.meta.v1';
/** How many paid-out run keys to remember; a key only has to outlive its own run end. */
export const GRANTED_RUNS_KEPT = 50;

export const DEFAULT_META: MetaSave = {
  version: 1,
  essence: 0,
  unlocked: [DEFAULT_CHARACTER],
  selected: DEFAULT_CHARACTER,
  grantedRuns: [],
  highestFloorCleared: 0,
  selectedFloor: DEFAULT_FLOOR,
  unlockedDice: [],
  characterFloorClears: {},
  tutorialCompleted: false,
  achievements: {},
  lifetimeEssence: 0,
  lastFoe: null,
  unlockedPets: [],
  selectedPet: null,
  bestEndless: {},
  daily: NO_DAILY_PROGRESS,
  journal: NO_JOURNAL,
  chroma: 0,
  lifetimeChroma: 0,
  ownedSkins: [],
  equippedSkins: {},
  ownedFinishes: [],
  equippedFinishes: {},
  chromaAds: null,
  purchases: {},
  gemsSpent: 0,
  essenceFromGems: 0,
  gemRevives: [],
};

/**
 * Saved medals read back defensively: unknown characters and Floors are dropped,
 * each list deduplicated and sorted. Saves from before medals have none.
 */
function parseFloorClears(value: unknown): FloorClears<CharacterId, FloorId> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const clears: Partial<Record<CharacterId, FloorId[]>> = {};
  for (const [id, floors] of Object.entries(value)) {
    if (!isCharacterId(id) || !Array.isArray(floors)) continue;
    const valid = [...new Set(floors.filter(isFloorId))].sort((a, b) => a - b);
    if (valid.length > 0) clears[id] = valid;
  }
  return clears;
}

/** Saved achievements read back defensively: unknown ids and bad times are dropped. */
function parseAchievements(value: unknown): Achievements {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const earned: Partial<Record<AchievementId, number>> = {};
  for (const [id, at] of Object.entries(value)) {
    if (isAchievementId(id) && typeof at === 'number' && Number.isSafeInteger(at) && at >= 0) earned[id] = at;
  }
  return earned;
}

/**
 * Saved Endless bests read back defensively: unknown characters and Floors, and bad steps, are dropped. Saves from
 * before Milestone 22 counted fights (`fight`, the first Endless one past the Floor's fights): each is moved to the
 * step it stands for, so Endless fight 1 is step 28, and a fight before Endless is dropped.
 */
function parseBestEndless(value: unknown): BestEndless {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const bests: Partial<Record<CharacterId, EndlessBest>> = {};
  for (const [id, best] of Object.entries(value)) {
    if (!isCharacterId(id) || typeof best !== 'object' || best === null) continue;
    const { step, fight, floor } = best as Record<string, unknown>;
    if (!isFloorId(floor)) continue;
    const before = FLOOR_ENCOUNTERS[floor].length;
    const reached = step !== undefined ? step : isWholeStep(fight) && fight > before ? fight - before + RUN_STEPS : undefined;
    if (isWholeStep(reached)) bests[id] = { step: reached, floor };
  }
  return bests;
}

/** The saved daily record read back defensively, field by field; saves from before the Daily Challenge have none. */
function parseDaily(value: unknown): DailyProgress {
  if (typeof value !== 'object' || value === null) return NO_DAILY_PROGRESS;
  const { lastPaid, lastWon, daysWon } = value as Record<string, unknown>;
  const day = (d: unknown) => (isDayKey(d) ? d : null);
  const won = day(lastWon);
  // With a last day won, at least that day counts.
  return { lastPaid: day(lastPaid), lastWon: won, daysWon: Math.max(won === null ? 0 : 1, parseCount(daysWon)) };
}

/** The saved Chroma ads read back defensively; saves from before them have none. */
function parseChromaAds(value: unknown): ChromaAds | null {
  if (typeof value !== 'object' || value === null) return null;
  const { day, count } = value as Record<string, unknown>;
  return isDayKey(day) ? { day, count: parseCount(count) } : null;
}

/** Saved amounts read back defensively, none above `most`. */
function parseAmounts(value: Record<string, unknown>, most?: Amounts): Amounts {
  const amount = (key: keyof Amounts) => Math.min(parseCount(value[key]), most?.[key] ?? Infinity);
  return { essence: amount('essence'), chroma: amount('chroma'), gems: amount('gems') };
}

/** Saved purchases read back defensively. A damaged one keeps its ID, so it's never paid twice; saves from before Gems have none. */
function parsePurchases(value: unknown): Purchases {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const paid: Record<string, PaidPurchase> = {};
  for (const [id, entry] of Object.entries(value)) {
    const saved = (typeof entry === 'object' && entry !== null ? entry : {}) as Record<string, unknown>;
    const gave = parseAmounts(saved);
    const { product, taken } = saved;
    paid[id] = {
      product: typeof product === 'string' ? product : '',
      ...gave,
      ...(typeof taken === 'object' && taken !== null && { taken: parseAmounts(taken as Record<string, unknown>, gave) }),
    };
  }
  return paid;
}

/** What purchases gave of one currency, less what refunds took back. */
function bought(purchases: Purchases, currency: keyof Amounts): number {
  return Object.values(purchases).reduce((sum, p) => sum + p[currency] - (p.taken?.[currency] ?? 0), 0);
}

/** A saved count: a whole number from 0, else 0. */
function parseCount(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

/** Saved counts by id, each at least its count in `atLeast`; unknown ids and bad or zero counts are dropped. */
function parseCounts(value: unknown, isKnown: (id: string) => boolean, atLeast: Readonly<Record<string, number>> = {}): Record<string, number> {
  const counts = { ...atLeast };
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return counts;
  for (const [id, n] of Object.entries(value)) {
    if (!isKnown(id)) continue;
    const count = Math.max(parseCount(n), counts[id] ?? 0);
    if (count > 0) counts[id] = count;
  }
  return counts;
}

const SPELL_IDS: ReadonlySet<string> = new Set(STARTING_ATTACKS.map((a) => a.id));
const MIXED_COLORS: ReadonlySet<string> = new Set(MIX_RECIPES.map((r) => r.output));
const isEnemyId = (id: string) => Object.hasOwn(ENEMIES, id);

/** The saved Journal read back defensively, field by field; saves from before it start every count at zero. */
function parseJournal(value: unknown): Journal {
  if (typeof value !== 'object' || value === null) return NO_JOURNAL;
  const { totals, runs, wins } = value as Record<string, unknown>;
  const { met, defeated, casts, mixes, gold, damage, poison } = (typeof totals === 'object' && totals !== null ? totals : {}) as Record<string, unknown>;
  // An enemy defeated was met, and a run won was played, whatever a damaged save says.
  const beaten = parseCounts(defeated, isEnemyId);
  const won = parseCounts(wins, isCharacterId);
  return {
    totals: {
      met: parseCounts(met, isEnemyId, beaten),
      defeated: beaten,
      casts: parseCounts(casts, (id) => SPELL_IDS.has(id)),
      mixes: parseCounts(mixes, (id) => MIXED_COLORS.has(id)),
      gold: parseCount(gold),
      damage: parseCount(damage),
      poison: parseCount(poison),
    },
    runs: parseCounts(runs, isCharacterId, won),
    wins: won,
  };
}

/** Saved worn skins read back defensively: only an owned skin, worn by its own owner, stays. */
function parseEquippedSkins(value: unknown, owned: readonly SkinId[]): EquippedSkins {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const worn: Partial<Record<SkinOwner, SkinId>> = {};
  for (const [owner, id] of Object.entries(value)) {
    if (isSkinOwner(owner) && isSkinId(id) && owned.includes(id) && SKINS[id].owner === owner) worn[owner] = id;
  }
  return worn;
}

/** The Chroma spent on cosmetics owned, for a save whose lifetime Chroma is missing or too low. */
function chromaSpentOn(skins: readonly SkinId[], finishes: readonly DieFinishKey[]): number {
  return (
    skins.reduce((sum, id) => sum + SKINS[id].price, 0) + finishes.reduce((sum, key) => sum + FINISHES[parseDieFinishKey(key).finish].price, 0)
  );
}

/** Saved worn finishes read back defensively: only a finish owned for that die stays. */
function parseEquippedFinishes(value: unknown, owned: readonly DieFinishKey[]): EquippedFinishes {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return {};
  const worn: Partial<Record<FinishDieId, PaidFinishId>> = {};
  for (const [die, finish] of Object.entries(value)) {
    if (isFinishDieId(die) && isPaidFinishId(finish) && owned.includes(dieFinishKey(die, finish))) worn[die] = finish;
  }
  return worn;
}

/** Steps in a won run (27); Endless steps come after them. */
const RUN_STEPS = RUN_MAP.acts * RUN_MAP.rules.rows;

/** Whether `step` is a whole step number (from 1). Only an Endless step is ever recorded (`recordEndlessStep`). */
function isWholeStep(step: unknown): step is number {
  return typeof step === 'number' && Number.isSafeInteger(step) && step > 0;
}

/**
 * Lifetime Essence for a save from before it was counted: the balance plus what its
 * unlocks cost, so Essence spent in the Vault still counts.
 */
function essenceSpentOn(unlocked: readonly CharacterId[], dice: readonly VaultDieId[], pets: readonly PetId[]): number {
  const characters = unlocked.reduce((sum, id) => sum + CHARACTERS[id].unlockCost, 0);
  const vault = dice.reduce((sum, id) => sum + VAULT_DICE[id].unlockCost, 0);
  return characters + vault + pets.reduce((sum, id) => sum + PETS[id].unlockCost, 0);
}

/**
 * The Floor a saved unlock proves was cleared. Players bought the Healer and
 * Demon before Floors gated them, so owning one counts as having cleared the
 * Floor that unlocks its paint (Floor 2 for White, Floor 3 for Black).
 */
function clearedByUnlocks(unlocked: readonly CharacterId[]): number {
  let floor = 0;
  for (const id of unlocked) {
    // Only the paint counts: a Floor-only gate (Pyro) was never bought before Floors.
    const color = CHARACTERS[id].requiredColor;
    if (color) floor = Math.max(floor, floorUnlocking(color));
  }
  return floor;
}

/**
 * Meta progress read back from storage. Anything unreadable falls back to the
 * default, field by field: a bad balance never costs the unlocks, and the
 * reverse.
 */
export function parseMeta(text: string | null): MetaSave {
  if (text === null) return DEFAULT_META;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return DEFAULT_META;
  }
  if (typeof data !== 'object' || data === null || (data as { version?: unknown }).version !== 1) return DEFAULT_META;
  const {
    essence,
    unlocked,
    selected,
    grantedRuns,
    highestFloorCleared,
    selectedFloor,
    unlockedDice,
    characterFloorClears,
    tutorialCompleted,
    achievements,
    lifetimeEssence,
    lastFoe,
    unlockedPets,
    selectedPet,
    bestEndless,
    daily,
    journal,
    chroma,
    lifetimeChroma,
    ownedSkins,
    equippedSkins,
    ownedFinishes,
    equippedFinishes,
    chromaAds,
    purchases,
    gemsSpent,
    essenceFromGems,
    gemRevives,
  } = data as Record<string, unknown>;
  const ids = new Set<CharacterId>([DEFAULT_CHARACTER]);
  if (Array.isArray(unlocked)) for (const id of unlocked) if (isCharacterId(id)) ids.add(id);
  const saved =
    typeof highestFloorCleared === 'number' && Number.isInteger(highestFloorCleared)
      ? Math.min(TOP_FLOOR, Math.max(0, highestFloorCleared))
      : 0;
  const cleared = Math.max(saved, clearedByUnlocks([...ids]));
  const balance = typeof essence === 'number' && Number.isSafeInteger(essence) && essence >= 0 ? essence : 0;
  const granted = Array.isArray(grantedRuns)
    ? grantedRuns.filter((k): k is string => typeof k === 'string').slice(-GRANTED_RUNS_KEPT)
    : [];
  // Saves from before the tutorial: anyone who has already played isn't offered it.
  const played = balance > 0 || cleared > 0 || ids.size > 1 || granted.length > 0;
  const dice = Array.isArray(unlockedDice) ? [...new Set(unlockedDice.filter(isVaultDieId))] : [];
  // Saves from before pets have none.
  const pets = Array.isArray(unlockedPets) ? [...new Set(unlockedPets.filter(isPetId))] : [];
  const paid = parsePurchases(purchases);
  const converted = parseCount(essenceFromGems);
  // The most of the balance that can have been bought, in bundles or with Gems. The rest was earned.
  const essenceBought = bought(paid, 'essence') + converted;
  const lifetime =
    typeof lifetimeEssence === 'number' && Number.isSafeInteger(lifetimeEssence) && lifetimeEssence >= 0
      ? lifetimeEssence
      : balance + essenceSpentOn([...ids], dice, pets) - essenceBought;
  // Saves from before Chroma (Milestone 24) start at 0 Chroma with nothing owned.
  const chromaHeld = parseCount(chroma);
  const skins = Array.isArray(ownedSkins) ? [...new Set(ownedSkins.filter(isSkinId))] : [];
  const finishes = Array.isArray(ownedFinishes) ? [...new Set(ownedFinishes.filter(isDieFinishKey))] : [];
  return {
    version: 1,
    essence: balance,
    unlocked: [...ids],
    selected: isCharacterId(selected) && ids.has(selected) ? selected : DEFAULT_CHARACTER,
    grantedRuns: granted,
    highestFloorCleared: cleared,
    selectedFloor: isFloorId(selectedFloor) && selectedFloor <= cleared + 1 ? selectedFloor : DEFAULT_FLOOR,
    unlockedDice: dice,
    characterFloorClears: parseFloorClears(characterFloorClears),
    tutorialCompleted: typeof tutorialCompleted === 'boolean' ? tutorialCompleted : played,
    achievements: parseAchievements(achievements),
    // Never below the balance: every Essence held was earned once, unless it was bought.
    lifetimeEssence: Math.max(0, lifetime, balance - essenceBought),
    lastFoe: typeof lastFoe === 'string' && enemySprite(lastFoe) ? lastFoe : null,
    unlockedPets: pets,
    selectedPet: isPetId(selectedPet) && pets.includes(selectedPet) ? selectedPet : null,
    bestEndless: parseBestEndless(bestEndless),
    daily: parseDaily(daily),
    journal: parseJournal(journal),
    chroma: chromaHeld,
    // Never below the balance plus what was spent: every Chroma held or spent was gained once.
    lifetimeChroma: Math.max(parseCount(lifetimeChroma), chromaHeld + chromaSpentOn(skins, finishes)),
    ownedSkins: skins,
    equippedSkins: parseEquippedSkins(equippedSkins, skins),
    ownedFinishes: finishes,
    equippedFinishes: parseEquippedFinishes(equippedFinishes, finishes),
    chromaAds: parseChromaAds(chromaAds),
    purchases: paid,
    gemsSpent: parseCount(gemsSpent),
    essenceFromGems: converted,
    gemRevives: Array.isArray(gemRevives) ? [...new Set(gemRevives.filter((k): k is string => typeof k === 'string'))] : [],
  };
}

/** Remembers the enemy a finished run ended on, for the main menu. */
export function recordLastFoe(meta: MetaSave, foe: string | undefined): MetaSave {
  return foe === undefined || foe === meta.lastFoe ? meta : { ...meta, lastFoe: foe };
}

/** Marks the tutorial done (played or skipped), so New run stops offering it. */
export function completeTutorial(meta: MetaSave): MetaSave {
  return meta.tutorialCompleted ? meta : { ...meta, tutorialCompleted: true };
}

export function isUnlocked(meta: MetaSave, id: CharacterId): boolean {
  return meta.unlocked.includes(id);
}

/** The base paints unlocked so far: Red, Blue, and Green, plus one for each of Floors 2-4 cleared. */
export function unlockedColors(meta: Pick<MetaSave, 'highestFloorCleared'>): BaseColor[] {
  return unlockedColorsFor(meta.highestFloorCleared);
}

/** The Tertiary colors opened so far: one for each of Floors 5-9 cleared (Milestone 18). */
export function unlockedTertiaries(meta: Pick<MetaSave, 'highestFloorCleared'>): TertiaryColor[] {
  return unlockedTertiariesFor(meta.highestFloorCleared);
}

/** Whether Rainbow is unlocked: Floor 10 cleared (Milestone 30). */
export function rainbowUnlocked(meta: Pick<MetaSave, 'highestFloorCleared'>): boolean {
  return rainbowUnlockedFor(meta.highestFloorCleared);
}

/** Whether a paint a Floor unlocks is open yet: a locked base paint, a Tertiary color (Milestone 18), or Rainbow. */
export function isColorUnlocked(meta: Pick<MetaSave, 'highestFloorCleared'>, color: UnlockablePaint): boolean {
  return unlockedPaints(meta).includes(color);
}

/** Every paint a Floor has unlocked so far: the locked base paints, the Tertiary colors, and Rainbow. */
function unlockedPaints(meta: Pick<MetaSave, 'highestFloorCleared'>): string[] {
  return [...unlockedColors(meta), ...unlockedTertiaries(meta), ...(rainbowUnlocked(meta) ? ['rainbow'] : [])];
}

/** Whether a character can be bought yet: the Floor its paint (or its own gate) needs is cleared. */
export function canBuyCharacter(meta: MetaSave, id: CharacterId): boolean {
  return meta.highestFloorCleared >= characterFloor(CHARACTERS[id]);
}

/**
 * Spends Essence to unlock a character; null if it's already unlocked, too
 * expensive, or still needs its Floor cleared. The selected character doesn't
 * change: the Vault only unlocks, and the New run screen picks.
 */
export function unlockCharacter(meta: MetaSave, id: CharacterId): MetaSave | null {
  const cost = CHARACTERS[id].unlockCost;
  if (isUnlocked(meta, id) || meta.essence < cost || !canBuyCharacter(meta, id)) return null;
  return { ...meta, essence: meta.essence - cost, unlocked: [...meta.unlocked, id] };
}

export function isDieUnlocked(meta: Pick<MetaSave, 'unlockedDice'>, id: VaultDieId): boolean {
  return meta.unlockedDice.includes(id);
}

/** Whether a vault die can be bought yet: Floor 1 is cleared, and so is the Floor opening each paint it needs. */
export function canBuyDie(meta: Pick<MetaSave, 'highestFloorCleared'>, id: VaultDieId): boolean {
  return meta.highestFloorCleared >= vaultDieFloor(id);
}

/** Spends Essence to unlock a vault die; null if it's already unlocked, too expensive, or still gated. */
export function unlockDie(meta: MetaSave, id: VaultDieId): MetaSave | null {
  const cost = VAULT_DICE[id].unlockCost;
  if (isDieUnlocked(meta, id) || meta.essence < cost || !canBuyDie(meta, id)) return null;
  return { ...meta, essence: meta.essence - cost, unlockedDice: [...meta.unlockedDice, id] };
}

export function isPetUnlocked(meta: Pick<MetaSave, 'unlockedPets'>, id: PetId): boolean {
  return meta.unlockedPets.includes(id);
}

/** Whether a pet can be bought yet (RULES.md §4, Pets): its achievement is earned and any paint it needs is unlocked. */
export function canBuyPet(meta: Pick<MetaSave, 'achievements' | 'highestFloorCleared'>, id: PetId): boolean {
  return petAvailable(PETS[id], earnedAchievements(meta), unlockedPaints(meta));
}

/** Spends Essence to unlock a pet; null if it's already unlocked, too expensive, or still gated. */
export function unlockPet(meta: MetaSave, id: PetId): MetaSave | null {
  const cost = PETS[id].unlockCost;
  if (isPetUnlocked(meta, id) || meta.essence < cost || !canBuyPet(meta, id)) return null;
  return { ...meta, essence: meta.essence - cost, unlockedPets: [...meta.unlockedPets, id] };
}

/** Picks the pet for the next run, or none (null); unchanged if that pet is locked. */
export function selectPet(meta: MetaSave, id: PetId | null): MetaSave {
  if (id === meta.selectedPet || (id !== null && !isPetUnlocked(meta, id))) return meta;
  return { ...meta, selectedPet: id };
}

/** A Floor is open once the one below it is cleared (Floor 1 always). */
export function isFloorUnlocked(meta: Pick<MetaSave, 'highestFloorCleared'>, floor: FloorId): boolean {
  return floor <= meta.highestFloorCleared + 1;
}

/** Picks the Floor for the next run; unchanged if it's still locked. */
export function selectFloor(meta: MetaSave, floor: FloorId): MetaSave {
  return isFloorUnlocked(meta, floor) ? { ...meta, selectedFloor: floor } : meta;
}

/** What winning a Floor for the first time opened: the next Floor (if any) and its paint (Floors 2-10). */
export interface FloorClear {
  floor: FloorId;
  /** The Floor this clear opened; undefined after the top Floor. */
  openedFloor?: FloorId;
  /** The paint this clear unlocked: a base one (Floors 2-4), or Rainbow (Floor 10). */
  color?: LockedColor | WildColor;
  /** The Tertiary color this clear opened (Floors 5-9). */
  tertiary?: TertiaryColor;
}

/** What the first clear of `floor` opens. */
export function floorOpens(floor: FloorId): FloorClear {
  const openedFloor = FLOOR_ORDER.find((f) => f === floor + 1);
  const color = floorPaintUnlock(floor);
  const [tertiary] = floorTertiaryUnlocks(floor);
  return { floor, ...(openedFloor !== undefined && { openedFloor }), ...(color && { color }), ...(tertiary && { tertiary }) };
}

/**
 * Records a won run on `floor`. The first win there raises the highest Floor
 * cleared (opening the next Floor and maybe a paint), and selects the newly
 * opened Floor for the next run; a repeat win changes nothing. Returns the new
 * progress and what it opened (null when nothing new).
 */
export function clearFloor(meta: MetaSave, floor: FloorId): { meta: MetaSave; cleared: FloorClear | null } {
  if (floor <= meta.highestFloorCleared) return { meta, cleared: null };
  const cleared = floorOpens(floor);
  return {
    meta: { ...meta, highestFloorCleared: floor, selectedFloor: cleared.openedFloor ?? meta.selectedFloor },
    cleared,
  };
}

/**
 * Developer shortcut (Settings → Developer, local builds only): every Floor cleared, so every paint open, and
 * every character, vault die, and pet unlocked, for testing the game fully unlocked. Essence, achievements,
 * medals, and the Journal are left as they are. Unchanged (the same object) once everything is unlocked.
 */
export function unlockEverything(meta: MetaSave): MetaSave {
  const missing = <T,>(owned: readonly T[], every: readonly T[]): T[] => every.filter((id) => !owned.includes(id));
  const lastFloor = FLOOR_ORDER.at(-1)!;
  const characters = missing(meta.unlocked, CHARACTER_ORDER);
  const dice = missing(meta.unlockedDice, VAULT_DIE_ORDER);
  const pets = missing(meta.unlockedPets, PET_ORDER);
  if (meta.highestFloorCleared >= lastFloor && characters.length + dice.length + pets.length === 0) return meta;
  return {
    ...meta,
    highestFloorCleared: Math.max(meta.highestFloorCleared, lastFloor),
    unlocked: [...meta.unlocked, ...characters],
    unlockedDice: [...meta.unlockedDice, ...dice],
    unlockedPets: [...meta.unlockedPets, ...pets],
  };
}

/** Records a won (not seeded) run's Floor as a medal for the character it was won with; a repeat changes nothing. */
export function recordHeroClear(meta: MetaSave, characterId: CharacterId, floor: FloorId): MetaSave {
  const clears = recordCharacterFloorClear(meta.characterFloorClears, characterId, floor);
  return clears === meta.characterFloorClears ? meta : { ...meta, characterFloorClears: clears };
}

/**
 * Records an Endless step reached (RULES.md §4, Endless Mode; the caller checks it's in Endless); only a higher one
 * replaces the character's best.
 */
export function recordEndlessStep(meta: MetaSave, characterId: CharacterId, floor: FloorId, step: number): MetaSave {
  const best = meta.bestEndless[characterId];
  if (!isWholeStep(step) || (best && best.step >= step)) return meta;
  return { ...meta, bestEndless: { ...meta.bestEndless, [characterId]: { step, floor } } };
}

/** Counts a run finished with `characterId` in the Journal, and its win. */
export function recordJournalRun(meta: MetaSave, characterId: CharacterId, won: boolean): MetaSave {
  const { runs, wins } = meta.journal;
  const plusOne = (counts: CharacterCounts): CharacterCounts => ({ ...counts, [characterId]: (counts[characterId] ?? 0) + 1 });
  return { ...meta, journal: { ...meta.journal, runs: plusOne(runs), wins: won ? plusOne(wins) : wins } };
}

/** A character's wins out of 100 runs played, rounded down so only a spotless record reads 100; null with no runs. */
export function winRate({ runs, wins }: Pick<Journal, 'runs' | 'wins'>, characterId: CharacterId): number | null {
  const played = runs[characterId] ?? 0;
  return played === 0 ? null : Math.floor(((wins[characterId] ?? 0) * 100) / played);
}

/** Adds a run's tally to the Journal's totals. */
export function addJournalTally(journal: Journal, tally: RunTally): Journal {
  return { ...journal, totals: addTallies(journal.totals, tally) };
}

/** The best Endless step over every character, with who reached it; null before any. */
export function overallEndlessBest(meta: Pick<MetaSave, 'bestEndless'>): (EndlessBest & { characterId: CharacterId }) | null {
  let top: (EndlessBest & { characterId: CharacterId }) | null = null;
  for (const characterId of CHARACTER_ORDER) {
    const best = meta.bestEndless[characterId];
    if (best && (!top || best.step > top.step)) top = { ...best, characterId };
  }
  return top;
}

/** The characters bought with Essence: everything the Vault sells besides the free starter. */
const PURCHASABLE_CHARACTERS: readonly CharacterId[] = CHARACTER_ORDER.filter((id) => CHARACTERS[id].unlockCost > 0);

/**
 * Overall completion (RULES.md §4, Progression): Floors cleared, characters, vault dice, and pets
 * unlocked, Floor medals, Flame-forged medals, and achievements earned.
 */
export function progressionSummary(
  meta: Pick<MetaSave, 'highestFloorCleared' | 'unlocked' | 'unlockedDice' | 'characterFloorClears' | 'achievements' | 'unlockedPets'>,
): ProgressionSummary {
  return calculateProgressionSummary(
    {
      floorsCleared: meta.highestFloorCleared,
      unlocked: meta.unlocked,
      unlockedDice: meta.unlockedDice,
      characterFloorClears: meta.characterFloorClears,
      achievements: earnedAchievements(meta),
      unlockedPets: meta.unlockedPets,
    },
    {
      floors: FLOOR_ORDER.length,
      characters: PURCHASABLE_CHARACTERS,
      dice: VAULT_DIE_ORDER,
      medalCharacters: CHARACTER_ORDER,
      medalFloors: MEDAL_FLOORS.length,
      achievements: COMPLETION_ACHIEVEMENTS,
      pets: PET_ORDER,
    },
  );
}

/** Picks the character for the next run; unchanged if it's locked. */
export function selectCharacter(meta: MetaSave, id: CharacterId): MetaSave {
  return isUnlocked(meta, id) ? { ...meta, selected: id } : meta;
}

/** The Chroma a run pays along with its Essence (RULES.md §4, Chroma & Cosmetics). */
export function runChroma(essence: number): number {
  return essence * CHROMA.perRunEssence;
}

/**
 * The Chroma a finished run paid, for the run end screen. Never more than was ever gained: a run won before Chroma
 * existed and still going in Endless was paid Essence only for its win.
 */
export function chromaPaid(meta: Pick<MetaSave, 'lifetimeChroma'>, essence: number): number {
  return Math.min(runChroma(essence), meta.lifetimeChroma);
}

/**
 * Pays a finished run's Essence once, and its Chroma with it (RULES.md §4, Chroma & Cosmetics): a run key that
 * already paid changes nothing.
 */
export function grantEssence(meta: MetaSave, runKey: string, amount: number): MetaSave {
  if (meta.grantedRuns.includes(runKey)) return meta;
  const earned = Math.max(0, Math.floor(amount));
  const chroma = runChroma(earned);
  return {
    ...meta,
    essence: meta.essence + earned,
    lifetimeEssence: meta.lifetimeEssence + earned,
    chroma: meta.chroma + chroma,
    lifetimeChroma: meta.lifetimeChroma + chroma,
    grantedRuns: [...meta.grantedRuns, runKey].slice(-GRANTED_RUNS_KEPT),
  };
}

/**
 * Converts Essence into Chroma in the Vault (one way, RULES.md §4, Chroma & Cosmetics); null for less than 1
 * Essence, a fraction, or more than is held. Lifetime Essence keeps it (it was earned); lifetime Chroma gains it.
 */
export function convertEssence(meta: MetaSave, essence: number): MetaSave | null {
  if (!Number.isSafeInteger(essence) || essence < 1 || essence > meta.essence) return null;
  const chroma = essence * CHROMA.perConvertedEssence;
  return { ...meta, essence: meta.essence - essence, chroma: meta.chroma + chroma, lifetimeChroma: meta.lifetimeChroma + chroma };
}

/**
 * How many ads were watched for Chroma today. A clock set back keeps counting on the last day recorded, so it gives no new
 * ads; a day later than tomorrow was recorded while the clock ran ahead, and is ignored (like `trustedDaily`).
 */
function chromaAdsOn({ chromaAds }: Pick<MetaSave, 'chromaAds'>, today: DayKey): ChromaAds {
  if (!chromaAds || chromaAds.day < today || dayNumber(chromaAds.day) - dayNumber(today) > 1) return { day: today, count: 0 };
  return chromaAds;
}

/** How many more ads pay Chroma today (RULES.md §4, Chroma & Cosmetics). */
export function chromaAdsLeft(meta: Pick<MetaSave, 'chromaAds'>, today: DayKey): number {
  return Math.max(0, CHROMA.adsPerDay - chromaAdsOn(meta, today).count);
}

/** Pays the Chroma of one ad watched to its reward, and counts it; unchanged once the day's ads are used up. */
export function grantAdChroma(meta: MetaSave, today: DayKey): MetaSave {
  if (chromaAdsLeft(meta, today) === 0) return meta;
  const { day, count } = chromaAdsOn(meta, today);
  return { ...meta, chroma: meta.chroma + CHROMA.perAd, lifetimeChroma: meta.lifetimeChroma + CHROMA.perAd, chromaAds: { day, count: count + 1 } };
}

/** The Gems held: those bought, less those spent or taken back by a refund (RULES.md §4, Gems & Purchases). */
export function gemBalance(meta: Pick<MetaSave, 'purchases' | 'gemsSpent'>): number {
  return Math.max(0, bought(meta.purchases, 'gems') - meta.gemsSpent);
}

/**
 * Converts Gems into Essence or Chroma (one way, RULES.md §4, Gems & Purchases); null for less than 1 Gem, a fraction, or
 * more than is held. The Essence isn't lifetime Essence, which only play earns.
 */
export function convertGems(meta: MetaSave, gems: number, to: GemTarget): MetaSave | null {
  if (!Number.isSafeInteger(gems) || gems < 1 || gems > gemBalance(meta)) return null;
  const spent = { ...meta, gemsSpent: meta.gemsSpent + gems };
  const gained = gemsConvertTo(gems, to);
  if (to === 'essence') return { ...spent, essence: meta.essence + gained, essenceFromGems: meta.essenceFromGems + gained };
  return { ...spent, chroma: meta.chroma + gained, lifetimeChroma: meta.lifetimeChroma + gained };
}

/** Whether a run's Gem revive is paid already, by its `reviveCharge` (null: it was never charged). */
export function isGemRevivePaid(meta: Pick<MetaSave, 'gemRevives'>, charge: string | null): boolean {
  return charge !== null && meta.gemRevives.includes(charge);
}

/** Charges a run's Gem revive, once: unchanged if that run already paid, null with too few Gems. */
export function payGemRevive(meta: MetaSave, charge: string): MetaSave | null {
  if (isGemRevivePaid(meta, charge)) return meta;
  if (gemBalance(meta) < GEMS.perRevive) return null;
  return { ...meta, gemsSpent: meta.gemsSpent + GEMS.perRevive, gemRevives: [...meta.gemRevives, charge] };
}

/** Pays a purchase, once: unchanged if its ID was paid before, refunded since or not. */
export function payPurchase(meta: MetaSave, id: string, { product, essence, chroma, gems }: PaidPurchase): MetaSave {
  if (Object.hasOwn(meta.purchases, id)) return meta;
  return {
    ...meta,
    // Not lifetime Essence, which only play earns.
    essence: meta.essence + essence,
    chroma: meta.chroma + chroma,
    lifetimeChroma: meta.lifetimeChroma + chroma,
    purchases: { ...meta.purchases, [id]: { product, essence, chroma, gems } },
  };
}

/** Takes back what a refunded purchase gave, once, and never more than is held. What it unlocked stays. */
export function refundPurchase(meta: MetaSave, id: string): MetaSave {
  const paid = Object.hasOwn(meta.purchases, id) ? meta.purchases[id] : undefined;
  if (!paid || paid.taken) return meta;
  const taken: Amounts = {
    essence: Math.min(paid.essence, meta.essence),
    chroma: Math.min(paid.chroma, meta.chroma),
    gems: Math.min(paid.gems, gemBalance(meta)),
  };
  return {
    ...meta,
    essence: meta.essence - taken.essence,
    chroma: meta.chroma - taken.chroma,
    purchases: { ...meta.purchases, [id]: { ...paid, taken } },
  };
}

/** Whether the character or pet a skin belongs to is unlocked, so its skins can be bought and worn. */
export function isSkinOwnerUnlocked(meta: Pick<MetaSave, 'unlocked' | 'unlockedPets'>, id: SkinId): boolean {
  const { kind, owner } = SKINS[id];
  return kind === 'character' ? meta.unlocked.includes(owner as CharacterId) : meta.unlockedPets.includes(owner as PetId);
}

export function isSkinOwned(meta: Pick<MetaSave, 'ownedSkins'>, id: SkinId): boolean {
  return meta.ownedSkins.includes(id);
}

/** Spends Chroma on a skin; null if it's owned already, too expensive, or its character or pet is still locked. */
export function buySkin(meta: MetaSave, id: SkinId): MetaSave | null {
  const { price } = SKINS[id];
  if (isSkinOwned(meta, id) || meta.chroma < price || !isSkinOwnerUnlocked(meta, id)) return null;
  return { ...meta, chroma: meta.chroma - price, ownedSkins: [...meta.ownedSkins, id] };
}

/**
 * Puts an owned skin on its character or pet, or its default look back on (null). Unchanged if the skin isn't
 * owned, belongs to someone else, or is already worn.
 */
export function equipSkin(meta: MetaSave, owner: SkinOwner, id: SkinId | null): MetaSave {
  const current = meta.equippedSkins[owner] ?? null;
  if (id === current) return meta;
  if (id === null) {
    const { [owner]: _, ...rest } = meta.equippedSkins;
    return { ...meta, equippedSkins: rest };
  }
  if (!isSkinOwned(meta, id) || SKINS[id].owner !== owner) return meta;
  return { ...meta, equippedSkins: { ...meta.equippedSkins, [owner]: id } };
}

/** The skin a character or pet wears, or null for its default look. */
export function equippedSkin(meta: Pick<MetaSave, 'equippedSkins'>, owner: SkinOwner): SkinId | null {
  return meta.equippedSkins[owner] ?? null;
}

/** Whether a die can wear a finish now: Arcane Crystal always; a bought one once it's owned for that die. */
export function isFinishOwned(meta: Pick<MetaSave, 'ownedFinishes'>, die: FinishDieId, id: FinishId): boolean {
  return !isPaidFinishId(id) || meta.ownedFinishes.includes(dieFinishKey(die, id));
}

/** Whether a die is the player's, so its finishes can be bought: a starter die always, a vault die once unlocked. */
export function isFinishDieUnlocked(meta: Pick<MetaSave, 'unlockedDice'>, die: FinishDieId): boolean {
  return !isVaultDieId(die) || isDieUnlocked(meta, die);
}

/** Spends Chroma on a finish for one die; null if it's owned already, too expensive, or a vault die still locked. */
export function buyFinish(meta: MetaSave, die: FinishDieId, id: FinishId): MetaSave | null {
  if (!isPaidFinishId(id) || isFinishOwned(meta, die, id) || !isFinishDieUnlocked(meta, die)) return null;
  const { price } = FINISHES[id];
  if (meta.chroma < price) return null;
  return { ...meta, chroma: meta.chroma - price, ownedFinishes: [...meta.ownedFinishes, dieFinishKey(die, id)] };
}

/** Puts an owned finish on one die (Arcane Crystal takes it off); unchanged if it isn't owned or is already worn. */
export function equipFinish(meta: MetaSave, die: FinishDieId, id: FinishId): MetaSave {
  if (id === equippedFinish(meta, die) || !isFinishOwned(meta, die, id)) return meta;
  if (!isPaidFinishId(id)) {
    const { [die]: _, ...rest } = meta.equippedFinishes;
    return { ...meta, equippedFinishes: rest };
  }
  return { ...meta, equippedFinishes: { ...meta.equippedFinishes, [die]: id } };
}

/** The finish a die wears (any die id: one that can't wear a finish wears Arcane Crystal). */
export function equippedFinish(meta: Pick<MetaSave, 'equippedFinishes'>, die: string): FinishId {
  return isFinishDieId(die) ? (meta.equippedFinishes[die] ?? DEFAULT_FINISH) : DEFAULT_FINISH;
}

/** Pays a finished daily's Essence, for the first finished attempt of its day only; otherwise unchanged. */
export function grantDailyEssence(meta: MetaSave, day: DayKey, runKey: string, amount: number): MetaSave {
  if (!dailyPays(meta.daily, day)) return meta;
  return { ...grantEssence(meta, runKey, amount), daily: recordDailyPaid(meta.daily, day) };
}

/** The achievements `meta` holds, in no particular order. */
export function earnedAchievements(meta: Pick<MetaSave, 'achievements'>): AchievementId[] {
  return (Object.keys(meta.achievements) as AchievementId[]).filter(isAchievementId);
}

/**
 * Unlocks achievements at time `now`; ones already held keep their first time. The same
 * object comes back when nothing is new.
 */
export function grantAchievements(meta: MetaSave, ids: readonly AchievementId[], now: number): MetaSave {
  const fresh = [...new Set(ids)].filter((id) => meta.achievements[id] === undefined);
  if (fresh.length === 0) return meta;
  const achievements: Partial<Record<AchievementId, number>> = { ...meta.achievements };
  for (const id of fresh) achievements[id] = now;
  return { ...meta, achievements };
}

/** The progress achievements `meta` has earned, by its own Completion. */
function progressEarned(meta: MetaSave): AchievementId[] {
  return metaAchievements(
    {
      floorsCleared: meta.highestFloorCleared,
      // Master of the Spectrum and Chroma Champion stay about Arena 1 (Floors 1-5, the medal Floors).
      floors: MEDAL_FLOORS,
      unlockedColors: unlockedColors(meta),
      characters: CHARACTER_ORDER,
      unlocked: meta.unlocked,
      floorClears: meta.characterFloorClears,
      progressPercent: progressionSummary(meta).percentage,
      lifetimeEssence: meta.lifetimeEssence,
      flameFloors: FLAME_FLOORS,
      endlessStep: overallEndlessBest(meta)?.step ?? 0,
      dailiesWon: meta.daily.daysWon,
      pets: PET_ORDER,
      unlockedPets: meta.unlockedPets,
    },
    ACHIEVEMENT_GOALS,
  );
}

/**
 * Grants the progress achievements `meta` has already earned (RULES.md §4, Achievements).
 * Achievements count toward Completion, so granting some can bring it to 100%: it checks
 * again until nothing new is earned, so Workshop Completionist comes in the same change.
 */
export function grantProgressAchievements(meta: MetaSave, now: number): MetaSave {
  let current = meta;
  for (;;) {
    const next = grantAchievements(current, progressEarned(current), now);
    if (next === current) return current;
    current = next;
  }
}

/**
 * Which of two saves holds more progress: the higher Floor cleared, then more unlocks
 * (characters, Vault dice, and pets), then more medals, then more achievements, then more Essence (Chroma
 * gained counted as the Essence it is worth, so converting changes nothing and cosmetics aren't lost), then the further Endless step, then more daily wins. Used when two PCs
 * each had progress before Steam Cloud, to keep the further one (src/desktop/saves.ts).
 */
export function hasMoreProgress(a: MetaSave, b: MetaSave): boolean {
  const medals = (m: MetaSave) => Object.values(m.characterFloorClears).reduce((n, floors) => n + (floors?.length ?? 0), 0);
  const score = (m: MetaSave) => [
    m.highestFloorCleared,
    m.unlocked.length + m.unlockedDice.length + m.unlockedPets.length,
    medals(m),
    earnedAchievements(m).length,
    m.essence * CHROMA.perConvertedEssence + m.lifetimeChroma,
    overallEndlessBest(m)?.step ?? 0,
    m.daily.daysWon,
  ];
  const [sa, sb] = [score(a), score(b)];
  for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) return sa[i]! > sb[i]!;
  return false;
}

// Storage access can throw (private mode, blocked site data, full quota);
// progress then lasts until the page closes.

export function loadMeta(): MetaSave {
  try {
    return parseMeta(localStorage.getItem(META_KEY));
  } catch {
    return DEFAULT_META;
  }
}

export function saveMeta(meta: MetaSave): void {
  const json = JSON.stringify(meta);
  try {
    localStorage.setItem(META_KEY, json);
  } catch {
    // Ignore.
  }
  // The Windows app's save file, which Steam Cloud syncs (src/desktop/saves.ts).
  mirrorSave('meta', META_KEY, json);
  // The mobile app's copy, which the system never clears (src/mobile/saves.ts).
  copySave('meta', META_KEY, json);
}
