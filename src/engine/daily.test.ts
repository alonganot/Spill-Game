import { describe, expect, it } from 'vitest';
import { currentStreak, dailyPays, dayKey, dayNumber, drawDaily, isDayKey, NO_DAILY_PROGRESS, recordDailyPaid, recordDailyWin, weekdayOf, type DayKey } from './daily';

const wins = (...days: DayKey[]) => days.reduce(recordDailyWin, NO_DAILY_PROGRESS);

describe('days', () => {
  it('a day key is the date as YYYYMMDD', () => {
    expect(dayKey(2026, 12, 7)).toBe(20261207);
    expect(dayNumber(19700101)).toBe(0);
  });

  it('knows the days that exist, leap days included', () => {
    for (const day of [20261217, 20280229, 20000229, 20261231]) expect(isDayKey(day), String(day)).toBe(true);
    for (const bad of [20260229, 21000229, 20261301, 20260001, 20260100, 20260431, 0, -20261217, 1217, 20261217.5, NaN, '20261217', null, undefined]) {
      expect(isDayKey(bad), String(bad)).toBe(false);
    }
  });

  it('counts weekdays from Monday', () => {
    // 2026-12-14 is a Monday.
    expect([20261214, 20261215, 20261216, 20261217, 20261218, 20261219, 20261220, 20261221].map(weekdayOf)).toEqual([0, 1, 2, 3, 4, 5, 6, 0]);
    expect(weekdayOf(19700101)).toBe(3);
  });
});

describe('drawDaily', () => {
  const catalog = { characters: ['a', 'b', 'c'], modifiers: ['x', 'y'], weekdayFloors: [1, 2, 3, 4, 5, 6, 7] };

  it('always draws the same for a day, with the Floor of its weekday', () => {
    expect(drawDaily(20261217, catalog)).toEqual(drawDaily(20261217, catalog));
    expect(drawDaily(20261217, catalog)).toMatchObject({ day: 20261217, floor: 4 });
    expect(drawDaily(20261220, catalog).floor).toBe(7);
  });
});

describe('the streak', () => {
  it('grows with each day won in a row, and a missed day starts it over, keeping the best', () => {
    expect(wins(20261214, 20261215, 20261216)).toMatchObject({ lastWon: 20261216, daysWon: 3, streak: 3, bestStreak: 3 });
    expect(wins(20261214, 20261215, 20261217)).toMatchObject({ lastWon: 20261217, daysWon: 3, streak: 1, bestStreak: 2 });
  });

  it.each([
    ['a month end', 20260430, 20260501],
    ['a leap day', 20280228, 20280229],
    ['the day after a leap day', 20280229, 20280301],
    ['the end of February in a common year', 20260228, 20260301],
    ['a year end', 20261231, 20270101],
  ])('carries on over %s', (_, first, second) => {
    expect(wins(first, second).streak).toBe(2);
  });

  it('skipping a leap day breaks it', () => {
    expect(wins(20280228, 20280301).streak).toBe(1);
  });

  it('winning the same day again, or an earlier one (a clock set backwards), changes nothing', () => {
    const progress = wins(20261216, 20261217);
    for (const day of [20261217, 20261216, 20261215, 20251217]) expect(recordDailyWin(progress, day)).toBe(progress);
    expect(recordDailyWin(progress, 20261218).streak).toBe(3);
  });

  it('reads 0 once a whole day went by, and stands before that or when the clock is set backwards', () => {
    const progress = wins(20261230, 20261231);
    expect(currentStreak(progress, 20261231)).toBe(2);
    expect(currentStreak(progress, 20270101)).toBe(2);
    expect(currentStreak(progress, 20270102)).toBe(0);
    expect(currentStreak(progress, 20261201)).toBe(2);
    expect(currentStreak(NO_DAILY_PROGRESS, 20261231)).toBe(0);
  });
});

describe('daily Essence', () => {
  it('pays once a day, and never again after the clock is set backwards', () => {
    expect(dailyPays(NO_DAILY_PROGRESS, 20261217)).toBe(true);
    const paid = recordDailyPaid(NO_DAILY_PROGRESS, 20261217);
    expect(paid).toEqual({ ...NO_DAILY_PROGRESS, lastPaid: 20261217 });
    for (const day of [20261217, 20261216]) {
      expect(dailyPays(paid, day)).toBe(false);
      expect(recordDailyPaid(paid, day)).toBe(paid);
    }
    expect(dailyPays(paid, 20261218)).toBe(true);
  });
});
