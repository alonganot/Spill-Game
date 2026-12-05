import { mirrorSave } from '../desktop/saves';
import { CHARACTER_ORDER, characterFloor, CHARACTERS, DEFAULT_CHARACTER, isCharacterId, type CharacterId } from '../data/characters';
import {
  DEFAULT_FLOOR,
  floorUnlocking,
  FLOOR_ORDER,
  FLOORS,
  isFloorId,
  unlockedColorsFor,
  type FloorId,
  type LockedColor,
} from '../data/floors';
import { isVaultDieId, VAULT_DICE, VAULT_DIE_ORDER, vaultDieFloor, type VaultDieId } from '../data/vault';
import { calculateProgressionSummary, recordCharacterFloorClear, type BaseColor, type FloorClears, type ProgressionSummary } from '../engine';

/**
 * Progress kept between runs (RULES.md §4, Characters & Essence, and Floors):
 * the Essence balance, unlocked characters and vault dice, the character picked for the next run,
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
}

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
  return {
    version: 1,
    essence: balance,
    unlocked: [...ids],
    selected: isCharacterId(selected) && ids.has(selected) ? selected : DEFAULT_CHARACTER,
    grantedRuns: granted,
    highestFloorCleared: cleared,
    selectedFloor: isFloorId(selectedFloor) && selectedFloor <= cleared + 1 ? selectedFloor : DEFAULT_FLOOR,
    unlockedDice: Array.isArray(unlockedDice) ? [...new Set(unlockedDice.filter(isVaultDieId))] : [],
    characterFloorClears: parseFloorClears(characterFloorClears),
    tutorialCompleted: typeof tutorialCompleted === 'boolean' ? tutorialCompleted : played,
  };
}

/** Marks the tutorial done (played or skipped), so New run stops offering it. */
export function completeTutorial(meta: MetaSave): MetaSave {
  return meta.tutorialCompleted ? meta : { ...meta, tutorialCompleted: true };
}

export function isUnlocked(meta: MetaSave, id: CharacterId): boolean {
  return meta.unlocked.includes(id);
}

/** The paints unlocked so far: Red, Blue, and Green, plus one for each of Floors 2-4 cleared. */
export function unlockedColors(meta: Pick<MetaSave, 'highestFloorCleared'>): BaseColor[] {
  return unlockedColorsFor(meta.highestFloorCleared);
}

export function isColorUnlocked(meta: Pick<MetaSave, 'highestFloorCleared'>, color: LockedColor): boolean {
  return unlockedColors(meta).includes(color);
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

/** A Floor is open once the one below it is cleared (Floor 1 always). */
export function isFloorUnlocked(meta: Pick<MetaSave, 'highestFloorCleared'>, floor: FloorId): boolean {
  return floor <= meta.highestFloorCleared + 1;
}

/** Picks the Floor for the next run; unchanged if it's still locked. */
export function selectFloor(meta: MetaSave, floor: FloorId): MetaSave {
  return isFloorUnlocked(meta, floor) ? { ...meta, selectedFloor: floor } : meta;
}

/** What winning a Floor for the first time opened: the next Floor (if any) and its paint (Floors 2-4). */
export interface FloorClear {
  floor: FloorId;
  /** The Floor this clear opened; undefined after the top Floor. */
  openedFloor?: FloorId;
  /** The paint this clear unlocked. */
  color?: LockedColor;
}

/**
 * Records a won run on `floor`. The first win there raises the highest Floor
 * cleared (opening the next Floor and maybe a paint), and selects the newly
 * opened Floor for the next run; a repeat win changes nothing. Returns the new
 * progress and what it opened (null when nothing new).
 */
export function clearFloor(meta: MetaSave, floor: FloorId): { meta: MetaSave; cleared: FloorClear | null } {
  if (floor <= meta.highestFloorCleared) return { meta, cleared: null };
  const opened = FLOOR_ORDER.find((f) => f === floor + 1);
  const color = FLOORS[floor].unlocksColor;
  return {
    meta: { ...meta, highestFloorCleared: floor, selectedFloor: opened ?? meta.selectedFloor },
    cleared: { floor, ...(opened !== undefined && { openedFloor: opened }), ...(color && { color }) },
  };
}

/** Records a won (not seeded) run's Floor as a medal for the character it was won with; a repeat changes nothing. */
export function recordHeroClear(meta: MetaSave, characterId: CharacterId, floor: FloorId): MetaSave {
  const clears = recordCharacterFloorClear(meta.characterFloorClears, characterId, floor);
  return clears === meta.characterFloorClears ? meta : { ...meta, characterFloorClears: clears };
}

/** The characters bought with Essence: everything the Vault sells besides the free starter. */
const PURCHASABLE_CHARACTERS: readonly CharacterId[] = CHARACTER_ORDER.filter((id) => CHARACTERS[id].unlockCost > 0);

/** Overall completion (RULES.md §4, Progression): Floors cleared, characters and vault dice unlocked, and Floor medals earned. */
export function progressionSummary(
  meta: Pick<MetaSave, 'highestFloorCleared' | 'unlocked' | 'unlockedDice' | 'characterFloorClears'>,
): ProgressionSummary {
  return calculateProgressionSummary(
    {
      floorsCleared: meta.highestFloorCleared,
      unlocked: meta.unlocked,
      unlockedDice: meta.unlockedDice,
      characterFloorClears: meta.characterFloorClears,
    },
    { floors: FLOOR_ORDER.length, characters: PURCHASABLE_CHARACTERS, dice: VAULT_DIE_ORDER, medalCharacters: CHARACTER_ORDER },
  );
}

/** Picks the character for the next run; unchanged if it's locked. */
export function selectCharacter(meta: MetaSave, id: CharacterId): MetaSave {
  return isUnlocked(meta, id) ? { ...meta, selected: id } : meta;
}

/** Pays a finished run's Essence once: a run key that already paid changes nothing. */
export function grantEssence(meta: MetaSave, runKey: string, amount: number): MetaSave {
  if (meta.grantedRuns.includes(runKey)) return meta;
  return {
    ...meta,
    essence: meta.essence + Math.max(0, Math.floor(amount)),
    grantedRuns: [...meta.grantedRuns, runKey].slice(-GRANTED_RUNS_KEPT),
  };
}

/**
 * Which of two saves holds more progress: the higher Floor cleared, then more unlocks
 * (characters and Vault dice), then more medals, then more Essence. Used when two PCs
 * each had progress before Steam Cloud, to keep the further one (src/desktop/saves.ts).
 */
export function hasMoreProgress(a: MetaSave, b: MetaSave): boolean {
  const medals = (m: MetaSave) => Object.values(m.characterFloorClears).reduce((n, floors) => n + (floors?.length ?? 0), 0);
  const score = (m: MetaSave) => [m.highestFloorCleared, m.unlocked.length + m.unlockedDice.length, medals(m), m.essence];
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
}
