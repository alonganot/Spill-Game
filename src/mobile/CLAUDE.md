# src/mobile — the phone and tablet app's side of the game

Adapters over Capacitor's plugins. Everything here does nothing in a browser or on Windows, so the rest of the game calls it without checking first. No game rules, no React, and no iPhone-only names (Android may come later).

- `platform.ts` — `isMobileApp()`: whether this is the app.
- `saves.ts` — a copy of the meta save, run, and settings in Capacitor Preferences, since the system may clear localStorage. `restoreSaves` runs in `main.tsx` before anything reads a save; `copySave` is called wherever a save is written (`metaSave.ts`, `runSave.ts`, `settings.ts`). A new save slot needs both.
- `sound.ts` — holds audio by the app's state instead of the window's focus, and makes it ambient, so the silent switch mutes it (used by `src/audio/audioEngine.ts`).
- `haptics.ts` — `playHaptic('light' | 'heavy')`; `src/ui/hapticFor.ts` picks which beats use it.
- `ads.ts` — rewarded ads, all the game knows of them: `adStatus`, `loadAd`, and `showAd(placement, { onEarned, onClosed })`. An `AdSource` set with `setAdSource` brings the ads; without one the status is `off` and no offer shows. `onEarned` pays and saves at once, since the app can be closed before the ad is. The UI's side is `src/ui/AdButton.tsx`.
- `devAds.ts` — the only source so far: a stand-in for `npm run dev` (Settings → Developer → Ads), drawn by `src/ui/DevAd.tsx`. Both sit behind `import.meta.env.DEV`, so no built game has them.
- `errorLog.ts` — the last 50 errors, with a Copy button in Settings. Only in builds made with `VITE_ERROR_LOG=1`: set it for TestFlight test builds, never for the one sent to the App Store.

A new plugin also needs its line in `ios/App/CapApp-SPM/Package.swift` (`npx cap sync ios` writes it, but fails on Windows; `.github/CLAUDE.md`), and stays in `devDependencies`. Tests mock `./platform` and the plugin.
