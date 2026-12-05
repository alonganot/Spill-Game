import { useSyncExternalStore } from 'react';
import type { AchievementId } from '../engine';

// The unlock toasts waiting to show (DESIGN.md §7, Achievement toast). Unlocks join the
// queue as they're granted; the toast shows them one at a time. While a fight's beats
// play, the queue holds, so a toast never gives away a hit before it lands. A toast
// already on screen stays through a hold and finishes its time: only the next ones wait.

interface ToastState {
  queue: readonly AchievementId[];
  held: boolean;
  /** The first in the queue is on screen (its sound played, its timer running). */
  showing: boolean;
}

let state: ToastState = { queue: [], held: false, showing: false };
const listeners = new Set<() => void>();

function update(next: ToastState): void {
  state = next;
  for (const listener of listeners) listener();
}

/** Queues toasts for achievements just unlocked. */
export function announceAchievements(ids: readonly AchievementId[]): void {
  const fresh = ids.filter((id) => !state.queue.includes(id));
  if (fresh.length > 0) update({ ...state, queue: [...state.queue, ...fresh] });
}

/** Holds the queue (true) while combat playback runs, and lets it go (false) after. */
export function holdAchievementToasts(held: boolean): void {
  if (held !== state.held) update({ ...state, held });
}

/** Marks the first toast as on screen, so a hold no longer hides it. */
export function showAchievementToast(): void {
  if (!state.showing && state.queue.length > 0) update({ ...state, showing: true });
}

/** Drops the toast now showing, so the next one can show. */
export function dismissAchievementToast(): void {
  if (state.queue.length > 0) update({ ...state, queue: state.queue.slice(1), showing: false });
}

/** The toast to show now, or null (none queued, or the next one waiting out a hold). */
export function currentAchievementToast(): AchievementId | null {
  if (state.showing) return state.queue[0] ?? null;
  return state.held ? null : (state.queue[0] ?? null);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The toast to show now; re-renders when it changes. */
export function useAchievementToast(): AchievementId | null {
  return useSyncExternalStore(subscribe, currentAchievementToast, () => null);
}

/** For tests: an empty, released queue. */
export function resetAchievementToasts(): void {
  state = { queue: [], held: false, showing: false };
}
