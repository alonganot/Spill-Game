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
**Milestone 12: Sound & Music.** The audio system, every sound effect, the volume settings, and the music player are in; what's left is picking the licensed music tracks.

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
- [ ] **String catalog:** move every player-facing string out of `src/ui/` and `src/data/` (spell, enemy, character, die, and Floor names and descriptions; tooltips; the tutorial guide; the battle log; reward and shop text) into per-language catalogs, keyed by id. English stays the source language. Strings with numbers take them as parameters, so balance changes still flow through (as `TUTORIAL_NUMBERS` does today).
- [ ] **Engine stays text-free:** `src/engine/` emits ids and numbers only; `src/ui/` turns them into text.
- [ ] **Language picker** in Settings, saved with the other settings; defaults to the system language when it's supported.
- [ ] **Font coverage:** the bundled pixel font (Pixelify Sans) and its digits fallback must cover each chosen language; add a fallback font per script where they don't.
- [ ] **Layout check:** longer translations (German runs ~30% longer) must fit buttons, spell cards, and tooltips at both breakpoints.
- [ ] **A test** that every catalog has every key and the same parameters as English.
- [ ] **First translation(s).**
- Open questions: which languages, and who translates (you, machine translation plus review, or paid translators)? Is any of them right-to-left (Hebrew, Arabic)? That mirrors whole layouts and is much more work, so decide it here rather than later.

### Milestone 14: Repaint Rework
- [ ] **Design first:** write the new Repaint rules in `RULES.md` before any code, and agree on them.
- [ ] Engine, data, Reward and Shop screens, and the tutorial (its scripted shop tour mentions repainting).
- [ ] Balance pass for every character on Floor 1, and Floors 1–5 for the Apprentice.
- [ ] Save format: if run state changes, `SAVE_KEY` moves to the next version (a **major** release).
- Open questions: what's wrong with Repaint today, and what should it feel like instead? (Today: Reward free repaint and a Shop repaint, any face of any owned die, to an unlocked base color, with the Shop price rising after each purchase.)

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
