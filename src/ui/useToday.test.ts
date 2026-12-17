import { describe, expect, it } from 'vitest';
import { msToRecheck, todayKey } from './useToday';

describe('todayKey', () => {
  it('is the local calendar day, with months from 1', () => {
    expect(todayKey(new Date(2026, 0, 5, 0, 0))).toBe(20260105);
    expect(todayKey(new Date(2026, 11, 31, 23, 59, 59))).toBe(20261231);
  });
});

describe('msToRecheck', () => {
  it('lands on local midnight when that is near', () => {
    const now = new Date(2026, 11, 31, 23, 59, 30);
    expect(msToRecheck(now)).toBe(30_000);
    expect(todayKey(new Date(now.getTime() + msToRecheck(now)))).toBe(20270101);
  });

  it('checks at least once a minute, for a PC that slept past midnight', () => {
    expect(msToRecheck(new Date(2026, 5, 1, 12, 0))).toBe(60_000);
  });
});
