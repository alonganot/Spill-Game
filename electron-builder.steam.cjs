// The Steam build (`npm run dist:steam`): the same app as the GitHub installer, but
// Steam installs and updates it, so it ships as an unpacked folder with no installer,
// no publish target, and no self-update (electron/main.cjs reads `spillFlavor`), and
// it starts Steamworks (electron/steam.cjs).
// The upload to Steam (SteamPipe) takes release/steam/win-unpacked as its content root.
const fs = require('node:fs');
const { build } = require('./package.json');

// Steamworks: steamworks-ffi-node calls the SDK's steam_api64.dll through koffi. The
// GitHub build leaves all three out (package.json). Here they're unpacked from app.asar,
// since Windows can't load a DLL or native addon from inside it.
const STEAM_MODULES = ['steamworks-ffi-node', 'koffi', '@koromix'];

// The DLL comes from the Steamworks SDK (1.65), licensed from Valve, so it isn't in this
// public repo: copy sdk/redistributable_bin/win64/steam_api64.dll into steamworks_sdk/
// (CLAUDE.md). A Steam build without it couldn't reach Steam, so it doesn't build.
const STEAM_DLL = 'steamworks_sdk/redistributable_bin/win64/steam_api64.dll';
if (!fs.existsSync(STEAM_DLL)) {
  throw new Error(`The Steam build needs ${STEAM_DLL} from the Steamworks SDK (see CLAUDE.md).`);
}

/** @type {import('electron-builder').Configuration} */
module.exports = {
  ...build,
  files: [
    ...build.files.filter((pattern) => !STEAM_MODULES.some((name) => pattern === `!node_modules/${name}/**`)),
    // Only what Windows x64 needs.
    '!node_modules/steamworks-ffi-node/{docs,scripts,native}/**',
    '!node_modules/steamworks-ffi-node/prebuilds/{darwin,linux}-*/**',
    '!node_modules/steamworks-ffi-node/**/*.map',
  ],
  asarUnpack: STEAM_MODULES.map((name) => `node_modules/${name}/**`),
  // resources/steamworks_sdk/redistributable_bin/win64/steam_api64.dll (main.cjs points the library there).
  extraResources: [{ from: STEAM_DLL, to: STEAM_DLL }],
  directories: { ...build.directories, output: 'release/steam' },
  win: { ...build.win, target: [{ target: 'dir', arch: ['x64'] }] },
  publish: null,
  extraMetadata: { spillFlavor: 'steam' },
};
