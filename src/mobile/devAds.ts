/**
 * A stand-in for ads, for local development only (Settings → Developer): `src/ui/DevAd.tsx` draws the ad, and whoever
 * tests picks how it ends. Never part of a built game.
 */
import { setAdPrivacy, setAdSource, type AdPlacement, type AdSource } from './ads';

/** What asking for an ad gets. `off`: a game without ads, as built. */
export type DevAdMode = 'off' | 'ready' | 'noAd' | 'offline';
export const DEV_AD_MODES: readonly DevAdMode[] = ['off', 'ready', 'noAd', 'offline'];

/** The stand-in ad on screen. */
export interface OpenDevAd {
  placement: AdPlacement;
  earned: boolean;
  earn: () => void;
  close: () => void;
  fail: () => void;
}

const DEV_ADS_KEY = 'spill.devAds.v1';
const LOAD_MS = 700;

let mode: DevAdMode = 'off';
let open: OpenDevAd | null = null;
const listeners = new Set<() => void>();

function setOpen(next: OpenDevAd | null): void {
  open = next;
  for (const listener of listeners) listener();
}

const devSource: AdSource = {
  load: () => new Promise((resolve) => setTimeout(() => resolve(mode === 'off' ? 'noAd' : mode), LOAD_MS)),
  show: (placement, onEarned) =>
    new Promise((resolve, reject) => {
      const end = (settle: () => void) => () => {
        setOpen(null);
        settle();
      };
      const ad: OpenDevAd = {
        placement,
        earned: false,
        earn: () => {
          onEarned();
          setOpen({ ...ad, earned: true });
        },
        close: end(resolve),
        fail: end(() => reject(new Error('The stand-in ad failed to show'))),
      };
      setOpen(ad);
    }),
};

export function devAdMode(): DevAdMode {
  return mode;
}

export function openDevAd(): OpenDevAd | null {
  return open;
}

export function subscribeDevAds(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function apply(next: DevAdMode): void {
  mode = next;
  setAdSource(next === 'off' ? null : devSource);
  // Shows Settings' Ad privacy button too, though it opens nothing here.
  setAdPrivacy(next === 'off' ? null : async () => undefined);
  setOpen(null);
}

/** Switches the stand-in, and remembers it for the next reload. */
export function setDevAdMode(next: DevAdMode): void {
  apply(next);
  try {
    localStorage.setItem(DEV_ADS_KEY, next);
  } catch {
    // Lasts until the page closes.
  }
}

/** Switches the stand-in back on after a reload, if it was on. */
export function installDevAds(): void {
  try {
    const saved = localStorage.getItem(DEV_ADS_KEY);
    apply(DEV_AD_MODES.find((m) => m === saved) ?? 'off');
  } catch {
    // Stays off.
  }
}
