// The Steam build (`npm run dist:steam`): the same app as the GitHub installer, but
// Steam installs and updates it, so it ships as an unpacked folder with no installer,
// no publish target, and no self-update (electron/main.cjs reads `spillFlavor`).
// The upload to Steam (SteamPipe) takes release/steam/win-unpacked as its content root.
const { build } = require('./package.json');

/** @type {import('electron-builder').Configuration} */
module.exports = {
  ...build,
  directories: { ...build.directories, output: 'release/steam' },
  win: { ...build.win, target: [{ target: 'dir', arch: ['x64'] }] },
  publish: null,
  extraMetadata: { spillFlavor: 'steam' },
};
