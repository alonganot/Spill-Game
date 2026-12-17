import { describe, expect, it } from 'vitest';
import { dailyPays, dayKey, dayNumber, drawDaily, isDayKey, NO_DAILY_PROGRESS, recordDailyPaid, recordDailyWin, trustedDaily, weekdayOf, type DayKey } from './daily';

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

  it.each([
    ['a month end', 20260430, 20260501],
    ['a leap day', 20280228, 20280229],
    ['the end of February in a common year', 20260228, 20260301],
    ['a year end', 20261231, 20270101],
  ])('numbers days one apart over %s', (_, first, second) => {
    expect(dayNumber(second) - dayNumber(first)).toBe(1);
  });

  it('counts weekdays from Monday', () => {
    // 2026-12-14 is a Monday.
    expect([20261214, 20261215, 20261216, 20261217, 20261218, 20261219, 20261220, 20261221].map(weekdayOf)).toEqual([0, 1, 2, 3, 4, 5, 6, 0]);
    expect(weekdayOf(19700101)).toBe(3);
  });
});

describe('drawDaily', () => {
  const catalog = { characters: ['a', 'b', 'c'], modifiers: ['x', 'y'], weekdayFloors: [1, 2, 3, 4, 5, 6, 7], petsFor: (m: string, f: number) => [`${m}${f}`] };

  it('always draws the same for a day, with the Floor of its weekday', () => {
    expect(drawDaily(20261217, catalog)).toEqual(drawDaily(20261217, catalog));
    expect(drawDaily(20261217, catalog)).toMatchObject({ day: 20261217, floor: 4 });
    expect(drawDaily(20261220, catalog).floor).toBe(7);
  });

  it('draws the pet among those the modifier and Floor allow', () => {
    const { modifier, floor, pet } = drawDaily(20261217, catalog);
    expect(pet).toBe(`${modifier}${floor}`);
  });
});

describe('days won', () => {
  it('counts every day won, and a missed day takes nothing away', () => {
    expect(wins(20261214, 20261215, 20261216)).toEqual({ lastPaid: null, lastWon: 20261216, daysWon: 3 });
    expect(wins(20261214, 20261215, 20270301)).toEqual({ lastPaid: null, lastWon: 20270301, daysWon: 3 });
  });

  it('winning the same day again, or an earlier one (a clock set backwards), changes nothing', () => {
    const progress = wins(20261216, 20261217);
    for (const day of [20261217, 20261216, 20261215, 20251217]) expect(recordDailyWin(progress, day)).toBe(progress);
    expect(recordDailyWin(progress, 20261218).daysWon).toBe(3);
  });
});

describe('a record from a clock that ran ahead', () => {
  it('drops last days later than tomorrow, and keeps the count', () => {
    const record = { lastPaid: 20271217, lastWon: 20271216, daysWon: 5 };
    expect(trustedDaily(record, 20261217)).toEqual({ lastPaid: null, lastWon: null, daysWon: 5 });
    expect(trustedDaily({ ...record, lastWon: 20261210 }, 20261217)).toEqual({ lastPaid: null, lastWon: 20261210, daysWon: 5 });
  });

  it('keeps tomorrow (another time zone), today, and earlier days, over a year end too', () => {
    for (const day of [20270101, 20261231, 20261230, 20200101]) {
      const record = { lastPaid: day, lastWon: day, daysWon: 1 };
      expect(trustedDaily(record, 20261231)).toBe(record);
    }
    expect(trustedDaily({ lastPaid: 20270102, lastWon: null, daysWon: 0 }, 20261231).lastPaid).toBeNull();
    expect(trustedDaily(NO_DAILY_PROGRESS, 20261231)).toBe(NO_DAILY_PROGRESS);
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
