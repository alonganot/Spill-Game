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
**Milestone 14: Repaint Rework.** Built and balanced; left: your review of its translated strings. Still open from earlier milestones: your read-through of Milestone 13's translations, and picking Milestone 12's licensed music tracks.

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
- [ ] **Music tracks:** pick licensed loops (each approved before download), ≤ ~6 MB total, list them in `CREDITS.md`.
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
- [ ] **Store page early:** set up the Steamworks app and a "Coming soon" page well before launch, so it collects wishlists while Milestones 16–18 are built. Your own steps: the Steamworks partner account, tax and bank details, and the app fee.
- [ ] **Store assets:** capsule images, screenshots, a trailer, and the description, in each supported language.
- [ ] **Steam build:** a build flavor without `electron-updater` (Steam updates the game itself) and without the GitHub update notice; the GitHub-released installer keeps working as today.
- [ ] **Steamworks integration** in `electron/` (e.g. `steamworks.js`), exposed through the `window.spillDesktop` bridge (`src/desktop/`): ready for Milestone 16's achievements; the game still runs without Steam (browser, GitHub build).
- [ ] **Upload pipeline:** SteamPipe uploads (`steamcmd`) from the release workflow, or by hand at first.
- [ ] Steam Deck check: controller and resolution (optional).
- Open questions: launch price; keep releasing free on GitHub after the Steam launch or not; Steam Cloud for the meta save (it needs no backend of our own).

### Milestone 16: Achievements
Before Pets, because pets are unlocked from achievements.
- [ ] **Achievement definitions** in `src/data/` (id, name and description keys, condition, hidden or not), checked by pure engine functions from run and meta events, so they're unit-tested.
- [ ] **Progress in the meta save** (`metaSave.ts`), next to Essence, unlocks, and medals. Like Floor clears, decide whether seeded runs count.
- [ ] **Achievements screen** (from the main menu, in the Arcane crystal style), and an unlock toast in-game.
- [ ] **Steam achievements:** each one mirrored to a Steam achievement one-to-one (stable ids), through the Steamworks integration from Milestone 15; outside Steam they still work in-game.
- Open questions: how many for the first set, and which ones unlock pets?

### Milestone 17: Pets
A new concept, so it starts with rules.
- [ ] **Rules first** (`RULES.md`): what a pet is, when it acts in the turn order (§3), what it can do (attack, Block, statuses, color help), whether enemies can hit it, how many you bring (one per run?), and whether it levels up within a run.
- [ ] **Unlocks** from achievements (Milestone 16); choose the pet on the New run screen next to the character and Floor.
- [ ] **Engine and data** (`src/engine/`, `src/data/pets.ts`), with unit tests; pet beats in the combat playback.
- [ ] **Sprites** (22×22 like the heroes, `DESIGN.md`), and sounds for their actions.
- [ ] **Balance:** the simulation runs each character with and without each pet; no pet should be a must-pick.
- [ ] Save format change (run state holds the pet): a **major** release.
- Open questions: the first pets and what each one does.

### Milestone 18: More Content
Large, so split it into sub-milestones (18.1, 18.2, …) as each piece is designed. Late in the order so new spells and enemies can account for pets, and so their text and sounds land in systems that already exist.
- [ ] **New colors:** each one touches the mixing recipes, dice, the palette and pool UI, spell sockets, `COLOR_HEX`, Floor paint unlocks, and the tutorial's color explanations, so plan them first; they shape which spells can exist.
- [ ] **New spells** (and their `+` forms) for the new and existing colors.
- [ ] **New enemies,** with sprites and intents, and new elites and bosses.
- [ ] **New Floors** beyond Floor 5, with their enemies, unlocks, and medals (`FloorMedals.tsx` has five today).
- [ ] Balance passes as each piece lands, and an updated balance band in `balance.sim.test.ts`.
- Open questions: how many new Floors, and what each new color is about.

## Out of Scope (for now)
Revisit when a milestone needs one of these: move it into a milestone above to bring it into scope.
- Accounts, leaderboards, or backend services of our own (Steam's own services in Milestone 15 are in scope).
- Ads, IAP, or complex economy systems.
- Multiplayer or heavy custom shaders.
- Mobile app builds (Capacitor, `src/mobile/`).
- Right-to-left languages (Hebrew, Arabic): they mirror every layout. Decided in Milestone 13.
