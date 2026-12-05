/**
 * The Windows app's bridge to Electron (`electron/preload.cjs` exposes it as
 * `window.spillDesktop`). In a browser it doesn't exist. Nothing here imports Electron.
 */
import type { SaveSlot } from './saves';
import type { UpdateStatus } from './updates';

/** Which store a desktop build is for: Steam updates its build; the GitHub build updates itself. */
export type DesktopStore = 'steam' | 'github';

export interface DesktopBridge {
  /** Which store this build is for (`electron-builder.steam.cjs` makes the Steam build). */
  store: DesktopStore;
  /** Whether Steamworks started: the Steam build, launched with Steam running. */
  steam: { available: boolean };
  /** Unlocks a Steam achievement by its API name; resolves false outside Steam or if refused. */
  unlockAchievement(id: string): Promise<boolean>;
  isAchievementUnlocked(id: string): Promise<boolean>;
  /** Calls `listener` with the current update status, then on every change. Returns an unsubscribe. */
  onUpdateStatus(listener: (status: UpdateStatus) => void): () => void;
  /** Starts downloading the available update; it installs and restarts the game when done. */
  downloadUpdate(): Promise<void>;
  /** Calls `listener` with whether the window is fullscreen, then on every change. Returns an unsubscribe. */
  onFullScreenChange(listener: (fullscreen: boolean) => void): () => void;
  setFullScreen(fullscreen: boolean): Promise<void>;
  /** The save files (Steam Cloud's copy) by slot: their contents, or null where there's none. Synchronous. */
  readSaves(): Record<SaveSlot, string | null>;
  /** Replaces one save file; resolves false if it couldn't be written. */
  writeSave(slot: SaveSlot, contents: string): Promise<boolean>;
  /** Closes the app (the main menu's Quit button). */
  quit(): Promise<void>;
}

declare global {
  interface Window {
    spillDesktop?: DesktopBridge;
  }
}

/** The bridge in the Windows app, or null in a browser. */
export function desktopBridge(): DesktopBridge | null {
  return typeof window !== 'undefined' && window.spillDesktop ? window.spillDesktop : null;
}

/** Which store the desktop build is for, or null in a browser. */
export function desktopStore(): DesktopStore | null {
  return desktopBridge()?.store ?? null;
}
