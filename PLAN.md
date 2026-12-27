# PLAN.md — Spill Development Roadmap (Phase 4)

## Where We Are
**Phases 1 to 3 are done** and merged. Their plans, with balance results and save-format decisions, are archived:
- [`PLAN-v1.md`](docs/history/PLAN-v1.md): Phase 1, Milestones 0–11 (V1).
- [`PLAN-phase2.md`](docs/history/PLAN-phase2.md): Phase 2, Milestones 12–18.
- [`PLAN-phase3.md`](docs/history/PLAN-phase3.md): Phase 3, Milestones 19–29.

What ships today: a 27-step run on a branching map (3 Acts of 9, with 14 Mystery Events and 12 Brushes) on one of 10 Floors in two Arenas, Endless Mode, a Daily Challenge, 9 characters, 10 pets, 44 spells with `+` forms, Paint Mastery, Rainbow paint, 55 achievements, the Journal, 57 skins and 4 dice finishes bought with Chroma, a damage preview on HP bars, sound and music, 5 languages, and Windows builds for GitHub and Steam. The run save is `spill.run.v17` and the meta save is `spill.meta.v1`.

## Current Focus
**Milestone 30** (Rainbow paint, [issue 19](https://github.com/alonganot/Spill-Game/issues/19)) is done and merged. **Milestone 31** (the iPhone and iPad app) is under way: Stages 1a to 4b are coded except 1b, with iPhone checks waiting for it, and Stages 5 to 7 are outlines. **Milestone 32** (the Spillmaster as a playable character) is next, also an outline. Settle each "To decide" list before the stage it names.

## How to Read This Plan
- Build the milestones in order. Each stage can be done alone in a fresh session: tick its box, commit on the milestone's branch, then stop and hand over a prompt for the next stage (`CLAUDE.md`, "Working with Claude").
- **Branches:** one branch per milestone off `main` (`milestone-30`, …) and one PR into `main` at its end.
- **Every stage with code ends with** `npm test` and `npm run typecheck` passing. A stage with new text adds it to all five catalogs (translations are drafts for your review) and reruns `npm run font:subset`. A stage with new UI is checked at 1280×768, 375×812, and with the pseudo-locale.
- **Balance check** gives the agreed or suggested scale. Claude asks before running one that wasn't agreed.

## Milestones

### Milestone 30: Rainbow Paint
Branch `milestone-30` off `main` ([issue 19](https://github.com/alonganot/Spill-Game/issues/19)); one PR to `main` at the end, a **major** release (`[major]`). **Rainbow** (`rainbow`) is a rare paint that stands in for any base color when you mix or pay for a spell. Once Floor 10 is cleared, it comes from a 2.5% roll on every repaint, or from a rare Mystery Event with the **Spillmaster**, who becomes a playable character later (issue 20, not part of this milestone). The new rolls change a run's draws, so `SAVE_KEY` moves to `spill.run.v17` once, in Stage 2, and v16 runs are dropped; the meta save isn't touched. Where this section and the issue differ, this section wins.

**Decided (2026-12-26):**
- **Mastery:** an unmixed Rainbow drop counts for nothing. A drop mixed from it is ordinary paint, so a leftover Purple counts as usual.
- **Repaints:** the 2.5% roll (5% until a real run found five Rainbows by step 21) applies to the Reward's paint tube, the Spotlight, each of a Draft's 3 paints (at most one Rainbow among them), and a Rest's Polish.
- **Rainbow unlocks with the first clear of Floor 10** (decided during Stage 2). Runs started after that, on any Floor, can find it; until then nothing rolls for it. Dailies and typed seeds never have it.
- **The Spillmaster** comes at most once a run. Until then, each Event node rolls 5% for him.
- **The three events that paint a Secondary color keep doing so.** 22.3 called that a stand-in until Rainbow landed; the issue now limits Rainbow to repaints and the new event.
- **Mixes:** Rainbow stands in for the base paint of a Tertiary mix too (Orange + Rainbow is Yellow). Two Rainbows never mix, and Rainbow + Gold makes nothing, since Gold has no mix with a base color. When several colors fit, the player picks one.
- **It opens nothing new:** only mixes and spells already in the run.
- **It isn't the color it replaces:** it doesn't feed Hum or break an Abstinence. A mix with it still breaks Primary Purist.
- **Otherwise it's a clean drop:** worth 1 gold when left over, and Scramble, Reroll, and Scrape can take it. Only Stain can't touch it.
- **The tutorial never rolls it,** and draws exactly as today.
- **Achievement:** id `rainbow_touch` (the Steam API name, so it never changes), "Prismatic Touch", category Dice. Achievements go from 54 to 55, Completion from 177 to 178.

**Carried over from Phase 3** (what earlier milestones mean for Rainbow):
- **Adding a paint** (Milestone 23, Jade) touches: `types.ts`, `colors.ts`, `COLOR_HEX` (`fx.ts`), the drop and die sheets (`PaintDrop.tsx`, `PixelDie.tsx`), `SPELL_SFX`, the token in `global.css`, `.chip-` / `.dot-` / `.slot-` classes, `DESIGN.md` §2, the catalogs and glossary, the Journal's paints, and the store page's counts. The draws it moved broke the paint tube, Hum, and Quill replay tests.
- **Repaint weights:** the Secondary tier is only 5 of 95, because a Secondary face is two paints in one roll and pushed the White/Black characters out of their bands. Watch Rainbow for the same.
- **Event figures** (Milestone 25): `EVENT_CAST` gives each event its figure and a `glad` or `sour` mood per outcome; an event needs `title`, `scene`, `choice.*`, `result.*`, and `bye` texts, and its figure an `eventFigure.<id>` name. The user approved the sprite sheet before the screen was built.
- **Paint Mastery** (Milestone 27): the pool, the Victory popup, and the run all read `countedDrops`, so skipping Rainbow there covers all three. Its tables hold the 21 clean colors.
- **Damage preview** (Milestone 28): `preview.ts` pays with a spell's exact cost, so it needs no Rainbow handling.
- **Achievement icons** (Milestone 29): no two may look alike once greyed (`src/data/achievements.test.ts` checks).
- **Balance to compare with** (Milestone 27, Floor 1, 200 seeds, plain / vault dice): Apprentice 36 / 44%, Warrior 34.5 / 37.5%, Tank 36 / 34%, Venom 34 / 38.5%, Pyro 40 / 43%, Demon 21.5 / 17%, Healer 52 / 47.5% (cap 55%); Support 92 / 90.5% and Plaguemancer 65.5 / 68% (no cap). The bands are in `src/engine/CLAUDE.md`.

- [x] **Stage 0 — Archive the old plan.** Phase 3's plan moved to `docs/history/PLAN-phase3.md`, and this file started. Docs only. Done 2026-12-26.
- [x] **Stage 1 — Rules and combat (headless).** Done 2026-12-26.
  - **Goal:** Rainbow works in a fight; nothing gives it to players yet.
  - **What:**
    - **Types:** `WildColor = 'rainbow'` in `Color` but not in `CleanColor`, so the compiler finds each place to handle.
    - **Paying:** a new `payment(pool, cost)` returns the drops really used: exact ones first, then Rainbow for missing base colors. `canAfford`, `spendColors`, and Hum's meter use it.
    - **Mixing:** the `mix` action gets an optional `output`, needed only when several fit (Rainbow + Red: Purple, Orange, Pink, or Crimson); without it, a `choose_output` error. A mix takes the **exact** drops named: through `spendColors`, two Rainbows would pass as Rainbow + Blue.
    - **`findMixPlan`:** steps name the real drops (`['rainbow', 'blue']` → Purple), so `chipsForPlan` works unchanged. It tries both the exact and the Rainbow version of each mix: with Red, Blue, and 2 Rainbows, two Purples are possible only if Red and Blue aren't mixed together. Among equally short plans it picks the one using the fewest Rainbows.
    - **Stain:** `stainDice` and the events' `dirty` effect skip Rainbow faces. With only Dirty and Rainbow faces left, a Stain fizzles.
    - **Mastery:** `countedDrops` skips Rainbow.
    - Only the UI and text entries the types require, as drafts.
  - **Files:** `RULES.md` §1–4 first; `src/engine/types.ts`, `pool.ts`, `mixing.ts`, `battle.ts`, `events.ts`, `mastery.ts`; `src/data/colors.ts`; `src/ui/fx.ts`, `PaintDrop.tsx`, `PixelDie.tsx`; `src/audio/sfxFor.ts`; `src/i18n/`; new `src/engine/rainbow.test.ts`.
  - **Done when:** tests cover each rule above, both traps, and two-step plans, and results without Rainbow are unchanged.
  - **Code review:** yes. **Balance check:** none (Stage 2 covers it).
  - **How it was built:**
    - `pool.ts` has `payment` (the drops really spent) and `takeDrops` (exactly the drops named); a mix goes through `takeDrops`, never `payment`. `mixOptions` (`mixing.ts`) lists the colors two drops can make: Stage 3's flask reads it.
    - `findMixPlan` counts the Rainbows its final payment uses too, and searches only the mixes the cost needs. That gives the same plans as before without Rainbow (checked against the old code on random pools), and keeps the search about as fast as it was.
    - `isStainable` (`battle.ts`) is the one test for a Stain and an event's Dirty faces; `canMaster` (`mastery.ts`) the one for Mastery.
    - **Left for Stage 2:** the bot's mixes don't send `output` yet, and its `humFeedWorth` reads the spell's cost, not `payment`.
    - **Left for Stage 3:** the bowl (`bowlResult`), `carryStaging`, and the Enter shortcut don't know Rainbow yet, and its drop is a plain lilac (`--rainbow`, a draft).
- [x] **Stage 2 — Getting Rainbow, achievement, save, and bot (headless).** Done 2026-12-26.
  - **Goal:** whole runs can find and use Rainbow.
  - **What:**
    - **Repaint:** `drawPaints` first rolls `RAINBOW_REPAINT_CHANCE` (0.05, through `RunConfig`), then falls back to `PAINT_TIERS`. A chance of 0 draws nothing (the tutorial, and the events' Secondary paint). A new `mythic` tier with weight 0 lets `repaintDice` and the rarity badge accept Rainbow.
    - **Event:** a `spillmaster` event outside the normal `EVENTS` pool, with `RAINBOW_EVENT_CHANCE` (0.05). Choices: a free Rainbow face, or Leave. No roll once he's been met, or if every face is Rainbow.
    - **Achievement:** earned when a paint tube, Spotlight, Draft, Polish, or event paints a face Rainbow.
    - **Save:** v17, with `output` checked on load. A v16 save is kept in `src/ui/testdata/` for the dropped-save test, and the Steam saves test is skipped until Stage 4.
    - **Bot:** sends `output`, and values a Rainbow face as whichever base paint its spells lack; otherwise it would never paint one, and the sim would show nothing.
  - **Files:** `src/engine/paint.ts`, `events.ts`, `run.ts`, `achievements.ts`, `testBot.ts`; `src/data/colors.ts`, `events.ts`, `map.ts`, `run.ts`, `tutorial.ts`, `achievements.ts`; `src/ui/runSave.ts`, `src/desktop/saves.ts`, `scripts/store-screenshots.mjs`, and the docs that name the key; tests.
  - **Done when:** tests cover the odds, the once-a-run rule, each way to earn the achievement, and exact replays; and bot runs finish on Floors 1, 5, and 10, in Endless, and in a daily.
  - **Code review:** yes. **Balance check:** quick (50 seeds, agreed). A band that breaks goes to the user before any tuning.
  - **How it was built:**
    - `drawPaints` rolls Rainbow before the tier; the `mythic` tier has weight 0, so it only names Rainbow for `paintTier` and `repaintDice`. The Spillmaster is `config.map.rareEvent`, outside `events`: look an event up with `eventDefinition`.
    - **The unlock:** `FLOORS[10].unlocks` is `['rainbow']`, so the Floor picker, the first-clear banner, and the Journal follow from it. `RunSetup.rainbowUnlocked` is saved with the run; while it's false, `runConfigFor` sets the repaint chance to 0 and `rareEvent` to null.
    - **Bot:** `diceWorth` counts each Rainbow face as the base color its spells need most; `humFeedWorth` counts only real drops.
    - **Pulled forward from Stage 3, at the user's request:** Rainbow in the Journal (7th base paint, opened by Floor 10, with a tooltip of its own) and its look: six flowing bands on the drop and die face (`.rainbow-paint`, `RAINBOW_BANDS`), still on the run card and under reduced motion.
    - **Stand-ins for Stage 4:** the Spillmaster borrows the Old Master's figure, his texts are drafts, and the achievement icon was drawn before the bands. The Steam saves need `version: 17` and `rainbowUnlocked`.
  - **Balance (2026-12-26):**
    - **Rainbow locked, as it ships until Floor 10 is cleared:** unchanged. 216 bot runs (9 characters, Floors 1, 4, and 10, 8 seeds each, no vault dice or pet) ended in exactly the state they reach on the code from before Rainbow, so Milestone 27's numbers still stand and no 200-seed rerun was needed. The sim now plays every Floor with Rainbow locked, as a player reaching it would.
    - **Rainbow unlocked from the start** (50 seeds, stopped partway when the unlock moved to Floor 10): two bands broke. Fresh Bristles gave +43.7 points (cap 37), and the Apprentice with vault dice got 0.78 steps further on Floor 10 than on Floor 9 (cap 0.7). Floor 1, Arena 2, pets, and Daily modifiers passed. The Mastery stats were 11 of 21 in with no break, and Endless hadn't reported. Nothing was tuned: only players who have cleared the whole tower get these runs.
- [x] **Stage 3 — Rainbow in a fight (UI).** Done 2026-12-26.
  - **Goal:** Rainbow reads at a glance and is easy to use.
  - **What:**
    - **Look:** the drop and die face are done (Stage 2). Left: the chips' splashes and other effects that still use the flat `--rainbow`, a finish contrast test that reads the bands, and a look at it beside the Chroma glow on `+` spells.
    - **Choosing a mix:** when several colors fit, the flask becomes a 2×2 grid of result drops. Tap one to keep it, or drag it onto a spell; tapping an empty slot picks the matching color. ⚗ and Enter already know theirs.
    - **Spell slots:** a base slot takes a Rainbow drop, and tapping an empty one uses Rainbow only when nothing else fits. `carryStaging` follows `payment`, so other staged drops stay put.
    - Tooltips and the Mythic badge (the Journal's paint collection is done).
  - **Files:** `src/ui/workbench.tsx`, `staging.ts`, `BattleScreen.tsx`, `Spellbook.tsx`, `PaintDrop.tsx`, `PixelDie.tsx`, `fx.ts`, `RarityBadge.tsx`, `PaintCollection.tsx`, `global.css`, `battle.css`; `src/i18n/`; `DESIGN.md`; tests.
  - **Done when:** every way to mix and cast works by mouse, touch, and keyboard, with Auto-cast on and off, at both sizes and in the pseudo-locale.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built:**
    - `bowlResult` returns `outputs`, from the engine's `mixOptions`: one shows the flask, several the grid (`.bowl-options`). Every mix now sends its `output`, and the grid's drag ids are negative, one per result (`bowlResultAt`).
    - `staging.ts`: exact drops take their slots first, then Rainbow any base slot left. `fillSlots` shows it in a slot the pool can't fill otherwise. `slotSource` falls back to Rainbow for a tapped base slot.
    - `carryStaging` takes the drops really spent (a cast's `payment`, or the bowl's two), which replaced `mixCost`. If a cast spends an exact drop staged on another spell, a free Rainbow takes its slot.
    - ⚗ and the keyboard's card ring the result they would take in the grid.
    - The splatter, puddle, cauldron pool, and Mythic badge show the bands. The flat `--rainbow` is left for soft glows only.
    - **Rainbow is explained** on its drop's and slot's `title`, in a ready spell's tooltip, in the repaint dialog, and in the Spellbook's legend while the pool holds one.
    - To test it by hand, `http://[::1]:5174` (the dev server) is a separate origin, so its saves don't touch yours on `localhost`.
- [x] **Stage 4 — Spillmaster, text, and wrap-up.** Done 2026-12-26.
  - **Goal:** the encounter looks finished, and the milestone ships.
  - **What:**
    - **Sprite:** a rainbow magician, 22×22, built from the heroes' shared body layers so issue 20 can reuse him: the heroes' `idle`, `cast`, and `hit`, plus the event's `blink`, `glad`, and `sour`. **The user approves a preview sheet first.**
    - **Event screen:** his `EVENT_CAST` entry and lines, with the existing `RepaintDialog`.
    - **Achievement icon,** then `npm run achievement:art`.
    - **Text:** final English, drafts in the other four languages, `docs/i18n-glossary.md`, `font:subset`.
    - **Steam:** v17 saves with their test back on, screenshots, 55 achievements and 14 events in `docs/steam/`. Then the PR, closing issue 19.
  - **Files:** `src/data/sprites/heroes.ts`, `eventFigures.ts`; `src/data/eventFigures.ts`, `achievements.ts`; `src/ui/EventScreen.tsx`; `src/i18n/`; `docs/steam/`; `DESIGN.md`; tests.
  - **Done when:** the event, the toast, and the Trophy Room look right at both sizes and in the pseudo-locale; the Steam saves replay; `npm run build` passes; and a whole tutorial plays as before.
  - **Code review:** yes (whole branch). **Balance check:** none.
  - **How it was built:**
    - `SPILLMASTER_SPRITE` (`heroes.ts`) comes from `heroSheet` like any hero, so issue 20 only has to list it in `HERO_SPRITES`. Its `blink` is the heroes' `hit`, `glad` is his cast pose laughing, and the event reads its four frames from it. The user approved the preview sheet.
    - `bandRow` moved from `PaintDrop.tsx` to `sprites/helpers.ts`, so the sprites and the UI paint the same bands. His stay still.
    - **Prismatic Touch** is now a Rainbow drop with a Rainbow die in the corner. The bands hold still on a locked icon and on the store-art page, where the capture used to catch them mid-flow.
    - The Steam saves were only relabeled (`version: 17`, `rainbowUnlocked: false`): with Rainbow locked they replay to the same moments.

### Milestone 31: iPhone and iPad App (App Store)
Branch `milestone-31` off `main`. The game also ships on the **Apple App Store**, from the same web build wrapped with Capacitor. There is **no Mac**: GitHub Actions builds, signs, and uploads the app on its macOS runners, and TestFlight installs it on the iPhone. Android comes later ([parked plan](docs/history/PLAN-android.md)), so keep `src/mobile/` free of iPhone-only assumptions where that costs nothing. The mobile game is **free** and earns from optional ads and purchases. The Windows and Steam builds stay as they are: no ads, Gems, or revives. Enemies, spells, and balance numbers are the same everywhere.

**Decided (2026-12-26), for the App Store only (no Android yet):**
- **Ads are always the player's choice** and always pay a reward. Two places offer one:
  - **On death:** watch an ad to revive with **5 HP**.
  - **For Chroma:** watch an ad for **200 Chroma**, up to 5 a day (100 until 2026-12-27).
- **Gems** are a third currency, bought **only with real money**: never earned in play, from ads, or by converting. They can be converted to Essence or Chroma, or spent on death to revive with **6 HP**.
- **Bundles** sell a mix of currencies for one price. Example: 1,000 Essence, 2,000 Chroma, and 50 Gems for US$5.

**Decided for Stages 1–3 (2026-12-26):**
- **Devices:** iPhone in portrait only, and iPad in every direction (the PC layout from 900px wide, the phone layout below).
- **Oldest iOS: 18.4** (iPhone XS/XR and newer), the first version listed as playing `.ogg` in an audio element, which is how `music.ts` plays it.
- **Saves:** on the device, in storage iOS won't clear, and in the normal device backup. No live sync.
- **Achievements:** in the game only, no Game Center.
- **Store name:** "Spill: Paint Dice Roguelite" ("Spill" alone is taken). The icon says "Spill".
- **App ID:** `com.spill.game`, as on desktop. Only registering it proves it's free; if it's refused, ask before picking another.
- **Test device:** an iPhone 12 or newer. No iPad yet: find a TestFlight tester with one before Stage 7.

**Facts to build on:**
- Capacitor 9 needs Xcode 27 and Node 24. GitHub's `xcode-27` runner is free for public repos; `-xlarge` ones are billed.
- GitHub offers "Run workflow" only for a workflow that's already on `main`, so `ios.yml` went there first in its own PR.
- The repo is public, and so are its build artifacts: an app with the licensed music goes only to Apple, never into an artifact.
- Merge `main` into `milestone-31` at the start of each stage.

**Decided for Stage 4 (2026-12-27):**
- **Revive limit:** one ad revive and one Gem revive (Stage 5) per run, even in the same fight. Endless shares the run's limit.
- **How a revive works:** the enemies still to act lose that action, your Poison and Burn are removed, and a normal new turn starts with a fresh roll. It works the same wherever you fell: to an enemy, to your own Poison or Burn, or to Thorns during your turn.
- **Where:** Campaign runs and their Endless. Not the Daily Challenge, typed seeds, or the tutorial.
- **A revived run earns everything:** Essence, Floor clears, medals, Endless bests, and achievements.
- **Chroma ads:** 200 Chroma each, 5 a day, resetting at local midnight. Revive ads don't count toward the 5. That's up to 1,000 a day (a 123-Essence win pays 1,230), and the cheapest skin (1,500) is 8 ads.
- **Ad network:** Google AdMob, through `@capacitor-community/admob`.
- **Personalized ads,** so Apple's tracking prompt shows before the first ad. A player who refuses still gets ads, just not personalized, and the same rewards.

**To decide before Stage 5 (Gems and bundles):**
- **Prices:** the Gem packs, the bundles, and the Gem cost of a revive.
- **Conversion rates:** Essence already converts to Chroma at 1 → 10, so a Gem should give at least 10 times as much Chroma as Essence, or going through Essence is always better.
- **Bought progress:** Essence unlocks characters, vault dice, and pets, so Gems sell progress, not only looks. At the example bundle's rate, the Spillmaster's 20,000 Essence is about US$100: accept that, or keep him to earned Essence only.
- **Lifetime Essence:** suggested that bought Essence doesn't count toward it, so Essence Millionaire is still earned.
- **Keeping Gems safe:** Apple doesn't restore spent-type purchases, so Gems saved only on the phone are lost with it. Choose between iCloud, a purchase service, or our own server (out of scope today). The same choice decides how purchases are checked against cheating.

**Stages:**
- [x] **Stage 1a — The iOS project and an unsigned build.** Done 2026-12-26.
  - **Goal:** GitHub builds the app and shows it running in an iPhone and an iPad simulator.
  - **What:** Capacitor and the iOS project (18.4, orientations, name, dark launch screen), the 1024px icon, and `ios.yml` with a simulator job that uploads two screenshots.
  - **Files:** `package.json`, `capacitor.config.json`, `ios/`, `scripts/make-icon.mjs`, `.github/workflows/ios.yml`, `.github/CLAUDE.md`, `CLAUDE.md`.
  - **Done when:** both screenshots show the main menu, and `npm run dist:win` has no Capacitor files in the installer.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built:**
    - The first run passed on Xcode 27, and both simulators open to the main menu. A run takes about 17 minutes, most of it starting the simulators.
    - iOS 18 needs Swift tools 6.0, and Capacitor writes 5.9 unless `capacitor.config.json` says otherwise.
    - **Left for Stage 1b:** the `testflight` choice in `ios.yml`.
    - **Left for Stage 3:** on iPad, the system's window-resize handle touches the main menu's credit in the bottom-right corner.
- [ ] **Stage 1b — Signing and TestFlight.**
  - **Goal:** one click on GitHub puts the game on your iPhone, with no Mac.
  - **What:**
    - `docs/mobile/setup.md`, a click-by-click guide for Windows: the App ID, the app in App Store Connect, the distribution certificate with OpenSSL (export the `.p12` with `-legacy` so macOS can read it), the App Store provisioning profile, and an API key.
    - **Manual signing** with an *App Manager* API key. Automatic cloud signing appears to need an *Admin* key, too much power to keep in CI.
    - The secrets live in a GitHub environment, `app-store`, limited to `main` and `milestone-31` and needing your approval for each run. You enter every secret yourself. The workflow never runs for pull requests.
    - A `testflight` choice in `ios.yml`: build the web game with `VITE_ERROR_LOG=1` (Stage 2's error log), fetch the music as `release.yml` does (fail if a track is missing), sign in a temporary keychain, upload, and delete the keychain and keys even after a failure. The version comes from the last `v*` tag, and the build number is `<run number>.<attempt>`.
  - **Files:** `.github/workflows/ios.yml`, `.github/CLAUDE.md`, `docs/mobile/setup.md`, `ios/`.
  - **Needs first:** the Apple Developer account (paid, still processing on 2026-12-26).
  - **Done when:** a TestFlight build opens to the main menu on your iPhone, no artifact or log holds the app or a secret, and `release.yml` is unchanged.
  - **Code review:** yes. **Balance check:** none.
- [ ] **Stage 2 — The game works on iPhone.**
  - **Goal:** a whole run plays offline, and nothing is lost.
  - **What:**
    - **Bridge:** `src/mobile/platform.ts` says whether this is the app. Everything in `src/mobile/` does nothing in a browser or on Windows, and avoids iPhone-only names.
    - **Saves:** `src/mobile/saves.ts` copies the meta save, run, and settings to Capacitor Preferences, reusing `MirroredSave` and `parseMirroredSave` (`src/desktop/saves.ts`). `localStorage` stays the working copy, with a marker key that shows whether iOS cleared it. On launch, before anything reads a save: marker missing, restore every slot from the native copy; marker present, `localStorage` wins and the native copy is refreshed. Writes are queued in order, and a failed read never overwrites the native copy.
    - **Sound:** `installAudioLifecycle` holds audio while `document.hasFocus()` is false, which may be wrong in an iOS web view: use Capacitor's app state events there. Check calls, the mute switch, and that all six tracks play and loop. If `.ogg` fails, convert the tracks to `.m4a` in the workflow.
    - **Run card:** its Save uses a download link, which an iOS web view doesn't handle. Open the share sheet instead (`navigator.share`), and add the photo permission text that "Save Image" needs.
    - **Haptics:** light on a cast, stronger on a heavy hit (`isHeavyHit`), with an on/off setting shown only in the app.
    - **Error log:** the last 50 errors with a Copy button in Settings, in TestFlight builds only (Safari's debugger needs a Mac).
    - **Privacy manifest** (`PrivacyInfo.xcprivacy`), declaring the saves' use of UserDefaults.
  - **Files:** `src/mobile/` (with a `CLAUDE.md`), `src/main.tsx`, `src/audio/audioEngine.ts`, `src/ui/runSave.ts`, `metaSave.ts`, `settings.ts`, `shareImage.ts`, `SettingsScreen.tsx`, `src/i18n/`, `ios/`; tests.
  - **Done when:** tests cover restoring, write order, a failed read, and doing nothing outside the app; and on a real iPhone in airplane mode a full run plays with sound, and a run and the meta save survive a force-quit and a TestFlight update.
  - **Code review:** yes. **Balance check:** none. `SAVE_KEY` doesn't change.
  - **Progress:**
    - [x] The code and its tests (2026-12-26).
    - [ ] On a real iPhone, once Stage 1b puts a build on it:
      - [ ] A full run in airplane mode, with sound.
      - [ ] A run and the meta save survive a force-quit and a TestFlight update.
      - [ ] All six music tracks play and loop (`.ogg`). A track that can't play leaves a line in the error log. If they fail, convert them to `.m4a` in the workflow.
      - [ ] Sound comes back after a call and after leaving the app, and the silent switch mutes it.
      - [ ] Share image: send it, Save Image (asks for Photos), and close the sheet. Copy image too.
      - [ ] Vibration on casts and heavy hits, and off in Settings.
      - [ ] Settings → Error log copies.
  - **How it was built:**
    - The game's sound is "ambient", so the silent switch mutes it and it plays along with the player's own music.
    - The error log is a build switch, not a TestFlight check: the web page can't tell the two apart without native code.
    - A save whose copy can't be read (after 3 tries) isn't copied that session, so the next launch can still restore it.
    - The photo permission text is in all 5 languages (`ios/App/App/*.lproj`), which also tells iOS the app speaks them.
    - The `ios.yml` run on 2026-12-26 passed: the app opens on the iPhone and iPad simulators, a new install restored its settings from the native copy (it opened in Spanish), and the next launch wrote the run's copy. No step checks the language: look at `iphone-restored-in-spanish.png`. The job took 29 of its 45 minutes.
- [ ] **Stage 3 — Phone and iPad polish.**
  - **Goal:** the game feels made for touch.
  - **What:**
    - **Safe areas:** every screen against the notch and home bar, and left and right on iPad.
    - **Hover-only information:** about 40 `title=` tooltips never show on touch. List them, and move those that say something found nowhere else to `Tip`, which opens on a tap.
    - **Touch:** 44px targets, no text selection or long-press menu on the game's surfaces, no hover looks that stick. Key hints already hide on touch (`useKeyHints`); check the Spellbook card's Enter tag.
    - **iPad:** the PC layout by touch in landscape, the phone layout at 744–834px in portrait, and turning it mid-fight and mid-drag.
    - **Speed and battery:** no steady animation work while the game is idle or in the background.
  - **Files:** `src/ui/`, `src/i18n/`, `DESIGN.md`.
  - **Done when:** every screen passes at 375×812, 440×956, 744×1133, 1133×744, and 1376×1032 in all 5 languages and the pseudo-locale, 1280×768 on PC is unchanged, and you've played it on your iPhone.
  - **Code review:** yes. **Balance check:** none.
  - **Progress:**
    - [x] The code, checked in a desktop browser at all five sizes, in every language and the pseudo-locale (2026-12-26). PC at 1280×768 is unchanged.
    - [ ] On a real iPhone, once Stage 1b puts a build on it:
      - [ ] Play a run: nothing sits under the notch or home bar, and every button is easy to press.
      - [ ] Tap a tray die, a Dirty drop, and a Spellbook mix: each opens its tip.
      - [ ] A long press selects nothing and opens no menu.
      - [ ] Left alone for 30s the game holds still, and a touch wakes it.
    - [ ] On a real iPad, if you have one: turn it mid-fight and mid-drag.
  - **How it was built:**
    - The rules are in `DESIGN.md` §4.3 (touch), §9 (idle rest), and §10 (safe areas, tablets, turning).
    - There were 10 native `title` tooltips, not about 40. The Dirty drop's and the Spellbook mixes' moved to `Tip`. The other eight only repeat what's shown or explained elsewhere: Rainbow's drop, a color dot's name, the main menu's Vault balances, an empty slot's hint, the Vault's Essence and Chroma, Convert's "none", and the bowl's result.
    - The tray dice's faces also moved to `Tip`: they opened on focus, which iOS doesn't give a tapped button.
    - The Enter tag needed no change: it only shows with a mouse.
    - No new text, so no translations.
    - The `ios.yml` run on 2026-12-26 passed, in 31 of its 45 minutes. On the simulators' main menu, the status bar covers nothing and the iPad's window handle no longer touches the credit.
- [x] **Stage 4a — Reviving and the two offers.** Done 2026-12-27.
  - **Goal:** both offers work from start to end in a desktop browser, with a stand-in for the ad.
  - **What:**
    - **Rule (engine):** a run action `{ type: 'revive', id }`, allowed only while the fight is lost and before `continue` ends the run. `RunConfig.revives` maps each id to its HP and its uses per run, and `RunState.revivesUsed` lists the ids used. The engine treats the id as a plain name and knows nothing of ads or Gems. Stage 4a adds only `ad` (5 HP, 1 use); Stage 5 adds the Gem one.
    - **What it does, in order:** HP to 5 (never above max HP), Poison and Burn to 0, Curse and Scapegoat off the enemies, an armed Scrape guard back, then the normal start of a turn (`startPlayerTurn`): Block and Spikes expire, a Drag is used up, and the dice roll. Everything else stays, including the pool and Amped. An enemy that didn't act keeps its intent and statuses. A new `revived` event carries it to the log, sound, and playback.
    - **Where it's off:** `revives` is empty in the tutorial's config and in `dailyConfig`. The engine can't tell a typed seed, so the UI leaves the offer out when `view.seeded`.
    - **Death offer:** a second button on the Defeated popup, "Watch an ad: revive with 5 HP", with See results still there. Nothing has to be delayed: the loss is only paid by `continue`, and the lost fight is already saved, so closing the app there comes back to the same offer. Leaving the run from there still pays its loss (`endIfLeft`), as today.
    - **Playback:** `advanceView` sets `prevBattle` only for `battle` actions, so `revive` needs it too, or the new turn just appears.
    - **Chroma offer:** a button in the Vault by Convert, "Watch an ad: +200 Chroma", with how many are left today. The meta save gets the day and that day's count, in an optional field (old saves read as 0). A clock set back gives no new ads, and a day later than tomorrow is ignored, as `trustedDaily` does for dailies.
    - **Ad adapter:** `src/mobile/ads.ts` is all the UI knows. It says whether ads exist here, whether one is loading, ready, or unavailable, and `showAd(placement)` tells when the reward is earned and when the ad closes. For now it has only a development stand-in, switched on from Settings → Developer, that can finish, be closed early, or fail. In every built game, the iPhone app included, it says there are no ads, so no offer shows until Stage 4b.
    - **Paid once:** the reward is given and saved the moment it's earned, not when the ad closes, so closing the app on the ad's last screen can't lose it. The revive's playback waits until the ad has closed. A second press while an ad is open does nothing.
    - **No ad:** the button says so (no connection, or no ad right now) and can be tried again; See results always works.
  - **Files:** `RULES.md` §4 first (a Revive section, and Chroma's earning); `src/engine/types.ts`, `run.ts`, `battle.ts`, `index.ts`; `src/data/run.ts`, `daily.ts`, `tutorial.ts`, `cosmetics.ts`; `src/mobile/ads.ts` and its `CLAUDE.md`; `src/ui/useRun.ts`, `runSave.ts`, `metaSave.ts`, `BattleScreen.tsx`, `RunScreen.tsx`, `VaultScreen.tsx`, `App.tsx`, `DevTools.tsx`, `timeline.ts`, `format.ts`, `vault.css`, `battle.css`; `src/audio/sfxFor.ts`; `src/i18n/`; `DESIGN.md` §7; tests.
  - **Done when:**
    - Tests cover a revive after each way to fall (an enemy with others still to act, your own Poison or Burn, Thorns), its limit, Endless, a max HP under 5, and refusals (a fight not lost, a run already over, a daily, the tutorial).
    - Tests cover saving: a revived run replays exactly, a run left on the offer comes back to it, and v17 saves from before still load.
    - Tests cover the reward: once per ad, none for an ad closed early or failed, the 5 a day, midnight, and a clock set back or ahead.
    - A revived win still earns its Floor, medal, and Essence once.
    - Both offers look right at the sizes in "How to Read This Plan" and at 744×1133, and with the stand-in off nothing in the game has changed.
  - **Code review:** yes. **Balance check:** none (the test bot never revives, and runs without a revive don't change).
  - **Save format:** `SAVE_KEY` stays v17. The revive is one more action in the log and its count is rebuilt by the replay, as with Endless's actions; add it to `ACTION_TYPES`.
  - **How it was built:**
    - `reviveBattle` (`battle.ts`) does the revive, and `reviveHp` (`run.ts`) says whether one is left and the HP it gives: Stage 5 only adds an id to `REVIVES` (`src/data/run.ts`).
    - A fall to Thorns now also uses up Hum's charge if the spell was doubled. It never mattered while a lost fight always ended.
    - **For Stage 4b:** `ads.ts` takes an `AdSource` (`load`, `show`) through `setAdSource`, and `main.tsx` sets the development one. AdMob is a second source, set there in the app. `load` answers `ready`, `offline`, or `noAd`; `show` calls `onEarned`, resolves when the ad closes, and rejects if it couldn't show. A slow load and AdMob's rejection for an ad closed early are the source's to turn into those.
    - An ad is asked for only once an offer is on screen, and again after each ad.
    - `AdButton.tsx` is both offers' button. `held` on `BattleScreen` keeps the revive's beats waiting behind the ad.
    - To try it: `npm run dev`, then Settings → Developer → Ads.
    - **Changed after a look at it (2026-12-27):** the Vault's Convert and ad buttons became one **+**. In the mobile app it opens a **Store** page (`StoreScreen.tsx`) with a card for each way to get Chroma, where Stage 5's Gems and bundles go; on PC it opens the Convert dialog. The offers now show an ad icon with "Revive?" and "+200 ◆".
    - **The Vault on phones (2026-12-27):** the preview is on top, and the characters, pets, or dice are one sliding row with arrows at the bottom of the screen. Nothing scrolls up and down: the preview takes the height that's left. Tier 2 tiles are dark pink, on PC too, and the skins' "Tier 1: Recolor" lines are gone.
- [ ] **Stage 4b — Real ads (AdMob).**
  - **Goal:** the two offers play AdMob's test ads on a real iPhone.
  - **What:**
    - **Plugin:** `@capacitor-community/admob` (9.1.2 on 2026-12-27, for Capacitor 9 and Swift Package Manager), pinned exactly, in `devDependencies`, with its line in `Package.swift` added by hand (`npx cap sync ios` fails on Windows).
    - **Adapter:** rewarded video behind Stage 4a's `src/mobile/ads.ts`. `showRewardVideoAd()` resolves once the reward is earned and rejects if the ad is closed early; `Dismissed` says it closed. Prepare the next ad after each one. A load that takes too long counts as no ad.
    - **Test ads unless told otherwise:** Google's test ad units are the default, and only a build made with `VITE_REAL_ADS=1` uses ours. Tapping our own real ads can get the AdMob account closed, so only Stage 7's final build sets it.
    - **IDs:** the AdMob app ID in `Info.plist` (`GADApplicationIdentifier`; the app crashes on launch without one) and one rewarded ad unit per offer. They aren't secret, so they can be committed. Until the account exists, use Google's sample app ID.
    - **Consent:** ask Google's consent tool (UMP) for its status at each launch, without showing anything. The first time the player presses an offer, show the EU form if it's needed, then Apple's tracking prompt, then the ad. UMP shows Apple's prompt itself once AdMob has a published IDFA message, so don't also call `requestTrackingAuthorization()`. Refusing never blocks an ad that may still be shown.
    - **Settings:** an "Ad privacy" button that reopens the consent form, only in the app and only where it's required.
    - **iOS files:** the tracking prompt's text in all 5 languages (`ios/App/App/*.lproj`), Google's `SKAdNetworkItems` list, and what tracking changes in `PrivacyInfo.xcprivacy`.
    - **Sound:** the app stays active behind an ad, so the app-state hold doesn't mute the game. `audioEngine.ts` needs a second reason to hold, and either one keeps it held. Check that sound comes back afterwards, and that the silent switch still mutes the game (the ad may change the audio session).
    - **Setup guide:** `docs/mobile/ads.md`, click by click: the AdMob account, the app, the two ad units, and the two messages (EU consent and IDFA).
  - **Files:** `package.json`, `ios/App/CapApp-SPM/Package.swift`, `ios/App/App/` (`Info.plist`, `PrivacyInfo.xcprivacy`, `*.lproj`); `src/mobile/ads.ts` and its `CLAUDE.md`; `src/audio/audioEngine.ts`; `src/ui/SettingsScreen.tsx`, `src/main.tsx`; `src/i18n/`; `docs/mobile/ads.md`; `.github/CLAUDE.md`, `.github/workflows/ios.yml` if the build needs it; tests.
  - **Needs first:** nothing for the code. The consent forms need your AdMob account with the app and its two messages, and the iPhone checks need Stage 1b.
  - **Done when:**
    - Tests, with the plugin mocked, cover earned, closed early, failed to load, failed to show, too slow, and offline; test ads without `VITE_REAL_ADS`; and doing nothing outside the app.
    - The `ios.yml` run passes and the app opens in both simulators. It took 31 of its 45 minutes in Stage 3 and now also fetches Google's SDK, so watch the time.
    - The PC build shows no offer and no ad setting, and `npm run dist:win` has no AdMob package in the installer.
    - On a real iPhone, once Stage 1b puts a build on it:
      - [ ] A test ad revives, and another pays 200 Chroma.
      - [ ] An ad closed early gives nothing, and the offer is still there.
      - [ ] Force-quitting on the offer, and during an ad, comes back to the lost fight with no free revive.
      - [ ] In airplane mode both offers say there's no ad, and the game plays on.
      - [ ] The tracking prompt shows once, in the phone's language, and refusing it still gives ads.
      - [ ] Sound stops during an ad and comes back, music included.
      - [ ] The EU form shows with UMP's debug location, and Ad privacy reopens it.
  - **Code review:** yes. **Balance check:** none. `SAVE_KEY` doesn't change.
  - **Progress:**
    - [x] The code and its tests, and an installer without the AdMob package (2026-12-27).
    - [x] The `ios.yml` run passes, and the app opens in both simulators (2026-12-27).
    - [x] Your AdMob account, its app and two ad units, and their IDs in `Info.plist` and `src/mobile/admob.ts` (2026-12-27).
    - [ ] Its two messages (`docs/mobile/ads.md`): IDFA is published (2026-12-27, in the game's 5 languages plus Latin American Spanish; its translations are drafts), and the European one waits until Stage 6 writes the privacy policy. Until each is published, its form doesn't show, and without IDFA there's no tracking prompt.
    - [ ] The iPhone checks above, once Stage 1b puts a build on it.
  - **How it was built:**
    - `src/mobile/admob.ts` is the source, loaded only in the app. Each offer has its own ad unit, so `ads.ts` now keeps a status per offer.
    - No ad may load before consent, but the forms wait for a press. So an offer that must ask first looks ready, and the press shows the form, loads the ad, and opens it (`prepare`). If the offer is gone by then, the ad doesn't open.
    - A load over 20 seconds counts as no ad, and an ad is replaced after 55 minutes (Google's expire after an hour).
    - The app's `PrivacyInfo.xcprivacy` still says it doesn't track, on purpose: iOS blocks listed tracking domains for players who refuse, so listing Google's would leave them without ads. Google's SDK has its own manifest, and Stage 6's privacy answers declare the tracking.
    - The plugin pauses the web view's audio during an ad, on top of the game's own hold. A sound asked for as the ad closes waits up to 0.6s for audio to be back.
    - `VITE_ADS_EU_DEVICE` shows the EU form on one test phone anywhere.
    - `ios.yml` may now take 60 minutes.
- [ ] **Stage 5 — Gems and bundles.**
  - **Goal:** a player can buy Gems and bundles, and spend Gems.
  - **What:** Gems in the meta save; new cards on the Store page with prices from Apple in the player's own currency; purchases through Apple's billing only; converting Gems; the Gem revive beside the ad one (Stage 4a's rule with a second id: 6 HP, once a run). Every purchase is paid out exactly once, also after a crash, a refund, or a late approval.
  - **Files:** `src/data/economy.ts`, `cosmetics.ts`; `src/ui/metaSave.ts`, the Vault, the death offer; `src/mobile/`; `src/i18n/`; `RULES.md`, `DESIGN.md`; tests.
  - **Needs first:** Apple's paid-app agreement signed, and the products created in App Store Connect.
  - **Done when:** a test purchase of each product works on a real iPhone, an interrupted one is paid on the next launch, old meta saves load with 0 Gems, and the PC build shows none of it.
  - **Code review:** yes. **Balance check:** none.
- [ ] **Stage 6 — Store page.**
  - **Goal:** the App Store page and build are ready for review.
  - **What:** store text, iPhone and iPad screenshots, a privacy policy, Apple's privacy answers, and the age rating (all three must declare the ads and purchases, and the privacy answers the tracking) in `docs/mobile/`; whether `ios.yml` should also run on every release; a check that the music license covers a free mobile app with ads; and a public developer website for the store page, which AdMob needs to find our `app-ads.txt`.
  - **Files:** `docs/mobile/`, `.github/workflows/`, `scripts/`, `CREDITS.md`, `CLAUDE.md`.
  - **Done when:** App Store Connect shows nothing missing, with a release build attached.
  - **Code review:** only if code or workflows change. **Balance check:** none.
- [ ] **Stage 7 — Launch.**
  - **Goal:** the game is live on the App Store.
  - **What:** upload the final build without `VITE_ERROR_LOG` and with `VITE_REAL_ADS=1`, link the live app in AdMob and pass its review (real ads are limited until then), fix what TestFlight testers find, submit for review, and write down the update steps.
  - **Done when:** the store page is public and installs the current version.
  - **Code review:** only if game code changes. **Balance check:** none.

**Needs you:** an Apple Developer account (yearly fee; approval can take days, so start it early), a Google AdMob account (Stage 4b), the identity, tax, and bank forms, an iPhone to test on, and testers.

### Milestone 32: The Spillmaster (Playable Character)
Branch `milestone-32` off `main` ([issue 20](https://github.com/alonganot/Spill-Game/issues/20)); one PR to `main` at the end. The **Spillmaster** (`spillmaster`), met in Milestone 30's rare event, becomes the 10th character: the only one in **Tier 3 (Mythic)**, for **20,000 Essence**. Where this section and the issue differ, this section wins.

**From the issue:**
- **Dice:** a Monochrome die (3 White, 3 Black) and a Gilded Prism die (3 Gold, 3 Rainbow).
- **Look:** a "Tier III • Mythic" card in its own row of the character select, an animated Rainbow and gold border, a special unlock moment, and an optional soft aura in fights.

**Changed since the issue was written:**
- His sprite exists: `SPILLMASTER_SPRITE` (`heroes.ts`) only has to be listed in `HERO_SPRITES`. It's Milestone 30's approved rainbow magician, not the issue's starry archmage.
- The save key is `spill.run.v17`, not v2, and Floors replaced the issue's "Stage 4".

**To decide before Stage 1:**
- **Unlock gate:** the issue asks for Gold only, but Rainbow opens with the first clear of Floor 10. Suggested: `requiredFloor: 10`, so his dice never show a paint the player hasn't opened.
- **Max HP:** standard, or 5 to 10 more.
- **Dailies and typed seeds:** they never have Rainbow, but his dice start with it. Either he's left out of them, or his own faces are allowed.
- **Skins:** every character has 3, so he needs 3 (designs and Chroma prices).
- **Achievements and medals:** whether goals that count every character now include him.

**Stages:**
- [ ] **Stage 1 — Character and rules.**
  - **Goal:** he can be unlocked and played with a plain card.
  - **What:** Tier 3, his two dice, cost, gate, and HP; his sprite in the hero list; draft text in all five catalogs; the test bot plays him.
  - **Files:** `src/data/characters.ts`, `dice.ts`, `sprites/`, `daily.ts`; `src/engine/testBot.ts`; `src/ui/metaSave.ts`; `src/i18n/`; `RULES.md`; tests.
  - **Done when:** tests cover his 12 starting faces, his gate, and gold, Rainbow, and White and Black mixes from his dice; old meta saves still load; and a run plays to the end.
  - **Code review:** yes. **Balance check:** suggested one character (`-t`, the Spillmaster); ask first.
- [ ] **Stage 2 — Mythic look and wrap-up.**
  - **Goal:** he looks like the game's top reward, and the milestone ships.
  - **What:** the Mythic row, card, badge, and unlock moment (still under reduced motion), the aura, his skins, final text, and the Steam facts and screenshots that count characters, skins, and medals. **You approve a preview of the card and skins first.** Then the PR, closing issue 20.
  - **Files:** `src/ui/CharacterSelect.tsx`, `VaultCharactersTab.tsx`, `Fighters.tsx`; `src/data/sprites/`; `src/i18n/`; `DESIGN.md`; `docs/steam/`; tests.
  - **Done when:** the locked, affordable, and unlocked cards look right at both sizes and in the pseudo-locale, and `npm run build` passes.
  - **Code review:** yes (whole branch). **Balance check:** none.

## Still Open From Earlier Phases
Waiting on you. Details are in [`PLAN-phase2.md`](docs/history/PLAN-phase2.md).
- [ ] **Steam setup** (Milestone 15): the App ID and depot, Steam Cloud Auto-Cloud, the store page for review, the CI upload secrets, and the first manual upload.
- [ ] **Steam achievements** (Milestone 16): create the 55 in Steamworks, then check a real unlock in the Steam build.
- [ ] **Translations:** review the es, pt-BR, ru, and zh-Hans drafts from Milestones 13–19, 25, and 27–30, and issues 18, 36, and 47.

**Waiting on player feedback after launch:** Scrape and Hum, which stayed near 0 in the balance sim after their buffs (Milestone 22).

## Backlog (GitHub Issues)
Issues not scheduled yet. Move one into a milestone to bring it into scope.
Nothing is waiting here right now.

## Out of Scope (for now)
Move an item into a milestone above to bring it into scope.
- Online leaderboards, accounts, or any server of our own. Endless bests and the daily count stay on the player's PC (and Steam Cloud).
- Uploading or posting the run card from the game: it's saved or copied, and the player shares it.
- Native controller support in the game: Milestone 19 only prepared keys for Steam Input.
- Rebindable keys.
- The Android app (Google Play): parked in [`PLAN-android.md`](docs/history/PLAN-android.md) until the iPhone app is out. Read it only when starting it.
- Ads, in-app purchases, or Gems on PC (Windows and Steam). The iPhone app gets them in Milestone 31.
- Ads that play without being asked for, such as banners or ads between fights.
- Multiplayer or heavy custom shaders.
- Right-to-left languages (Hebrew, Arabic): they mirror every layout.
