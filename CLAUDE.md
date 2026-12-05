# CLAUDE.md — Spill

## Overview
**Spill** is a turn-based roguelite combat game built with TypeScript, React, and Vite. V1 is a PC game (a web build that also ships as a Windows app via Electron) that stays playable on a phone-sized window.
Players roll colored dice each turn, mix colors to create new colors, and combine/spend colors to trigger elemental attacks and effects across progressive stages/encounters.

## Source of Truth Docs
- `CLAUDE.md` — Tech stack, architecture boundaries, and engineering workflow.
- `PLAN.md` — Milestones, scope, and current progress for the current phase (Phase 2).
- `docs/history/PLAN-v1.md` — The finished V1 roadmap (Milestones 0–11), archived as a record. Read it only to see why a past decision was made; don't edit it.
- `RULES.md` — Core combat rules, color pool behavior, turn structure, and status mechanics.
- `docs/steam/` — Start with `docs/steam/README.md`, a plain-language guide to Steam and how Spill uses it (flavors, Steamworks, Cloud saves, uploads, GitHub releases, the steps left). Also the Steam store page text in five languages (`store-page.md`), capsule art, screenshots, the achievements to create in Steamworks with their icons (`achievements.md`), the trailer plan, and the upload guide (`uploading.md`). The store page must stay true: update it when a feature lands (e.g. achievements) or a count changes.
- `DESIGN.md` — Visual design system ("Cosmic Paint Workshop"): color tokens, typography, borders, screen layouts, and sprite rules for `src/ui/` and UI sprites.

## Tech Stack & Architecture Rules
- **Language:** TypeScript (`strict: true`).
- **UI & Bundler:** React + Vite (mobile-first layout, touch-friendly).
- **Desktop App:** Electron + electron-builder (NSIS installer for Windows). The main process lives in `electron/` and only hosts the web build; the game never imports Electron.
- **Mobile Wrapper (post-V1):** Capacitor, wrapped behind clean interfaces in `src/mobile/` and isolated from core game rules. Mobile app builds are out of scope for V1.
- **Testing:** Vitest for unit and simulation tests.
- **Directory Boundaries:**
  - `src/engine/` — Pure TypeScript combat state, dice rolls, color mixing, attack/combo resolution, enemy turns, status effects, and stage/run state. **No React, DOM, or Capacitor imports.**
  - `src/data/` — Balance configs, color recipes, attack/skill definitions, enemy definitions, and stage/reward tables. Avoid hardcoded gameplay numbers inside `src/engine/`.
  - `src/ui/` — React views, touch controls, visual feedback, and screen flow. Consumes engine state and dispatches actions.
  - `src/audio/` — Sound effects (synthesized from presets, no sound files) and licensed music: the Web Audio graph, `sfxFor`/`musicFor` mappings. No React; `src/ui/useAudio.ts` wires it to the page (`DESIGN.md` §11).
  - `src/mobile/` — Capacitor adapters (haptics, app lifecycle/pause, device capabilities). Empty in V1.
  - `src/i18n/` — Player-facing text: the English source catalog (`catalogs/en.ts`), one catalog per translation, `t(key, params)` with plurals (`Intl.PluralRules`), the language list and system-language match, and the dev-only pseudo-locale (`en-XA`). No React; `src/ui/useLocale.ts` wires it to the page and the language setting. Term choices per language live in `docs/i18n-glossary.md`.
  - `src/desktop/` — The game's side of the Electron bridge (`bridge.ts`: `window.spillDesktop`; `updates.ts`; `steam.ts`: the Steam bridge, null outside Steam; `achievements.ts`: mirrors unlocked achievements to Steam and adopts the ones Steam already has; `saves.ts`: the save files Steam Cloud syncs, written alongside localStorage and adopted on launch; `display.ts`: fullscreen via Electron or the browser Fullscreen API). No Electron imports; works without the bridge in a browser.
  - `electron/` — Electron main process (`main.cjs`, incl. auto-updates in the GitHub flavor only, and remembered fullscreen), Steamworks in the Steam flavor only (`steam.cjs`, `steamworks-ffi-node` over the Steamworks SDK 1.65 DLL; the App ID is `STEAM_APP_ID` there), preload bridge (`preload.cjs`), dev launcher (`dev.mjs`), and app icon. No game rules here.

