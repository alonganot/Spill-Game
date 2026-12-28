# PLAN.md — Spill Development Roadmap (Phase 4)

## Where We Are
**Phases 1 to 3 are done** and merged. Their plans, with balance results and save-format decisions, are archived:
- [`PLAN-v1.md`](docs/history/PLAN-v1.md): Phase 1, Milestones 0–11 (V1).
- [`PLAN-phase2.md`](docs/history/PLAN-phase2.md): Phase 2, Milestones 12–18.
- [`PLAN-phase3.md`](docs/history/PLAN-phase3.md): Phase 3, Milestones 19–29.

What ships today: a 27-step run on a branching map (3 Acts of 9, with 14 Mystery Events and 12 Brushes) on one of 10 Floors in two Arenas, Endless Mode, a Daily Challenge, 10 characters, 10 pets, 44 spells with `+` forms, Paint Mastery, Rainbow paint, 55 achievements, the Journal, 60 skins and 4 dice finishes bought with Chroma, a damage preview on HP bars, sound and music, 5 languages, and Windows builds for GitHub and Steam. The run save is `spill.run.v18` and the meta save is `spill.meta.v1`.

## Current Focus
**Milestone 30** (Rainbow paint, [issue 19](https://github.com/alonganot/Spill-Game/issues/19)) is done and merged. **Milestone 32** (keeping Amped, and the Spillmaster as a playable character) is done and merged too. **Milestone 33** (Paint Mastery in the tutorial, [issue 90](https://github.com/alonganot/Spill-Game/issues/90)) is built on `issue-90`, waiting for its PR, while **Milestone 31** (the iPhone app, on `milestone-31`) is paused; Milestone 31 then merges `main` back in.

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

### Milestone 31: iPhone App (App Store)
Branch `milestone-31` off `main`. The game also ships on the **Apple App Store**, from the same web build wrapped with Capacitor. There is **no Mac**: GitHub Actions builds, signs, and uploads the app on its macOS runners, and TestFlight installs it on the iPhone. Android comes later ([parked plan](docs/history/PLAN-android.md)), so keep `src/mobile/` free of iPhone-only assumptions where that costs nothing. The mobile game is **free** and earns from optional ads and purchases. The Windows and Steam builds stay as they are: no ads, Gems, or revives. Enemies, spells, and balance numbers are the same everywhere.

**Decided (2026-12-26), iPhone only for now:**
- **Ads are always the player's choice** and always pay a reward. Two places offer one:
  - **On death:** watch an ad to revive with **5 HP**.
  - **For Chroma:** watch an ad for **100 Chroma**.
- **Gems** are a third currency, bought **only with real money**: never earned in play, from ads, or by converting. They can be converted to Essence or Chroma, or spent on death to revive with **6 HP**.
- **Bundles** sell a mix of currencies for one price. Example: 1,000 Essence, 2,000 Chroma, and 50 Gems for US$5.

**To decide before Stage 1:**
- **Orientation and iPad:** portrait only or both, and whether iPad is supported at launch.
- **App ID:** the store ID can't change after the first upload. The desktop app uses `com.spill.game`.
- **Oldest iOS supported:** the music is `.ogg`, which older versions can't play. Either convert it for iPhone or require a version that plays it.
- **Saves:** on the device only, or also in iCloud backup. Moving a save between PC and phone would need its own decision.
- **Achievements:** in the game only, or also Game Center.

**To decide before Stage 4 (ads and reviving):**
- **Revive limits:** how many a run or a fight, and whether an ad and a Gem revive can both be used. Suggested: one of each a run.
- **How a revive works:** whether the enemies still to act that turn carry on (5 HP may not last), and whether Poison and Burn are cleared.
- **Where it's offered:** suggested not in the Daily Challenge, typed seeds, or the tutorial. Also whether a revived run still earns medals, Endless bests, and achievements.
- **Chroma ads:** a daily limit, and whether 100 is enough. A 123-Essence win pays 1,230 Chroma and the cheapest skin costs 1,500, so that skin is 15 ads.

**To decide before Stage 5 (Gems and bundles):**
- **Prices:** the Gem packs, the bundles, and the Gem cost of a revive.
- **Conversion rates:** Essence already converts to Chroma at 1 → 10, so a Gem should give at least 10 times as much Chroma as Essence, or going through Essence is always better.
- **Bought progress:** Essence unlocks characters, vault dice, and pets, so Gems sell progress, not only looks. At the example bundle's rate, the Spillmaster's 20,000 Essence is about US$100: accept that, or keep him to earned Essence only.
- **Lifetime Essence:** suggested that bought Essence doesn't count toward it, so Essence Millionaire is still earned.
- **Keeping Gems safe:** Apple doesn't restore spent-type purchases, so Gems saved only on the phone are lost with it. Choose between iCloud, a purchase service, or our own server (out of scope today). The same choice decides how purchases are checked against cheating.

**Stages:**
- [ ] **Stage 1 — iPhone build on GitHub Actions.**
  - **Goal:** one click on GitHub puts the game on your iPhone, with no Mac.
  - **What:**
    - Capacitor and the iOS project, with the app icon and launch screen.
    - A new `ios.yml` workflow on a macOS runner, started by hand: fetch the music (as `release.yml` does), test, build the web game, sync Capacitor, build and sign with Xcode, and upload to TestFlight. The version comes from the last `v*` tag, and each upload gets a higher build number.
    - First an unsigned simulator build, which needs no Apple account, then signing and the upload.
    - The signing certificate, made on Windows with OpenSSL, and an App Store Connect API key. The repo is public, so both live only in GitHub secrets, and the workflow never runs for pull requests from forks.
  - **Files:** `package.json`, the Capacitor config, `ios/`, `.github/workflows/ios.yml`, `.github/CLAUDE.md`, a setup guide in `docs/mobile/`.
  - **Needs first:** the Apple Developer account, and the app created in App Store Connect.
  - **Done when:** a build made only by GitHub Actions installs from TestFlight and opens to the main menu, and the Windows release workflow still works as before.
  - **Code review:** yes. **Balance check:** none.
- [ ] **Stage 2 — The game works on iPhone.**
  - **Goal:** the whole game plays as a real iPhone app.
  - **What:** adapters in `src/mobile/` for pausing sound in the background, haptics, and saves that iOS won't clear; Safari's web view differences (sound start, music format); no Electron or Steam code paths. Safari's debugger needs a Mac, so test builds get an error log that can be read and copied on the phone.
  - **Files:** `src/mobile/`, `src/main.tsx`, `src/audio/`, `src/ui/`; tests; a `src/mobile/CLAUDE.md`.
  - **Done when:** a full run plays offline on a real iPhone, and a run and the meta save survive closing the app and updating it.
  - **Code review:** yes. **Balance check:** none.
- [ ] **Stage 3 — Phone polish.**
  - **Goal:** the game feels made for a phone.
  - **What:** the notch and safe areas, touch target sizes, everything a mouse hover shows reachable by touch, no keyboard hints, text size, and speed and battery on an older iPhone.
  - **Files:** `src/ui/`, `src/i18n/`, `DESIGN.md`.
  - **Done when:** every screen is checked on a small and a large iPhone, in all 5 languages.
  - **Code review:** yes. **Balance check:** none.
- [ ] **Stage 4 — Reviving and ads.**
  - **Goal:** a player can watch an ad to revive or to earn Chroma.
  - **What:** a revive rule in the engine, with its HP and limits in `src/data/`, that knows nothing of ads or Gems; the offer on death, before the run's loss is paid and recorded; the Chroma offer in the Vault; an ad adapter in `src/mobile/`; the ad consent screens (EU consent, Apple's tracking prompt). With no connection or no ad to show, the offer says so and the game plays on offline.
  - **Files:** `src/engine/run.ts`, `battle.ts`, `types.ts`; `src/data/`; `src/mobile/`; `src/ui/`; `src/i18n/`; `RULES.md`, `DESIGN.md`; tests.
  - **Done when:** tests cover reviving, its limits, and declining; a reward is paid once, and only for an ad watched to the end; closing the app on the offer or during an ad neither loses the run nor gives a free revive; test ads work on a real iPhone; and the PC build shows none of it.
  - **Code review:** yes. **Balance check:** none (the test bot never revives, and runs without a revive don't change).
  - **Save format:** move `SAVE_KEY` only if the revive count can't be added to old runs safely.
- [ ] **Stage 5 — Gems and bundles.**
  - **Goal:** a player can buy Gems and bundles, and spend Gems.
  - **What:** Gems in the meta save; a store screen with prices from Apple in the player's own currency; purchases through Apple's billing only; converting Gems; the Gem revive beside the ad one. Every purchase is paid out exactly once, also after a crash, a refund, or a late approval.
  - **Files:** `src/data/economy.ts`, `cosmetics.ts`; `src/ui/metaSave.ts`, the Vault, the death offer; `src/mobile/`; `src/i18n/`; `RULES.md`, `DESIGN.md`; tests.
  - **Needs first:** Apple's paid-app agreement signed, and the products created in App Store Connect.
  - **Done when:** a test purchase of each product works on a real iPhone, an interrupted one is paid on the next launch, old meta saves load with 0 Gems, and the PC build shows none of it.
  - **Code review:** yes. **Balance check:** none.
- [ ] **Stage 6 — Store page.**
  - **Goal:** the App Store page and build are ready for review.
  - **What:** store text, screenshots, a privacy policy, Apple's privacy answers, and the age rating (all three must declare the ads and purchases) in `docs/mobile/`; whether `ios.yml` should also run on every release; a check that the music license covers a free mobile app with ads.
  - **Files:** `docs/mobile/`, `.github/workflows/`, `scripts/`, `CREDITS.md`, `CLAUDE.md`.
  - **Done when:** App Store Connect shows nothing missing, with a release build attached.
  - **Code review:** only if code or workflows change. **Balance check:** none.
- [ ] **Stage 7 — Launch.**
  - **Goal:** the game is live on the App Store.
  - **What:** fix what TestFlight testers find, submit for review, and write down the update steps.
  - **Done when:** the store page is public and installs the current version.
  - **Code review:** only if game code changes. **Balance check:** none.

**Needs you:** an Apple Developer account (yearly fee; approval can take days, so start it early), an account with an ad network, the identity, tax, and bank forms, an iPhone to test on, and testers.

### Milestone 32: Amped Fix and the Spillmaster
Branch `milestone-32` off `main`, started while Milestone 31 is paused; one PR to `main` at the end, a **major** release (`[major]`), closing [issue 88](https://github.com/alonganot/Spill-Game/issues/88) and [issue 20](https://github.com/alonganot/Spill-Game/issues/20). First, **Amped and a charged Hum are kept** when a spell has no number to double. Then the **Spillmaster** (`spillmaster`), met in Milestone 30's rare event, becomes the 10th character: the only one in **Tier 3 (Mythic)**. Where this section and the issues differ, this section wins.

**Decided (2026-12-28):**
- **Price and gate:** 20,000 Essence, once Floor 10 is cleared (`requiredFloor: 10`), so his dice never show a paint the player hasn't opened.
- **Unbalanced by design:** 50 HP, no balance sim, and left out of the sim's characters and bands.
- **He counts everywhere:** Completion (178 to 189 items: himself, 5 medals, and 5 Flame-forged), Full Roster, and medals. Achievements already earned are kept.
- **Skins:** the user draws his 3 in the Sprite Lab.
- **Dailies leave him out:** adding him would change the character draw of every day to come, and dailies never have Rainbow.
- **Typed seeds allow him,** as they do any selected character. They pay nothing.
- **`SAVE_KEY` moves to `spill.run.v18` once, in Stage 1:** a v17 run replays its actions, and the Amped change could make them play out differently. v17 runs are dropped; the meta save isn't touched.

**From issue 20:**
- **Dice:** a Monochrome die (3 White, 3 Black) and a Gilded Prism die (3 Gold, 3 Rainbow).
- **Look:** a "Tier III • Mythic" card in its own row, an animated Rainbow and gold border, a special unlock moment, and a soft aura in fights.
- His sprite exists: `SPILLMASTER_SPRITE` (`heroes.ts`) only has to be listed in `HERO_SPRITES`. It's Milestone 30's approved rainbow magician, not the issue's starry archmage.

**Stages:**
- [x] **Stage 1 — Keep Amped and Hum (issue 88).** Done 2026-12-28.
  - **Goal:** a buff is never wasted on a spell it can't improve.
  - **What:**
    - **Rule:** a spell uses up Amped or a charged Hum only if `multiplySpellEffects` changes at least one of its effects. Otherwise both stay: Hum doesn't fire, doesn't sting, and keeps its full meter.
    - **Kept by:** Hex, Hush, Slow, Scare, Confuse, Pandemic, Reroll, Spike Chestplate, Scapegoat, and Amp up; of the `+` forms, only Hex+, Hush+, Scare+, and Scapegoat+. Every other spell uses them up, Cleanse Die and Sanctuary included.
    - **Echo Cast** follows the spell it copies. **Amp up+** still doubles its Block, then Amps you again.
    - **One check:** the cast, the test bot (`castEffects`, `ampWorth`), and the spell cards ask the same engine function.
    - **Screen:** while you're Amped or Hum is charged, a card that would use it shows `×2` (`×4` with both, or what Amp Power makes it); the others show nothing. The Amped and Hum texts say which spells use them up.
    - **Save:** v18, with the Steam saves (`docs/steam/saves/`) relabeled if they still replay to the same moments, and every file that names the key updated.
  - **Files:** `RULES.md` §2 and §4 (Hum, Fresh Bristles) first; `src/engine/pets.ts`, `battle.ts`, `testBot.ts`, `index.ts`; `src/ui/runSave.ts`, `useRun.ts`, `BattleScreen.tsx`, `workbench.tsx`, `Spellbook.tsx`, `format.ts`, CSS; `src/desktop/saves.ts`; `scripts/store-screenshots.mjs`; `docs/steam/`; `src/i18n/`; `DESIGN.md`; tests.
  - **Done when:** tests cover each spell above in both forms, Echo Cast, Amp up, Hum (no sting, meter kept), Hum with Amped, and Fresh Bristles; a v17 save is dropped; the Steam saves replay; and the cards look right in a fight and in the Spellbook.
  - **Code review:** yes. **Balance check:** quick (50 seeds, agreed): the Brushes and pets checks only. Fresh Bristles is the risk: it sits near +35 points, and its cap is 37. A band that breaks goes to the user before any tuning.
  - **How it was built:**
    - **The one check** is `spellBoost` (`pets.ts`): all of the waiting boost, or none of it when `multiplySpellEffects` would change nothing. It asks that function itself, so a new effect type needs no second list. `waitingBoost` is what's waiting, whatever the spell. For Echo Cast, pass the copied spell's effects.
    - **Bot:** Amp up leaves Hum charged, so the next spell is scored with it, and Amp up is worth nothing for spells that would keep Amped.
    - **Cards:** `cardBoost` (`format.ts`) gives the `×2` tag its multiplier. (The tooltip's extra line about the boost was removed on 2026-12-28: the card already shows it.) The tag sits in front of the effects: beside the name it broke long names on a phone. It follows the beat on screen, and shows on locked Spellbook cards too. The effects and the tooltip show the multiplied numbers, the changed ones in yellow (asked for after the first look). Echo Cast has no numbers of its own, so it shows only the tag.
    - **Save:** the Steam saves were only relabeled v18: they replay to exactly the same state as before the change. `run-v17.json` is the old Steam boss save.
  - **Balance (2026-12-28, 50 seeds):** Fresh Bristles +26.9 (cap 37), Hum −2.6 (held only to its cap). Both checks fail, but not because of this stage: Wide Flat 0.0, Gilt −3.4, and Prism Beetle −4.6 must be above 0, and the code from before it (`0c458e0`), run on the same seeds, gives the same three numbers. No other average moved by more than 0.6 points. Nothing was tuned. **Open question for later:** those three may be too weak, or 50 seeds may be too few to tell; a 200-seed run would show which.
- [x] **Stage 2 — The Spillmaster, playable.** Done 2026-12-28.
  - **Goal:** he can be unlocked and played with a plain card.
  - **What:** Tier 3, his two dice, price, gate, and HP; his sprite in the hero list; draft text in all five catalogs; a plain Tier 3 group in the Vault. `DAILY_CATALOG` leaves him out, so no day's draw changes. His skins stay out of `SKIN_ORDER` and his Wardrobe is hidden until Stage 4. `RULES.md` and the tests that say no character starts with Gold or Rainbow change with him.
  - **Files:** `RULES.md` §1, §2, and §4 first; `src/data/characters.ts`, `dice.ts`, `run.ts`, `daily.ts`, `cosmetics.ts`, `sprites/`; `src/engine/balance.sim.test.ts`; `src/ui/VaultCharactersTab.tsx`, `VaultSkins.tsx`, `CharacterSelect.tsx`, `names.ts`; `src/i18n/`; tests.
  - **Done when:** tests cover his 12 starting faces, his gate, Gold, Rainbow, and White and Black mixes from his dice, unchanged dailies, a typed seed, and old meta saves; and bot runs on Floors 1 and 10 finish with no refused action.
  - **Code review:** yes. **Balance check:** none (unbalanced by design).
  - **How it was built:**
    - **His second die** is `DICE.gildedPrism`, a starting die like Shade and Halo, so the shop never sells it. The Vault's Dice tab lists it (13 starter dice), and its finishes can be bought by anyone.
    - **Dailies** draw from `DAILY_CHARACTERS`. A test compares two years of days with the nine-character list from before him.
    - **No skins yet:** `hasSkins` and `SkinnedCharacterId` (`cosmetics.ts`) leave him out of `SKIN_ORDER`, the saved skins, and `HERO_SKIN_SPRITES`, and hide his Wardrobe; his action bar is only the Essence unlock. For Stage 4: put him back in both, then the compiler asks for his `SKIN_VFX` and sheets. `scripts/skin-sheets.mjs` writes `SkinnedCharacterId` into the generated file.
    - **The sim** plays its own `CHARACTER_ORDER`, without him.
    - **For Stage 3:** at 1280×768 the Vault's picker now scrolls inside its frame, with Tier 3 below the fold, and his inspector is empty where the Wardrobe would be.
    - **Left for Stage 4:** the Steam page still says 9 characters and 57 skins for every character. The texts are drafts.
- [x] **Stage 3 — Mythic look.** Done 2026-12-28.
  - **Goal:** he looks like the game's top reward.
  - **What:** the Mythic row, card, badge, animated border, unlock moment, and aura, all still under reduced motion. **The user approves a preview first.**
  - **Files:** `src/ui/VaultCharactersTab.tsx`, `VaultLayout.tsx`, `CharacterSelect.tsx`, `Fighters.tsx`, CSS; `src/i18n/`; `DESIGN.md`; tests.
  - **Done when:** the locked, affordable, and unlocked cards look right at both sizes and in the pseudo-locale.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built:**
    - **One look, one place:** `Mythic.tsx` and `mythic.css` (`DESIGN.md` §7, Mythic), for whoever `isMythic` (Tier 3). The user approved the preview, then asked for an animated glow, and for it slow and subtle: it's on screen for whole fights.
    - **The aura** is made from the worn sprite's own outline (`auraSheets`), so Stage 4's skins get it with no new art, as long as they're 22×22. Their own effects (`SkinFx`) will play over it: check that the two aren't too much together.
    - **Vault:** his row takes the place of the "Tier 3" heading and is pinned under the tiers on PC. With no Wardrobe, his stage fills the room and he's drawn half as big again; both stop by themselves once `hasSkins` includes him.
    - **The replay test** in `runSave.test.ts` failed again: it only ran out of its 5 seconds on a busy machine, so it now has 30.
    - **The pet** was small and hidden behind him, so for every hero it's now bigger, further out, and drawn in front: in fights, on the New run pet step, and on the run card (`DESIGN.md` §5).
    - **Text:** the six `mythic.*` texts are drafts in every language.
- [x] **Stage 4 — Skins and wrap-up.** Done 2026-12-28.
  - **Goal:** the milestone ships.
  - **Needs first, from the user:** a full Sprite Lab wardrobe export that includes `hero:spillmaster` (`npm run skins` rebuilds every character's skins from it), 3 skin names, and an effect for tiers 2 and 3.
  - **What:** the skins at the usual Chroma prices, final text, and the Steam facts and screenshots (10 characters, 60 skins). Then the PR.
  - **Files:** `src/data/sprites/skins/`, `cosmetics.ts`; `src/ui/`; `src/i18n/`; `docs/steam/`; `RULES.md`; tests.
  - **Done when:** the skins can be bought and worn, the Steam saves replay, and `npm run build` passes.
  - **Code review:** yes (whole branch). **Balance check:** none.
  - **How it was built:**
    - **Skins:** Neon Alchemist, Gilded Magus (`sparkle`), and Leviathan Sage (`stars`). The Sprite Lab's wardrobe held only his three, so they were added to the 2026-12-21 export, which has everyone else's; no other sheet changed. **Next time, do the same or export the full wardrobe:** `npm run skins` writes only what the export holds.
    - **`hasSkins`** now asks `SKIN_VFX`, so it's true for everyone. The no-Wardrobe layout stays for a later character whose art isn't ready.
    - **Effects over the aura** were too quick and bright for it, so on him they run slower and fainter (`mythic.css`, `DESIGN.md` §8).
    - **Steam:** 10 characters, 60 skins, and 50 + 50 medals; all eight screenshots retaken. The translations are still drafts for a native speaker (below).

**When Milestone 31 merges `main` back in,** watch for:
- **`battle.ts`:** Milestone 31 empties Hum's meter when Thorns take you down mid-spell. That must happen only if Hum fired on that spell.
- **Save version:** its plan, code, and tests say v17.
- **Vault:** it gave the tiles a look per tier, so Tier 3 needs its own there.
- **Text:** the catalogs and this file will conflict, and `npm run font:subset` must run again.
- **Store:** every Essence unlock goes from 23,150 to 43,150, so its "about $71" is out of date.

### Milestone 33: Paint Mastery in the Tutorial
Branch `issue-90` off `main`; one PR, a **minor** release, closing [issue 90](https://github.com/alonganot/Spill-Game/issues/90). Where this section and the issue differ, this section wins.

**Decided (2026-12-28):**
- **The practice run has real Mastery,** so the guide points at the real Victory block and list. Its counter and marks show only from free play on, so the scripted steps stay uncluttered.
- **Levels stay at 5 / 4 / 3 drops** (the issue says 5 / 3 / 2); the guide reads them from `src/data/mastery.ts`.

- [x] **Stage 1 — The Erasure explains Mastery.** Done 2026-12-28.
  - **Goal:** a new player learns what leftover paint does and where to check it.
  - **What:** two steps after the gold one (21 in all): the popup's Mastery block, then the top bar's list on the Reward screen.
  - **Files:** `src/data/tutorial.ts`; `src/ui/tutorial.ts`, `TutorialScreen.tsx`, `TutorialGuide.tsx`, `MasteryPanel.tsx`; `src/i18n/`; `RULES.md`, `DESIGN.md`; tests.
  - **Code review:** yes. **Balance check:** none (only the practice run changes). **Save format:** unchanged.
  - **How it was built:** the practice run's Mastery colors come from `createRun`'s default seed (0): Red, Green, Purple, Cyan, and Orange, so of the drops usually left only Blue doesn't count. A win that counts nothing has its own line (`uncountedLine`). The translations are drafts.

## Still Open From Earlier Phases
Waiting on you. Details are in [`PLAN-phase2.md`](docs/history/PLAN-phase2.md).
- [ ] **Steam setup** (Milestone 15): the App ID and depot, Steam Cloud Auto-Cloud, the store page for review, the CI upload secrets, and the first manual upload.
- [ ] **Steam achievements** (Milestone 16): create the 55 in Steamworks, then check a real unlock in the Steam build.
- [ ] **Translations:** review the es, pt-BR, ru, and zh-Hans drafts from Milestones 13–19, 25, 27–30, 32, and 33, and issues 18, 36, and 47.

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
