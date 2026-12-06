# src/desktop — the game's side of the Electron bridge

No Electron imports here; everything works without the bridge in a browser. The Electron side is in `electron/` (`electron/CLAUDE.md`).

- `bridge.ts` — `window.spillDesktop`.
- `updates.ts` — update checks (GitHub flavor).
- `steam.ts` — the Steam bridge; null outside Steam.
- `achievements.ts` — mirrors unlocked achievements to Steam and adopts the ones Steam already has.
- `saves.ts` — the save files Steam Cloud syncs, written alongside localStorage and adopted on launch.
- `display.ts` — fullscreen via Electron or the browser Fullscreen API.
