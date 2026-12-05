/**
 * Achievements on Steam (electron/steam.cjs): every unlock is mirrored there by its id,
 * which is also its Steam API name. The game's own copy (the meta save) stays the
 * source of truth; outside Steam these do nothing. Nothing here imports Electron.
 */
import { desktopSteam } from './steam';

/** Sends unlocks to Steam, as they're earned. */
export function mirrorAchievements(ids: readonly string[]): void {
  const steam = desktopSteam();
  if (!steam) return;
  for (const id of ids) void steam.unlockAchievement(id).catch(() => false);
}

/**
 * On launch: sends Steam only the unlocks it doesn't have yet (earned offline, or in the
 * GitHub build before moving to Steam), so a launch doesn't re-send every one. When Steam
 * can't say whether it has one, it's sent anyway: unlocking twice is harmless.
 */
export async function mirrorMissingAchievements(ids: readonly string[]): Promise<void> {
  const steam = desktopSteam();
  if (!steam || ids.length === 0) return;
  const has = await Promise.all(ids.map((id) => steam.isAchievementUnlocked(id).catch(() => false)));
  mirrorAchievements(ids.filter((_, i) => !has[i]));
}

/**
 * The ones in `candidates` Steam already has (say, a save lost on this PC), so the game
 * can take them back. Empty outside Steam, or when Steam can't say.
 */
export async function steamAchievements(candidates: readonly string[]): Promise<string[]> {
  const steam = desktopSteam();
  if (!steam || candidates.length === 0) return [];
  const held = await Promise.all(candidates.map((id) => steam.isAchievementUnlocked(id).catch(() => false)));
  return candidates.filter((_, i) => held[i]);
}
