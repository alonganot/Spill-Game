import { afterEach, describe, expect, it, vi } from 'vitest';
import { desktopStore, type DesktopBridge, type DesktopStore } from './bridge';
import { desktopUpdates } from './updates';

function stubBridge(store: DesktopStore): DesktopBridge {
  const bridge: DesktopBridge = {
    store,
    steam: { available: store === 'steam' },
    unlockAchievement: async () => false,
    isAchievementUnlocked: async () => false,
    readSaves: () => ({ meta: null, run: null }),
    writeSave: async () => true,
    onUpdateStatus: () => () => {},
    downloadUpdate: async () => {},
    onFullScreenChange: () => () => {},
    setFullScreen: async () => {},
    quit: async () => {},
  };
  vi.stubGlobal('window', { spillDesktop: bridge });
  return bridge;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('desktop store and updates', () => {
  it('has no store and no updates in a browser', () => {
    expect(desktopStore()).toBeNull();
    expect(desktopUpdates()).toBeNull();
  });

  it('checks for updates in the GitHub build', () => {
    const bridge = stubBridge('github');
    expect(desktopStore()).toBe('github');
    expect(desktopUpdates()).toBe(bridge);
  });

  it('never checks for updates in the Steam build: Steam updates it', () => {
    stubBridge('steam');
    expect(desktopStore()).toBe('steam');
    expect(desktopUpdates()).toBeNull();
  });
});
