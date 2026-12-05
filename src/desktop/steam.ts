/**
 * Steam, when the game runs as the Steam build with Steam open (electron/steam.cjs).
 * Everywhere else (a browser, the GitHub build, Steam closed) there is none, and
 * achievements live only in the game. Nothing here imports Electron.
 */
import { desktopBridge } from './bridge';

export interface SteamApi {
  /** Mirrors an achievement to Steam by its API name. Resolves false if Steam refused it. */
  unlockAchievement(id: string): Promise<boolean>;
  isAchievementUnlocked(id: string): Promise<boolean>;
}

/** Steam's side of the desktop bridge, or null where Steam isn't running. */
export function desktopSteam(): SteamApi | null {
  const bridge = desktopBridge();
  if (!bridge?.steam?.available) return null;
  return {
    unlockAchievement: (id) => bridge.unlockAchievement(id),
    isAchievementUnlocked: (id) => bridge.isAchievementUnlocked(id),
  };
}
