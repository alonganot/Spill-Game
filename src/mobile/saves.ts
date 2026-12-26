/**
 * The app's own copy of the saves. The game keeps its saves in localStorage, which the system
 * may clear when the device runs low on space; the copy, in Capacitor Preferences, it never
 * clears, and the device's backup includes it.
 *
 * localStorage stays the working copy. A marker key in it says it has been kept since the last
 * launch: with the marker there, localStorage wins and the copy is refreshed; without it (a new
 * install, a restored device, or storage that was cleared) every slot comes back from the copy.
 *
 * Outside the app nothing is read or written.
 */
import { Preferences } from '@capacitor/preferences';
import { backupKey, parseMirroredSave, type MirroredSave, type SaveSlot } from '../desktop/saves';
import { isMobileApp } from './platform';

export type MobileSlot = SaveSlot | 'settings';

/** In localStorage: set once the saves there match the copy, so gone if the system clears it. */
export const KEPT_MARKER_KEY = 'spill.nativeSaves.v1';

/** Where a slot's copy is kept in Preferences. */
export const copyKey = (slot: MobileSlot): string => `spill.save.${slot}`;

/** How often a failed read is tried, and how long one may take: the game doesn't start until they're done. */
const READ_TRIES = 3;
const READ_TIMEOUT_MS = 2000;

/** Slots whose copy may be replaced: none until `restoreSaves` has settled them, so nothing is written outside the app. */
const writable = new Set<MobileSlot>();
/** Writes run one after another, so an older save never lands over a newer one. */
let queue: Promise<void> = Promise.resolve();
/** The localStorage `restoreSaves` settled. */
let kept: Storage | null = null;

/** Copies one save (null for a cleared one). Fire and forget: the next launch refreshes a copy that failed. */
export function copySave(slot: MobileSlot, key: string, value: string | null): void {
  if (!writable.has(slot)) return;
  try {
    // localStorage refused this save (it's full), so it's behind the copy: the next launch must restore.
    if (kept !== null && kept.getItem(key) !== value) kept.removeItem(KEPT_MARKER_KEY);
  } catch {
    // It can't be read either: the copy is still written.
  }
  const save: MirroredSave = { key, value };
  queue = queue
    .then(() => Preferences.set({ key: copyKey(slot), value: JSON.stringify(save) }))
    .catch((error: unknown) => console.error(`Could not copy the ${slot} save`, error));
}

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out')), READ_TIMEOUT_MS);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/** A slot's copy (null if there's none, or it isn't one of ours), or 'failed' if it can't be read. */
async function readCopy(slot: MobileSlot): Promise<MirroredSave | null | 'failed'> {
  for (let tries = 1; ; tries++) {
    try {
      const { value } = await withTimeout(Preferences.get({ key: copyKey(slot) }));
      return parseMirroredSave(value);
    } catch (error) {
      if (tries < READ_TRIES) continue;
      console.error(`Could not read the ${slot} save's copy`, error);
      return 'failed';
    }
  }
}

/** Keeps a save the copy is about to replace, in case it mattered (as on Windows). Best effort. */
function backUp(storage: Storage, key: string, value: string): void {
  try {
    storage.setItem(backupKey(key), value);
  } catch {
    // No room for it.
  }
}

/**
 * Brings localStorage and the copy in line, before the game reads any save. `keys` is the
 * localStorage key each slot uses in this version. A slot whose copy can't be read is left
 * alone until the next launch: the copy may hold progress that localStorage has lost.
 */
export async function restoreSaves(keys: Record<MobileSlot, string>, storage: Storage = localStorage): Promise<void> {
  if (!isMobileApp()) return;
  const slots = Object.keys(keys) as MobileSlot[];
  kept = storage;
  try {
    if (storage.getItem(KEPT_MARKER_KEY) !== null) {
      for (const slot of slots) {
        const local = storage.getItem(keys[slot]);
        writable.add(slot);
        // Only a run is ever cleared on purpose, so no other slot is emptied here.
        if (local !== null || slot === 'run') copySave(slot, keys[slot], local);
      }
      return;
    }
    const copies = await Promise.all(slots.map(readCopy));
    slots.forEach((slot, i) => {
      const copy = copies[i]!;
      if (copy === 'failed') return;
      const key = keys[slot];
      const local = storage.getItem(key);
      // A copy from another save version is one this version can't load.
      if (copy?.key === key) {
        if (copy.value === null) storage.removeItem(key);
        else storage.setItem(key, copy.value);
        if (local !== null && local !== copy.value) backUp(storage, key, local);
        writable.add(slot);
      } else {
        writable.add(slot);
        if (local !== null) copySave(slot, key, local);
      }
    });
    if (!copies.includes('failed')) storage.setItem(KEPT_MARKER_KEY, '1');
  } catch (error) {
    // localStorage failed: play on with what's there, and keep the copy for the next launch.
    writable.clear();
    console.error('Could not restore the saves', error);
  }
}
