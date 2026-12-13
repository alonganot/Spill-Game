# PLAN.md — Spill Development Roadmap (Phase 2)

## Where We Are
**V1 is done.** The whole V1 roadmap (Milestones 0–11) is finished, merged, and released. Its full task log, with the reasoning behind balance and save-format decisions, is archived in [`docs/history/PLAN-v1.md`](docs/history/PLAN-v1.md).

What V1 ships:
- **Combat:** dice that roll into a carry-over Color Pool; mixing into secondary colors; White, Pink, Black, and Gold paints; spells with `+` upgrades; poison, burn, and enemy statuses; multi-enemy fights.
- **Run loop:** a 15-fight run over 3 acts, with Reward and Shop stops, a dice shop, gold interest, and seeded runs.
- **Meta-progression:** 9 playable characters unlocked with Essence, 5 Floors, the Vault (unlocks and secondary-color dice), Floor medals, and an interactive tutorial.
- **Presentation:** pixel-art sprites, beat-by-beat combat playback, the Cosmic Paint Workshop UI in the Arcane crystal finish (`DESIGN.md`), and a fully offline build.
- **Platform:** a PC game that stays playable on a phone-sized window, shipped as a Windows app (Electron) that updates itself from GitHub Releases on every merge to `main`.

Gameplay rules live in `RULES.md`, the visual system in `DESIGN.md`, and balance numbers in `src/data/`.

