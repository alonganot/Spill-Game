import { createSeededRng } from './rng';

/**
 * The Daily Challenge's calendar, draw, and record (RULES.md §4, Daily Challenge). Nothing here reads
 * the clock: the UI passes the player's local day in.
 */

/** A calendar day as the number YYYYMMDD (2026-12-17 is 20261217). It's also the seed of that day's run. */
export type DayKey = number;

const MS_PER_DAY = 86_400_000;
/** 1970-01-01 was a Thursday: weekday 3, counting from Monday. */
const EPOCH_WEEKDAY = 3;
const DAYS_PER_WEEK = 7;
/** Four-digit years only, so a day key always has 8 digits. */
const [MIN_YEAR, MAX_YEAR] = [1970, 9999];

/** The day key of a calendar date; `month` counts from 1. */
export function dayKey(year: number, month: number, day: number): DayKey {
  return year * 10_000 + month * 100 + day;
}

/** Whole days from 1970-01-01 to this day, so two days in a row always differ by 1 (month, leap day, and year ends included). */
export function dayNumber(key: DayKey): number {
  return Date.UTC(Math.floor(key / 10_000), (Math.floor(key / 100) % 100) - 1, key % 100) / MS_PER_DAY;
}

/** Whether `value` is the key of a day that exists (20260229 isn't). */
export function isDayKey(value: unknown): value is DayKey {
  if (typeof value !== 'number' || !Number.isInteger(value)) return false;
  const year = Math.floor(value / 10_000);
  if (year < MIN_YEAR || year > MAX_YEAR) return false;
  // Date rolls a day that doesn't exist over to the next month, so it comes back as another key.
  const date = new Date(dayNumber(value) * MS_PER_DAY);
  return dayKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()) === value;
}

/** A day's weekday, 0 for Monday to 6 for Sunday. */
export function weekdayOf(key: DayKey): number {
  return (dayNumber(key) + EPOCH_WEEKDAY) % DAYS_PER_WEEK;
}

/** What a day's run is drawn from. */
export interface DailyCatalog<C, M, F, P> {
  characters: readonly C[];
  modifiers: readonly M[];
  /** The Floor of each weekday, Monday first. */
  weekdayFloors: readonly F[];
  /** The pets that can come with a modifier on a Floor; at least one. */
  petsFor: (modifier: M, floor: F) => readonly P[];
}

/** A day's run: the same for everyone, whatever they have unlocked. */
export interface DailyDraw<C, M, F, P> {
  day: DayKey;
  characterId: C;
  modifier: M;
  floor: F;
  pet: P;
}

/** Keeps the draw's RNG stream apart from the run's, which the day itself seeds. */
const DRAW_STREAM = 0x5da11e5;

/** Draws a day's character, then its modifier, then its pet; its weekday sets the Floor. */
export function drawDaily<C, M, F, P>(day: DayKey, { characters, modifiers, weekdayFloors, petsFor }: DailyCatalog<C, M, F, P>): DailyDraw<C, M, F, P> {
  const rng = createSeededRng(day ^ DRAW_STREAM);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(rng() * items.length)]!;
  const characterId = pick(characters);
  const modifier = pick(modifiers);
  const floor = weekdayFloors[weekdayOf(day)]!;
  return { day, characterId, modifier, floor, pet: pick(petsFor(modifier, floor)) };
}

/** The player's Daily Challenge record, kept in the meta save. */
export interface DailyProgress {
  /** The last day whose run paid Essence; null before any. */
  lastPaid: DayKey | null;
  /** The last day won; null before any. */
  lastWon: DayKey | null;
  /** Every day won, in a row or not: a missed day never takes any away. */
  daysWon: number;
}

export const NO_DAILY_PROGRESS: DailyProgress = { lastPaid: null, lastWon: null, daysWon: 0 };

/**
 * The record without any last day later than tomorrow: it was set while the clock ran ahead, and would
 * otherwise block every daily until the calendar caught up. Tomorrow itself stays, so changing time zones
 * never pays a day twice. The count is kept. Read the record through this before asking what a day pays or adds.
 */
export function trustedDaily(progress: DailyProgress, today: DayKey): DailyProgress {
  const ahead = (day: DayKey | null) => day !== null && dayNumber(day) - dayNumber(today) > 1;
  const { lastPaid, lastWon } = progress;
  if (!ahead(lastPaid) && !ahead(lastWon)) return progress;
  return { ...progress, lastPaid: ahead(lastPaid) ? null : lastPaid, lastWon: ahead(lastWon) ? null : lastWon };
}

/** Whether finishing `day`'s run pays Essence: once a day, and never for a day before the last one paid (a clock set backwards). */
export function dailyPays({ lastPaid }: Pick<DailyProgress, 'lastPaid'>, day: DayKey): boolean {
  return lastPaid === null || day > lastPaid;
}

/** Records that `day`'s run paid; unchanged if it doesn't pay. */
export function recordDailyPaid(progress: DailyProgress, day: DayKey): DailyProgress {
  return dailyPays(progress, day) ? { ...progress, lastPaid: day } : progress;
}

/** Records a win of `day`'s run. Winning it again, or a day before the last one won, changes nothing. */
export function recordDailyWin(progress: DailyProgress, day: DayKey): DailyProgress {
  const { lastWon } = progress;
  if (lastWon !== null && day <= lastWon) return progress;
  return { ...progress, lastWon: day, daysWon: progress.daysWon + 1 };
}
