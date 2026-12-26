// Steamworks in the Steam build, through steamworks-ffi-node and the Steamworks SDK's
// steam_api64.dll (SDK 1.65; the steamworks_sdk/ folder, which isn't in the repo).
// Started before the app is ready, so the overlay's GPU switches apply. The game never
// depends on it: in the GitHub build, in a browser, or with Steam closed, startSteam
// returns null and play goes on.

/**
 * The game's Steam App ID. 480 is Valve's Spacewar test app, used until Spill's own
 * App ID exists (docs/history/PLAN-phase2.md, Milestone 15). SPILL_STEAM_APP_ID overrides it for testing.
 */
const STEAM_APP_ID = 480;

/** Steam API names are short identifiers; anything else from the page is refused. */
const ACHIEVEMENT_ID = /^[A-Za-z0-9_]{1,64}$/;

/** How often Steam's callbacks run (overlay, stats); Valve asks for about once a frame. */
const CALLBACK_INTERVAL_MS = 1000 / 30;

/**
 * @typedef {object} Steam
 * @property {(id: string) => Promise<boolean>} activateAchievement Unlocks it on Steam; false if refused or unknown.
 * @property {(id: string) => Promise<boolean>} isAchievementUnlocked
 * @property {() => void} shutdown Stops the callbacks and disconnects from Steam (on quit).
 */

/**
 * Starts Steamworks for the Steam build, or returns null.
 * @param {object} options
 * @param {'steam' | 'github'} options.flavor Only the Steam build talks to Steam.
 * @param {string} options.sdkPath The folder holding redistributable_bin/win64/steam_api64.dll.
 * @param {number} [options.appId]
 * @param {() => any} [options.load] Loads the SteamworksSDK class (replaced in tests).
 * @param {(message: string) => void} [options.log]
 * @returns {Steam | null}
 */
function startSteam({
  flavor,
  sdkPath,
  appId = Number(process.env.SPILL_STEAM_APP_ID) || STEAM_APP_ID,
  load = () => require('steamworks-ffi-node').default,
  log = console.warn,
}) {
  if (flavor !== 'steam') return null;
  let sdk;
  try {
    sdk = load().getInstance();
    sdk.setSdkPath(sdkPath);
    // init returns false when Steam isn't running or is older than the SDK.
    if (!sdk.init({ appId })) {
      log('Steam is not available: SteamAPI_Init failed (is Steam running and up to date?)');
      return null;
    }
  } catch (error) {
    // The library, koffi, or steam_api64.dll couldn't load.
    log(`Steam is not available: ${error?.message ?? error}`);
    return null;
  }

  const callbacks = setInterval(() => {
    try {
      sdk.runCallbacks();
    } catch {
      // A failed tick is retried on the next one.
    }
  }, CALLBACK_INTERVAL_MS);
  callbacks.unref?.();

  const safely = (call) => async (id) => {
    if (typeof id !== 'string' || !ACHIEVEMENT_ID.test(id)) return false;
    try {
      return (await call(id)) === true;
    } catch {
      return false;
    }
  };
  return {
    activateAchievement: safely((id) => sdk.achievements.unlockAchievement(id)),
    isAchievementUnlocked: safely((id) => sdk.achievements.isAchievementUnlocked(id)),
    shutdown() {
      clearInterval(callbacks);
      try {
        sdk.shutdown();
      } catch {
        // Quitting anyway.
      }
    },
  };
}

/**
 * Lets the Steam overlay draw over the window (Shift+Tab). Steam hooks the GPU process,
 * so Chromium's GPU work must run in-process, and the page is kept repainting so the
 * overlay animates while the game is still. Must run before the app is ready.
 * @param {Electron.App} app
 */
function enableSteamOverlay(app) {
  app.commandLine.appendSwitch('in-process-gpu');
  app.commandLine.appendSwitch('disable-direct-composition');
  app.on('browser-window-created', (_event, win) => {
    const repaint = setInterval(() => {
      if (win.isDestroyed()) clearInterval(repaint);
      else if (!win.webContents.isPainting()) win.webContents.invalidate();
    }, 1000 / 60);
  });
}

module.exports = { startSteam, enableSteamOverlay, STEAM_APP_ID };
