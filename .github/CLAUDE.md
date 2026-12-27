# .github — releases (automatic)

Every push to `main` (a merged PR) runs `workflows/release.yml`: it picks the next version, runs the tests, builds, tags `vX.Y.Z`, and publishes the Windows installer to GitHub Releases. Installed games see it on their next launch (update notice on the main menu, `src/ui/UpdateNotice.tsx`); the menu also shows the running version (`APP_VERSION`, injected from `package.json` by `vite.config.ts`).

- **Version source of truth: the `v*` git tags.** In the repo, `package.json`'s `version` stays `0.0.0-dev` on purpose, so local builds (`npm run dev`, a local `npm run dist:win`) show `v0.0.0-dev` and can't be mistaken for a release. Only the release job sets the real version, inside its own build, and it never commits it back. Don't bump it by hand.
- **Bump rules** (`scripts/release-version.mjs`, tested in `scripts/release-version.test.ts`), compared with the last tag:
  - No game files changed (only docs, CI, tests, or Markdown files anywhere, including `CLAUDE.md` files under `src/`): no release.
  - **major**: the run save format changed (`SAVE_KEY` in `src/ui/runSave.ts`, old saves are dropped), or a commit says `BREAKING CHANGE`.
  - **minor**: new files under `src/` or `electron/`, or 400+ changed lines in game files.
  - **patch**: anything else.
  - A commit message marker overrides it: `[major]`, `[minor]`, `[patch]`, or `[skip release]`. Put it in the PR title so the merge commit carries it.
- **Music** is not in this public repo (its license forbids sharing the files): the job fetches it from the private repo `alonganot/Spill-Music` with the `SPILL_MUSIC_TOKEN` secret, and fails if a track is missing (`src/assets/music/README.md`).
- **Steam** (`docs/steam/uploading.md`): when the repo variable `STEAM_UPLOAD` is `true`, the same job also builds the Steam app and uploads it with steamcmd to the Steam `beta` branch (never `default`: going live is a click in Steamworks). `npm run steam:vdf` writes the upload script from `STEAM_APP_ID` (`electron/steam.cjs`) and refuses Spacewar (480). The Steamworks DLL comes from `alonganot/Spill-Music` like the music.
- **Launch-day switch:** the repo variable `GITHUB_RELEASES` = `off` stops publishing GitHub Releases and installers. Versions are still tagged, and Steam uploads still run.
- If a release job fails after tagging, the next merge releases everything since (or delete the tag on GitHub and re-run the job).
- Testing an update locally without publishing: see `electron/CLAUDE.md`.

## iPhone and iPad app (`workflows/ios.yml`)
Started by hand, never by a push: `gh workflow run ios.yml --ref <branch>`. GitHub only offers a workflow that's also on `main`, but runs the branch's own version of it. It builds the app unsigned on the `xcode-27` runner and uploads a screenshot from an iPhone and an iPad simulator. It also plants a copy of the settings in a new install and checks that the game comes up with it, in Spanish (`iphone-restored-in-spanish.png`). Signing and TestFlight come in Milestone 31, Stage 1b.
- **Never upload a built app as an artifact:** the repo is public, and a device build contains the licensed music.
- **Capacitor packages stay in `devDependencies`.** Vite bundles them; under `dependencies`, electron-builder would ship them in the Windows installer.
- `npx cap sync ios` fails on Windows at its last step (it makes a symlink, which Windows refuses without Developer Mode). That's fine: the runner does the sync. It also rewrites `ios/App/CapApp-SPM/Package.swift`, whose iOS version comes from the Xcode project and needs `swiftToolsVersion` 6.0 (`capacitor.config.json`).
- **`VITE_ERROR_LOG=1`** on the web build adds Settings' Error log (`src/mobile/errorLog.ts`). Test builds set it; the build sent to the App Store must not.
- **`VITE_REAL_ADS=1`** switches Google's test ads to our real ones (`src/mobile/admob.ts`). Only the build sent to the App Store may set it: test builds never do.
- **`PrivacyInfo.xcprivacy` never lists Google's domains as tracking domains:** iOS would block them for players who refuse tracking, and they'd get no ads.
- `npm run icon` draws the app icon, along with the Windows one.
