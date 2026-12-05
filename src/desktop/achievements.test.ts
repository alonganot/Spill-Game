import { afterEach, describe, expect, it, vi } from 'vitest';
import { mirrorAchievements, mirrorMissingAchievements, steamAchievements } from './achievements';
import type { DesktopBridge } from './bridge';

function stubSteam(overrides: Partial<DesktopBridge>): void {
  vi.stubGlobal('window', { spillDesktop: { store: 'steam', steam: { available: true }, ...overrides } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Steam achievements', () => {
  it('do nothing in a browser', async () => {
    expect(() => mirrorAchievements(['fortress'])).not.toThrow();
    expect(await steamAchievements(['fortress'])).toEqual([]);
  });

  it('mirror each unlock by its id, shrugging off a refusal', () => {
    const unlockAchievement = vi.fn(async (id: string) => {
      if (id === 'bad') throw new Error('refused');
      return true;
    });
    stubSteam({ unlockAchievement });
    mirrorAchievements(['fortress', 'bad']);
    expect(unlockAchievement.mock.calls).toEqual([['fortress'], ['bad']]);
  });

  it('on launch, send only the ones Steam lacks, or might lack', async () => {
    const unlockAchievement = vi.fn(async () => true);
    const isAchievementUnlocked = vi.fn(async (id: string) => {
      if (id === 'broken') throw new Error('no');
      return id === 'fortress';
    });
    stubSteam({ unlockAchievement, isAchievementUnlocked });
    await mirrorMissingAchievements(['fortress', 'untouchable', 'broken']);
    expect(unlockAchievement.mock.calls).toEqual([['untouchable'], ['broken']]);
  });

  it('report the ones Steam already has', async () => {
    const isAchievementUnlocked = vi.fn(async (id: string) => {
      if (id === 'broken') throw new Error('no');
      return id === 'untouchable';
    });
    stubSteam({ isAchievementUnlocked });
    expect(await steamAchievements(['fortress', 'untouchable', 'broken'])).toEqual(['untouchable']);
  });
});
