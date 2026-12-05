import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DesktopBridge } from './bridge';
import { desktopSteam } from './steam';

function stubBridge(overrides: Partial<DesktopBridge>): void {
  vi.stubGlobal('window', { spillDesktop: { store: 'steam', steam: { available: true }, ...overrides } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('desktopSteam', () => {
  it('is null in a browser', () => {
    expect(desktopSteam()).toBeNull();
  });

  it('is null when Steamworks did not start (GitHub build, or Steam closed)', () => {
    stubBridge({ store: 'github', steam: { available: false } });
    expect(desktopSteam()).toBeNull();
  });

  it('is null with a bridge from before Steam support', () => {
    stubBridge({ steam: undefined });
    expect(desktopSteam()).toBeNull();
  });

  it('forwards achievements to the bridge when Steam is on', async () => {
    const unlockAchievement = vi.fn(async () => true);
    const isAchievementUnlocked = vi.fn(async () => false);
    stubBridge({ unlockAchievement, isAchievementUnlocked });
    const steam = desktopSteam();
    expect(await steam?.unlockAchievement('FIRST_WIN')).toBe(true);
    expect(await steam?.isAchievementUnlocked('FIRST_WIN')).toBe(false);
    expect(unlockAchievement).toHaveBeenCalledWith('FIRST_WIN');
  });
});
