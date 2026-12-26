import { useSyncExternalStore } from 'react';

/** How long a touch screen goes untouched, with no beats playing, before its looping animations rest. */
export const IDLE_AFTER_MS = 30_000;

/** Whether the game rests: tells `listener` on each change. */
export function createIdleTimer(listener: (idle: boolean) => void, after = IDLE_AFTER_MS) {
  let idle = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const set = (next: boolean) => {
    if (next === idle) return;
    idle = next;
    listener(idle);
  };
  return {
    /** The player did something, or a beat played: wake, and count from now. */
    active() {
      clearTimeout(timer);
      timer = setTimeout(() => set(true), after);
      set(false);
    },
    /** The page can't be seen: rest at once. */
    hidden() {
      clearTimeout(timer);
      set(true);
    },
  };
}

let resting = false;
let timer: ReturnType<typeof createIdleTimer> | null = null;
const listeners = new Set<() => void>();

/**
 * Holds every animation where it is, or lets them go on (touch.css). Never through `Animation.pause()`: the browser
 * then ignores `animation-play-state` for good, which hit-stop needs.
 */
function rest(idle: boolean): void {
  resting = idle;
  document.documentElement.toggleAttribute('data-resting', idle);
  for (const listener of listeners) listener();
}

/**
 * Saves the battery of a phone or tablet left alone (DESIGN.md §9): the sky, bobs, and glows hold still until
 * the next touch. Does nothing with a mouse, where the game always moves.
 */
export function installIdleRest(): void {
  if (!window.matchMedia?.('(pointer: coarse)').matches) return;
  const idleTimer = createIdleTimer(rest);
  timer = idleTimer;
  const active = () => idleTimer.active();
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'scroll']) {
    window.addEventListener(type, active, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? idleTimer.hidden() : idleTimer.active()));
  idleTimer.active();
}

/** Keeps the game awake while its beats play with nobody touching it. */
export function noteActivity(): void {
  if (typeof document !== 'undefined' && !document.hidden) timer?.active();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** True while the game rests, for motion driven by a timer (a blink). */
export function useIdle(): boolean {
  return useSyncExternalStore(subscribe, () => resting, () => false);
}
