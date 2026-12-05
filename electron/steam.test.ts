import { createRequire } from 'node:module';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { startSteam, enableSteamOverlay, STEAM_APP_ID } = createRequire(import.meta.url)('./steam.cjs');

const SDK_PATH = 'C:/game/resources/steamworks_sdk';

/** A stand-in for steamworks-ffi-node's SteamworksSDK: achievements are a Set. */
function fakeSdk({ initOk = true, unlocked = new Set<string>() } = {}) {
  const sdk = {
    setSdkPath: vi.fn(),
    init: vi.fn(() => initOk),
    runCallbacks: vi.fn(),
    shutdown: vi.fn(),
    achievements: {
      unlockAchievement: vi.fn(async (id: string) => (unlocked.add(id), true)),
      isAchievementUnlocked: vi.fn(async (id: string) => unlocked.has(id)),
    },
  };
  return { sdk, load: () => ({ getInstance: () => sdk }) };
}

const started: { shutdown(): void }[] = [];
function start(options: object) {
  const steam = startSteam({ flavor: 'steam', sdkPath: SDK_PATH, log: () => {}, ...options });
  if (steam) started.push(steam);
  return steam;
}

afterEach(() => {
  for (const steam of started.splice(0)) steam.shutdown();
  vi.useRealTimers();
});

describe('startSteam', () => {
  it('never starts in the GitHub build', () => {
    const { sdk, load } = fakeSdk();
    expect(start({ flavor: 'github', load })).toBeNull();
    expect(sdk.init).not.toHaveBeenCalled();
  });

  it('points the library at the SDK folder and starts with the App ID', () => {
    const { sdk, load } = fakeSdk();
    expect(start({ load })).not.toBeNull();
    expect(sdk.setSdkPath).toHaveBeenCalledWith(SDK_PATH);
    expect(sdk.init).toHaveBeenCalledWith({ appId: STEAM_APP_ID });
  });

  it('returns null when Steam is not running or is older than the SDK, so the game still starts', () => {
    const log = vi.fn();
    expect(start({ load: fakeSdk({ initOk: false }).load, log })).toBeNull();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('SteamAPI_Init failed'));
  });

  it('returns null when the library or the DLL cannot load', () => {
    const load = () => {
      throw new Error('Steamworks SDK library not found');
    };
    expect(start({ load })).toBeNull();
  });

  it('runs Steam callbacks until shutdown', () => {
    vi.useFakeTimers();
    const { sdk, load } = fakeSdk();
    const steam = start({ load });
    vi.advanceTimersByTime(1000);
    const ticks = sdk.runCallbacks.mock.calls.length;
    expect(ticks).toBeGreaterThan(20);
    steam.shutdown();
    vi.advanceTimersByTime(1000);
    expect(sdk.runCallbacks.mock.calls.length).toBe(ticks);
    expect(sdk.shutdown).toHaveBeenCalled();
  });

  it('unlocks and reads achievements', async () => {
    const steam = start({ load: fakeSdk().load });
    expect(await steam.isAchievementUnlocked('FIRST_WIN')).toBe(false);
    expect(await steam.activateAchievement('FIRST_WIN')).toBe(true);
    expect(await steam.isAchievementUnlocked('FIRST_WIN')).toBe(true);
  });

  it('refuses ids that are not achievement API names', async () => {
    const unlocked = new Set<string>();
    const steam = start({ load: fakeSdk({ unlocked }).load });
    for (const id of ['', 'has space', 'x'.repeat(65), 42, null]) expect(await steam.activateAchievement(id)).toBe(false);
    expect(unlocked.size).toBe(0);
  });

  it('answers false when a Steam call fails', async () => {
    const { sdk, load } = fakeSdk();
    sdk.achievements.unlockAchievement.mockRejectedValue(new Error('stats not ready'));
    expect(await start({ load }).activateAchievement('FIRST_WIN')).toBe(false);
  });
});

describe('enableSteamOverlay', () => {
  it('sets the GPU switches the overlay needs', () => {
    const app = { commandLine: { appendSwitch: vi.fn() }, on: vi.fn() };
    enableSteamOverlay(app);
    expect(app.commandLine.appendSwitch).toHaveBeenCalledWith('in-process-gpu');
    expect(app.commandLine.appendSwitch).toHaveBeenCalledWith('disable-direct-composition');
    expect(app.on).toHaveBeenCalledWith('browser-window-created', expect.any(Function));
  });
});