## Commands
- `npm run dev` — play in the browser (Vite dev server).
- `npm test` / `npm run typecheck` / `npm run build` — Vitest, `tsc -b`, and the production web build (`dist/`).
- `npm run test:balance` — the slow balance simulation (greedy bot over 200 seeded runs for each character).
- `npm run electron:dev` — the game in an Electron window, against the Vite dev server.
- `npm run electron:start` — build, then run the production build in Electron. Set `SPILL_USER_DATA=<folder>` to run on a throwaway profile, so tests don't touch your own saves (which the installed game shares).
- `npm run dist:win` — build the versioned Windows installer (`release/Spill-Setup-<version>.exe`) locally, without publishing.
- `npm run dist:steam` — build the Steam flavor (`electron-builder.steam.cjs`): an unpacked app in `release/steam/win-unpacked/` with no installer and no self-update, since Steam updates it. The page sees it as `window.spillDesktop.store === 'steam'`; `SPILL_FLAVOR=steam` makes any run (e.g. `electron:dev`) act as the Steam build, and starts Steamworks if Steam is running. It needs the Steamworks SDK's `sdk/redistributable_bin/win64/steam_api64.dll` copied to `steamworks_sdk/redistributable_bin/win64/` (git-ignored: Valve's license keeps it out of this public repo); `dist:steam` fails without it, and Steam must be recent enough for SDK 1.65.
- `npm run icon` — redraw `electron/icon.png` from the hero sprite.
- `npm run font:subset` — rebuild the Chinese pixel font from the characters `src/i18n/catalogs/zh-Hans.ts` uses (run it after changing that catalog).
- `npm run store:art` / `npm run store:screenshots` — redraw the Steam capsule art (`docs/steam/art/`, from the dev-only `store-art.html` page in `src/storeArt/`, never part of the build) and recapture the 1920×1080 store screenshots (`docs/steam/screenshots/`, the built game on a throwaway profile, driven from the seeded saves in `docs/steam/saves/`). Rerun them after a visual change, and commit the PNGs; `scripts/steam-assets.test.ts` checks the sizes. The store text is `docs/steam/store-page.md`.
- `npm run achievement:art` — redraw the Steam achievement icons (`docs/steam/achievements/<id>.png` and `<id>_locked.png`, 256×256, from `AchievementIcon` on the same dev-only page). Rerun it after an icon or sprite it uses changes, and commit the PNGs.

## Releases (automatic)
Every push to `main` (a merged PR) runs `.github/workflows/release.yml`: it picks the next version, runs the tests, builds, tags `vX.Y.Z`, and publishes the Windows installer to GitHub Releases. Installed games see it on their next launch (update notice on the main menu, `src/ui/UpdateNotice.tsx`); the menu also shows the running version (`APP_VERSION`, injected from `package.json` by `vite.config.ts`).
- **Version source of truth: the `v*` git tags.** In the repo, `package.json`'s `version` stays `0.0.0-dev` on purpose, so local builds (`npm run dev`, a local `npm run dist:win`) show `v0.0.0-dev` and can't be mistaken for a release. Only the release job sets the real version, inside its own build, and it never commits it back. Don't bump it by hand.
- **Bump rules** (`scripts/release-version.mjs`, tested in `scripts/release-version.test.ts`), compared with the last tag:
  - No game files changed (only docs, CI, tests): no release.
  - **major**: the run save format changed (`SAVE_KEY` in `src/ui/runSave.ts`, old saves are dropped), or a commit says `BREAKING CHANGE`.
  - **minor**: new files under `src/` or `electron/`, or 400+ changed lines in game files.
  - **patch**: anything else.
  - A commit message marker overrides it: `[major]`, `[minor]`, `[patch]`, or `[skip release]`. Put it in the PR title so the merge commit carries it.
- **Music** is not in this public repo (its license forbids sharing the files): the job fetches it from the private repo `alonganot/Spill-Music` with the `SPILL_MUSIC_TOKEN` secret, and fails if a track is missing (`src/assets/music/README.md`).
- **Steam** (`docs/steam/uploading.md`): when the repo variable `STEAM_UPLOAD` is `true`, the same job also builds the Steam app and uploads it with steamcmd to the Steam `beta` branch (never `default`: going live is a click in Steamworks). `npm run steam:vdf` writes the upload script from `STEAM_APP_ID` (`electron/steam.cjs`) and refuses Spacewar (480). The Steamworks DLL comes from `alonganot/Spill-Music` like the music.
- **Launch-day switch:** the repo variable `GITHUB_RELEASES` = `off` stops publishing GitHub Releases and installers. Versions are still tagged, and Steam uploads still run.
- If a release job fails after tagging, the next merge releases everything since (or delete the tag on GitHub and re-run the job).
- Testing an update locally without publishing: `npm run dist:win`, serve `release/` over HTTP, and start an installed game with `SPILL_UPDATE_URL=<that URL>`.

## Writing Player-Facing Text
- Every word a player sees comes from `src/i18n/catalogs/en.ts`, never from a component, `src/data/`, or `src/engine/` (the engine and data know things only by id; `src/ui/names.ts` turns ids into names).
- Write whole sentences with `{params}`, never fragments joined in code: other languages change the word order. Numbers from `src/data/` arrive as params, so balance changes still show the right number.
- Use `plural({ one, other })` when a word follows a count, and `tRich` (`src/ui/rich.tsx`) when a sentence contains an element (a button, a bold number).
- A new key needs the same key in every translation (`catalogs.test.ts` fails otherwise): add the English text there and flag it for translation, using the terms in `docs/i18n-glossary.md`.
- Text must fit when it runs ~40% longer: check new screens with the pseudo-locale (Settings → Developer → Pseudo-locale).

## Engineering & Collaboration Rules
- Read `CLAUDE.md`, `PLAN.md`, and `RULES.md` before starting work (and `DESIGN.md` before any UI work).
- Any UI, CSS, or sprite work must follow `DESIGN.md`. Update `DESIGN.md` when a token, utility, or visual rule changes.
- Work in small, atomic increments — one clear goal per task.
- Write/update Vitest unit tests alongside engine rules and bug fixes.
- Keep functions modular and typed; avoid over-engineering or speculative abstractions.
- Do not build out-of-scope features unless explicitly moved into the active milestone in `PLAN.md`.
- Keep `PLAN.md` updated as tasks/milestones progress, and update `RULES.md` if gameplay rules change.