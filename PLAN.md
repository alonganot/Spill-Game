# PLAN.md — Spill Development Roadmap (Phase 4)

## Where We Are
**Phases 1 to 3 are done** and merged. Their plans, with balance results and save-format decisions, are archived:
- [`PLAN-v1.md`](docs/history/PLAN-v1.md): Phase 1, Milestones 0–11 (V1).
- [`PLAN-phase2.md`](docs/history/PLAN-phase2.md): Phase 2, Milestones 12–18.
- [`PLAN-phase3.md`](docs/history/PLAN-phase3.md): Phase 3, Milestones 19–29.

What ships today: a 27-step run on a branching map (3 Acts of 9, with 14 Mystery Events and 12 Brushes) on one of 10 Floors in two Arenas, Endless Mode, a Daily Challenge, 9 characters, 10 pets, 44 spells with `+` forms, Paint Mastery, Rainbow paint, 55 achievements, the Journal, 57 skins and 4 dice finishes bought with Chroma, a damage preview on HP bars, sound and music, 5 languages, and Windows builds for GitHub and Steam. The run save is `spill.run.v17` and the meta save is `spill.meta.v1`.

## Current Focus
**Milestone 30** (Rainbow paint, [issue 19](https://github.com/alonganot/Spill-Game/issues/19)) is finished on `milestone-30` and waits for its PR to be merged. Nothing is scheduled after it: pick the next milestone from the Backlog.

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

## Still Open From Earlier Phases
Waiting on you. Details are in [`PLAN-phase2.md`](docs/history/PLAN-phase2.md).
- [ ] **Steam setup** (Milestone 15): the App ID and depot, Steam Cloud Auto-Cloud, the store page for review, the CI upload secrets, and the first manual upload.
- [ ] **Steam achievements** (Milestone 16): create the 55 in Steamworks, then check a real unlock in the Steam build.
- [ ] **Translations:** review the es, pt-BR, ru, and zh-Hans drafts from Milestones 13–19, 25, and 27–30, and issues 18, 36, and 47.

**Waiting on player feedback after launch:** Scrape and Hum, which stayed near 0 in the balance sim after their buffs (Milestone 22).

## Backlog (GitHub Issues)
Not scheduled. Move one into a milestone to bring it into scope.
- [Issue 20](https://github.com/alonganot/Spill-Game/issues/20): the Spillmaster character. Needs Rainbow (Milestone 30), whose event introduces him.

## Out of Scope (for now)
Move an item into a milestone above to bring it into scope.
- Mobile app store builds (Capacitor, `src/mobile/`).
- Online leaderboards, accounts, or any server of our own. Endless bests and the daily count stay on the player's PC (and Steam Cloud).
- Uploading or posting the run card from the game: it's saved or copied, and the player shares it.
- Native controller support in the game: Milestone 19 only prepared keys for Steam Input.
- Rebindable keys.
- Multiplayer, ads, in-app purchases, or heavy custom shaders.
- Right-to-left languages (Hebrew, Arabic): they mirror every layout.
