import { useSyncExternalStore } from 'react';
import { dayKey, type DayKey } from '../engine';

/** The clock is read at least this often, so a PC that slept past midnight (or had its clock changed) catches up. */
const RECHECK_MS = 60_000;

/** The player's local calendar day, the day of the Daily Challenge. */
export function todayKey(now = new Date()): DayKey {
  return dayKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** How long to wait before reading the clock again: to local midnight, or `RECHECK_MS` if that's sooner. */
export function msToRecheck(now = new Date()): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.min(RECHECK_MS, Math.max(1, midnight.getTime() - now.getTime()));
}

function subscribe(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const wait = () => {
    timer = setTimeout(() => {
      onChange();
      wait();
    }, msToRecheck());
  };
  wait();
  return () => clearTimeout(timer);
}

const getToday = () => todayKey();

/** Today's day key; re-renders when the day turns over at local midnight. */
export function useToday(): DayKey {
  return useSyncExternalStore(subscribe, getToday, getToday);
}
