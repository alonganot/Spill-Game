/**
 * Save files for Steam Cloud. The game keeps its saves in localStorage (so the browser
 * works as before); in the Windows app each save is also mirrored to a file, one per
 * slot (`userData/saves/meta.json`, `run.json`), which Steam Auto-Cloud syncs.
 *
 * On launch, the files are the truth: Steam settles conflicts with its own dialog before
 * the game starts, so a file that differs from localStorage is what the player chose
 * (or what another PC saved). A PC that has no file yet writes its own saves out, so
 * progress from before Steam Cloud (the GitHub build) carries over.
 *
 * Nothing here imports Electron. Without the bridge (a browser) it all does nothing.
 */
import { desktopBridge } from './bridge';

export type SaveSlot = 'meta' | 'run';

/**
 * A save file's contents: the localStorage key it mirrors and that key's value. The key
 * carries the save version (`spill.run.v12`), so a file from another version is ignored.
 * A cleared save (a finished run) is written as `value: null`, not deleted, so a PC that
 * still has the old run in localStorage drops it instead of bringing it back.
 */
export interface MirroredSave {
  key: string;
  value: string | null;
}

/** What to do with one slot on launch. */
export type SaveSync =
  /** File and localStorage agree, or there's nothing to do. */
  | { kind: 'keep' }
  /** The file wins: put its value in localStorage (null clears it). */
  | { kind: 'adopt'; value: string | null }
  /** No file for this save version yet: write localStorage's value out. */
  | { kind: 'export'; value: string };

/** Set once this PC has synced its saves with the files at least once. */
export const MIRROR_MARKER_KEY = 'spill.saveFiles.v1';

/** What localStorage held before a file first replaced it: kept in case it mattered. */
export const backupKey = (key: string): string => `${key}.beforeSaveFiles`;

/** A save file's contents, or null if it's missing or not one of ours. */
export function parseMirroredSave(text: string | null): MirroredSave | null {
  if (text === null) return null;
  try {
    const data: unknown = JSON.parse(text);
    if (typeof data !== 'object' || data === null) return null;
    const { key, value } = data as Record<string, unknown>;
    if (typeof key !== 'string' || (typeof value !== 'string' && value !== null)) return null;
    return { key, value };
  } catch {
    return null;
  }
}

/** Decides one slot on launch, from its file, the key this version saves under, and localStorage's value. */
export function syncSave(file: MirroredSave | null, key: string, local: string | null): SaveSync {
  if (file !== null && file.key === key) {
    return file.value === local ? { kind: 'keep' } : { kind: 'adopt', value: file.value };
  }
  // No file, or one from another save version (which this version can't load anyway).
  return local === null ? { kind: 'keep' } : { kind: 'export', value: local };
}

/** Writes one save to its file (fire and forget: a failed write just isn't synced). */
export function mirrorSave(slot: SaveSlot, key: string, value: string | null): void {
  const bridge = desktopBridge();
  if (!bridge?.writeSave) return;
  const save: MirroredSave = { key, value };
  bridge.writeSave(slot, JSON.stringify(save)).catch(() => undefined);
}

/**
 * On a PC's first sync, says whether its own save should win over a different file
 * (e.g. it holds more progress). The file's value is then kept as the backup instead.
 */
export type KeepLocal = (slot: SaveSlot, local: string, file: string) => boolean;

/**
 * Brings localStorage in line with the save files, before the game reads any save.
 * `keys` is the localStorage key each slot uses in this version. On this PC's first
 * sync, a save that `keepLocal` prefers is written out instead of replaced.
 */
export function adoptDesktopSaves(
  keys: Record<SaveSlot, string>,
  storage: Storage = localStorage,
  keepLocal: KeepLocal = () => false,
): void {
  const bridge = desktopBridge();
  if (!bridge?.readSaves) return;
  try {
    const files = bridge.readSaves();
    const firstSync = storage.getItem(MIRROR_MARKER_KEY) === null;
    for (const slot of Object.keys(keys) as SaveSlot[]) {
      const key = keys[slot];
      const local = storage.getItem(key);
      const sync = syncSave(parseMirroredSave(files[slot] ?? null), key, local);
      if (sync.kind === 'export') {
        mirrorSave(slot, key, sync.value);
      } else if (sync.kind === 'adopt') {
        if (firstSync && local !== null && sync.value !== null && keepLocal(slot, local, sync.value)) {
          // Two PCs each had progress from before save files, and this one has more: keep it.
          storage.setItem(backupKey(key), sync.value);
          mirrorSave(slot, key, local);
          continue;
        }
        if (firstSync && local !== null) storage.setItem(backupKey(key), local);
        if (sync.value === null) storage.removeItem(key);
        else storage.setItem(key, sync.value);
      }
    }
    storage.setItem(MIRROR_MARKER_KEY, '1');
  } catch {
    // Storage or the bridge failed: play on with localStorage as it is.
  }
}