## Current Focus
**Milestone 18 (More Content, issue #50)** is built on `milestone-18` (18.1–18.4 done) and waits in the PR `milestone-18` → `main` (a **major** release) for your review and merge; 18.2's spell strings and 18.3's Arena 2 strings (enemy names, intents, statuses) in es, pt-BR, ru, and zh-Hans wait for your review. Issue #47 (Stain Buff) is merged; its es, pt-BR, ru, and zh-Hans strings wait for your review. Milestone 17 (Pets) is merged; the translated strings from its Stages 5–7 wait for your review. Issue #36 (Dirty Paint) and Milestone 16 (Achievements) are merged; their translated strings still wait for your review, and creating the achievements in Steamworks is yours once the App ID exists. Issue #18 (Repaint follow-up) is merged; its translated strings still wait for your review. **Milestone 15: Steam Store Setup.** The Steam build flavor, the Steamworks integration, Steam Cloud saves, the upload pipeline, the store assets, and the docs are done (the Steam Deck check was skipped). What's left is yours: the App ID, then the steps below. Waiting on Valve's tax and ID check for the App ID. Your first step is the Steam Direct fee and App ID. Milestone 14 (Repaint Rework) is built and balanced, waiting for your review of its translated strings. Still open from earlier milestones: your read-through of Milestone 13's translations.

## Phase 2 Goals
Take Spill from a finished V1 to a game ready to sell on Steam:
1. **Sound and music:** sound effects for every combat beat and menu action, and music for menus, fights, and bosses.
2. **Multiple languages:** every player-facing text can be translated, with a language picker in Settings.
3. **Repaint rework:** redesign how players change dice faces.
4. **Steam store setup:** a store page, a Steam build of the app, and the Steamworks integration.
5. **Achievements:** in-game achievements, mirrored to Steam.
6. **Pets:** a new concept. A small ally that helps in combat, unlocked from achievements.
7. **More content:** new Floors, enemies, colors, and spells.

## Milestones
Numbering continues from V1. Each milestone lists its tasks as checkboxes (`- [ ]` / `- [x]`), with the files they touch and, for gameplay changes, the balance results (`npm run test:balance`) and any save-format change (`SAVE_KEY` in `src/ui/runSave.ts`). Milestones are listed in the order they should be built; the reasons are given where the order matters. Tasks are rough until a milestone starts: detail them, and answer its open questions, before writing code.

### Milestone 12: Sound & Music
Decided: **sound effects are generated retro sounds,** synthesized at runtime with Web Audio from small sfxr-style presets (no sound files, no license to track). **Music is licensed tracks** that allow commercial use, bundled as `.ogg` and credited in `CREDITS.md`. One PR; new `src/` files make it a **minor** release; no save-format change.
- [x] **Audio core** (`src/audio/`, no React or engine imports beyond types): one `AudioContext` with master, music, and SFX gains; resumes on the first input (and `autoplayPolicy` in `electron/main.cjs`); holds while the tab is hidden or the window loses focus; does nothing where Web Audio is missing.
- [x] **Synth and presets** (`synth.ts`, `sfxPresets.ts`): oscillator or noise, envelope, pitch slide, vibrato, arpeggio, low-pass; a cap on overlapping voices per sound.
- [x] **Pure mappings with tests:** `sfxFor(event)` for every `BattleEvent` kind (spells by their color), and `musicFor(screen, phase, stage kind)`.
- [x] **Settings:** master, music, and SFX volume sliders and a Sound on/off toggle (`settings.ts` stays `spill.settings.v1`, missing fields fall back to defaults); a new `.slider` utility.
- [x] **Hooks:** combat beats in `BattleScreen.tsx`; button clicks through one delegated listener (`data-sfx` to change or silence one); buy, reward, and error sounds from `dispatch` in `useRun.ts`; Vault unlocks.
- [x] **Music:** menu, fight, elite, boss, calm (shop and reward), and run end, crossfaded; a missing track plays silence, so the code works before the tracks land.
- [x] **Music tracks:** *Buzzy Bits* by Dylann Taylor (the six loop versions, one per mood), under the Dylann Taylor Standard License, listed in `CREDITS.md` and `src/audio/credits.ts`. The files live in the private `alonganot/Spill-Music` repo (`src/assets/music/README.md`).
- [x] **Its few new strings** (Settings labels) are written in English for now; Milestone 13 moves them into the catalogs with the rest.
- [x] **`DESIGN.md` §11 Audio:** tone, loudness, which events get sounds, and the music map.

### Milestone 13: Localization Foundation
Before Repaint, Steam, and the content milestones, so their new text (and the Steam store page) is written translatable from day one instead of retrofitted.

Decided:
- **Languages:** English (source), Spanish, Brazilian Portuguese, Russian, and Simplified Chinese.
- **Translations:** Claude drafts each catalog from a shared glossary; you review them. A native-speaker pass before the Steam launch is still worth paying for (Milestone 15), at least for Chinese and Russian.
- **No right-to-left in Phase 2** (see Out of Scope).
- **No i18n library:** a small typed `t(key, params)` over plain TypeScript catalogs. English is the typed source, so a missing or misspelled key fails `npm run typecheck`. Plurals use the built-in `Intl.PluralRules` (Russian needs one/few/many/other; Chinese needs only other).
- **Whole sentences, never fragments:** each message is one complete template with `{name}`-style parameters, so word order can change per language. The sentence-building in `src/ui/format.ts` becomes templates.
- One PR on `milestone-13`. New `src/` files make it a **minor** release. **No save-format change** is expected: run saves replay from the seed and actions and hold no names. The first task confirms this.

Tasks, in order:
- [x] **Audit:** list every player-facing string: JSX text, `aria-label`/`title`, `src/ui/format.ts`, `src/ui/tutorial.ts`, `TutorialGuide.tsx`, the battle log, update notices, and names and descriptions in `src/data/` (spells, enemies, characters, dice, Floors, Vault, encounters). Confirm that neither `runSave.ts` nor `metaSave.ts` stores any of them.
- [x] **i18n core** (new `src/i18n/`, no React; add it to the directory list in `CLAUDE.md`): `catalogs/en.ts` (the source, `as const`), `t(key, params)`, plural selection, a `Locale` type, `matchLocale(navigator.languages)` (`pt-BR`/`pt` → pt-BR, `es-*` → es, `ru` → ru, `zh-CN`/`zh-Hans`/`zh-SG` → zh-Hans, anything else → en), and number formatting through `Intl.NumberFormat`. Unit tests.
- [x] **Engine and data become text-free:** drop `name` from `DieDefinition`, `AttackDefinition`, and `EnemyDefinition` (`src/engine/types.ts`), and `name`/`description` from characters, Floors, and the Vault. The UI looks them up by id (`spell.ember.name`, `enemy.slime.name`, …). `upgrades.ts` stops building `` `${name}+` ``; a `spell.upgraded` template (`"{name}+"`) handles it. Balance numbers stay in `src/data/` and reach text as parameters, the way `TUTORIAL_NUMBERS` does today.
- [x] **Move the UI strings** into `en.ts`, screen by screen, with no visible change in English. That includes `format.ts` (tooltips, intents, the battle log, `describeUpdate`, `medalSummary`), the tutorial script, Settings, and Milestone 12's audio labels. Existing tests that assert English text keep passing as a check.
- [x] **React wiring** (`src/ui/useLocale.ts`): the current locale from settings, re-rendering on change; `<html lang>` follows it.
- [x] **Language picker** in Settings (a dropdown in its header, so the tuned box grid stays as it is): each language listed by its own name (English, Español, Português (Brasil), Русский, 简体中文); saved as `language` in `spill.settings.v1` (missing → system language via `matchLocale`). Changing it takes effect at once, mid-run included.
- [x] **Catalog tests** (`src/i18n/catalogs.test.ts`): every catalog has exactly the English keys; every template uses the same `{params}` as English; plural entries cover each category `Intl.PluralRules` gives that language; and every spell, enemy, character, die, Floor, and Vault id in `src/data/` has its name key.
- [x] **Pseudo-locale for layout** (dev only, in `DevTools.tsx`): English stretched ~40% with accented letters (`[Ëmbëër~~~]`), to find overflow before real translations land. Fix buttons, spell cards, tooltips, the intent row, and the shop at both breakpoints (`DESIGN.md`): wrapping or `clamp()` sizing, no fixed-width text boxes, never ellipsis on rules text.
- [x] **Fonts:** Pixelify Sans already covers Latin-ext (es, pt-BR) and Cyrillic (ru). Check that every glyph shows, `«»` quotes and `ё` included. Check the body font (`system-ui`) the same way. For Chinese, bundle an OFL-licensed CJK pixel font (e.g. Fusion Pixel or Ark Pixel; approved before download), **subset to the characters the zh-Hans catalog uses** (`npm run font:subset`, so it stays a few hundred KB), with a test that the subset covers the catalog. Credit it in `CREDITS.md` and update the typography section of `DESIGN.md`.
- [x] **Glossary** (`docs/i18n-glossary.md`, reviewed): the fixed translation of each game term (Paint, Color Pool, Spill, Block, Poison, Burn, Curse, Silence, Chill, Bounty, Essence, Vault, Floor, Elite, …) per language, written before the catalogs so they stay consistent.
- [ ] **Translations:** `es.ts`, `pt-BR.ts`, `ru.ts`, `zh-Hans.ts`, drafted by Claude from the glossary and reviewed by you. Play the tutorial and a short run in each language at both breakpoints. *Drafted and layout-checked (menu, New run, Vault, Settings, tutorial, a fight, Reward, Shop, in all five languages at 1024px and 375px); waiting for your review.*
- [x] **Docs:** a "Writing text" section in `CLAUDE.md` (new text goes into `en.ts` with parameters, never in components or `src/engine/`), and the font rules in `DESIGN.md`.

### Issue #34: On-Sprite Status Overlays
Presentation polish, outside the milestone order. UI-only (`src/ui/`, `src/data/sprites.ts`), no engine change, no new player-facing text, no save-format change; new `src/` files make it a **minor** release. Rules in `DESIGN.md` §5.1.
- [x] **Docs:** `DESIGN.md` §5.1 (zones, pixel scale, flare, heal burst, reduced motion), §8, §9.
- [x] **Particle sprites** (`OVERLAY_SPRITES` in `sprites.ts`), checked by `sprites.test.ts`.
- [x] **Pure layer logic** (`src/ui/overlayLayers.ts`: which layers show, which one flares, which fade out on the beat that removes them), with tests.
- [x] **`StatusOverlay.tsx`** on both fighters (`Fighters.tsx`), fed the beat's vitals from `BattleScreen.tsx`.
- [x] **CSS** (`fx.css`): loops, flare, fade-out, heal burst, the Chill rim; the status and heal emoji puffs removed; reduced motion.
- [x] Checked in the browser at 1280×768 and 375×812, with every status stacked on one enemy.

### Fix: Coin Icon on Every Machine
Bug, outside the milestone order: the gold coin showed as a thin white box in the installed Windows app on some PCs. It was the 🪙 emoji (Unicode 13), which older Windows emoji fonts lack. UI-only, no engine or text change, no save-format change; a new `src/` file makes it a **minor** release.
- [x] **Coin sprite** (`COIN_ICON` in `sprites.ts`, checked by `sprites.test.ts`) and `CoinIcon.tsx`, used in the top bar (run and tutorial), the player card, the Victory total, the gold reward card, Vault die prices, gold floats, and the Gold spell puff (`Fighters.tsx`, `fx.css`; reduced motion kept).
- [x] **Shop prices** show the coin and the number instead of "Ng" (`GoldPrice` in `CoinIcon.tsx`, on every Buy button and the Repaint/Replace/Upgrade confirm buttons). `gold.amount` became `gold.price` ("N gold", screen readers only) and the three confirm-button keys lost their gold suffix, in all five catalogs; `npm run font:subset` changed nothing.
- [x] **No "g" anywhere:** every gold amount in text uses the `{coin}` mark instead of a unit (17 keys plus the tutorial's Victory line, in all five catalogs), drawn by `coinText()` in tooltips, the battle log, the Victory lines, spell effects, floats, the Vault price, and the tutorial guide; `gold.word` is what screen readers hear. `docs/i18n-glossary.md` tells translators.
  - *The es, pt-BR, ru, and zh-Hans changes are drafts waiting for your review:* the new `gold.word` and `gold.price`, the Repaint/Replace/Upgrade buttons, the 17 gold keys and `tutorial.victory.line` rewritten with `{coin}`, and ru `reward.gold` / `vault.shopPriceLabel` ("з." → "золота").
- [x] **Tests:** `CoinIcon.test.ts` (an SVG, whole-pixel scale, `GoldPrice`, `coinText`), `catalogs.test.ts` (no old gold unit, `g`/`o`/`з.`/`金`, in any language), `fx.test.ts` (gold floats carry no emoji), `scripts/coin-glyph.test.ts` (no 🪙 left in `src/ui/` or the catalogs).
- [x] **Docs:** `DESIGN.md` §2.4, §7, §8.
- [x] Checked in the browser: the interest tooltip, the Victory lines, the Vault price, the shop's Buy buttons and the Targeted Repaint dialog, Vault, tutorial and run top bars, the player card, the Victory total, the reward card, and a gold float.

### Milestone 14: Repaint Rework
What was wrong: the old Repaint (Reward free repaint, Shop repaint at 20g +10g each, any face to any unlocked base color) was **fiddly** (an inline die → face → color editor) and **weak / rarely worth it** (one face out of 6+ for a steep price).

Decided: Repaint works **like spell upgrades** (`RULES.md` §4):
- **Shop Spotlight Repaint:** the run RNG picks an unlocked base color on arrival; one face, cheap (8g), **once per visit**.
- **Shop Targeted Repaint:** any face, any unlocked base color, **repeatable** (15g, +5g per shop repaint, Spotlight included).
- **Reward paint tube:** replaces the Free repaint; names its RNG color up front; one face.
- Still **one face** per repaint; prices cut so buying several is normal (starting prices, tuned in the balance pass).
- **UI:** repaint options are item cards; buying opens a dialog (tap a face; Targeted also picks a color). "Your dice" is read-only.
- One PR on `milestone-14`. Repaint actions and RNG draws change, so `SAVE_KEY` moves to `spill.run.v8`: a **major** release.

Tasks, in order:
- [x] **Design first:** the new Repaint rules in `RULES.md`, agreed before code.
- [x] **Engine and data** (`src/engine/types.ts`, `run.ts`, `src/data/economy.ts`): `buySpotlightRepaint` and `buyTargetedRepaint` actions, `RunState.shopRepaint`, the reward tube's color, new prices; tests in `run.test.ts`, `upgrades.test.ts`, `vaultDice.test.ts`.
- [x] **Bot** (`testBot.ts`): a repaint policy (`bestRepaint`: the repaint that most raises a paint-weighted estimate of its dice, `paintWorth`/`diceWorth`), so the balance pass measures Repaint at all.
- [x] **Save format:** `SAVE_KEY` → `spill.run.v8` (`runSave.ts`, `ACTION_TYPES`).
- [x] **UI:** `RepaintDialog.tsx`; Shop repaint cards (Spotlight, Targeted) and read-only dice; Reward paint tube card; the inline `DiceEditor` removed; sounds for the new actions.
- [x] **Text and tutorial:** new keys in all five catalogs, the tutorial's reward and shop-repaint lines, `npm run font:subset`. *The es, pt-BR, ru, and zh-Hans strings are drafts waiting for your review.*
- [x] **Balance pass:** every character on Floor 1, Floors 1–5 for the Apprentice; tune the three prices and record results here.
  - The first bot repaint policy cut most characters to ~2% wins: its dice estimate let each color count once per roll (so the Warrior painted its Reds away), rated Poison above Block (one Blue → Red repaint in the Warrior's first shop: 19.5% → 11%), and gave a vault die's mixed faces no value. Fixed in `testBot.ts` (`paintWorth`, `diceWorth`); with repaints turned off the new engine matches the old one.
  - Floor 1, bot win % without / with vault dice, old Repaint → new (8g / 15g +5g): Apprentice 17.5/20.5 → 20.0/15.5, Warrior 14.0/16.5 → 16.5/17.5, Tank 28.0/35.0 → 18.0/23.5, Venom 34.0/35.0 → 18.5/18.0, Pyro 18.0/23.0 → 24.5/29.0, Demon 22.5/24.0 → 31.0/35.5, Healer 37.0/38.0 → 31.0/34.5, Support 94.5/98.5 → 97.0/99.5, Plaguemancer 69.0/68.0 → 86.5/92.5. All within the band.
  - Floors (Apprentice): old F1–F5 17.5, 15.0, 4.0, 4.0, 1.5 → new 20.0, 17.5, **23.0**, 3.0, 0.5 (vault dice: 15.5, 13.5, **27.5**, 6.5, 5.0). Floor 3, the first with White to paint, became easier than Floor 2, failing the Floor test.
  - Fixed by raising Floor 3's enemy scaling from ×1.06/×1.06 to ×1.12 HP / ×1.10 attack (`src/data/floors.ts`, `RULES.md` §4): Floors now 20.0, 17.5, 13.0, 3.0, 0.5 (vault dice 15.5, 13.5, 12.0, 6.5, 5.0). All 20 balance tests pass; prices stay 8g / 15g +5g.
- [x] Checked in the browser at 1280×768 and 375×812, and with the pseudo-locale: paint tube, Spotlight (once, then Sold), Targeted (price climbs), the repaint dialog at phone width.

### Milestone 15: Steam Store Setup
A "Coming soon" page goes up early, so it collects wishlists while Milestones 16–18 are built. Alongside it come a Steam build of the app, Steamworks ready for Milestone 16's achievements, and SteamPipe uploads.

Decided:
- **GitHub releases continue until Steam launch day, then stop.** The repo and its tags stay public. A repo variable `GITHUB_RELEASES` (on by default) gates the publish step, ready for that day.
- **Steam Cloud syncs the meta save and the run save.** Saves stay in `localStorage`, so the browser is unchanged. The desktop app mirrors them to `userData/saves/meta.json` and `run.json`, and Steam Auto-Cloud syncs that folder. Settings stay per machine.
- **Testing uses Spacewar (App ID 480)** until the real App ID exists. Your partner account is done; the app fee and App ID are not.
- **Claude drafts the store assets:** the description and tags in all five languages, screenshots, and capsule art, plus a trailer plan. You record the trailer.
- One PR on `milestone-15`. New `src/` and `electron/` files make it a **minor** release. **No save-format change:** the save files are only a mirror, so `SAVE_KEY` stays `spill.run.v8`. No new player-facing text is expected.
- Still open: **the launch price** (the "Coming soon" page doesn't need one).

Your own steps:
- [ ] Pay the Steam Direct fee to get the App ID. Create the Windows depot, a `beta` branch, and the store page basics. Send Claude the App ID and depot ID.
- [ ] Turn on Steam Cloud Auto-Cloud: root WinAppDataRoaming, path `Spill/saves`, pattern `*.json`, quota ~1 MB.
- [ ] Add the store text and art from `docs/steam/`, then submit "Coming soon" for review.
- [ ] Before the CI upload (`docs/steam/uploading.md`):
  - a Steam build account with only upload rights, and its cached steamcmd login
  - the repo secrets `STEAM_USERNAME` and `STEAM_CONFIG_VDF`
  - `steam_api64.dll` added to `alonganot/Spill-Music` at `steamworks_sdk/redistributable_bin/win64/`
  - the repo variable `STEAM_UPLOAD=true`
- [ ] In Steamworks: the launch option `Spill.exe`. Upload once by hand first (`docs/steam/uploading.md`).

Tasks, in order:
- [x] **Steam build flavor:**
  - `electron-builder.steam.cjs` extends `package.json`'s `build` with target `dir`, no publish, and `extraMetadata.spillFlavor = 'steam'`, writing to `release/steam/`. Run it with `npm run dist:steam`.
  - `electron/main.cjs` reads the flavor. In the Steam flavor it skips `electron-updater` (loaded lazily, GitHub flavor only), and the update status is always `none`, so `UpdateNotice` shows nothing.
  - The page gets the flavor through `additionalArguments` → `preload.cjs` → `spillDesktop.store` (typed in `src/desktop/bridge.ts`).
  - `dist:win` and the GitHub installer are unchanged.
  - `desktopUpdates()` also returns null in the Steam build (`src/desktop/updates.test.ts`). Checked by launching `release/steam/win-unpacked/Spill.exe`: `store` is `steam`, the update status stays `none`, and there's no notice. `electron-updater` is still in the Steam build's files but never loaded.
- [x] **Steamworks integration** (`electron/steam.cjs`):
  - **Library: `steamworks-ffi-node` 0.12.0** (pinned), calling **Steamworks SDK 1.65**'s `steam_api64.dll` through `koffi`. It's maintained, and it finds interface versions at runtime instead of hardcoding them. Tried first: `steamworks.js` 0.4.0. It worked, but its last release was August 2024, and it bundles an older SDK's DLL.
  - **SDK 1.65 needs a recent Steam client.** On a Steam client from June 2026, init failed with "No SteamUtils011" (a version mismatch). After updating Steam (build 1794536281) it starts. A player whose Steam is older gets the same failure: the game runs, just without Steam.
  - **The DLL isn't in the repo** (Valve's license). Copy the SDK's `sdk/redistributable_bin/win64/steam_api64.dll` to `steamworks_sdk/redistributable_bin/win64/`, which is git-ignored. `dist:steam` refuses to build without it. The Steam build carries it in `resources/steamworks_sdk/`; dev runs use the repo folder. CI fetches it in the upload-pipeline task.
  - `startSteam` runs only in the Steam build. If the library or DLL won't load, or Steam is closed or out of date, it returns null and the game plays on. It runs Steam's callbacks at 30 Hz and shuts down on quit.
  - The overlay uses our own `enableSteamOverlay`: in-process GPU, no direct composition, and repaints while idle, the same approach `steamworks.js` takes. The library's experimental OpenGL overlay addon is not used.
  - `activateAchievement` / `isAchievementUnlocked` are ready for Milestone 16. They refuse anything but a short API-name id.
  - **The App ID is `STEAM_APP_ID` in `electron/steam.cjs`** (480 for now; `SPILL_STEAM_APP_ID` overrides it). The library passes it through the `SteamAppId` variable, so no `steam_appid.txt` is needed.
  - Packaging: the GitHub build leaves out `steamworks-ffi-node`, `koffi`, and `@koromix`. The Steam build unpacks them from `app.asar` (Windows x64 files only, 3.6 MB) and adds the DLL (312 KB).
  - Bridge: `spillDesktop.steam.available`, `unlockAchievement(id)`, `isAchievementUnlocked(id)`, wrapped by `desktopSteam()` in `src/desktop/steam.ts` (null where Steam isn't running). Tests: `electron/steam.test.ts` (added to the Vitest include) and `src/desktop/steam.test.ts`.
  - Checked by launching the builds:
    - The Steam build reports Steam available and reads achievements.
    - With its DLL removed, the Steam build reports Steam unavailable and the menu still loads.
    - The GitHub build carries none of the Steam modules.
    - A GitHub build stamped v7.0.0 still found v7.1.0 and showed the update notice.
  - **Not yet checked by eye:** the Steam overlay (Shift+Tab). The overlay usually needs the game launched from the Steam client, so it's best checked after the first upload.
- [x] **Steam Cloud saves** (`src/desktop/saves.ts`, the `saves:` IPC in `electron/main.cjs`), in both desktop builds, so the code path is the same:
  - **Files:** `%APPDATA%\Spill\saves\meta.json` and `run.json`. Each holds `{ key, value }`: the `localStorage` key, which carries the save version, and its value. A file from another save version is ignored.
  - **Writing:** `saveMeta` / `saveRun` / `clearRun` also send the save to the main process, which writes it synchronously (so a save just before quitting isn't lost), through a temp file and a rename. The temp file (`*.json.tmp`) doesn't match Steam's `*.json` pattern.
  - **A finished run is written as `value: null`, not deleted.** If the file were deleted, a second PC that still had the old run would see no file and upload it again.
  - **On launch** (`adoptDesktopSaves`, in `main.tsx` before anything reads a save), the file wins when it differs, since Steam settles cloud conflicts before launch. A PC with no file yet writes its saves out, so GitHub players' progress carries over.
  - **A PC's first sync, when two PCs each had progress from before save files:** the one further along wins (`hasMoreProgress` in `metaSave.ts`: higher Floor cleared, then more unlocks, medals, and Essence). If this PC's meta is ahead it's written out instead of replaced; either way the other copy is kept in `localStorage` as `<key>.beforeSaveFiles`, to recover by hand. The run save just follows the file.
  - Settings stay per machine. No save-format change: `SAVE_KEY` stays `spill.run.v8`.
  - **`SPILL_USER_DATA`** runs the app on another profile folder, so tests never touch the player's own saves.
  - Tests: `src/desktop/saves.test.ts` (parsing, the launch decision, adopting, exporting, the backup, failures, the browser).
  - Checked in the desktop app on two test profiles standing in for two PCs:
    - Existing progress was written out on the first launch.
    - PC 2 adopted PC 1's 777 Essence (shown on the Vault button) and kept its own as the backup.
    - A real run start wrote `run.json`, and PC 2 then offered Continue.
    - Abandoning on PC 1 wrote the cleared run, and PC 2 then dropped its copy.
  - **Not yet checked:** real syncing through Steam, which needs the App ID and Steam Cloud turned on.
- [x] **Upload pipeline** (`docs/steam/uploading.md` is the guide):
  - **`npm run steam:vdf`** (`scripts/steam-vdf.mjs`) writes `release/steam/vdf/app_build.vdf` instead of hand-kept `.vdf` files, so the App ID lives only in `STEAM_APP_ID`. The depot is App ID + 1 unless `STEAM_DEPOT_ID` says otherwise.
  - The script uploads `release/steam/win-unpacked/` and makes it live on `beta`. It refuses the `default` branch and refuses App ID 480, so nothing can be uploaded before the real App ID is in. Tests: `scripts/steam-vdf.test.ts`.
  - **`release.yml`** adds Steam steps to the release job, after the GitHub installer. They build the Steam app from the same version, with music. They fetch Valve's `steamcmd`, log in as an upload-only build account (its cached login in the `STEAM_CONFIG_VDF` secret), and upload to `beta`.
    - They're off until the repo variable `STEAM_UPLOAD` is `true`, and fail with a clear error if the secrets are missing.
    - The Steamworks DLL comes from the private `alonganot/Spill-Music` repo, next to the music (`steamworks_sdk/redistributable_bin/win64/steam_api64.dll` there).
  - **Launch-day switch:** the repo variable `GITHUB_RELEASES` = `off` skips the GitHub Release and installer. Tagging and the Steam upload still run.
  - Checked: the workflow parses and each step runs under the right switches, and a sample `app_build.vdf` is well-formed. **Not yet run:** an actual upload, which needs the App ID, steamcmd, and (for CI) the build account.
- [x] **Store assets** (`docs/steam/`):
  - **`store-page.md`:** the short description (≤ 300 characters), the "About This Game" text in Steam BBCode, genres, 20 tags, the feature checkboxes, the languages, and the system requirements, in en, es, pt-BR, ru, and zh-Hans from the glossary. The four translations are drafts for your review. The facts (9 characters, 5 Floors, 27 spells with `+` forms, 28 enemies, 6 paints, and 8 mixes) were checked against `src/data/`.
  - **Capsule art** (`docs/steam/art/`, `npm run store:art`): a dev-only page (`store-art.html`, `src/storeArt/`, never in the build) lays out the eight capsules at Steam's sizes from the game's own sprites, nebula, and stone floor. `scripts/store-art.mjs` serves it with Vite and captures each one in an offscreen Electron window over the DevTools protocol, so the 3840×1240 library hero isn't clamped to the screen. The library logo keeps its transparency. The logo is the word "Spill", so one set serves every language.
  - **Screenshots** (`docs/steam/screenshots/`, `npm run store:screenshots`): six at 1920×1080 from the real built game:
    1. mixing two paints in a fight
    2. Poison on three enemies
    3. the Floor 2 boss
    4. the shop with both Repaints (Spotlight and Draft since Issue #18)
    5. the New run carousel
    6. the Vault
    - The game runs on a throwaway profile, so your saves are never touched. Each shot loads `docs/steam/saves/meta.json` and a seeded run save made by the game's own bot (seed 1000; a run replays from its seed and actions), then gets driven like a player. The screenshots are English only. Localized sets can come later if you want them.
  - **`trailer-plan.md`:** a ~55 s shot list (gameplay first, readable muted) built on the same saves, with beat timing against the `fight` and `boss` tracks and text cards in all five languages. Before the trailer is published, check that the music license covers promotional video.
  - **Check:** `scripts/steam-assets.test.ts` covers every capsule's size, at least five 1920×1080 screenshots, and each language's short description against Steam's 300-character limit.
- ~~Steam Deck check~~: skipped, by your call. The game isn't checked on the Deck, so don't tick Deck support in Steamworks yet.
- [x] **Docs:** `CLAUDE.md` has the Steam commands (`dist:steam`, `steam:vdf`, `store:art`, `store:screenshots`), `electron/steam.cjs`, the save mirror (`src/desktop/saves.ts`), `SPILL_FLAVOR` / `SPILL_USER_DATA`, the `GITHUB_RELEASES` / `STEAM_UPLOAD` switches, and `docs/steam/` as a source of truth. The README has the Steam build.
- **Guide:** `docs/steam/README.md` explains all of the above in plain language, for reading again later.
- **When the App ID arrives:** set `STEAM_APP_ID` in `electron/steam.cjs` (and `STEAM_DEPOT_ID` if the depot isn't App ID + 1). Then do a manual upload, the overlay check (Shift+Tab), and a two-PC Steam Cloud test.

### Issue #18: Repaint Follow-up
What Milestone 14 left out: weighted paint draws, Secondary colors on faces, and a Draft Repaint.

Decided:
- **Draft Repaint replaces Targeted Repaint.** The shop sells only Spotlight and Draft, so you can't pick any color you like any more.
- **Draft Repaint** costs 15g, +5g for each repaint bought in a shop earlier in the run (Spotlight included), and can be bought **once per visit**. You pay, the run RNG draws 3 distinct paints, and you pick one and a face. Unlike Draft Upgrade, you can **discard** the paints (no refund).
- **Paint rarity:** weights Primary 60 (Red, Blue, Green), Cosmic 30 (unlocked White, Black, Gold), and Secondary 5 (mixes whose base paints are unlocked; the issue said 10, cut in the balance pass). An empty tier's weight is shared out among the others in proportion. This covers the paint tube, the Spotlight, and every Draft paint.
- One PR on `issue-18`. The repaint actions and RNG draws change, so `SAVE_KEY` moves to `spill.run.v9`: a **major** release.

Tasks:
- [x] **Data and engine** (`src/data/colors.ts` `PAINT_TIERS` / `paintTiersFor`, `RunConfig.paintTiers`, `src/engine/run.ts` `drawPaints` / `paintTier` / `draftRepaintPrice`, and the `buyDraftRepaint` / `pickDraftRepaint` / `cancelDraftRepaint` actions): `repaintDice` takes any color in a tier, so Secondary colors can go on faces. Tests are in `run.test.ts` and `vaultDice.test.ts`.
- [x] **Bot** (`testBot.ts`): buys a Draft when a Primary repaint would clear the bar, then picks the best of the drawn paints or discards them. `diceWorth` already counts a mixed face as its recipe's paints.
- [x] **UI:** `RarityBadge` (`--rarity-*` tokens, `DESIGN.md` §2.1) on the paint tube, the Spotlight, and the Draft paints. The Draft card and pick dialog are in `ShopScreen` / `RepaintDialog`: Escape does nothing, Discard drops the paints, the dialog comes back after a reload, and Leave is blocked while it's open. The Targeted card is gone.
- [x] **Save, sound, and tutorial:** `spill.run.v9`, the new actions in `ACTION_TYPES` and `runActionSfx`, and the tutorial's shop-repaint line.
- [x] **Text:** new keys in all five catalogs, the Targeted keys removed, glossary rows, and `npm run font:subset`. *The es, pt-BR, ru, and zh-Hans strings are drafts waiting for your review.*
- [x] **Docs:** `RULES.md` §4 (Repaint, paint rarity, the tutorial line), and `docs/steam/trailer-plan.md`.
- [x] **Balance pass** (`npm run test:balance`, all 20 pass):
  - With the issue's numbers (Spotlight 8g, Secondary weight 10), the Healer (49.5% / 52%) and Demon (47.5% / 53%) went over the 40% ceiling. They unlock White and Black, so a cheap Spotlight often handed them Crimson, Pink, or Grey, and a Secondary face is two paints in one roll. Without Secondary paints the Demon was back at 31.5%. The Draft's price barely mattered.
  - Fixed, by your call, with the **Spotlight at 12g** and the **Secondary weight at 5**.
  - Floor 1, bot win % without / with vault dice, Milestone 14 → Issue #18: Apprentice 20.0/15.5 → 17.5/14.0, Warrior 16.5/17.5 → 13.0/16.5, Tank 18.0/23.5 → 21.0/17.5, Venom 18.5/18.0 → 15.5/19.5, Pyro 24.5/29.0 → 21.0/27.5, Demon 31.0/35.5 → 27.0/34.0, Healer 31.0/34.5 → 39.5/36.5, Support 97.0/99.5 → 97.5/99.0, Plaguemancer 86.5/92.5 → 81.0/86.0. The Healer is the closest to the ceiling.
- [x] **Steam saves and screenshots:** all four saves stopped replaying, so the bot rerecorded them for v9 from the same setups (seed 1000, and seed 1001 for the statuses one, which ends on an area Spore Cloud so all three enemies show Poison). `RUN_KEY` in `scripts/store-screenshots.mjs` is v9, and `npm run store:screenshots` retook the six shots. The shop shot shows Spotlight and Draft Repaint.
- [x] Checked in the browser at desktop and 375×812, and with the pseudo-locale:
  - a Secondary paint tube (Blight) with its badge, painted onto a face
  - the Spotlight's Cosmic badge
  - a Draft: bought, 3 badged paints, Crimson picked onto a face, the dialog back after a reload, then Sold
  - a later Draft at 25g: Escape does nothing, and Discard keeps the gold spent and frees Leave shop
  - at phone width the 3 paints sit in one row, and a long translated tier name wraps inside its button

### Milestone 16: Achievements
Before Pets, because pets are unlocked from achievements. The spec is issue #41: 29 achievements in 7 categories.

Decided:
- **Seeded runs unlock no achievements**, the same rule as Essence, Floor clears, and medals.
- **Fixes to the issue's text:**
  - Pure Light, Dark Abyss, and Golden Touch trigger on the paint unlock (the first clear of Floors 2, 3, and 4).
  - Full Roster means all 9 characters (there's no Spillmaster).
  - Monochrome Obsession counts only when a repaint completes a one-color die, since the Vault's Golden die starts all Gold.
  - Double Trouble means 3 or more kills.
- **None are hidden**, Category 7 (Extreme Challenge Feats) included. Its cards get an "Extreme" accent instead.
- **Run stats live in `RunState`**, built by the engine from each action, so a replay rebuilds them. **No save-format change:** `SAVE_KEY` stays `spill.run.v9`. New `src/` files make it a **minor** release.
- **The meta save gets two fields:** `achievements` (id → unlock time) and `lifetimeEssence`. It stays `spill.meta.v1`, and old saves are migrated.
- **Claude draws the icons:** the Trophy Room cards, and the Steam PNGs (unlocked and locked).
- **Achievements count toward Completion** on the main menu (28 of them: Workshop Completionist, earned by reaching 100%, can't count itself). Completion goes from 64 items to 92.
- **Which achievements unlock pets** is left to Milestone 17.
- **The main menu makes room for its buttons:** on desktop the hero and the enemy stand at the sides, so the middle holds only the buttons, and the menu never scrolls. The enemy is the run's current fight, else the one the last run ended on (`lastFoe` in the meta save). Phones keep their layout.
- One PR on `milestone-16`.

Your own steps (once the App ID exists):
- [ ] In Steamworks, create the 29 achievements with the API names, names, descriptions, and icons in `docs/steam/achievements.md` (none hidden), then publish.
- [ ] Check a real unlock in the Steam build, and that it shows in the overlay.

Tasks, in order:
- [x] **Data** (`src/data/achievements.ts`): ids, categories, icons, and `ACHIEVEMENT_GOALS` thresholds. Every id must be a valid Steam API name.
- [x] **Engine:**
  - how each enemy fell, kept on the enemy (`EnemyState.defeat`: by attack, Poison, or Burn, with its Poison and Bounty), not as a new event, so combat playback's beats stay aligned
  - run and battle stats (`src/engine/stats.ts`, folded in `applyRunAction`)
  - pure checks (`src/engine/achievements.ts`): `runAchievements` for feats during a run, and `metaAchievements` for progress
  - tests
- [x] **Meta save** (`metaSave.ts`):
  - `achievements` and `lifetimeEssence`, with migration
  - grant through `changeMeta`, so progress achievements are checked on every meta change and on launch
  - Reset progress in DevTools clears them
- [x] **Hooking it up:**
  - `useRun.dispatch` grants run achievements, for non-seeded runs only
  - `src/desktop/achievements.ts` mirrors unlocks to Steam, sends any Steam lacks on launch, and adopts unlocks Steam already has
- [x] **UI:**
  - `AchievementToast` queues unlocks and waits for combat playback
  - the Trophy Room screen comes from the main menu, with category filters and `X / 29`
  - `AchievementIcon`
- [x] **Text:** keys in all five catalogs (translations are drafts for your review), and `npm run font:subset`. *The es, pt-BR, ru, and zh-Hans achievement names and descriptions, and the store page's new line, wait for your review.*
- [x] **Steam assets and docs:**
  - `npm run achievement:art` (256×256 PNGs in `docs/steam/achievements/`) and `docs/steam/achievements.md`
  - `store-page.md` (achievements ticked)
  - `RULES.md`, `DESIGN.md`, `CLAUDE.md`
- [x] **Reachability report** in the balance simulation: how often the bot earns each run achievement, to catch an impossible one before Steam. *Over 7,200 bot runs (every character, Floors 1 and 5, with and without vault dice) the bot earns 10 of the 20 in-run ones, from Palette Overflow (1,267 runs) down to Wanted Dead (2). The other 10 are goals a player has to play for (the run-long "without" ones, Penny Pincher, One-Color Wonder, Fortress), which a greedy bot never does; each is possible by the rules (Fortress: Prism + Aegis+ + Tidal Wall+ in one turn is 54 Block). No goal was changed.*
- [x] Checked in the browser at desktop and 375×812, and with the pseudo-locale. *Also in Chinese: the launch grant (Tower Climber, Pure Light from an old save), the toast queue, a real Palette Overflow whose toast waited for playback, and the Extreme filter.*

### Issue #36: Dirty Paint
A new enemy pressure, outside the milestone order. An enemy's **Stain** turns one random face of your dice **Dirty** for the rest of the run. A Dirty face rolls a drop that takes a pool slot but can't be mixed or spent, until you repaint it.

Decided:
- **Ink Blob** (Act 1 elite) and **Grand Smudge** (Act 2 boss) Stain, as an extra intent in their cycles (their Blocks stay, by your call). They're on every Floor from Floor 1.
- **Every repaint cleans** a Dirty face (Reward paint tube, Spotlight, Draft); no new rule. No repaint ever draws Dirty.
- **Dirty drops pay no leftover-paint gold.** No way to throw one away: it clogs the pool until the fight ends.
- Stain is its own intent (one face, no damage, never scaled). The face comes from the run RNG; with every face Dirty it fizzles. The next roll, in the same fight, already uses it.
- An all-Dirty die doesn't count for One-Color Wonder or Monochrome Obsession.
- Enemy actions and RNG draws change, so `SAVE_KEY` moves to `spill.run.v10`: a **major** release.
- One PR on `issue-36`, in three stages.

Tasks:
- [x] **Stage 1, rules and engine:**
  - `RULES.md` §1–§4.
  - `HazardColor`/`'dirty'` (`types.ts`, `HAZARD_COLORS` in `src/data/colors.ts`); the `stain` intent and `stained`/`stainFizzled` events.
  - `stainDice` in `battle.ts` (the next roll uses the stained dice); `stainsFromEvents` and the leftover gold in `run.ts`; the achievements; the bot's `STAIN_HARM`.
  - Ink Blob and Grand Smudge; `spill.run.v10`.
  - Placeholder look (a murky `COLOR_HEX`, the 💧 intent icon).
  - Text in all five catalogs, glossary rows, and `npm run font:subset`. *The es, pt-BR, ru, and zh-Hans strings are drafts waiting for your review.*
  - Tests in `battle.test.ts`, `run.test.ts`, `achievements.test.ts`, `format.test.ts`, and `tooltips.test.ts`.
- [x] **Stage 2, visuals:**
  - the `--dirty`, `--dirty-rim`, and `--dirty-speck` tokens; a speckled tar drop and die face (`DIRTY_DROP_ROWS`, `dropPalette`, `glowHex`); `.chip-/.dot-/.slot-dirty`
  - Dirty pool chips can't be dragged or tapped (`.chip-dirty-stuck`, `aria-disabled`, `battle.chipDirty`); `place()` in `staging.ts` refuses `dirty`
  - the Stain intent icon (`STAIN_SPRITE`, a pixel splat) and `intent-stain`; a splatter beat on the stained face in the rack and the phone tray (`StainSplat`, `.stain-splat`, still under reduced motion), with the `stain` sound
  - the rack and tray show the dice as of the current beat (`diceAtBeat` in `timeline.ts`), so a face keeps its old color until its `stained` beat
  - Dirty faces on a dashed mud tile in the repaint dialog (`.face-dirty`, `repaint.faceDirty`) and the Shop's dice
  - `DESIGN.md` (§2.1, §2.4, §5, §6.1, §6.3, §6.4, §7, §8, §9, §11); tests in `staging.test.ts`, `timeline.test.ts`, `PaintDrop.test.ts`, `sprites.test.ts`, `audio.test.ts`. *The two new es, pt-BR, ru, and zh-Hans strings are drafts waiting for your review.*
  - Checked in the browser at 1280×768 and 375×812 and with the pseudo-locale: a live Stain beat (old face until the beat, splat, then Dirty), the Dirty chip, the rack face and tooltip, and cleaning a Dirty face from the Reward paint tube and the Shop's Draft Repaint.
  - **Quick balance check** (50 seeds, after Stain became an extra intent with Block kept): 4 of 21 checks fail. Floor 1 Apprentice drops to **4%** (was 17.5% at 200 seeds) and the Tank to **2%** (was 21%), both under the 5% floor. The Floor check fails at Floor 2 (Apprentice F1–F5: 4, 8, 6, 2, 0%; with vault dice 6, 10, 10, 4, 2%).
  - A bot diagnostic (Apprentice, Floor 1, 50 runs) gives these per run: 3.1 faces stained, 2.5 cleaned, 0.7 still Dirty at the end. 12 of 47 losses came in a fight with Ink Blob or Grand Smudge. So the bot does clean its dice; the cost is the shop gold that cleaning takes, plus the clogged pool.
- [x] **Stage 3, balance and Steam assets:**
  - **Tuning** (`src/data/enemies.ts`): Stain moves to the **end** of both cycles (Ink Blob: 6, Block 5, 9, Stain; Grand Smudge: 9, Poison 3, Block 8, 5×2, Stain), Ink Blob **30 → 28 HP**, Grand Smudge **58 → 54 HP**. With Stain early, a run took ~3.3 Stains and the bot won 6% (Apprentice) and 3.5% (Tank) on Floor 1; Stain last gives ~2 a run. Without any Stain the same bot wins 17.5% / 21%.
  - **Floor sweep loosened, by your call:** a Floor may now beat the one below by **5 points** (was 3) in `balance.sim.test.ts` and `src/engine/CLAUDE.md`. Stain hurt Floor 2 more than Floor 3 with vault dice, and no Ink Blob or Grand Smudge numbers closed it (they appear the same way on both Floors); playtesters win far more often than the bot.
  - **Full sim (200 seeds), all 21 pass.** Floor 1, bot win % without / with vault dice: Apprentice 16.0/12.0, Warrior 10.0/15.5, Tank 11.0/10.5, Venom 9.0/15.5, Pyro 18.5/22.5, Demon 23.0/28.0, Healer 26.5/32.5, Support 91.5/91.0, Plaguemancer 65.5/70.0. Floors (Apprentice): 16.0, 12.0, 9.0, 4.0, 2.0 (vault dice 12.0, 12.5, 16.0, 9.0, 3.5).
  - **Steam saves:** `mixing` and `boss` still replay to their moments under v10 (only the version changed); `statuses` (now seed 1008: Gnat Swarm, Mold Puff, Drip, all Poisoned) and `shop` (seed 1000) were rerecorded by the bot. `meta.json` now holds the progress achievements it earns (Tower Climber, Pure Light, Dark Abyss), so no unlock toast covers a shot. `RUN_KEY` in `scripts/store-screenshots.mjs` and `trailer-plan.md` are v10; `npm run store:screenshots` retook the six shots.
  - **`store-page.md`** still holds: no counts changed (Dirty is a hazard, not a paint), and nothing on it is contradicted.
  - **Code review** (the whole branch, 3 findings, all fixed): cleaning a Dirty face off a die that was one color besides it (a Stained Golden die) no longer earns Monochrome Obsession; Dirty drops no longer count toward Palette Overflow (both in `achievements.ts`, `RULES.md` §4, with tests); `src/desktop/saves.ts` and its tests name `spill.run.v10`.

### Milestone 17: Pets
A new concept, so it starts with rules. The full rules and the roster are in `RULES.md` §4 Pets.

Decided (brainstorm, 2026-12-10):
- **One pet per run, or none,** picked on the New run screen; kept all run. Seeded runs use the selected pet, like the character.
- **Pets can't be hurt** (no HP, never targeted) and **don't grow** in a run.
- **Side-grades:** every pet has a themed cost, so "no pet" stays a real choice.
- **Four ways a pet works,** mixed across the roster: Passive, Every turn, Fed (a meter filled by its favorite color), and Tap.
- **7 pets:** Scrape (tap parry), Quill (free upgrade per elite win), Hum (fed by a random secondary color each run; doubles your next spell), Smear (Poison on a random enemy each turn), Cinder (Burn adds Bounty), Gilt (gold per kill), Prism Beetle (first mix makes 2). Names are placeholders until sprites; numbers are tuned in Stage 7.
- **Unlocks:** an achievement makes a pet available, then it's bought with Essence (500–1,000) in the Vault; Cinder also needs Gold. Pets count toward Completion (92 → 99 items).
- Pet effects count toward achievements. Scrape's guard comes back if the guarded enemy doesn't act.
- One PR on `milestone-17`; the run save changes (run state holds the pet and Hum's color): a **major** release.

Stages (each in a fresh session; stop and hand over a prompt after each):
- [x] **1. Rules** (`RULES.md` §3 turn hooks, §4 Pets, Progression count; this section).
- [x] **2. Data and run state:** `src/data/pets.ts` (ids, kinds, numbers, costs, unlock achievement, Essence, paint gate); `RunState.pet` (and Hum's color) set at run start and replayed from the seed; run save bump (`src/ui/runSave.ts`, `src/desktop/saves.ts`, `.github/CLAUDE.md`); meta save `unlockedPets` (`src/ui/metaSave.ts`, `src/engine/meta.ts`). No effects yet. Code review: yes. Balance: none.
  - `PETS`, `PET_ORDER`, `PET_NUMBERS`, `runPetConfig` in `src/data/pets.ts`; `PetId`, `RunPetConfig`, `RunPet` in `types.ts`; `RunConfig.pet` and `secondaryColors`.
  - `createRun` sets `RunState.pet`; only a fed pet (Hum) draws, its favorite color among the secondary colors the run can mix (`drawFavoriteColor`), right after the fights. A run without a pet, or with any other, draws exactly as before.
  - `SAVE_KEY` → `spill.run.v11` (`RunSetup.pet`, required in the save; `seededSetup` takes the pet). The Steam screenshot saves gained `pet: null` and still replay; `RUN_KEY` and `trailer-plan.md` are v11. `.github/CLAUDE.md` names no version, so it needed no change.
  - Meta save `unlockedPets` (old saves: none; counted in an old save's lifetime Essence and in `hasMoreProgress`), with `canBuyPet`/`unlockPet` and the pure gate `petAvailable` (`src/engine/meta.ts`). Completion still counts 92 items until Stage 5.
  - The New run screen has no picker yet, so every run starts with no pet (`selectedPet` in `App.tsx`).
  - Code review: 2 nits, both fixed (Hum's color typed as a secondary color; `App.tsx` no longer reads `nextSetup` before it's declared).
- [x] **3. Engine, passive and every-turn pets:** Quill, Smear, Cinder, Gilt, Prism Beetle and their costs, with battle events and unit tests. Code review: yes. Balance: ask (one character).
  - `RunPetConfig` carries the pet's numbers (`PetNumbers` in `types.ts`, from `PET_NUMBERS` through `runPetConfig`); `battleConfigFor` hands the fight `pet` and the pool size (`runPoolSize`). Shared rules in `src/engine/pets.ts` (`petNumbers`, `petPoolSize`, `enemyStatusConfig`).
  - Smear (`createBattle`, `startPlayerTurn`: one fight-RNG draw a turn), Cinder (`applyToEnemy` Burn → Bounty; enemy Burn ticks), Gilt (`settleDefeat`; no leftover bonus in `victoryGold`), Prism Beetle (`BattleState.mixesThisTurn`; extra drops), Quill (`continue` after an elite win, before the Reward; no upgrade offer in Rewards).
  - Events: `petActed` (a beat before the pet's results), `petDrops`, `petUpgraded`, and `goldGained` source `pet`. Silent and log-less for now (`sfxFor`, `formatEvent`); `beforeOpeningRoll` takes back Smear's opening Poison.
  - Palette Overflow uses the run's pool size; Smear's Poison and Cinder's Bounty count like any other (tests in `achievements.test.ts`).
  - Code review: 3 nits, all fixed (enemy Burn tips and spell text use Cinder's weaker tick; the Victory popup hides a 0-gold leftover line with Gilt; Quill's notice is added to Stage 6 below).
  - Balance (Apprentice, Floor 1, no vault dice, 200 seeds): the bot won **16.0%** (32/200), exactly the last full sim's figure, so runs without a pet play as before. The sim doesn't pick pets yet (Stage 7), so this says nothing about the pets themselves.
- [x] **4. Engine, fed and tap pets:** Hum's meter and doubling; Scrape's arm action, its drop cost and absorb; tests (Silenced or defeated guarded enemy, multi-hit, fight end); the bot (`src/engine/testBot.ts`) uses them. Code review: yes. Balance: ask (quick).
  - `BattleState` gains `petMeter` (Hum), `petUses` and `guarding` (Scrape); `BattleConfig.petColor` carries Hum's favorite color (`battleConfigFor`). Helpers in `src/engine/pets.ts`: `multiplySpellEffects`, `isGuardable`, `eatDrops`; `armPetError` in `battle.ts`.
  - Hum: its color spent on spells fills the meter (`petFed`), up to full; charged, the next spell is doubled (`petActed` before its results), then the sting (`damaged`, source `pet`, through Block, never below 1 HP) and the meter starts again. Decided while building, written in `RULES.md`: a Poison multiplier adds twice its stacks (×2 → ×3), an unlimited Cleanse stays as it is, the firing spell's drops don't refill the meter, and the sting is HP lost (it costs Untouchable).
  - Scrape: the `armPet` battle action (`petActed`, `petArmed` with the eaten drops, one run-RNG draw per drop); the guarded enemy's action is absorbed (`petGuarded`: an Attack's first hit before Block, or a whole Poison, Burn, or Stain, which then draws nothing); a Silenced or defeated guarded enemy gives the guard back at its turn (`petGuardBack`). Eaten drops aren't paint spent. New errors `pet_unavailable` and `not_guardable` (generic toast until Stage 6).
  - UI stubs only: the new events are silent and log-less, Hum's sting floats as a hit, and the timeline updates the pool on `petArmed`.
  - The bot fires Hum (scores spells with Hum's doubling, and values feeding it) and arms Scrape as it ends its turn, on the biggest single hit or status worth 5+.
  - Code review: 1 nit, fixed (Hum's multiplier is rounded, so a tuned non-whole value can't crash a Burn spell).
  - Balance (quick, 50 seeds, every character, Floor 1 with and without vault dice, plus the Floor sweep): all 21 checks pass. Apprentice 20% (12% with vault dice), Floors F1–F5 20, 12, 2, 4, 2%. The sim doesn't pick pets yet (Stage 7), so this only confirms runs without a pet are unchanged; Support (94%) and Plaguemancer (60%) are high, as before (only held to the floor).
- [x] **5. Unlocks and choosing a pet:** Vault pet cards with achievement and paint gating (`src/ui/VaultScreen.tsx`), the New run picker (`src/ui/CharacterSelect.tsx`), Completion +7 and its tooltip line, strings in all five catalogs (`src/i18n/`). Code review: yes. Balance: none.
  - Vault: a third section, **Pets** (`VaultPetCard`), one `VaultRow` of 7 cards: name, how it works, effect and drawback (`PetText`), **Unlock · cost**. A gated pet's disabled button says why: its achievement first, then Cinder's Gold paint (`petGate`, decided by `canBuyPet`).
  - New run: a **Pet** section under the carousel (`PetPicker`): No pet and each unlocked pet, the picked one's details, and a Vault link while pets are locked; the Start button names the pet. The pick is kept in the meta save (`selectedPet`, null for none; dropped on load if that pet isn't unlocked) and feeds `RunSetup.pet` for new and seeded runs.
  - Completion counts pets (`ProgressionInput.unlockedPets`, `breakdown.pets`): 99 items, with a "Pets unlocked U/7" tooltip line. Workshop Completionist now needs every pet too.
  - Strings: `pet.<id>.name/description/cost` (numbers from `PET_NUMBERS` through `names.ts`), `petKind.*`, the Vault and New run lines, `menu.progressPets`, and `error.pet_unavailable`/`error.not_guardable` (now with their own toast). Translations are **drafts for your review**; the terms and pet names are in `docs/i18n-glossary.md`. Font subset rebuilt.
  - Checked at 1280×768, 375×812, and with the pseudo-locale. On a 768px-tall window the Pet section is below the fold (the page scrolls; the Start button names the pet).
  - Code review: 3 nits, all fixed (the gate reason reuses `canBuyPet`; glossary rows for the pet terms; the pseudo-locale check).
- [x] **6. In combat:** 22×22 pet sprites (`src/data/sprites.ts`, `DESIGN.md`), the pet beside the hero (`src/ui/Fighters.tsx`), Hum's meter and Scrape's arm control, pet beats in the playback (`src/ui/usePlayback.ts`, `timeline.ts`), battle log lines (`petActed`, `petDrops`, Gilt's `goldGained`, now silent and log-less), **Quill's free upgrade shown on the Reward screen** (from the `continue` action's `petUpgraded` event; record it in the run state if it must survive a reload), sounds (`src/audio/`); checked at 1280×768, 375×812, and with the pseudo-locale; `DESIGN.md` updated. Code review: yes. Balance: none.
  - Sprites: `PET_SPRITES` and `petSprite` in `src/data/sprites.ts` (22×22, idle and blink; Hum's belly is its favorite color). Shown on the Vault cards, the New run picker's detail card, the Reward notice, and in the fight.
  - In the fight the pet stands beside the hero (`.hero-party`, `PetStage` in `Fighters.tsx`) at about half the hero's scale; `fighterPixel` budgets its width. It hops and floats on its beats, Smear's and Cinder's bolts fly from it, and its tooltip gives its effect, drawback, and state. The player card has a pet line (`PetControls`): Hum's meter in its favorite color (glowing when charged), or Scrape's **Arm Scrape** button aimed at the target (On guard / Used after; pressing it then shows the `pet_unavailable` or `not_guardable` toast), and the guarded enemy shows a **Guarded** tag.
  - Playback: each beat carries the pet's state (`Step.pet`: Hum's meter, Scrape's uses and guard; `timeline.ts`). Gilt's gold floats off the defeated enemy; Scrape's parry floats off you.
  - Log lines for `petActed` (Smear, Cinder, Hum; the others' next line names them), `petDrops`, `petFed`, `petArmed`, `petGuarded`, `petGuardBack`, Gilt's `goldGained`, and Hum's sting. Sounds: `pet`, `parry`, `feed` (`src/audio/`).
  - Quill: the Reward shows the spells it upgraded (`RunView.petUpgrades`, from the `continue` action's `petUpgraded` events). A reload rebuilds it by replaying the run, so the run save is unchanged.
  - Strings in all five catalogs; translations are **drafts for your review**. Font subset rebuilt. `Tip` no longer adds a second period after a list line that already ends a sentence.
  - Checked at 1280×768, 375×812, and with the pseudo-locale (Scrape arming and parry, Hum's meter and firing, Gilt's gold, Smear's bolt, Quill's Reward notice, also after a reload).
  - Code review: 3 findings, all fixed (Quill's chirp played on mount, so a restored run chirped behind the menu; it now plays with the `continue` action. The Guarded tag moved into the enemy's card body so it can't cover a sprite. The Hum log line no longer has a hard-coded ×2 fallback).
  - Follow-up (your feedback): the Vault lists Pets above Dice; New run is two steps (Floor and character, then **Choose a pet**: the hero in the middle with the pet flying at his back and ◀ ▶ through the pets; with no pet unlocked the first step starts the run); in a fight the pet flies behind the hero instead of standing beside him. Code review: 2 findings, both fixed (Escape on the pet step left for the menu; coming back from the Vault reset the step). Then the pet step keeps the Floor picker and takes the character panel's exact spot (the two panels are stacked), so the screen doesn't jump between steps. A pet's effect now reads green and its drawback red, without the "Effect:"/"Drawback:" labels (still read to screen readers), in the Vault, on the pet step, and in the fight's pet tooltip (new token `--drawback`). Then restyled to match the game: each is a recessed strip tinted in its color with a square gem holding a pixel + (effect) or - (drawback).
- [x] **7. Balance and wrap-up:** the sim runs each character with and without each pet (`src/engine/balance.sim.test.ts`); tune `src/data/pets.ts` so no pet is a must-pick and none is useless; `docs/steam/store-page.md` kept true; open the PR. Code review: yes (whole branch). Balance: full, asked first.
  - The pets check (`-t "pets"`): every character at Floor 1 without vault dice, with no pet and with each pet on the same seeds (Cinder against a no-pet run with Gold unlocked). Averaged without Support and Plaguemancer, each pet must add more than 0 points and at most **+35**. The cap is loose on purpose (your call): Cinder's Bounty gold and Prism Beetle's extra drop stay near +30, since later Floors will make the game harder.
  - Rule changes (your call): Prism Beetle's extra drop is the **first mix each fight** (`BattleState.mixesThisFight`), not each turn; Cinder's Bounty comes only from Burn that **ignites** an enemy that isn't Burning.
  - Numbers (`src/data/pets.ts`, `RULES.md` §4): Scrape 2 uses a fight, eats 1 drop; Hum meter 1, ×2, sting 1 HP; Smear 1 Poison a turn, 1 Poison on you; Cinder 1 Bounty, enemy Burn ticks −2 per stack; Gilt +1 gold a kill, +1 per Bounty stack; Prism Beetle 2 drops, pool −4; Quill unchanged.
  - Why so much for Cinder and the Beetle: Cinder's Bounty pays ~100 gold a run (3 gold × ~34 kills), and Bounty alone took the Apprentice from 21% to 67%; one Beetle drop a fight took it from 22% to 45%. Their costs barely move the bot (Burn ticks −0 to −2, pool −1 to −4 are within noise).
  - Full sim (200 seeds): all 22 checks pass. Floor 1 without / with vault dice: Apprentice 16.0/12.0, Warrior 10.0/15.5, Tank 11.0/10.5, Venom 9.0/15.5, Pyro 18.5/22.5, Demon 23.0/28.0, Healer 26.5/32.5, Support 91.5/91.0, Plaguemancer 65.5/70.0. Floors (Apprentice) F1–F5 16.0, 12.0, 9.0, 4.0, 2.0 (vault dice 12.0, 12.5, 16.0, 9.0, 3.5).
  - Pets, average change in points: Scrape +2.4, Quill +11.1, Hum +0.6, Smear +2.5, Cinder +27.0, Gilt +5.0, Prism Beetle +30.9. Hum is the weakest (a meter of 2 averaged −2.2).
  - Bot achievement rates (of 7,200 runs): Palette Overflow 1,178, Toxic Overload 283, Wanted Dead 4, Double Trouble 23, Trial by Fire 16.
  - Your feedback: a Trophy Room card names the pet its achievement unlocks (`.achievement-pet`, at the card's right), and a Vault pet still gated by its achievement shows that achievement's icon at the unlock button's left (`.btn-buy-icon`). New string `achievements.unlocksPet`, plus the Cinder and Prism Beetle descriptions, in all five catalogs: **drafts for your review**.
  - Code review (whole branch): 2 nits. A stale comment fixed; Palette Overflow is easier with the Beetle's smaller pool, left as decided in Stage 3.
  - Your feedback after Stage 7: Scrape is armed by pressing the pet itself (hover glow), and its state is drawn on it (an `armed` frame with a `--gem` pulse, an `asleep` frame with rising `z`s once used); the Arm / On guard / Used button and the enemy's **Guarded** tag are gone. Hum's meter strip left the player card: its drops sit in the tooltip beside the meter line, and charged Hum shows a `furious` frame (a face flushed orange to red, with big glaring eyes). Hum's description reads "After you spend 1 drop of its favorite color, your next spell is ×2." in all five catalogs (**drafts for your review**).

### Issue #47: Stain Buff
Stain (Issue #36) barely mattered: it was the last action in Ink Blob's and Grand Smudge's cycles, so most fights ended before it fired, and Hush could Silence it.

Decided (planning, 2026-12-11):
- **Stain can't be Silenced:** a Silence is refused on an enemy whose next action is Stain, the way it's refused on an immune enemy (Hush can't be cast; an area Silence lands on the others).
- **Stain is the second action:** Ink Blob 6, Stain, Block 5, 9; Grand Smudge 9, Stain, Poison 3, Block 8, 5×2.
- **More Stainers late:** Solvent Wraith and Solvent Leech (Floor 4), Void Painter and The Erasure (Floor 5) Stain as their second action.
- **Stain N by Floor:** one Stain turns N distinct faces Dirty: Floors 1–2: 1, Floors 3–4: 2, Floor 5: 3 (`FloorDef.stainFaces`).
- Enemy actions and RNG draws change, so `SAVE_KEY` moves to `spill.run.v12`: a **major** release. One PR on `issue-47`.

Stages (each in a fresh session):
- [x] **1. Rules, data, engine, save:** `RULES.md`; the `stain` intent's `faces`; `stainDice` stains N faces; Silence refused on a Stainer (`attacks.ts`); the bot; `spill.run.v12`; tests. Code review: yes. Balance: quick, asked first.
  - `{ type: 'stain'; faces?: number }`; `FloorDef.stainFaces` (1, 1, 2, 2, 3) stamped onto every Stain by `floorEncounters` (`withStainFaces`, `src/data/run.ts`). `stainDice` draws one run-RNG number per face, distinct faces; it stains what's left when fewer are clean and fizzles only with none.
  - `resistsSilence(enemy, intent)` in `attacks.ts`: immune, or the next intent is a Stain. `silenceResisted`/`silenceWasted`/`applyEffect` take the enemies' next intents (`nextIntents` in `battle.ts`, also used by `BattleScreen.tsx`). Hush on a Stainer returns `silence_immune` for now (Stage 2 gives it its own error). A Silenced Stainer (only reachable by hand) Stains anyway and its Silence clears; the timeline clears it on `enemyIntent` too.
  - Ink Blob and Grand Smudge Stain second; Solvent Wraith, Solvent Leech, Void Painter, and The Erasure gained a Stain as their second action. The bot rates a Stain at 3 HP per face and doesn't try to Silence one.
  - `SAVE_KEY` → `spill.run.v12` (`runSave.ts`, `src/desktop/saves.ts` and tests, `RUN_KEY` in `scripts/store-screenshots.mjs`, `trailer-plan.md`). The Steam screenshot saves aren't re-checked yet (Stage 3).
  - Tests: `battle.test.ts` (Stain 2, partial Stain 3, Silenced Stainer), `palette.test.ts` (Hush refused, Eclipse resisted, area Silence), `floors.test.ts` (Stain counts stamped), `run.test.ts` (two faces stay Dirty).
  - Code review: 3 nits. The timeline fix is done; the stale Stain text (Stage 2) and the screenshot saves (Stage 3) wait for their stages.
  - Balance: the quick sim was skipped, by your call; Stage 3's full sim covers it.
- [x] **2. UI and text:** "Stain N" intent and tooltip (can't be Silenced), the Hush refusal's own error and spell label, several splats in one Stain beat; all five catalogs, font subset; checked in the browser. Code review: yes. Balance: none.
  - The intent reads `Stain` for one face and `Stain {count}` for more (`intent.stain` / `intent.stainFaces`: two keys, since Chinese has one plural form); `tip.intentStain` is a plural with the face count, says Stain can't be Silenced, and says it stains every clean face left when fewer remain.
  - `silenceResistance` (`attacks.ts`) says why a Silence is resisted (`immune` or `stain`; `immune` wins when any target is immune). Hush on a Stainer returns the new `silence_stain` error with its own toast. The Spellbook's `SilenceCheck` carries the reason, so the card says `🤐 Stain can't be Silenced` (Hush) or `Target will Stain: no Silence` (Eclipse), via `silenceNote` (`format.ts`).
  - A Stain on several faces plays one `stained` beat per face, so the splats land one after another (`diceAtBeat` was already right; a test now covers two faces of one die).
  - The resisted-Silence float reads `Resists` instead of `Immune` (`float.resists`), since the enemy may only be about to Stain.
  - es, pt-BR, ru, and zh-Hans text are **drafts for your review**. No new glossary terms. Font subset rebuilt. `DESIGN.md` (intent label, Silence warning, multi-face splat) and `RULES.md` §2 updated.
  - Tests: `palette.test.ts`, `format.test.ts`, `tooltips.test.ts`, `timeline.test.ts`, `catalogs.test.ts`, `petText.test.ts`, `fx.test.ts`.
  - Checked in the browser on a Floor 3 Demon run against Ink Blob, at 1280×768, 375×812, and the pseudo-locale: `Stain 2` with its tooltip, Hush's note shown and Cast disabled, two faces splat Dirty 470 ms apart. The `silence_stain` toast is a backstop the UI never reaches (Cast is disabled first), so it's covered by a unit test only.
  - Code review: 3 findings, all fixed (the `Immune` float, the stale `RULES.md` card text, the Stain N tooltip when few faces are clean).
- [x] **3. Balance and wrap-up:** full sim, tuning in `src/data/enemies.ts`/`floors.ts`, Steam saves and screenshots, store page check, PR. Code review: yes (whole branch). Balance: full, asked first.
  - Balance: you chose a **quick** sim (50 seeds) over the full one. 4 of 22 checks failed: on Floor 1 without vault dice, Warrior, Tank, and Venom won 2/50 (4%; the last full sim had 10/11/9% over 200 seeds), and the Apprentice Floor sweep with vault dice was F1 6%, F2 8%, F3 4%, F4 0%, F5 2% (was 12, 12.5, 16, 9, 3.5), so F1 was no longer 8 points above F5. Most losses come in Act 3, from Dirty faces piling up over the run.
  - **No data tuning. The test bands were loosened instead, by your call** (`balance.sim.test.ts`, `src/engine/CLAUDE.md`): the Floor 1 win floor is now **3%** (was 5%), and Floor 5 must be at least **3 points** below Floor 1 (was 8). The game is meant to be hard, and playtesters win far more than the bot. With the same 50 seeds, all 22 checks now pass.
  - Save fixes found while checking the Steam saves: `RunSave.version` (and `parseSave`, `useRun.ts`) is now **12** to match the key, and `spill.run.v11` joined `OLD_SAVE_KEYS`, so an old run is deleted on load (`runSave.test.ts` covers both).
  - **Steam saves:** all four are v12. `mixing` and `statuses` replay to the same moments as on `main`. `boss` and `shop` no longer replayed (their runs met a Stainer), so the bot rerecorded them: `boss` (Pyro, Floor 2, now seed 1004) is turn 2 of the Grand Smudge fight, with Lacquer Beetle at 2 HP and Grand Smudge 41/57, its intent showing **Stain**; `shop` (Warrior, Floor 3, seed 1000) is the shop before fight 8. `npm run store:screenshots` retook all six shots.
  - **`store-page.md`** still holds: no counts changed, and it says nothing about Stain or about what Silence can stop.
  - Code review (whole branch): 2 findings, both the save fixes above, both fixed. `npm test` (1175) and `npm run typecheck` pass.

### Milestone 18: More Content
The spec is issue #50: two-step Tertiary paints and 13 new spells, a 10-Floor tower in two Arenas with Flame-forged medals, and Arena 2's enemies with four new intents. The rules are in `RULES.md` (§2 paints, spells, and statuses; §3 the new intents; §4 Floors, Repaint, medals, and Completion).

Decided (planning, 2026-12-12):
- **Paints:** **Navy** (Blue + Black) is a Secondary color, open with Black (Floor 3), and **Hush moves to Navy**. Five **Tertiary** colors are a Secondary plus a base paint: Yellow (Orange + White, Floor 5), Teal (Blight + Blue, Floor 6), Amber (Crimson + Gold, Floor 7), Violet (Purple + White, Floor 8), Silver (**Grey + White**, not the issue's Grey + Frost, so every Tertiary is Secondary + Base).
- **Repaint:** Navy joins the Secondary tier. Tertiary colors are **mix only:** never on a face, a vault die, or a Repaint draw.
- **Names:** spells keep the issue's names; the enemy intents get their own: **Drag** (you roll a die fewer), **Hide** (it turns itself untouchable until its next action, without skipping it), **Scramble** (2 of your drops turn into other base paints), **Thorns** (part of your spell damage on it comes back).
- **Reroll** replaces the pool (clean drops are thrown away, then every die rolls). **Amp up + a charged Hum** both apply to one spell (×4). **Spikes and Thorns** hit Block first.
- **Completion** counts Flame-forged medals: 99 → **149** items (Floors 5 → 10, +45 Flame-forged).
- No new achievements, characters, or vault dice. Floor 10's elite is The Grand Alchemist and its boss the Chroma Leviathan.
- **Branches:** `milestone-18` (off `main`) is the integration branch. Each sub-milestone is a branch off it (`milestone-18.1`, …) with its own PR **into `milestone-18`**. One PR from `milestone-18` to `main` at the end, once everything is polished: the only release, a **major** one.
- **Save format:** nothing ships in between, so `SAVE_KEY` moves to `spill.run.v13` **once**, in the first stage that changes run state or actions (18.1 Stage 1); `spill.run.v12` joins `OLD_SAVE_KEYS` and `RunSave.version` becomes 13. Later stages keep v13.

Stages (each in a fresh session; stop and hand over a prompt after each). Every stage ends with `npm test` and `npm run typecheck` passing.
- [x] **0. Rules and roadmap** (`milestone-18`, docs only): `RULES.md`, `DESIGN.md` (paint tokens, Arena 2, Flame-forged aura, new overlays), `docs/i18n-glossary.md` rows, this section. Code review: no. Balance: none.

**18.1 The 10-Floor tower** (`milestone-18.1`). Until 18.3, Floors 6–10 reuse Floor 5's encounter table with their own scaling, so the tower is playable end to end.
- [x] **1. Data, engine, save:** `FloorId` 1..10 and `FLOORS` 6–10 (`src/data/floors.ts`); a Floor's unlock becomes a list, so Floors 5–9 can open a Tertiary (wired to mixing in 18.2); `arenaFor(floor)`; placeholder encounter tables for Floors 6–10 (`src/data/encounters.ts`); `metaSave.ts` accepts clears up to 10; Flame-forged medals from `characterFloorClears` (no meta key change) and Completion (`src/engine/meta.ts`); `SAVE_KEY` → v13 (`runSave.ts`, `src/desktop/saves.ts`, tests). Done when Floors 6–10 can be opened, picked, and won in tests, and Completion counts 149. Code review: yes. Balance: none (Floors 1–5 unchanged).
  - Done: `TertiaryColor` (`types.ts`, outside `Color` until 18.2) and `FloorDef.unlocks`; `MEDAL_FLOORS`, `medalFloorOf`, `isFlameForgeFloor`, `unlockedTertiariesFor`; `FloorClear.tertiary`; Completion's `flameForged` part. Master of the Spectrum and Chroma Champion stay on Floors 1–5. Stopgaps for Stage 2: Floors 6–10 have no description strings yet (the picker shows the key; `catalogs.test.ts` checks only Floors 1–5 until then), and an Arena 2 win shows its slot's plain medal.
- [x] **2. UI:** the Floor picker for 10 Floors (`CharacterSelect.tsx`), with `floor.6`–`floor.10.description` (and Floor 5's no longer "the top"; `catalogs.test.ts` back to every Floor), and the top-of-tower texts for Floor 10; the Arena 2 backdrop (new nebula and floor PNGs in `src/assets/ui/`, switched by a class in `theme.css`); Flame-forged medals (`FloorMedals.tsx`, a flame aura sprite in `sprites.ts`), their tooltips, the Victory medal line, the Completion tooltip; strings in all five catalogs, `npm run font:subset`; checked at 1280×768, 375×812, and with the pseudo-locale. Code review: yes. Balance: none.
  - Done: ten Floor buttons (one row on desktop, a row per Arena on phones; Arena 2's in basalt and gold); Floors 4–10 descriptions, and Master of the Spectrum's text says "the top of Arena 1" (also `docs/steam/achievements.md`, to match in Steamworks); `nebula-crucible.png` and `floor-basalt.png` from `scripts/art.mjs`, `.arena-2` on the fight (`arena` prop from `arenaFor`), embers, the page sky on New run and phone fights, and the Victory popup; `FLAME_AURA_SPRITE`, `FLAME_RIM_SPRITE`, and `flameForged` (`sprites.ts`), Flame-forged slots with their tips and a screen-reader sentence, the Victory line and full aura on Floors 6–10, and the Completion tooltip's Flame-forged line. The Tertiary color a Floor 5–9 clear opens is still left out of the picker and banner (18.2 Stages 1 and 4 added it).

**18.2 Paints, two-step mixing, spells** (`milestone-18.2`)
- [x] **1. Paints and mixing:** `navy` in `SecondaryColor` and a `TertiaryColor` type (`types.ts`); the recipes (`colors.ts`); Tertiary recipes in the run only when open (`src/data/run.ts`, `run.ts`), and spells that cost them only when castable; Navy in `paintTiersFor`, never a Tertiary; Hush → `{ navy: 1 }`; Hum may favor Navy; the bot plans 3 mixes (`testBot.ts`); `COLOR_HEX`, drop palettes, chips, sockets; color names in all catalogs. Code review: yes. Balance: ask (quick), since Hush's cost changes the Demon and Plaguemancer.
  - Also in Stage 1 (asked for during it): the Floor picker names the Tertiary color Floors 5–9 open (`floorPick.unlocksMix`/`clearedMix`); Teal became the sea-green `#0e8a6a` (it was too close to Cyan); and the Achievements screen shows the **paint collection** (`PaintCollection.tsx`, `paintUnlockFloor` in `floors.ts`): every paint, unlocked or not, and the Floor that opens it. Balance: you skipped the quick sim for Hush's Navy cost.
- [x] **2. Spells against enemies:** Slow, Scare, Confuse, Pandemic, Pyroclasm, Steam Forge, Scapegoat: new `Effect` types and enemy statuses (`types.ts`, `attacks.ts`, `battle.ts`, `statuses.ts`, `STATUS_CONFIG`), the Stain refusals, events, the bot, tests. Code review: yes. Balance: ask (one character).
  - Done: `TERTIARY_ATTACKS` (`src/data/attacks.ts`, in `STARTING_ATTACKS`); effects `slow`, `scare`, `confuse`, `spreadPoison`, `burnToBlock`, `scapegoat` (Pyroclasm is two area Burns); enemy fields `slowed`/`slowImmune`, `scared`/`scareImmune`, `confused`, `scapegoat`; `isUntouchable` (`statuses.ts`), `resistsSkip`, `skipRefusal`, `isTouchable`, `aimsAtTarget` (`attacks.ts`); `castError` and `firstTargetableEnemy` (`battle.ts`), with the errors `slow_immune`, `slow_stain`, `scare_immune`, `scare_stain`, `untouchable`, `scapegoat_alone`; events `statusResisted`, `burnForged`, `confused`, `redirected`, and `enemySkipped.by`; `STATUS_CONFIG.confusedStainDamage` and `scapegoatMinEnemies`; the bot scores them and only aims where a cast is allowed; `spells18.test.ts`. Rulings written into `RULES.md` §2: Slow+ (like Eclipse) can be cast on a Stainer, Scare/Silence/Slow skip in that order, a Stain uses them up, one Scapegoat at a time, Scrape doesn't absorb a Confused or redirected action, Smear and Pandemic pass Scared enemies by. The fight's default target (engine and UI) skips Scared enemies.
  - Stopgaps for Stage 4: the new spells, effects, log lines, and errors have no strings yet (`format.ts` shows the key via `tId`, errors fall back to `error.fallback`, and `catalogs.test.ts` doesn't list `TERTIARY_ATTACKS` names yet); spell cards don't gray out for the new refusals; the new statuses borrow Silence's and Curse's sprite reactions (`fx.ts`) and have no sounds or `StatusOverlay` sprites; a Slowed or Scared intent isn't marked as skipped.
- [x] **3. Spells for you:** Amp up, Tidal Recycle, Reroll, Echo Cast, Spike Chestplate, Sanctuary (its cleaning lasts the run, and restores the pre-Stain color, so the run tracks it); player statuses, events, the bot, tests; achievement checks (Fortress, The Hard Way, Clean Slate). Code review: yes. Balance: ask (quick).
  - Done: the six spells in `TERTIARY_ATTACKS`; effects `amp`, `recycle`, `reroll`, `echo`, `spikes`, `cleanDice` (`SelfEffect`, resolved in `battle.ts`); `BattleState.amped`/`spikes`/`lastCast`, `STATUS_CONFIG.ampMultiplier`; Amped and a charged Hum multiply one spell together (×4) through `multiplySpellEffects`; `echoCopy`, and `castError` judges Echo Cast as its copy (new error `echo_nothing`); `RunState.stains` (`StainRecord`: each Dirty face's earlier color, from `stained` events, dropped once the face isn't Dirty) reaches the fight as `BattleConfig.stains`, and `cleaned` events restore the run's dice; events `statusEnded`, `echoed`, `recycled`, `rerolled`, `spiked`, `cleaned`; stats count only a spell's cost as spent (not Reroll's thrown drops or Tidal Recycle's new ones) and an `echoed` `+` copy as a `+` cast (The Hard Way); the bot scores them; `spells18self.test.ts`. Rulings written into `RULES.md` §2: Amp up while Amped uses it up and Amps again, Amped/Hum don't double drop or face counts, a second Echo Cast copies the same spell, a Spikes kill stops the other hits.
  - Stopgaps for Stage 4 (as Stage 2's): no strings for the new effects, log lines, or `echo_nothing`; Amped and Spikes aren't shown on you (no `Vitals` field or overlay) and borrow Heal's and guard's reactions; Reroll plays no roll animation (the pool just changes; it sounds like a roll); no own sounds.
- [x] **4. UI and text:** the Tertiary color a first clear opens, in the first-clear banner (`FloorClear.tertiary`; the Floor picker got it in Stage 1); spell cards and previews, `StatusOverlay` sprites for the new statuses, log lines and tooltips (`format.ts`), sounds (`sfxPresets.ts`, `sfxFor`), strings in all five catalogs, font subset, the tutorial's color line if needed; checked in the browser. Code review: yes. Balance: none.
  - Done: the first-clear banner names the opened Tertiary color and its recipe (`runEnd.mixUnlocked`); every `tId` stopgap in `format.ts` replaced by real strings (effects, effect text, log lines, tooltips, intent tips), with Echo Cast's copy logged at every enemy / the target / no one (`echoed` now carries `target`) and spells that only touch you no longer logged "on" an enemy; spell cards gray out and say why for every engine refusal (`castCheck`/`castNote` from `castError`, `echo_nothing` included) and warn when Slow+'s Slow is wasted (`skipResistance`); Slowed, Scared, and Confused intents are marked (⏳, 😱, 💫); badges, `StatusOverlay` sprites (hourglass, sweat, stars, target, spikes, sparks), auras, and floats for the new statuses, Amped and Spikes shown on you (`PlayerConditions` in `timeline.ts`); Reroll plays the roll animation (`findRoll` reads `rerolled`); own sounds (slow, scare, confuse, scapegoat, amp, spikes, echo, recycle, redirect, forge); 116 strings in all five catalogs, `catalogs.test.ts` lists `TERTIARY_ATTACKS` names, font subset regenerated; the tutorial's color line still holds. Checked at 1280×768, 375×812, and with the pseudo-locale.

**18.3 Arena 2 enemies** (`milestone-18.3`)
- [x] **1. Intents:** Drag, Hide, Scramble, Thorns (`EnemyIntent`, `battle.ts`), with Silence, Chill, Slow, Scare, Confuse, Scapegoat, and Scrape; the bot counters them; tests. Code review: yes. Balance: none (no enemy uses them yet).
  - Done: intents `drag`, `hide`, `scramble` (`drops`), `thorns` (`types.ts`; `toughened` leaves them as they are); `BattleState.dragged`, enemy fields `hidden`/`thorns` (cleared when the enemy's turn to act comes, acting or not), `isUntouchable` covers Hidden; `STATUS_CONFIG.thornsShare` (0.5); `BattleConfig.basePaints` (the run's `repaintColors`) for Scramble; `draggedDice` and `scramblePool` (`battle.ts`), Thorns in `applyEffect` (`thornsBack`, `attacks.ts`); events `thorned`, `scrambled`, `fizzled`, `rolled.dragged`, statuses `dragged` (player, with `statusEnded` at the roll), `hidden`, `thorns`; `isGuardable` refuses Hide and Thorns. Rulings written into `RULES.md` §2 and §3: Thorns' share is of the amount after Curse and before Block, a killing hit isn't dealt back, Thorns that down you stop the spell (no win at 0 HP), only your spells are dealt back; a Hidden enemy can't be a Scapegoat (and one that Hides sends the actions back to you), Confuse and Smear never pick it; Drag's dice are drawn before the roll, Reroll leaves the Drag for the next roll; Scramble draws distinct clean drops (Secondary and Tertiary too) into the run's unlocked base paints; Chill changes none of them; a Confused Drag or Scramble fizzles with no damage; Scrape absorbs a Drag or Scramble. The bot weighs each intent's harm (so it Silences, Slows, or Scares them), wastes no Confuse on a Hide or Thorns, and never casts into Thorns that would down it; `intents18.test.ts`.
  - Also (from 18.2 Stage 4's "Left as is"): a spell's adjacent Burns land as one application (`mergeBurns`, `Effect.burn.stacks`), so Pyroclasm logs and floats once per enemy, `log.enemyBurningStacks` ("set on fire (2 Burn)") in all five catalogs, font subset regenerated. Inferno+, Wildfire+, and a doubled Burn get the same single line. Cinder's Bounty, Amped/Hum, Scared enemies, and the Burn totals are unchanged.
  - Stopgaps for Stage 3: the four intents, their statuses, and the events `thorned`, `scrambled`, `fizzled`, and `statusEnded` for Dragged have no strings (`format.ts` shows the key via `tId`: `intent.*`, `tip.intent.*`, `log.*`); the intents share a ❔ intent icon (`INTENT_ICON`); Hidden, Thorns, and Dragged borrow Scare's, Spikes', and Curse's reactions (`fx.ts`) and have no floats, badges, overlays, or own sounds (Thorns' beat borrows the parry, Scramble's the mix, a fizzle the resist); Dragged isn't shown on you and Hidden/Thorns aren't marked on the enemy (`timeline.ts` tracks the flags only); the roll animation doesn't know `rolled.dragged` (its `faces` are the rolled dice only, so a Dragged roll may animate the wrong dice); spell cards say nothing about Thorns coming back.
- [x] **2. Roster:** two new regulars, an elite, and a boss for each of Floors 6–10 (the issue's elites and bosses), their intent cycles, and the real Floor 6–10 encounter tables (`enemies.ts`, `encounters.ts`); tests. Code review: yes. Balance: ask (quick).
  - Done: 20 Arena 2 enemies in `ENEMIES` (each Floor leans on some intents): Floor 6 `dustScarab` (Hide), `sandWisp` (Scramble), `sandstormDjinn`, `pharaohOfSands` (Hide, Scramble, heals its weakest); Floor 7 `magmaCrab` (Thorns behind Block), `emberMite` (Burn, Hide), `moltenSentinel`, `ignisCrucibleKing` (two Burns, Thorns); Floor 8 `hourglassMite` (Drag), `aetherJelly` (Poison, Hide), `chronoWeaver`, `aetherArchon` (Drag, Hide, heals everyone); Floor 9 `brassAutomaton` (Thorns), `coinMimic` (Hide, then a big hit), `gildedBastion`, `ironSovereign` (Arena 2's tankiest: Block 16, Thorns, Drag); Floor 10 `quicksilverOoze` (Scramble, Poison), `prismShade` (Hide, Drag), `grandAlchemist`, `chromaLeviathan` (all four, 200 HP). Every Arena 2 elite and boss Stains, never first; Scramble stays at 2 drops. `FLOOR_6`–`FLOOR_10` in `encounters.ts` (Floor 5's placeholder gone): fight 3 keeps to an Arena 1 elite, fights 5 and 10 put an earlier elite at the head, the Floor's own elite from fight 8, each boss only at its own fight 15. `RULES.md` §3–§4 name the roster. Tests: `encounters.test.ts` (rosters for all 10 Floors, bosses, new intents only in Arena 2, the bot plays each Floor, its elite and regulars, and its boss fight without a refused action, meeting their new intents), `floors.test.ts` (Arena 2's boss), `timeline.test.ts` (its random casts skip ones the engine refuses, e.g. at a Hidden enemy). Numbers are starting values for Stage 4. Balance: you skipped the quick sim.
  - Stopgaps for Stage 3: the 20 enemies borrow Arena 1 sprites (`ARENA_2_STAND_INS` in `sprites.ts`; `EnemyId` leaves them out, so Stage 3 moves each one into `ENEMY_SPRITES` and deletes the map); they have no `enemy.*.name` strings, so the Floor picker's boss line, fight labels, logs, and the run-end screen show the raw id (`enemyName`'s fallback), and `catalogs.test.ts` checks only Arena 1's enemies (`NAMED_ENEMIES`, back to every `ENEMIES` id once named).
- [x] **3. Look and text:** enemy sprites (`sprites.ts`), intent icons for the four intents, log lines, tooltips, sounds, strings in all five catalogs, font subset; checked in the browser. Code review: yes. Balance: none.
  - Done: 22×22 sprites with blink frames for the 20 Arena 2 enemies in `ENEMY_SPRITES` (`ARENA_2_STAND_INS` deleted, `EnemyId` is every `ENEMIES` id); intent icons ⛓ Drag, 👻 Hide, 🔀 Scramble, 🌵 Thorns with their colors (`INTENT_ICON`, `.intent-*`); every `tId` stopgap in `format.ts` replaced: intent names and tips, log lines for Hidden/Thorns/Dragged, `rolled` (N dice held back), `thorned`, `scrambled` (each change named, or none), `fizzled`; Hide and Thorns name themselves like Block; badges (`-hidden`, `-thorns`, `-dragged`), floats, auras, Hidden's veil (`.fighter-hidden`), Thorns on the Spikes layer, and a new `weight` overlay for Dragged on you (`PlayerConditions.dragged`, `timeline.ts`); the dice rack, phone tray, and roll animation place the dice that rolled in their own slots and mark the held-back ones (`rollSlots`, `.tray-die-dragged`); spell cards warn when Thorns would deal damage back (`thornsCheck`); own sounds (drag, hide, scramble, thorns, prick, fizzle); 20 enemy names and the new strings in all five catalogs, `catalogs.test.ts` checks every `ENEMIES` id (`NAMED_ENEMIES` gone), font subset regenerated. Checked at 1280×768, 375×812, and with the pseudo-locale.
- [x] **4. Balance:** the Floor sweep in `balance.sim.test.ts` goes to Floor 10, with an Arena 2 band (set here); tune `enemies.ts`, `floors.ts`, and the spell numbers. Code review: yes. Balance: full, asked first.
  - Done: the Arena 2 band (`balance.sim.test.ts`, `src/engine/CLAUDE.md`). Since Issue #47 the bot barely wins Floor 5 (Apprentice 0%, about 0.1% averaged over the characters with vault dice), so Arena 2 is held to **fights won per run** instead of a win rate: the Apprentice sweep (Floors 1–10) keeps the win-rate rules and adds Floor 6–10 depth at most 0.3 above the Floor below, Floor 6 at most 1.5 below Floor 5; a new every-character check (vault dice, Floors 6–10) wants the average depth (Support and Plaguemancer out) at most 0.25 above the Floor below, Floor 10 at least 1 below Floor 6, and no fight taking more than 50% of a character's runs. The baseline failed hard: no character won a Floor 6 or 10 run, and Floor 10 ended most runs at fight 3. Tuning:
    - `floors.ts`: Arena 2 scaling climbs gently (HP ×1.19/1.21/1.23/1.25/1.28, power ×1.16/1.17/1.18/1.19/1.21); Stain count 3 on Floors 8–9 (4 made fight 3's Ink Blob a wall), 4 kept on Floor 10. Essence unchanged.
    - `encounters.ts`: fight 3 is Ink Blob or Glaze Golem and fight 5 the Rust Golem with one minion (a Drip, or the Floor's lighter regular instead of Magma Crab / Brass Automaton / Prism Shade), as on Floor 5: Arena 1's heavier elites there were the walls.
    - `enemies.ts`: Dust Scarab 18 HP, Sand Wisp's second hit 4, Sandstorm Djinn 36 HP and a 9 hit, Hourglass Mite 14 HP, Aether Jelly 16 HP, Brass Automaton 22 HP / Block 6 / an 8 hit, Coin Mimic 16 HP and an 8 bite, Quicksilver Ooze 2 Poison. Bosses and the other elites unchanged.
    - Spell numbers unchanged: the bot can't win Arena 2, so it gives no read on the Tertiary spells. Lowering Thorns' share to 35% barely moved anything, so it stays at 50%.
  - Full sim (200 seeds): all 23 checks pass. Floor 1 is unchanged (Apprentice 9.5/11.0, Pyro 18.5/18.5, Healer 22.0/30.0, Support 87.5/90.5). Floors (Apprentice) win F1–F5 9.5, 9.5, 4.0, 0, 0 (vault 11.0, 8.5, 7.0, 1.0, 0), 0 on Floors 6–10; fights won per run F5–F10 7.80, 7.09, 6.79, 5.80, 5.55, 5.60 (vault 7.74, 7.36, 6.51, 5.88, 5.63, 5.55). Arena 2, every character with vault dice (average without Support and Plaguemancer): 6.83, 6.06, 5.60, 5.31, 4.94 fights won; worst single fight 47% (Warrior, Floor 8's fight 5). No bot wins in Arena 2 (Support reaches fight 15 sometimes); players win far more than the bot. Pets average: Cinder +24.8, Prism Beetle +26.4, all in band.
  - Tooling: Vitest 5 hides a passing test's console, so the reports need `npm run test:balance -- --silent=false` (noted in `src/engine/CLAUDE.md`).

**18.4 Wrap-up** (`milestone-18`)
- [x] The Steam screenshot saves replayed or rerecorded for v13 (`scripts/store-screenshots.mjs`, `trailer-plan.md`), `npm run store:screenshots`; `docs/steam/store-page.md` kept true (spells 27 → 40, Floors 5 → 10, paints and mixes, enemies); `CLAUDE.md` and `src/engine/CLAUDE.md` for 10 Floors; whole-branch code review; the PR `milestone-18` → `main` (`[major]`).
  - Done: the four Steam saves replay on v13 to exactly the state they reach on `main` (compared field by field), so they were only moved to `version: 13` with `unlockedTertiaries: []`; the script and `trailer-plan.md` load `spill.run.v13`, and all six screenshots were retaken (New run shows the ten-Floor picker). `store-page.md` in all five languages: 10 Floors in two Arenas, 14 mixes (five two-step Tertiary ones), 40 spells, 48 enemies, Slow, Flame-forged medals, and what Arena 2's enemies do (its new lines are drafts for your review); the trailer's card says 10 Floors. `CLAUDE.md` and `src/engine/CLAUDE.md` describe the 10-Floor tower. Whole-branch code review (medium, against `main`): no findings. `npm test` (1479) and `npm run typecheck` pass.

## Out of Scope (for now)
Revisit when a milestone needs one of these: move it into a milestone above to bring it into scope.
- Accounts, leaderboards, or backend services of our own (Steam's own services in Milestone 15 are in scope).
- Ads, IAP, or complex economy systems.
- Multiplayer or heavy custom shaders.
- Mobile app builds (Capacitor, `src/mobile/`).
- Right-to-left languages (Hebrew, Arabic): they mirror every layout. Decided in Milestone 13.
