# electron — Electron main process

Electron + electron-builder (NSIS installer for Windows). The main process only hosts the web build; the game never imports Electron, and there are no game rules here. The game's side of the bridge is `src/desktop/` (`src/desktop/CLAUDE.md`).

- `main.cjs` — main process, incl. auto-updates in the GitHub flavor only, and remembered fullscreen.
- `steam.cjs` — Steamworks, in the Steam flavor only (`steamworks-ffi-node` over the Steamworks SDK 1.65 DLL). The App ID is `STEAM_APP_ID` there.
- `preload.cjs` — the preload bridge. `dev.mjs` — the dev launcher. `icon.png` — the app icon.

## Commands
- `npm run electron:dev` — the game in an Electron window, against the Vite dev server.
- `npm run electron:start` — build, then run the production build in Electron. Set `SPILL_USER_DATA=<folder>` to run on a throwaway profile, so tests don't touch your own saves (which the installed game shares).
- `npm run dist:win` — build the versioned Windows installer (`release/Spill-Setup-<version>.exe`) locally, without publishing.
- `npm run dist:steam` — build the Steam flavor (`electron-builder.steam.cjs`): an unpacked app in `release/steam/win-unpacked/` with no installer and no self-update, since Steam updates it. The page sees it as `window.spillDesktop.store === 'steam'`; `SPILL_FLAVOR=steam` makes any run (e.g. `electron:dev`) act as the Steam build, and starts Steamworks if Steam is running. It needs the Steamworks SDK's `sdk/redistributable_bin/win64/steam_api64.dll` copied to `steamworks_sdk/redistributable_bin/win64/` (git-ignored: Valve's license keeps it out of this public repo); `dist:steam` fails without it, and Steam must be recent enough for SDK 1.65.
- `npm run icon` — redraw `electron/icon.png` from the hero sprite.

## Testing an update locally without publishing
`npm run dist:win`, serve `release/` over HTTP, and start an installed game with `SPILL_UPDATE_URL=<that URL>`.
