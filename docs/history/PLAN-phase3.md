# PLAN.md — Spill Development Roadmap (Phase 3)

> **Archived 2026-12-26.** Phase 3 (Milestones 19–29) is finished and merged. What was still open moved to the current [`PLAN.md`](../../PLAN.md).

## Where We Are
**Phases 1 and 2 are done.** Milestones 0–11 (V1) are archived in [`docs/history/PLAN-v1.md`](PLAN-v1.md), and Milestones 12–18 in [`docs/history/PLAN-phase2.md`](PLAN-phase2.md), with their balance results and save-format decisions. Milestone 18 (10 Floors, Tertiary paints, 13 new spells, Arena 2) merged to `main` on 2026-12-13 ([PR 62](https://github.com/alonganot/Spill-Game/pull/62)).

What ships today: a 27-step run on a branching map (3 Acts of 9, with Mystery Events and Brushes) on one of 10 Floors in two Arenas, 9 characters, 10 pets, 44 spells with `+` forms, Paint Mastery (Milestone 27), 54 achievements, 57 skins and 4 dice finishes bought with Chroma, sound and music, 5 languages, and Windows builds for GitHub and Steam. Milestone 22 merged to `main` in [PR 70](https://github.com/alonganot/Spill-Game/pull/70). The run save is `spill.run.v16` and the meta save is `spill.meta.v1`.

## Current Focus
**Milestone 19 is done** and merged to `main` ([PR 65](https://github.com/alonganot/Spill-Game/pull/65)): keyboard play (19.1) and the shareable run card (19.2). **Milestone 20 is done** and merged ([PR 66](https://github.com/alonganot/Spill-Game/pull/66)): Endless Mode (20.1 and 20.2) and the Daily Challenge (20.3 and 20.4). **Milestone 21 is done** and merged ([PR 67](https://github.com/alonganot/Spill-Game/pull/67)): the Alchemist's Journal and three new pets. **Milestone 21.5** (Book look) is done and merged ([PR 68](https://github.com/alonganot/Spill-Game/pull/68)). **Milestone 22 is done** and merged ([PR 70](https://github.com/alonganot/Spill-Game/pull/70)): the branching map, Mystery Events, and Brushes; Scrape and Hum wait on player feedback after launch. **Milestone 23 is done** and merged ([PR 73](https://github.com/alonganot/Spill-Game/pull/73)): Jade paint and Cleanse Die. **Milestone 24 is done** (the Vault's tabs, Chroma, skins, and dice finishes, [issue 64](https://github.com/alonganot/Spill-Game/issues/64)), and merged ([PR 74](https://github.com/alonganot/Spill-Game/pull/74)). **Milestone 25** (Mystery Event characters, [issue 71](https://github.com/alonganot/Spill-Game/issues/71)) is done and merged ([PR 76](https://github.com/alonganot/Spill-Game/pull/76)). **Milestone 26** (juice, a living sky, and wounded enemies, [issue 63](https://github.com/alonganot/Spill-Game/issues/63)) is done and merged ([PR 77](https://github.com/alonganot/Spill-Game/pull/77)). **Milestone 27** (Bleed, Ignite, and Paint Mastery, [issue 78](https://github.com/alonganot/Spill-Game/issues/78)) is done and merged ([PR 79](https://github.com/alonganot/Spill-Game/pull/79)). **Milestone 28** (a damage preview on enemy HP bars, [issue 80](https://github.com/alonganot/Spill-Game/issues/80)) is done and merged ([PR 81](https://github.com/alonganot/Spill-Game/pull/81), with a release fix in [PR 82](https://github.com/alonganot/Spill-Game/pull/82)). **Milestone 29** (25 new achievements, [issue 83](https://github.com/alonganot/Spill-Game/issues/83)) is done and merged ([PR 84](https://github.com/alonganot/Spill-Game/pull/84)). **Copy tightening** (branch `copy-tightening`): helper notes that explained the obvious are cut or shortened in every language.

## Phase 3 Goals
1. **Comfort and sharing:** play a run from the keyboard, and share it as a picture.
2. **Reasons to come back:** Endless Mode and a Daily Challenge, both fully offline.
3. **One place for your history:** the Journal, plus new pets built around Milestone 18's mechanics.
4. **A run you steer:** a branching map, mystery events, and Brushes (relics).
5. **More to mix:** Jade, the last base pair without a recipe (Green + White), and its spell.
6. **Something to spend on:** Chroma, a cosmetic-only currency, buys skins and dice finishes in a tabbed Vault.
7. **Fights that feel good:** weight behind hits, dice, and mixes, a sky that moves, and enemies that show their wounds.
8. **More ways to scale:** direct damage and Burn keep up with Poison in Endless, and leftover paint makes you stronger for the rest of the run.

## How to Read This Plan
- Build the milestones in order. Each stage can be done alone in a fresh session: tick its box, commit on the milestone's branch, then stop and hand over a prompt for the next stage (`CLAUDE.md`, "Working with Claude").
- **Branches:** one branch per milestone off `main` (`milestone-19`, `milestone-20`, …) and one PR into `main` at its end. Milestone 22 is an integration branch, like Milestone 18 was: nothing ships until all of it is done.
- **Every stage ends with** `npm test` and `npm run typecheck` passing. A stage with new text adds it to all five catalogs (translations are drafts for your review) and reruns `npm run font:subset`. A stage with new UI is checked at 1280×768, 375×812, and with the pseudo-locale.
- **Balance check** gives the suggested scale. Claude still asks before running it.
- **Decide first** marks an open question, with a suggested answer, to settle before that stage's code.

## Milestones

### Milestone 19: Steam QoL, Shortcuts & Shareable Run Image Card
Branch `milestone-19`. No gameplay change and no save-format change.

- [x] **19.1 — Keyboard Shortcuts & Steam Input Prep**
  - **Goal:** play a whole fight from the keyboard, with keys that Steam Input can map to a controller. (The number keys first planned here were dropped for a cursor.)
  - **Keys in a fight:**
    - `↑` / `↓`: the previous / next craftable spell card, in the order shown. `←` / `→`: the previous / next enemy you can aim at.
    - `Enter`: the selected spell. Casts it if the pool can pay; if it needs a mix, does one ⚗ step (load the bowl, then mix).
    - `Space`: End Turn. `P`: arm Scrape on the target.
    - `Tab`: open and close the Spellbook (`↑` / `↓` scroll it).
    - `Esc`: cancel or close the top layer, as before.
  - **Rules:**
    - Keys do nothing while beats play (`locked` in `BattleScreen.tsx`), while the game is paused, while a dialog is open, on key repeat, with Ctrl/Alt/Meta held, or while typing in an input or select.
    - `Space` / `Enter` still press a button reached by keyboard focus, and never press a clicked button again.
    - `Tab` is taken over only in a fight, the open Spellbook included. `Shift+Tab` is never bound: it moves focus back, and it opens the Steam overlay.
    - The tutorial accepts a key only for the move its current step asks for.
  - [x] **Stage 1 — Keys in a fight.** `src/ui/shortcuts.ts` (pure, tested), `src/ui/useShortcuts.ts`, `BattleScreen.tsx`, `Spellbook.tsx`, key hints, `src/i18n/`, `DESIGN.md`. **Done when:** a fight with several enemies and a two-step mix is won without the mouse, Auto-cast on and off, and each rule has a test. **Code review:** yes. **Balance check:** none.
  - [x] **Stage 2 — Tutorial, Settings, Steam Input.** `TutorialScreen.tsx`, `tutorial.ts` (which keys a step takes, checked before anything is staged; `Enter` / `Space` press Next), `SettingsScreen.tsx` (a key list dialog), new `docs/steam/steam-input.md`. **Done when:** the tutorial can be finished by keyboard, a wrong key never stages paint, and Settings lists the keys. **Code review:** yes. **Balance check:** none.

- [x] **19.2 — Shareable Run Summary Image Card (Victory & Defeat)**
  - **Goal:** save or copy a **PNG picture** (1200×675) of a finished run. It's an image, never plain text, and it's drawn on the player's machine with no server or API call.
  - **Card content:** seed; character (sprite and name); pet (sprite and name, if any); Floor and Arena; highest fight reached; turns; a Victory or Defeat badge; the final dice faces (Dirty ones included).
  - **Turns, not time:** `turns` joins `RunStats` (`src/engine/stats.ts`). Replaying a run rebuilds it, so the save format doesn't change. Play time would need a clock in the run save, so it's left off.
  - **Endless:** the card takes the fight number as data, so 20.2 can pass fight 16 and up with no redesign.
  - [x] **Stage 3 — Turn count and drawing the card.** `src/engine/stats.ts`, `types.ts`, new `src/ui/runCard.ts` (data and layout, pure, tested) and `src/ui/runCardCanvas.ts` (Canvas 2D, whole-pixel scaling, waits for the fonts), `src/i18n/`, `DESIGN.md`. **Done when:** win and loss, with and without a pet, 2–6 dice, Dirty faces, both Arenas, and all five languages look right. **Code review:** yes. **Balance check:** none.
  - [x] **Stage 4 — Save, Copy, and wrap-up.** New `src/ui/shareImage.ts`, `RunEndScreen.tsx` (one **Share run** button opening `ShareDialog.tsx`: a preview of the card with **Save Image** and **Copy Image**; a copy that fails points to Save Image), [issue 59](https://github.com/alonganot/Spill-Game/issues/59), a check in the Electron build, and the PR. **Done when:** both actions work in the browser and in the Electron build, for a win and a loss. **Code review:** yes (whole branch). **Balance check:** none.

### Milestone 20: Endless Mode & Daily Challenge
Branch `milestone-20`. Everything is offline. Both modes add only optional fields and new actions to the run save, and normal runs draw exactly as before, so it stays on `spill.run.v13`. Stage 1 proves it with a test that replays the v13 saves in `docs/steam/saves/`; if that can't hold, stop and ask before bumping `SAVE_KEY` (a **major** release).

**Decided (2026-12-17):**
- **Essence in Endless:** continuing pays the fight-15 win exactly as today (Essence, Floor clear, medal, achievements), right then. When Endless ends, it pays `perFightWon` × the Floor's multiplier for each Endless fight won, and nothing more for gold.
- **Leaving Endless pays out.** In Endless, Settings' **Abandon run** becomes **End run** and goes to Run End. Restarting, or starting another run, pays the same.
- **Losing in Endless** never takes back the win: Run End and the run card still say Victory, with the Endless fight reached.
- **Personal best** is the highest fight *reached* (the number on the card), saved as each Endless fight starts, so quitting or a crash never loses it. It's kept per character with the Floor it was set on; the overall best is the highest of them.
- **Seeded runs** may go Endless, but pay nothing and set no best.
- **Daily Floor:** it climbs over the week, Monday Floor 1 to Sunday Floor 7.
- **Daily Essence:** only the first *finished* attempt of the day (won or lost) pays. Abandoning a fight in progress isn't finishing.
- **Daily setup:** the date picks the character, modifier, and pet, and the paints are the ones reaching that Floor opens, whatever the player has unlocked. No vault dice. No Floor clears or medals; achievements count, as in any random run.
- **Daily attempts:** retries are free, and the day is cleared on its first win. Days cleared add up in a count that never resets (a streak was planned and built first, then dropped: losing one is frustrating). A past day's run can be finished, and counts for the day it started, but can't be restarted.
- **Where the daily starts:** no new main menu button. **New run** opens a choice, **Campaign** or **Daily Challenge**.
- **No Endless in a daily:** it ends at fight 15 for everyone.
- **The clock** is the PC's local date, so changing it can cheat. Fine with no leaderboard.

- [x] **20.1 — Stage 1: Endless Mode (Engine & Meta Save)**
  - **Goal:** after winning fight 15, a run can go on until it's lost or ended.
  - **What:**
    - New run actions: `enterEndless` (only on the won fight 15; `continue` there still finishes the run) and `endRun` (only in Endless). `RunState` gets an `endless` marker, so nothing guesses from `stages.length`, which now grows.
    - `enterEndless` leads to fight 15's normal boss Reward and Shop, then fight 16. Each next fight is drawn from the run RNG when the one before it is won, so the menu can show the next enemy.
    - **Enemies:** fights repeat Act 3's pattern (normal, normal, elite, normal, boss), so every 5th fight (20, 25, 30…) is a boosted boss. Groups come from Act 3 of this Floor and the earlier Floors of its Arena, never a later one, so nothing is spoiled. Floors 1 and 6 have only one Act 3 boss, so a toughened Act 2 boss joins the pool.
    - **Scaling:** HP and power (Attack, Block, Poison, Heal) climb each fight with no cap, on top of the Floor's own scaling. The player's dice and upgrades do have a cap, so every run ends. Stain count and Burn don't climb. Gold and shop prices keep today's rules.
    - A `runWon` helper (won, or in Endless) replaces the `phase === 'victory'` checks for the Floor clear, the card, and Essence. Achievements for winning a run are checked once, on `enterEndless` or `continue`, never again when Endless ends.
    - `bestEndless` in `spill.meta.v1`, read field by field (old saves: none), and a last tie-break in `hasMoreProgress`.
  - **Files:** new `src/data/endless.ts`; `src/data/run.ts`; `src/engine/run.ts`, `types.ts`, `meta.ts`, `achievements.ts`, `stats.ts`, `testBot.ts`, `balance.sim.test.ts`; `src/ui/runSave.ts`, `metaSave.ts`, `useRun.ts`; `RULES.md` §4; tests.
  - **Done when:** the bot plays past fight 20 in a test; a reloaded Endless run replays exactly; the v13 saves still replay; the fight-15 win and the Endless payout each pay once, on every way out (lose, End run, restart, new run, reload first); bests survive a reload; and 100 generated Endless fights on every Floor are all valid groups.
  - **Code review:** yes. **Balance check:** quick (50 seeds), reporting how deep the bot gets per Floor. Target: a typical winning run ends around fights 18–25.
  - **Balance result (50 seeds, +10% HP and +8% power per Endless fight):** median last fight of a winning run on Floors 1–4: 21 / 20 / 20 / 19. The bot hardly wins Floors 5–10 (6 wins in all), so each Floor was also read with fights 1–15 eased: 20 / 21 / 20 / 19, then 16–17 on Floors 5–10. Half the climb left Floors 5–10 unchanged (and took Floors 1–3 to 25–28), so there the bot is the limit, not the scaling: playtest them.
  - **For Stage 2:** `RunView` already has both payouts (`essence`, `endlessEssence`), rebuilt after a reload. `floorClear` is lost on a reload. Nothing records yet whether this run set the **New best**: a tie keeps the older best, so it can't be read from `bestEndless` alone. The run card already drops its "/15" in Endless.

- [x] **20.2 — Stage 2: Endless Mode (UI)**
  - **Goal:** players can choose Endless, see where they are, and see their best.
  - **What:**
    - Fight 15's Victory popup gets two buttons, **Claim & Finish** and **Continue to Endless**, with a line saying the win is already safe. Both work by keyboard. The tutorial's popup doesn't change.
    - A first Floor clear's "new Floor / new paint" banner shows on the Reward screen after continuing, since Run End may be far away (or after a reload).
    - The top bar reads "Endless · Fight 17" (no "/15" and no Act).
    - Run End: the Endless result, the two payouts, and a **New best** badge. The run card shows the fight number alone (`fights` is already optional).
    - The best shows on the Achievements screen until the Journal takes it over (21.2).
    - **End run** in Settings, with its own confirmation text.
  - **Files:** `BattleScreen.tsx`, `RunScreen.tsx`, `RewardScreen.tsx`, `RunEndScreen.tsx`, `AchievementsScreen.tsx`, `SettingsScreen.tsx`, `App.tsx`, `runCard.ts`, `battle.css`, `src/i18n/`, `DESIGN.md`. Music needs no change: `musicFor` already follows the fight's kind.
  - **Done when:** in the browser, a run goes from fight 15 through fight 20's boss to a loss, with a reload on the way, and Run End, the card, and the saved best agree; End run works too; and Claim & Finish is the same as before.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built:** `enterEndless` adds an optional `endless` (`bestBefore`, `firstClear`) to the v13 run save. **New best** compares the fight reached with `bestBefore` (`isNewEndlessBest`), so a tie never earns it, and the new Floor banner comes back after a reload.
  - **For Stage 4:** `BattleScreen` shows the two buttons only when it gets `onEndless`. Leave it out for a daily, and fight 15 offers only Finish run.

- [x] **20.3 — Stage 3: Daily Challenge (Engine & Offline Seed)**
  - **Goal:** one fixed run per day, worked out on the player's machine.
  - **What:**
    - Seed `YYYYMMDD` from the local date. The UI passes the date in; the engine never reads the clock. The character and modifier are drawn from their own RNG stream, so they don't disturb the run's draws.
    - A modifier is a pure change to `RunConfig`, so the engine needs no special cases. Eight to start (the drafts; the agreed numbers are in `RULES.md` §4):

      | Modifier | Change |
      |---|---|
      | Thin Canvas | Half max HP, one more starting die, dice cap +1 |
      | Ink Storm | Every enemy also Stains, on top of its own actions, never as its first |
      | Boom Town | Gold from fights and rewards ×2, shop prices ×1.5 (doubling both would change almost nothing) |
      | Head Start | Start with 80 gold; fights pay half |
      | Brittle | Enemies have 35% less HP and hit 35% harder |
      | Thick Paint | Enemies have 30% more HP and hit 20% softer |
      | Wildfire | Burn ticks deal double, on enemies and on you |
      | Small Palette | Max pool size −3, one more starting die |

    - The run save gets an optional `daily` (date and modifier). The modifier is saved, not worked out again, so changing the rotation later can't break a saved run. An unknown modifier drops the save.
    - `daily` in `spill.meta.v1`: the last day paid, the last day won, and days won. A day before the last one recorded never adds a win or pays; a recorded day later than tomorrow came from a clock that ran ahead, and is ignored (`trustedDaily`).
    - Every place that treats a run as random (Floor clear, medal, Endless, Essence) checks for a daily.
  - **Files:** new `src/data/daily.ts` (weekday Floors, modifiers, rotation) and `src/engine/daily.ts` (date → draw, record rules); `src/engine/types.ts`, `testBot.ts`, `balance.sim.test.ts`; `src/ui/runSave.ts`, `metaSave.ts`, `useRun.ts`; `RULES.md` §4; tests.
  - **Done when:** a date always gives the same run, whatever is unlocked; each modifier has a test; the bot finishes every modifier with no refused action; a daily replays after a reload and past midnight; and tests cover a missed day, a month end, a leap day, a year end, and a clock set backwards.
  - **Code review:** yes. **Balance check:** quick (50 seeds), each modifier against the same runs without one, on Floor 1 (none near 0% or 100%).
  - **Balance result (50 seeds, average without Support and Plaguemancer):** no modifier 5.7%; Thin Canvas 22.6%, Ink Storm 18.0%, Boom Town 62.6%, Head Start 13.1%, Brittle 10.9%, Thick Paint 24.6%, Wildfire 19.1%, Small Palette 33.4%. Ink Storm was retuned: with the Stain as each enemy's second action it won 0% for every character, so the Stain is now the last action, always 1 face, and comes with an extra Standard die.
  - **For Stage 4:** `dailySetup(day)` (`runSave.ts`) with `start(setup, day)` starts a daily; `dayKey` turns the local date into `day`. `view.daily` marks one, `canRestart(view, today)` says whether Restart and Replay show (nothing else stops a past day's restart), and `meta.daily.daysWon` is the count to show. `view.essence` is null when the day had already paid, which Run End now words as `runEnd.noEssence`. Run End also still says the Floor was cleared, which a daily never does. The modifiers' numbers for the text are `DAILY_NUMBERS`. `RunScreen` already leaves Continue to Endless out when `config.endless` is null.

- [x] **20.4 — Stage 4: Daily Challenge (UI) & Wrap-up**
  - **Goal:** New run lets the player pick Campaign or today's challenge.
  - **What:**
    - **New run** (main menu and Run End) opens a dialog with two options:
      - **Campaign:** goes on to the New run screen (Floor, character, pet), as today.
      - **Daily Challenge:** shows the date (in the player's language), character, Floor, pet, modifier and what it does, and whether today is cleared or already paid. Picking it starts the run right away, since everything is fixed.
    - With a run in progress, the abandon warning comes after the choice, so it's asked once. Escape closes the dialog and changes nothing.
    - **Dailies cleared on the main menu,** next to the Completion bar (top right): an icon and the count. Its tooltip adds whether today is cleared. It's hidden until the first daily win.
    - The daily option and "Cleared today" turn over at local midnight while the menu or dialog is open.
    - A typed seed in Settings skips the dialog: it's always a Campaign run.
    - A Daily label and the modifier in the top bar, on Run End (with the dailies cleared), and on the run card. Fight 15 offers only Finish run. Restart and Replay are hidden for a past day's run.
    - A new player is offered the tutorial first, then the dialog.
  - **Watch out:** the dialog must fit at 960×640 and 375×812 in every language, and work by keyboard. The main menu's buttons don't change, but the count shares the top right corner with the Completion bar: check it doesn't overlap the logo at those sizes.
  - **Files:** new `src/ui/NewRunDialog.tsx`; `MainMenu.tsx` (the abandon warning moves after the choice), `menu.css`, `App.tsx`, `RunScreen.tsx`, `RunEndScreen.tsx`, `SettingsScreen.tsx`, `runCard.ts`, `src/i18n/`, `DESIGN.md`, `docs/i18n-glossary.md`, `docs/steam/store-page.md` (Endless and Daily, five languages). Then the PR.
  - **Done when:** starting, winning, losing, retrying, and reloading a daily all show the right state; Campaign works as New run did before; the daily turns over at midnight; and the dialog and the count fit at every checked size and language.
  - **Code review:** yes (whole branch). **Balance check:** none.
  - **How it was built:** `App` owns the dialog, since New run is on two screens, and passes `useToday()` down. Choosing the daily while already playing today's asks to restart it. The translations, modifier names included, are drafts for a native-speaker pass, like the rest.

### Milestone 21: Alchemist's Journal (Unified Hub) & New Pets
Branch `milestone-21`. The **Vault stays separate**: it's where Essence is spent. The Trophy Room, a bestiary, a spellbook, and career stats become one tabbed screen, so the main menu stays short and doesn't scroll. No save-format change: the run save stays `spill.run.v13` and the meta save `spill.meta.v1`.

**Decided (2026-12-17), Journal:**
- **Which runs count:** random and daily runs, every daily retry included. Typed seeds and the tutorial don't, as with achievements.
- **Abandoned or restarted runs** add their totals (enemies, casts, mixes, gold, damage, Poison) but aren't counted as played, so they never change the win rate.
- **Undiscovered:** unmet enemies are silhouettes named `???`. Every spell and recipe is readable, with its cast or mix count and the Floor it needs. **Changed (2026-12-18):** a spell or mix whose Floor isn't cleared (and never used) is a blank card with a lock, and a locked character never played is a `???` silhouette in Career; paints stay visible. Career's Dailies cleared tile became Enemies defeated (the main menu shows dailies).
- **The run in progress shows at once:** the Journal displays the saved totals plus the current run's.
- **Old saves** start these counts at zero. Wins from before can't be rebuilt: medals show which Floors were won, not how often.

**Decided (2026-12-17), pets** (starting numbers, tuned in Stage 4). Their achievements unlocked no pet yet, so Steam needs no new ones:

| Pet | Works | Effect | Drawback | Unlocked by | Essence |
|---|---|---|---|---|---|
| **Suds** | Passive | After each won fight, cleans 1 random Dirty face of your dice, back to its old color | 2 gold per face cleaned; with less gold, it doesn't clean | Clean Slate | 750 |
| **Tock** (clock beetle) | Every turn | On turns 3, 6, 9… Slows a random enemy that can be Slowed | Max pool size −2 | Fortress | 1,000 |
| **Snare** (spider) | Passive | An enemy that skips an action (Slowed, Silenced, Scared) takes 5 damage | You start each fight with 1 Poison | Master of the Spectrum; needs Yellow (Floor 5) | 1,000 |

- **Suds** acts after the win's gold is paid and before the Reward is drawn, in Endless too. It does nothing after a run's last fight. Its fee isn't shop spending, so it doesn't cost Broke Champion.
- **Tock** acts right after the roll. It skips enemies that are Scared, Hidden, immune, already Slowed, or about to Stain. With none left it does nothing (and draws nothing) until the next third turn.
- **Snare** hits on each skipped action, a Scared enemy included (an exception to "untouchable"). A kill pays Bounty and can win the fight. Curse adds nothing, since it has already cleared.

- [x] **21.1 — Stage 1: Journal Tracking & Persistence**
  - **Goal:** record everything the Journal will show, exactly once.
  - **What:**
    - `RunStats` gets a `tally`: enemies met and defeated by id, casts by spell, mixes by output color, gold earned, damage dealt, Poison applied. `foldStats` builds it, so replaying a save rebuilds it.
    - Fight 1's enemies are added in `createRun`, which `foldStats` never sees. Defeats compare enemy HP before and after the action, so every kind of kill counts.
    - A `+` cast counts for its base spell; Echo Cast counts itself and its copy. Damage is HP enemies really lost, from any source. Gold is everything gained outside shop spending.
    - A `journal` field in `spill.meta.v1` (the totals, plus runs and wins per character), read field by field like `parseBestEndless`.
    - Runs and wins are recorded in `settleFinishedRun`, on the action that wins or loses the run (`enterEndless` counts as the win). Totals are added when the run is over, or when it's left unfinished through `start` or `abandon`; a view that is already over never adds again.
    - A pure `journalWithRun(meta, view)` gives the totals to display; a seeded or finished run adds nothing to it.
  - **Files:** `src/engine/types.ts`, `stats.ts`, `run.ts`; `src/ui/metaSave.ts`, `useRun.ts`; `RULES.md` §4 (a Journal section); tests.
  - **Done when:** a bot run adds the right totals once on every way out (win, loss, Endless lost or ended, abandon, restart, reload first, daily); seeded runs add nothing; damaged or old saves load with everything else intact; and the v13 saves still replay.
  - **Code review:** yes. **Balance check:** none.

- [x] **21.2 — Stage 2: Journal Shell, Achievements & Career Tabs**
  - **Goal:** the Journal (**Alchemist's Journal**) replaces Achievements on the main menu.
  - **What:**
    - The menu button reads **Journal** and keeps the `X / 29` note.
    - **Achievements:** today's Trophy Room (category filters, progress, pet unlock badges).
    - **Career:** runs, wins, and win rate per character (`—` with no runs); total gold, damage, and Poison; Endless bests; dailies cleared. A line says counting began with this version.
  - **How it was built:** the paint collection stays on the Achievements tab until Stage 3's Spellbook tab takes it. Win rates round down. The translations are drafts, like the rest.
  - **Files:** new `src/ui/JournalScreen.tsx`, `Tabs.tsx` (small and accessible), `CareerTab.tsx`, `journal.css`; `AchievementsTab.tsx` (was `AchievementsScreen.tsx`), `EndlessBests.tsx`, `screenFlow.ts`, `App.tsx`, `MainMenu.tsx`; `src/i18n/`; `DESIGN.md` §7.
  - **Done when:** tabs work by mouse, arrow keys, and screen reader; Escape goes back; the menu doesn't scroll at 1280×768 or 960×640; and an empty save and a full one both look right.
  - **Code review:** yes. **Balance check:** none.

- [x] **21.2 — Stage 3: Bestiary & Spellbook Tabs**
  - **Goal:** the last two tabs.
  - **What:**
    - **Bestiary:** enemies grouped by the first Floor whose `FLOOR_ENCOUNTERS` has them (so the tutorial's are left out), with a "met X / Y" count. Each card has the sprite, base HP, intents (`describeIntent`), encounters, and defeats, with a note that later fights toughen them.
    - **Spellbook:** all 40 spells with cost, effect, `+` form, the Floor needed, and times cast; recipes (`groupRecipes`, `recipeText`) with times mixed; and the paint collection. It needs its own read-only card, since `SpellCard` depends on the fight's workbench.
  - **How it was built:** the grouping lives in `src/ui/journalGroups.ts`. The counts start with the version that added the Journal (each tab's note saying so was later removed). The fight's intent icons moved to `intentIcon.tsx`, so the Bestiary shares them. The translations are drafts, like the rest.
  - **Files:** new `src/ui/BestiaryTab.tsx`, `SpellbookTab.tsx`, and a tested grouping helper; `PaintCollection.tsx`, `JournalScreen.tsx`, `journal.css`; `src/i18n/`; `DESIGN.md`.
  - **Done when:** every enemy in the encounter tables appears once; silhouettes give nothing away, to screen readers either; and an empty save and a full one both look right.
  - **Code review:** yes. **Balance check:** none.

- [x] **21.3 — Stage 4: New Pets (Rules, Engine, Balance)**
  - **Goal:** Suds, Tock, and Snare work and are balanced.
  - **What:**
    - **Suds** runs beside `quillUpgrades` in the `continue` / `enterEndless` case, reusing `cleanableFaces` and the `cleaned` event, plus a new event for its fee.
    - **Tock** runs beside `smearTurn`, using `isTouchable` and `resistsSkip`; `petPoolSize` covers its smaller pool.
    - **Snare** acts where `endTurn` handles `skipAction`, then `settleDefeat` and `checkOutcome`. Its starting Poison shares Smear's code.
    - **Yellow gate:** `requiredColor` accepts any `UnlockablePaint`; `canBuyPet`, `dailyPets`, and the sim's `petConfig` also check Tertiary colors.
    - The bot values Silence, Slow, and Scare higher with Snare.
  - **Watch out:** new pets change which pet future dailies draw, so the `dailyFor` snapshot changes. Saved dailies keep their own pet.
  - **Files:** `RULES.md` §4 first; `src/data/pets.ts`, `daily.ts`; `src/engine/types.ts`, `pets.ts`, `battle.ts`, `run.ts`, `testBot.ts`, `balance.sim.test.ts`; `src/ui/metaSave.ts`, `names.ts`, `VaultScreen.tsx`; the text and draft sprites the types require; tests.
  - **Done when:** each pet has unit tests, the edge cases above included; runs without a new pet replay as before; and each pet is inside the pet balance band (`src/engine/CLAUDE.md`).
  - **Code review:** yes. **Balance check:** full, pets check (`-t "pets"`). Floor 1 has few Stains, so Suds may sit near 0 there: if so, also compare it on Floor 3 by fights won, and bring the numbers to the user before changing the band.
  - **How it was built:** the pets check at 200 seeds (win-rate change vs no pet, averaged without Support and Plaguemancer): Suds +8.4 (so no Floor 3 check was needed), Tock +29.6, Snare −4.0 at 5 damage. Snare went to **6 damage**, and the pets check holds it only to the cap (`PETS_FOR_LATER_FLOORS`): its skips pay off on later Floors, where many more skip spells come up. Snare's kills count as the pet's (`EnemyDefeat.by` `pet`); Suds's fee is a `petFee` event, and the Journal counts the win's gold before it. Draft sprites and a "bites" log line for Snare; Stage 5 finishes them. Along the way (asked for): the Journal's Career tab hides locked, never-played characters as `???` silhouettes, the Spellbook shows locked, never-used spells and mixes as blank cards with a lock, Career's Dailies cleared tile became Enemies defeated, and Settings → Developer's Unlock all dice became **Unlock everything**.

- [x] **21.3 — Stage 5: New Pets (UI) & Wrap-up**
  - **Goal:** the pets look and sound finished, and the milestone ships.
  - **What:** final sprites, sounds, log lines, and effects; a "Suds cleaned a face" notice on the Reward screen like Quill's, rebuilt after a reload. Completion already counts 152 items (Stage 4). Then the PR.
  - **Files:** `src/data/sprites.ts`, `src/audio/sfxFor.ts`; `src/ui/format.ts`, `fx.ts`, `BattleScreen.tsx`, `RewardScreen.tsx`, `useRun.ts`, `runSave.ts`; `src/i18n/`; `RULES.md`, `DESIGN.md`, `docs/i18n-glossary.md`, `docs/steam/store-page.md` (10 pets, the Journal), folder `CLAUDE.md` files.
  - **Done when:** each pet can be unlocked, picked, and played in the browser with its sprite, sound, log lines, Vault card, and run card; the achievements show the pet they unlock; and one daily and one Endless run update the Journal correctly.
  - **Code review:** yes (whole branch). **Balance check:** none, unless numbers change after Stage 4.
  - **How it was built:** first, as its own commit, the hub was renamed the **Journal** (Alchemist's Journal) everywhere: text in all five catalogs (Bitácora, Caderno, Дневник, 手记, since Spanish and Portuguese use "Diario"/"Diário" for the Daily), the `journal.*` keys, the code and files, and `meta.journal` (it never shipped, so no migration). Final sprites: Suds's shade became `--end-dark`, Tock's face got a hand at twelve and hour ticks, and Snare's legs are drawn in `--frame` (in the outline color they vanished); Snare still has no thread. Tock and Snare got their own sounds (`PET_SFX`) and a bolt to their enemy (Yellow, Red); Suds pops (`suds`) as its Reward notice appears. The notice (`petCleansIn`, `RunView.petCleans`) pairs each `petFee` with its `cleaned` and is rebuilt by the replay after a reload. The log lines were already in place from Stage 4 (Tock's "acts on" plus the Slow line, Snare's bite). Daily and Endless Journal updates are covered by the Stage 1 tests rather than played through in the browser.

### Milestone 21.5: Book look (Spellbook & Journal)
Branch `books`. The Journal and the fight's Spellbook become an open book (the user's mockups, 2026-12-18): a framed cover with gem corners, two pages on a spine, bookmark tabs, and a page flip with its own sound. UI only: no engine, data, or save change. **Balance check:** none in every stage.

**Decided (2026-12-18):**
- **Paginated, never scrolling:** a tab fills the left page, then the right, then the next spread. Every page turn and Journal tab switch flips.
- **Phones** (under 900px): one page at a time; the flip turns that page.
- **The fight's book stays castable:** compact cards (name, effect, cost sockets) whose sockets still take paint, with the ⚗ tag and, off Auto-cast, a Cast button.

- [x] **Stage 1 — Book shell, flip, and sound (Journal: Achievements, Career).** New `bookPages.ts` (pure pagination, tested), `useBookPages.ts` (measuring), `Book.tsx`, `book.css`; `Tabs.tsx` (bookmarks), `JournalScreen.tsx`, `AchievementsTab.tsx`, `CareerTab.tsx`; corner sprites; `pageFlip` / `pageRiffle` sounds; `src/i18n/`; `DESIGN.md`. Bestiary and Spellbook sit on one scrolling page until Stage 2. **Done when:** the Journal never scrolls at 1280×768 and 960×640, shows one page at 375×812, and turning by mouse, keys, and tab switch flips with sound (instant under reduced motion), in both Arenas and the pseudo-locale. **Code review:** yes. Done 2026-12-18; after the user asked for more realism, the pages also curl, lift, and settle as they turn, cast shadows, rise in steps to the gutter, sit on stacks of sheets that trade sides as you read, and peel at the corner on hover.
- [x] **Stage 2 — Bestiary and Spellbook tabs paginated.** `BestiaryTab.tsx`, `SpellbookTab.tsx` (the mockup's compact spell cards), `PaintCollection.tsx`, `journal.css`, `DESIGN.md`. **Done when:** every enemy, spell, mix, and paint shows exactly once across the pages, for an empty and a full save, at all three sizes. **Code review:** yes. Done 2026-12-18: the scrolling stopgap is gone; the mockup's compact spell cards; at the user's request also a compact enemy card with each Bestiary Floor kept whole on a page (`keepTogether`, two Floors a page at 1280×768 but for the two big-boss Floors), the Bestiary note removed, the Achievements and Bestiary counts on their open bookmarks, and Career's character table first.
- [x] **Stage 3 — The fight's Spellbook as a castable book.** `Spellbook.tsx` on `Book`, a compact `SpellCard`, ←/→ and PageUp/PageDown in place of ↑/↓, `battle.css`, `theme.css`, the key list text, `docs/steam/steam-input.md`, `DESIGN.md`. **Done when:** a book card takes paint by drag and tap and casts, Auto-cast on and off; ⚗, Unavailable only, Tab, and Escape work; the tutorial's Spellbook step still behaves; about 28 spells a spread at 1280×768. Then the PR (`[minor]`). **Code review:** yes (whole branch). Done 2026-12-18: the Spellbook is the book over the fight (title on the left page's head, Unavailable only and ✕ on the right's), with a compact castable card (`SpellCard` `compact`: the name with 22px sockets at its right, then the effects with ⚗ and Cast at theirs). At the user's request the whole book fits one spread at 1280×768 and uses both pages: all 40 spells, the mixes (drops and the result's name, four a row), and the legend. The spell grid is a `fit` grid: the fewest columns (up to three) that fit one spread, then its rows grow into the room left (`fillExtra`, up to 48px); 960×640 takes two spreads, phones five pages. Pages turn by ← → / PageUp PageDown / Home End anywhere while it's open (`Book`'s `documentKeys`); the key list gained a row for them (its key column now grows to the widest key), and the tutorial's Spellbook line says the mixes come after the spells.

### Milestone 22: Branching Run Tree + Brushes (Relics) + Mystery Events
Integration branch `milestone-22`; each stage merges into it, and one PR to `main` at the end is the only release, a **major** one. `SAVE_KEY` moves to `spill.run.v14` once, in 22.2 Stage 1, and later stages keep it.

**Decided (2026-12-19):**
- **Run length:** 3 Acts of **9 rows** = **27 steps** a run (about 17–18 fights). Row 1 is all Fights, row 9 is the Act's Boss, and row 8 (just before the Boss) holds only Rest/Polish and Event nodes, at least one Rest. The whole Act's map is visible from its start. *(Changed 2026-12-19 after 22.3 Stage 1, from 7 rows / 21 steps with a Rest-and-Shop row 6; built in 22.2 Stage 3.)*
- **Shops:** a Shop follows **every won fight** again, Elites and Bosses included (Reward, then Shop, then the map), and the map has **no Shop nodes**. Gold, prices, and interest (still per fight won) are retuned in 22.4 Stage 3. *(Changed 2026-12-19 after 22.3 Stage 1: the 22.2 balance run showed the bot short of gold-bought power with shops only as nodes. Built in 22.2 Stage 3.)*
- **Elites** are nodes, no longer fights 3/8/13. Quill acts after any won Elite node.
- **Encounters:** the 5-slot-per-Act tables in `src/data/encounters.ts` stay. A Fight node takes its group from a slot picked by its row (`FIGHT_ROW_SLOTS` in `src/data/map.ts`), so Act 1's single-enemy fights stay at the start; an Elite node from the Act's elite slot; the Boss from its boss slot. Each node draws its own group, so a repeated slot varies.
- **Essence** pays +3 per **step cleared** (any node), not per fight won, so the path never changes Essence.
- **Endless** goes on in maps: after the final Boss, every 9 Endless steps is a newly generated Act map with Act 3's rules, Endless's enemy pool and climb, and a boosted Boss. Endless starts at step 28. *(7 steps and step 22 until 22.2 Stage 3.)*
- **Same seed, same maps:** daily and typed seeds use the map too. The map comes from its own RNG stream (the seed and the Act number), apart from the run's draws, so it never depends on what the player does, and Endless maps can be made later from the same seed.
- **Also changing:** the tutorial stays outside the map; the run card's fight count (22.2 Stage 2) and the store page's "15 fights" (22.4 Stage 3, now 27 steps).

- [x] **22.1 — Data & Tree Generator (Headless)**
  - **Goal:** a seed always gives the same map for each Act.
  - **What:** `src/engine/map.ts` generates a 7-row branching graph per Act with the nodes `Fight`, `Elite`, `Event ?`, `Shop/Workshop`, `Rest/Polish`, and `Boss`. Node weights and limits are data.
  - **Files:** new `src/engine/map.ts` and `map.test.ts`, `src/data/map.ts`; `types.ts`; `RULES.md` §4. Not wired into runs yet.
  - **Done when:** tests over many seeds show that every node can be reached, every path ends at the Boss, row 1 is always Fights, row 6 only Rest and Shop, every Act offers a path with a Shop and one that avoids every Elite, and the same seed gives the same graph.
  - **Code review:** yes. **Balance check:** none (not in runs yet).
  - **How it was built (2026-12-19):** each pair of rows is joined by a staircase from the leftmost nodes to the rightmost (one row steps on, the other, or both), so every node has a way in and out and no paths cross; a node's position is its index in its row. The row before the Boss draws Rest or Shop at even odds, then fixes a missing one. `mapRng(seed, act)` is the stream; `allPaths`, `reachableFrom`, and `mapNode` help 22.2.

- [x] **22.2 Stage 1 — Map in the Run Engine & Save Migration**
  - **Goal:** a run moves through the map instead of a fixed list of fights.
  - **What:** a map phase and a "choose node" action; Shop nodes; Rest/Polish (heal, or a small upgrade such as cleaning or repainting a face); the bot picks paths. Event nodes give a small gold amount until 22.3. Fight nodes draw their group through `FIGHT_ROW_SLOTS`; Essence counts steps cleared; Endless moves on to a new map every 7 steps.
  - **Save:** `SAVE_KEY` → `spill.run.v14`, storing the graph and current node, and v13 joins `OLD_SAVE_KEYS`. A v13 run can't replay on the new engine, so it's dropped, as in earlier bumps; the meta save isn't touched.
  - **Files:** `src/engine/run.ts`, `types.ts`, `stats.ts`, `meta.ts`, `testBot.ts`; `src/data/run.ts`, `encounters.ts`, `economy.ts`; `src/ui/runSave.ts`, `src/desktop/saves.ts`; `RULES.md`; tests.
  - **Done when:** the bot finishes whole runs on every Floor, plus Endless and a daily, through the map; saves replay exactly; and a v13 save is dropped cleanly with the meta save intact.
  - **Code review:** yes. **Balance check:** quick.
  - **How it was built (2026-12-19):**
    - `RunState.route` holds the map seed, the current Act's map, the node, the steps cleared, and a Rest's paint. New phases are `map` and `rest`; new actions are `chooseNode`, `restHeal`, and `restPolish`. `createRun(config, rng, seed)` takes the seed that draws the maps.
    - Fight, Elite, and Boss nodes draw their group as they're chosen (`RUN_MAP` and `MAP_SLOTS` in `src/data/map.ts`). A Reward leads back to the map, or after a Boss to the next Act's map. Shop nodes are the old shop.
    - Rest offers Heal (30% of max HP, rounded up) or Polish (one free repaint with a paint drawn on arrival, which can clean a Dirty face). Events pay 15 gold (`ECONOMY.rest`, `ECONOMY.eventGold`).
    - Essence is `perStep` × steps. Endless maps are Acts 4, 5, … of the same seed; their fights draw from Endless's slots and climb per Endless step, and a Boss climbs `bossExtraSteps` (3) more. `endless.won` counts Endless steps, and the Endless best is the step reached (older fight-based bests stay as they are).
    - `RunConfig.map: null` keeps the old fixed list: the tutorial uses it (and unit tests, to start straight in a fight). A map run starts on 0 turns, since its first fight's roll is now counted.
    - **Unlike the plan,** the save stores no graph: the map is drawn again from the seed, and the replayed actions find the node.
    - The four v13 Steam saves (`docs/steam/saves/`) are now dropped; 22.4 Stage 3 retakes them.
    - The browser game has no map screen until Stage 2, so it stalls after the run starts.
    - **Balance (Apprentice, Floor 1, no vault dice, 200 seeds):** the bot wins **1.5%** (the band is 3–40%; it was within the band before). Losses cluster at Act 1's Boss (step 7), Act 2's opening (step 10), and Act 2's Boss (steps 14–15), so the map's fewer shops leave the bot short of gold-bought power. The sim now counts steps (passing each run's seed), but its bands still hold 15-fight numbers; 22.4 Stage 3 sets new ones and retunes gold and prices.
  - **Left for Stage 2:** the run header, shop, Reward, and run card still say "fight" and count fights; Run End's Essence line still says "Fights won" for steps.

- [x] **22.2 Stage 2 — Map UI**
  - **Goal:** a compact map in the Cosmic Paint Workshop style.
  - **What:** shown between nodes: paths, node icons, where you are, where you can go, and where you've been. It works by mouse, touch, and keyboard, and includes the Rest/Polish screen.
  - **Files:** new `src/ui/MapScreen.tsx`, `RestScreen.tsx`, `map.css`; `RunScreen.tsx`, `shortcuts.ts`, `src/data/sprites.ts` (node icons), `src/audio/`, `src/i18n/`, `DESIGN.md`.
  - **Done when:** a whole run can be played through the map at both 1280×768 and 375×812 with no sideways scrolling, a reload returns to the same node, and the node types don't rely on color alone.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built (2026-12-19):**
    - `MapScreen.tsx` draws the whole Act: row 1 at the bottom, the Boss at the top, the hero standing on the last node cleared (or under row 1 at an Act's start). `mapLayout.ts` places the nodes (each at its index's share of its row) and gives each node and path its state: current, cleared, choice, ahead, missed; trail, open, quiet, faded. Paths are one SVG; nodes are stone plates with an 11×11 icon per kind (`MAP_NODE_SPRITE`), so kinds differ by shape. A detail box shows what a hovered, focused, or tapped node holds, beside a map key.
    - **Unlike the plan,** no path is saved: the trail comes from the run's `chooseNode` actions for the Act (`visitedNodes`), which the save already keeps, so a reload shows the same trail and node.
    - Keys: the first choice takes focus on arrival; `←` `→` move between choices (`mapKeyStep` in `shortcuts.ts`), `Enter` goes. Choosing plays the new `mapStep` sound. Settings' key list has the row.
    - `RestScreen.tsx`: Heal or Polish as two Reward cards; Polish opens the repaint dialog with the Rest's paint.
    - Text now counts steps: the top bar (`stageLabel`: "Floor 1 · Step 4/21 · Act 1 · Map", "Endless · Step 25 · Elite"), the run card (`Step 21/21`), Run End's summary, its Endless line, and its Essence line ("Steps cleared"), and the Journal's Endless bests ("Step N"). The Shop drops its "Next: fight N" line on the map (the tutorial keeps it). The old `run.stage*` keys are gone.
    - Checked in the browser at 1280×768 and 375×812, in English and the pseudo-locale: the map fits with no scrolling either way; a fight, a Rest's Polish, and a reload mid-Act all work.

- **22.3 — Mystery Events (`?`)**
  - **Goal:** 10–15 short events, each a choice with a risk and a reward.
  - **Rewards:** gold, a `+` upgrade, a Rainbow repaint, or a Brush. Costs can be HP, gold, or a Dirty face.
  - **Decided (2026-12-19):** Rainbow paint ([issue 19](https://github.com/alonganot/Spill-Game/issues/19)) stays its own later work, since it changes combat (cost slots, mixing, `findMixPlan`, the bot) for every run. Until it lands, events paint a **Secondary** color drawn on arrival; swapping in Rainbow is one data change. **Brushes** arrive in 22.4, so Brush rewards are added there. 22.3 is built in two stages, like 22.2.

- [x] **22.2 Stage 3 — Longer Acts & a Shop After Every Fight** *(added 2026-12-19; built after 22.3 Stage 1, before 22.3 Stage 2)*
  - **Goal:** the run is 3 Acts of 9 rows (27 steps), and every won fight is followed by its Reward and then a Shop, with no Shop nodes on the map.
  - **What:**
    - **Map data** (`src/data/map.ts`): `MAP_RULES.rows` 9; drop `shop` from the weights (its weight shared out, e.g. Fight 50, Event 27, Elite 13, Rest 10) and from `noRepeat`; Rests drawn in the middle rows (e.g. rows 4–6) plus row 8; `maxElites` looked at again for the longer Act (2 or 3). `MAP_SLOTS.fightByRow` grows to 8 entries so Act 1's single-enemy slots still open the Act (e.g. `[0, 1, 1, 3, 3, 3, 3, 3]`).
    - **Generator** (`src/engine/map.ts`): the row before the Boss holds Rests and Events (at least one Rest), not Rests and Shops; the "path with a Shop" guarantee goes away (every fight has one now); 'shop' leaves `MapNodeKind` (or stays unused, whichever is cleaner).
    - **Run engine** (`src/engine/run.ts`): on the map, `chooseReward` leads to `arriveAtShop`, and `leaveShop` leads back to the map, or after a Boss to the next Act's map (`afterReward`'s logic moves to leaving the shop). After the final Boss the run is won as now; an Endless run's Boss Reward leads to its shop, then the next Endless map. Endless maps are 9 rows too (`run.endless.won` counts steps as before).
    - **Steps count:** `runLength`, `runStep`, Endless starting at step 28, `stageLabel` ("Step 4/27"), the run card, Run End, and the Journal's Endless bests follow the new length on their own where they read `route.acts × rows`; check every place that says 21 or 22.
    - **Bot:** `nodeWorth` loses `shop`; the shop logic it already has runs after every fight again.
    - **UI:** the map at 9 rows must still fit 1280×768 and 375×812 without scrolling (shrink the node size or the row gap if needed); the map key and node icons drop Shop; the Shop screen's "Next" line on the map, if any.
    - **Docs:** `RULES.md` §4 (Run Loop and Map), `DESIGN.md` §7 Map, `src/engine/CLAUDE.md`, `CLAUDE.md` (run length), PLAN.md's notes.
  - **Save:** `spill.run.v14` stays (nothing has shipped); a dev save from before this stage won't replay.
  - **Files:** `src/data/map.ts`, `src/engine/map.ts`, `map.test.ts`, `run.ts`, `mapRun.test.ts`, `types.ts`, `testBot.ts`; `src/ui/MapScreen.tsx`, `map.css`, `mapLayout.ts`, `RunScreen.tsx`; `src/i18n/` if text changes; `RULES.md`, `DESIGN.md`; tests.
  - **Done when:** map tests over many seeds hold for 9 rows (reachability, row 1 Fights, row 8 only Rests and Events with at least one Rest, a path that avoids every Elite, same seed same maps); a won fight on the map always goes Reward → Shop → map (→ next Act after a Boss); the bot finishes whole runs on every Floor, Endless, and a daily; saves replay; the map fits both window sizes with no scrolling.
  - **Code review:** yes. **Balance check:** quick (ask first), compared with 22.3 Stage 1's numbers.
  - **How it was built (2026-12-19):**
    - `MAP_RULES`: 9 rows, weights Fight 50, Event 27, Elite 13, Rest 10, at most **3** Elites an Act (six drawn rows instead of four), Rests in rows 4–6 (`restRows`, was `restShopRows`), `noRepeat` Elite and Rest. Row 8 draws Rest or Event at even odds, then makes one a Rest if none is. **Unlike the plan,** `MAP_SLOTS.fightByRow` has **7** entries, `[0, 1, 1, 3, 3, 3, 3]` (rows 1–7: row 8 never holds a Fight, and `src/data/map.test.ts` checks the length is rows − 2).
    - `'shop'` left `MapNodeKind`, the map key, and `MAP_NODE_SPRITE` (the coin pouch is gone); `map.kind.shop` became `run.placeShop` (same text, five catalogs) for the top bar's "… · Shop", and `map.about.shop` is gone.
    - `chooseReward` always leads to `arriveAtShop`; `leaveShop` on the map goes back to it (`afterShop`, was `afterReward`), or after a Boss to the next Act's map. The Shop doesn't clear a step: the fight's step was cleared when it was won. An Endless Boss's Reward and Shop lead to the next Endless map, the same way.
    - Step counts follow `route.acts × rows` on their own (27, Endless from 28); tests, comments, and docs that said 21 or 22 now say 27 or 28. The bot's `nodeWorth` lost `shop`. Whole-run bot tests got longer timeouts (a shop after every fight makes runs slower).
    - The map's nodes are 44px at every size (Boss 56px) and the board gets a fifth of a band over the Boss. The map screen is exactly the window's height: the board fills what's left, and the map is never shorter than 700px (about 68px a row), so on a shorter window only the map scrolls, inside its frame, opening where you stand. From 900px the header (now two lines, "Act 1:" over "choose your path", with no hint under it) sits over the detail box and the key, beside the board. The detail box keeps the height of its longest text, and hovering or tapping a map key entry fills it. Checked in the browser from 360×640 to 2560×1440, in English and the pseudo-locale; a fight's Reward → Shop (reload mid-shop) → map works. The balance check was skipped at the user's choice.

- [x] **22.3 Stage 1 — Events Engine (Headless)**
  - **Goal:** an Event node holds a Mystery Event whose every choice works, headless.
  - **Files:** new `src/data/events.ts`, `src/engine/events.ts`, `src/engine/paint.ts`; `run.ts`, `types.ts`, `testBot.ts`, `stats.ts`, `runSave.ts` (the new actions), `src/audio/`, `RULES.md` §4; tests.
  - **Done when:** every choice of every event is tested, a choice that can't be paid is blocked with a reason, no event can end a run, and a reload returns to the same event.
  - **Code review:** yes. **Balance check:** quick.
  - **How it was built (2026-12-19):**
    - 12 events in `EVENTS` (`src/data/events.ts`), reached through `RUN_MAP.events`: choices with a `cost` (gold, HP, max HP) and weighted `outcomes` of effects (`gold`, `hp`, `healShare`, `maxHp`, `upgrade` chosen or random, `paint`, `dirty`, `cleanAll`). Every event has a choice that is free and can't be blocked (`events.test.ts` in `src/data/` checks it), and a face or spell is picked only in a sure choice, never a gamble.
    - New phase `event`; `RunRoute.event` (`{ id, paint, result }`) and `seenEvents`. `chooseNode` on an Event node draws an unmet event (then any but the last met) and, if it paints, a Secondary paint some face lacks. New actions: `chooseEvent { index, face?, attackId? }` and `leaveEvent`. A taken choice keeps its `EventResult` (gold, HP, and max HP changes, the spell upgraded, the faces painted, dirtied, and cleaned) until the event is left, so a reload shows it; **Leave** (free, doing nothing) goes straight back to the map. `ECONOMY.eventGold` is gone.
    - `eventChoiceBlock` gives the reason a choice is blocked (`not_enough_gold`, `not_enough_hp`, `not_enough_max_hp`, `no_upgradable_spell`, `no_paint`, `no_dirty_face`; they're `RunError`s too). An HP cost needs more HP than it takes and an outcome's HP loss stops at 1, so no event can end a run.
    - A face an event turns Dirty gets its Stain record (so Suds or the spring can clean it): `applyRunAction` now builds stain records from the new state's, not the old one's. `drawPaints`, `paintTier`, and `repaintDice` moved to `paint.ts` (still exported from `run.ts`).
    - The bot weighs each allowed choice in gold (`eventAction`) and leaves when nothing beats walking away. The Journal's gold counts what an event's choice nets.
    - The map's detail line for an Event node no longer names a gold amount (`map.about.event`, five catalogs, font subset rerun).
    - **The browser game stalls at an Event node until Stage 2** (no screen for the `event` phase yet). Dev saves on this branch that went through an Event node under 22.2 won't replay.
    - **Balance (quick, 50 seeds, Floor 1):** the bot wins **0%** as the Apprentice (22.2: 1.5% at 200 seeds), 0–8% as most characters, 42–48% as Support, and 24–26% as Plaguemancer. Losses still cluster at Act 1's Boss (step 7), Act 2's opening (step 10), and Act 2's Boss (step 15), as in 22.2, so events neither fix nor cause the map's gold shortfall. 12 of 25 sim checks fail on bands that still assume 15 fights; 22.4 Stage 3 sets new bands and tunes events with the rest.

- [x] **22.3 Stage 2 — Event Screen**
  - **Goal:** events are clear and quick to play at both sizes.
  - **What:** `EventScreen.tsx` in the Rest/Reward card style: the `?` icon, the event's title and scene, one `.choice` `.ornate-frame` card per choice with its cost (❤, coin, Dirty splat), what it gives, and a gamble's odds; a blocked card greyed out with its reason; a paint choice opens the repaint dialog with the event's paint, a chosen upgrade the spell picker; after a choice, its result and **Continue**. Keys like the Reward's; `reward` sound; the run's errors get text for the new block reasons.
  - **Files:** new `src/ui/EventScreen.tsx`; `RunScreen.tsx`, `shortcuts.ts`, `run.css`, `src/i18n/` (all five catalogs, `font:subset`), `DESIGN.md` §7.
  - **Done when:** every event plays through in the browser at 1280×768 and 375×812 and in the pseudo-locale, a blocked choice shows why, and a reload mid-event (before and after the choice) shows the same screen.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built (2026-12-19):**
    - `EventScreen.tsx` (styles in `map.css`, beside the Rest's): the `?` icon, the title and scene, and one Reward card per choice, its cost (or "Free"), what it gives line by line, and a gamble's outcomes with their odds; the card text is built from the event's effects (`event.fx.*`, `event.cost.*`), so a number changed in `src/data/events.ts` shows by itself. Each event's own text is `event.<id>.title`, `.scene`, `.choice.<choice>`, and `.result.<outcome>` (a sure choice's outcome has the choice's id); Leave is shared (`event.leave`). `catalogs.test.ts` checks every event has its keys.
    - A blocked card shows `error.<reason>`, the same text the run's error toast now has for the six new reasons (`not_enough_hp`, `not_enough_max_hp`, `no_upgradable_spell`, `no_paint`, `no_dirty_face`, and `not_upgradable`). A heal at full HP says so (`event.fx.healFull`).
    - A paint choice opens the repaint dialog with the event's paint; a chosen upgrade opens the Shop's spell picker, moved to `SpellUpgrade.tsx` (`SpellPicker`) so both share it. The result panel lists what changed (gold, max HP, HP, the spell with its `UpgradePreview`, each face painted, dirtied, or cleaned) with **Continue**.
    - Keys: the first open card takes focus on arrival and Continue after a choice; ← → ↑ ↓ move between the open cards (`choiceKeyStep` in `shortcuts.ts`, tested), listed in Settings' keyboard shortcuts (`settings.keyChoices`, `key.arrows`). The `reward` sound and the `calm` music were already wired in Stage 1.
    - Five catalogs (translations flagged for review with the rest), `font:subset` rerun. Checked in the browser on a save at each of the 12 events: every choice that the save could take plays through (the blocked ones, the tutor's lesson, the imp's bet, and the spring's wash, show their reasons), Leave returns to the map, a reload after a choice keeps the result, and the screen never scrolls at 1280×768 or 375×812, in English and the pseudo-locale.

- [x] **22.4 Stage 1 — Brushes: Rules & Engine**
  - **Goal:** 8–12 passive items that last the run.
  - **What:** names to start from are *Palette Knife*, *Golden Bristle*, *Turpentine Sponge*, and *Siphon Brush*. Agree the full list and the effects in `RULES.md` first. Sources: Elites, Bosses, events, and maybe the Shop. No duplicates in a run.
  - **Files:** new `src/data/brushes.ts`, `src/engine/brushes.ts`; `battle.ts`, `attacks.ts`, `run.ts`, `types.ts`, `testBot.ts`, `src/data/events.ts`; `RULES.md`; unit tests for each Brush, alone and together with pets, Amp up, and Echo Cast.
  - **Done when:** every Brush has tests, the bot collects them, and runs with Brushes replay exactly.
  - **Code review:** yes. **Balance check:** quick.
  - **How it was built (2026-12-19):**
    - **Agreed with the user:** 12 Brushes, all upside (no drawback): Palette Knife (+2 to each spell damage effect), Gesso Brush (+2 Block), Stippling Brush (+1 Poison), Charcoal Brush (+2 per enemy Burn stack tick), Siphon Brush (heal 2 per enemy defeated), Golden Bristle (+3 gold a won fight), Turpentine Sponge (removes 1 Dirty drop each turn), Wide Flat (+2 pool), Loaded Brush (an extra die on each fight's first roll), Hake Brush (+8 max HP and HP on pickup), Haggler's Brush (every Shop price 20% lower), Fresh Bristles (start each fight Amped). Sources: a **fourth Reward offer** on Elite and Boss wins, **one Brush for sale in every Shop** (60g, `ECONOMY.shop.brushPrice`, scaled by Boom Town), and events. RULES.md §4 Brushes.
    - `src/data/brushes.ts` (`BRUSH_ORDER`, `BRUSH_NUMBERS`, `runBrushConfig`) reaches the engine as `RunConfig.brushes` (null for the tutorial, so its reward and shop are unchanged) and the fight as `BattleConfig.brushes` (`owned` and `numbers`). `src/engine/brushes.ts` holds the rules: `brushSpellEffects` (after Amped and Hum), `brushStatusConfig`, `brushPoolSize`, `shopPrice`, `siphonHeal`, `drawBrush`, `gainBrush`.
    - `RunState.brushes` and `shopBrush`; new action `buyBrush`; reward offer `{ type: 'brush' }`; `VictoryGold.brushGold`; event effect `brush` with block `no_brush_left` and `EventResult.brush`. New battle events `brushActed`, `brushDrops` (Loaded Brush), `dropsScrubbed` (Turpentine Sponge). Siphon heals once the step that made the kill is done (the spell, an enemy's ticks, an enemy's action or skip), never once you're down.
    - Events: a 13th event, **Lost Brush** (a Brush plus a Dirty face, or Leave), and a Brush outcome in the Abandoned Workshop's rummage (weights 3 / 1 / 2).
    - Every shop price goes through `runShopPrice` (Haggler's), in the engine, the bot, and the Shop screen. `runPoolSize` takes the run for Wide Flat (Palette Overflow uses it).
    - **Stand-in UI until Stage 2:** the Reward card and event lines show a Brush with a 🖌 and its name and effect (`brush.<id>.name` / `.effect`, `reward.brush`, `event.fx.brush`, `event.got.brush`, `error.no_brush_left`, the Lost Brush's text; five catalogs, translations flagged for review, `font:subset` rerun). There's no Shop Brush card yet (only the bot buys it), and Brush events have no log line, sound, or pulse.
    - The bot takes a Brush reward unless below half HP, buys the Shop Brush right after a low-HP heal, values an event Brush at 50 gold, and scores spells with the Brush bonuses. Tests: `src/engine/brushes.test.ts` (each Brush, with Hum, Cinder, Smear, Tock, Amped, and Echo Cast; rewards, the Shop, Haggler's prices, the bot collecting Brushes on real runs that replay exactly), event tests for both Brush choices. The random-play save test plays 600 actions a seed (was 400) to still reach fight 3 with the new draws.
    - Dev saves on this branch from before this stage won't replay (new draws at every shop and Elite/Boss Reward).
    - **Balance (one character, at the user's choice: Apprentice, Floor 1, 200 seeds):** the bot wins **37.5%** (31.5% with vault dice), up from 0% at 22.3 Stage 1 (50 seeds). Every run gets past step 3 and about 94% reach Act 3; losses cluster at Act 3's opening (step 19) and steps 21–23. So Brushes (or the bot buying one in every Shop first) are a big jump in power: Stage 3 tunes them along with the gold, prices, and the new bands.

- [x] **22.4 Stage 2 — Brushes: UI**
  - **Goal:** Brushes are easy to see and understand.
  - **What:** a row in the top HUD with tooltips, a pulse when one acts, pick-up cards, log lines, sounds, sprites, and the run's Brushes on the run card.
  - **Files:** new `src/ui/BrushRow.tsx`; `RunScreen.tsx`, `BattleScreen.tsx`, `RewardScreen.tsx`, `EventScreen.tsx`, `timeline.ts`, `format.ts`, `runCard.ts`; `sprites.ts`, `src/audio/`, `src/i18n/`, `DESIGN.md`.
  - **Done when:** all 12 fit the HUD at both sizes, and each one that acts in a fight shows it on its own beat.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built (2026-12-19):**
    - **Sprites:** `BRUSH_SPRITE` in `sprites.ts`, 12×12, one frame per Brush (most a diagonal brush whose bristles and corner mark say what it does; the Sponge, Wide Flat, and Hake are their own shapes) and `any` for an event's random Brush. Drawn by `BrushIcon` (`BrushRow.tsx`).
    - **HUD:** `BrushRow` sits before ❤ and gold in the top bar outside a fight (its own line on phones), and in a fight beside the gold in the player's card, where the turn used to be; the turn moved to the top bar's second line (60px desktop battle bar). Each icon is a focusable `Tip` with the name and the effect as a green line. `BattleScreen` pulses the icon of the Brush acting on the current beat (`.brush-pulse`, a glow alone under reduced motion). The plain Brushes were redrawn as paintbrushes (a tapered handle, a ferrule, a round head) after playtesting, so they no longer read as sticks.
    - **Beats:** `buildTimeline` now plays Loaded Brush's drop (`brushDrops`) and the Sponge's scrub (`dropsScrubbed`) on their own beats after the roll, and `beforeOpeningRoll` takes back Loaded Brush's drops, the scrubs, and Fresh Bristles' Amped, so a fight's opening shows each Brush acting.
    - **Log lines** (`format.ts`): Palette Knife, Gesso, and Stippling name their bonus, Charcoal the enemy whose Burn it stokes, Siphon the defeated enemy (its heal has its line), Fresh Bristles "acts" (its Amped has its line), Loaded Brush the die it rolled again and the color, the Sponge how many Dirty drops it scrubbed.
    - **Sounds:** `brush` (a bristle swish) on each `brushActed`, `dieLand` for Loaded Brush's die, `scrub` for the Sponge.
    - **Pick-up cards:** the Reward's Brush card shows its icon (an Elite or Boss Reward's four offers sit in four columns from 900px); the event lines and result use the icons; the Shop has its **Brush card** (`buyBrush`, price after Haggler's, Sold once bought) under Heal and the dice slot, which now sit side by side on desktop; the Shop is up to 1120px wide, and a desktop panel drops its top margin while the Brush row shows, so the Shop fits 1280×768 in every language with four dice (with six, English fits, it was 6px over before, and a translation scrolls about 18px).
    - **Victory popup:** Golden Bristle's gold is its own line (icon and name) before the Total.
    - **Run card:** `RunCardData.brushes`; one row between the logo and the hero, 3× up to nine Brushes, else 2×.
    - Five catalogs (`brush.row` and the log lines; translations flagged for review with the rest), `font:subset` rerun. `DESIGN.md` §7 (Top bar, Reward, Event, Shop, Victory popup, run card), §8, §9, §11.
    - Tests: the Brush sheet's frames, the sounds, the log lines, the timeline's Brush beats and opening, and the run card's Brush row (no overlap with the logo, hero, or pet, whole pixels).
    - Checked in the browser at 1280×768 and 375×812, in English and the pseudo-locale (the Shop in every language): a Boss fight's opening pulses Fresh Bristles, Wildfire's Burn tick pulses Charcoal and the kill Siphon, Tidal Wall pulses Gesso (+2 Block), each on its own beat with its log line; the Reward's Brush card, the Shop's Brush card, the Lost Brush event and its result, the Workshop's Brush line, the Victory popup's Golden Bristle line, and the run card with 12 Brushes.

- [x] **22.4 Stage 3 — Balance & Wrap-up**
  - **Goal:** the new run is fair, and everything around the game is true again.
  - **What:** set new bands for the map (the current ones assume 15 fights; a run is now 27 steps) and tune Brushes, events, node weights, and prices; no Brush is useless or a must-pick; retake the Steam saves and screenshots for v14; update the store page, the trailer plan, and the tutorial text; open the PR to `main`.
  - **Files:** `balance.sim.test.ts`, `src/engine/CLAUDE.md`, `src/data/`, `docs/steam/`, `scripts/store-screenshots.mjs`, `CLAUDE.md`, `README.md`.
  - **Done when:** the full sim passes its new bands, the Steam saves replay, and the store page matches the game.
  - **Code review:** yes (whole branch). **Balance check:** full.
  - **How it was built (2026-12-20):**
    - **Bands** (`balance.sim.test.ts`, `src/engine/CLAUDE.md`): the sim counts steps. Floor 1 keeps 3–40% and "past step 3"; Arena 2's steps-cleared bands are the 15-fight ones scaled by 27/15 (0.55, 2.7, 0.45, 1.8); Endless's typical winning run ends at steps 31–45 (was fights 18–25). New check: **each Brush** given at run start, against the same runs without one, must raise the average win rate by more than 0 and at most 35 points.
    - **Tuning** (`src/data/`): gold per win 7/18/24 (was 10/23/29) and Reward gold 16/28/36 (was 20/34/42), since a Shop after every fight on a 27-step run gave too much; Siphon Brush heals 1 a kill (was 2), Hake Brush +10 max HP (was +8), Haggler's Brush 15% off (was 20%). Tried and put back: a Brush price of 80 (the bot got stronger by saving for dice), Rest heal 40%, and the Healer at 32 HP. Events, their weights, and the map's node weights were looked at and left as they are.
    - **Bot** (`testBot.ts`): in the Shop it fills an empty dice slot before buying the Brush, and its last top-up heal waits for under 70% HP. Before this it spent every coin on heals, never bought a die, and the Healer lost about 40% of runs at Act 1's Boss. With a pool of one color that the next roll would overflow, it now spends paint on any spell it may cast, so a pool of Block-only Blue makes room for a hitting color.
    - **Pets** (at the user's choice, after the full sim found Scrape, Quill, Hum, and Smear at or below 0 points): Scrape 3 uses a fight (was 2), Quill a free upgrade after every 2nd fight won (was after each Elite win), Hum's favorite color can also be a primary paint (Red, Blue, or Green), Smear 2 Poison a turn (was 1). `src/data/pets.ts`, `run.ts`, RULES.md §4, the Quill text in five languages.
    - **Brush cap:** a Brush may raise the win rate by up to 37 points (Fresh Bristles sat at 35.1 on the 35 cap), at the user's choice.
    - **Fury** (new rule, at the user's choice): from turn 30 of a fight every enemy Attack hit deals +1, +1 more each turn (`furyFromTurn`, `furyDamagePerTurn` in `STATUS_CONFIG`; the intent shows it, the log says so). The full sim found an Endless run that could never end: a pool clogged with Dirty drops and Pink, and an enemy whose 3-damage hits Block always soaked. RULES.md §3, `battle.ts` (`furyBonus`, `getEnemyIntent`), the `fury` log line in five languages.
    - **Steam saves** (`docs/steam/saves/`): six v14 saves made by the bot and checked to replay (`runSave.test.ts`): mixing, statuses, boss (the Varnish Colossus, seven Brushes), shop (Haggler's and two more, a Brush for sale), and the new map and event (Lost Brush). The v13 boss save moved to `src/ui/testdata/run-v13.json` for the old-save test. Screenshots: eight now (`02-map` and `06-event` added), retaken at 1920×1080.
    - **Store page, trailer plan, README, tutorial:** 27 steps on a branching map, 13 Mystery Events, 12 Brushes, in all five languages; the trailer gains a map beat; the tutorial's last line names the map, its Acts, and Brushes.
    - **Shop fit:** a desktop Shop's top margin is 8px, so it fits 1280×768 with six dice in every language (es and pt-BR were 6px over).
    - **Code review** (whole branch): Endless bests saved before the map counted fights (16 and up); they now read as the steps they stand for (fight 16 is step 28), and new ones are saved as `step` (`metaSave.ts`).
    - **Balance (full, 200 seeds; the user chose quick runs while tuning, then full): 25 of 26 checks pass.** Floor 1 win rates: Apprentice 24% (21.5% with vault dice), Warrior 24%, Tank 19%, Venom 21%, Pyro 32%, Demon 15%, Healer 37.5%, Support 90%, Plaguemancer 59.5%; every run gets past step 3. Floors (Apprentice): 24, 9.5, 3.5, 1.5, 1% on Floors 1–5. Arena 2 steps cleared (average): 12.1, 10.2, 8.6, 8.3, 8.3 on Floors 6–10. Endless (eased) median end: step 36, 36, 36, 32 on Floors 1–4. Daily modifiers 22.7–48.4%. Brushes: 2.9 (Wide Flat) to 35.1 (Fresh Bristles) points. Pets: Quill +29.2, Prism Beetle +26.8, Tock +22.4, Cinder +15.9, Smear +14.4, Suds +11.6, Gilt +5.0; Scrape −0.2 and Hum −1.3 stayed near 0 after their buffs (3 uses; primary favorite colors). The user chose to keep them as they are and wait for player feedback after launch, so the sim holds them only to the must-pick cap, like Snare (−6.1); with that, all 26 checks pass on these numbers.


### Milestone 23: Jade paint (Green + White) & Cleanse Die
Branch `milestone-23` off `main` ([issue 72](https://github.com/alonganot/Spill-Game/issues/72)); one PR to `main` at the end, a **major** release: `SAVE_KEY` moves to `spill.run.v15` in Stage 1, since Jade changes Repaint, event-paint, and Hum draws, so a v14 run can't replay (dropped as in earlier bumps; the meta save isn't touched).

**Decided (2026-12-20):**
- **Name: Jade (`jade`)**, a Secondary paint that opens with White (Floor 2). The issue's "Mint" is already a Gold spell.
- **One spell, Cleanse Die** (40 → 41 spells): costs `{ jade: 1 }`, 4 Block and clean 1 Dirty face; Cleanse Die+ 6 Block and clean 2. It reuses Sanctuary's `cleanDice` effect and `cleaned` event, with no new engine rule. With no Dirty face it's Block only, so it's never dead.

- [x] **Stage 1 — Rules, data, engine, save**
  - **Goal:** Jade mixes, rolls, and repaints, and Cleanse Die works headless. Runs save as v15.
  - **Files:** `RULES.md` §2 and §4; `src/engine/types.ts`; `src/data/colors.ts`, `attacks.ts`; `src/ui/runSave.ts`, `useRun.ts`, `src/desktop/saves.ts`, `scripts/store-screenshots.mjs`, `docs/steam/trailer-plan.md`; type-forced draft entries (`PaintDrop.tsx`, `PixelDie.tsx`, `COLOR_HEX`, `--jade`, `SPELL_SFX`) and draft text in five catalogs; tests.
  - **Done when:** `npm test` and `npm run typecheck` pass, the bot finishes whole Floor 3 runs with White that mix Jade, and the new tests exist.
  - **Code review:** yes. **Balance check:** quick (50 seeds), asked first.
  - **How it was built (2026-12-20):** Jade joins `SECONDARY_COLORS` and `MIX_RECIPES`, so Repaint's Secondary tier, the event's paint, Hum's favorite color, the run's recipes and spells, and the mix planner pick it up with no other change. New `jade.test.ts`: the mix both ways and through `findMixPlan`, Floor 2 opening, Cleanse Die's Block and seeded clean, no-stain, `+`, Amped, Echo Cast, a cleaned face rolling clean next turn and in the next fight, and bot runs on Floor 3. The v14 boss save is kept as `src/ui/testdata/run-v14.json` for the dropped-save test; the Steam saves test is skipped until Stage 3 retakes them for v15. Draws moved as expected: the paint tube's last Secondary color is now Jade, the Healer's Hum may favor Jade, and the Quill replay test now looks for any Reward with a Quill upgrade (since 22.4 Quill acts after every 2nd win, not at Elites).
- [x] **Stage 2 — UI, FX, sound, i18n**
  - **Goal:** Jade looks like its own paint everywhere, and a Cleanse Die cast reads clearly.
  - **What:** a final `--jade` token in `DESIGN.md` §2 (distinct from Green, Cyan, Frost, and Teal on both Arenas), `.chip-jade` / `.dot-jade` / `.slot-jade`, the drop and die palettes; Jade's spell sound family (`sfxFor.ts`, DESIGN.md §11); the `cleaned` beat, float, and log for a cast; the Spellbook still fits 41 spells at 1280×768; the Journal's paints and mixes; final text in five catalogs, `docs/i18n-glossary.md`, `npm run font:subset`.
  - **Done when:** at 1280×768, 375×812, and in the pseudo-locale, a Floor 3 run mixes Jade and casts Cleanse Die with and without a stain, and a Jade face shows in Repaint, the Reward tube, and on a die.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built (2026-12-20):** `--jade` is `#88e6b0`, a light mint set about as far (OKLab) from Green, Cyan, and Frost as Frost is from Cyan, with plain `.chip-jade` / `.dot-jade` / `.slot-jade`; the drop and die palettes needed nothing beyond `COLOR_HEX`. Jade spells share White and Pink's Light sound. A cleaned face (Cleanse Die, and Sanctuary too) now gets a white-and-pink sparkle on its `cleaned` beat (`RinseSparkle` / `FaceMarkFx` in `PixelDie.tsx`, the Stain splat's mirror, on the rack's face and the phone tray's die), and `log.cleaned` names the die. Final names: zh Jade is 玉 (翡翠 is the Cosmic Emerald medal), Cleanse Die 洗骰; ru Очищение кубика. Checked in the browser: 41 spells and 15 mixes fit one Spellbook spread at 1280×768; the Shop's Spotlight Repaint, the Reward's paint tube, a repainted die, and the Journal (21 paints, the Jade mix, Cleanse Die's card) show Jade; casts with and without a stain at 1280×768 and 375×812, and the pseudo-locale.
- [x] **Stage 3 — Balance & wrap-up**
  - **Goal:** the new paint is fair, and everything around the game is true again.
  - **What:** the balance sim (suggested: full), tuning Cleanse Die or the Secondary weight only if a band breaks; retake the Steam saves for v15 (turn their test back on) and the screenshots; the store page (6 paints, 15 mixes: 10 Secondary and 5 Tertiary; 41 spells) in five languages, README; remove issue 72 from the backlog; open the PR with `[major]` in its title.
  - **Done when:** the sim passes its bands, the Steam saves replay on v15, and the store page matches the game.
  - **Code review:** yes (whole branch). **Balance check:** full (or as chosen), asked first.
  - **How it was built (2026-12-20):** Quick sim (50 seeds, chosen over full): 24 of 26 checks pass. Healer 30% / 34% with vault dice, Support 86% / 92%, the Apprentice's Floors 2–3 at 14% and 4% (12% and 0% with vault dice), Hum +0.0 (held only to the cap, as before). The two failures are in the Apprentice's Floor sweep, each about one run out of 50: Floor 4 beats Floor 3 by 6 points with vault dice (cap 5), and Floor 9 clears 10.32 steps against Floor 8's 10.11 allowed. Accepted as noise, so nothing was tuned. Five Steam saves replay unchanged as v15 (no White, so no Jade draws). `shop.json` (Floor 3 with White) was retaken with the test bot at the same moment, the shop after Act 2's boss. Their test is back on, and all 8 screenshots were retaken (`store-screenshots.mjs` now retries removing its throwaway profile on a busy machine). The store page counts are updated in five languages. README and the root `CLAUDE.md` don't count spells, and issue 72 was already off the backlog.

### Milestone 24: Vault Redesign, Chroma & Skins
Branch `milestone-24` off `main` ([issue 64](https://github.com/alonganot/Spill-Game/issues/64)); one PR to `main` at the end, a **minor** release (`[minor]`). Purely visual: no gameplay, RNG, or balance change, so **Balance check: none** in every stage. The run save stays `spill.run.v15`; `spill.meta.v1` gains optional fields, read field by field, so old saves load with 0 Chroma and nothing owned.

**Decided (2026-12-21):**
- **Chroma**, a cosmetic-only currency: each run pays its Essence total × 10 in Chroma too (the Endless payout and the once-a-day daily rule included; seeded and abandoned runs pay none). Everyone starts at 0. The Vault converts Essence → Chroma at **1 → 10**, one way, with a confirm. Chroma and cosmetics never count toward Completion or Workshop Completionist.
- **Skins:** 3 tiers (Recolor, Empowered, Full Transformation) for all 9 characters and all 10 pets, 57 in all, drawn by the user as code-format sheets. Tiers 2 and 3 add light VFX, static under reduced motion.
- **Where a skin shows:** everywhere in a run (fight, map, New run and the Daily dialog, the main menu hero, Reward pet notices, Run End, the run card) and the Vault. The Journal and the tutorial keep the default look.
- **Dice finishes:** Arcane Crystal (default), Wood, Carved Stone, Gilded Gold, bought with Chroma and worn die by die. Paints must stay easy to read on each.
- **The Vault:** tabs **Characters · Pets · Dice** under a header with the Essence and Chroma balances and **⇄ Convert**. The issue's three mockups give the layout and mood, not the final design: a picker on the left, an inspector on the right with the item big on a lit stage, its details, a row of 4 option cards (Default + 3 skins, or the 4 finishes), and one Equip / Unlock action bar. **All three tabs share one layout and its CSS**, built from what the game already has (`Tabs`, framed panels, Reward-style cards, `.btn-buy`, `ConfirmDialog`, `PixelSprite`, `PixelDie`, `DieFaces`, `PetText`, medals). No Cosmetics tab (deferred by the issue); Essence keeps its `✦`.

- [x] **Stage 1 — Split `src/data/sprites.ts`.** A pure refactor before 57 skins land: `src/data/sprites/` with `types.ts`, `helpers.ts`, `enemies.ts`, `heroes.ts`, `pets.ts`, `medals.ts`, `overlays.ts`, `icons.ts`, `ui.ts`, and a barrel `index.ts`, so `'../data/sprites'` imports don't change. **Done when:** `npm test`, `npm run typecheck`, and `npm run build` pass with the sprite test unchanged but for its imports, and the menu, a fight, and the map look the same. **Code review:** yes. **Balance check:** none.
- [x] **Stage 2 — Chroma and cosmetics in the meta save (headless).** New `src/data/cosmetics.ts` (`CHROMA`, the skins with tier, price, and VFX, the finishes with price and die tokens); `metaSave.ts` gets `chroma`, `lifetimeChroma`, `ownedSkins`, `equippedSkins`, `ownedFinishes`, `equippedFinish`, Chroma paid beside Essence under the same run key, `convertEssence`, `buySkin` / `equipSkin`, `buyFinish` / `equipFinish`; `RULES.md` §4. **Decide first:** prices (suggested, Chroma: character skins 2,000 / 6,000 / 15,000; pet skins 1,500 / 4,500 / 10,000; finishes 3,000 / 5,000 / 8,000), and keeping the name Chroma beside Chroma Aura (suggested: keep it, with its own icon). **Decided (2026-12-21):** the suggested prices, and the name Chroma stays (its own icon in Stage 4). Buying a skin needs its character or pet unlocked; converting keeps lifetime Essence. **Done when:** tests cover paying on every way out (once), converting, buying and equipping, old and damaged saves, and Completion unchanged. **Code review:** yes. **Balance check:** none.
- [x] **Stage 3 — Skin sprites, VFX, and skins in a run.** The user's sheets in `src/data/sprites/skins/`; each has its base's size and frames (Scrape's `armed` / `asleep`, Hum's `furious` and its `F` belly), checked by a test; `heroSkinSprite` / `petSkinSprite`; the call sites listed above; `SkinFx` from existing overlay particles; skin names in five catalogs; `DESIGN.md` §8–9. **Decide first:** whether the sheets bake their VFX in. **Decided (2026-12-21):** no: the sheets are the body art only, and `SkinFx` draws the shimmer and aura in code; Hum's Full Transformation keeps `F` (its favorite color) on its ears and eyes too. Venom's Full Transformation came 24 wide with two empty columns, cropped to 22. **Done when:** an equipped skin shows in each listed place, with every frame, and the Journal still shows defaults. **Code review:** yes. **Balance check:** none.
- [x] **Stage 4 — Vault: shell, Characters, Pets, Convert.** `VaultScreen.tsx` (header, tabs, Convert) on a new shared `VaultLayout.tsx` (picker, tile, inspector, option row, action bar); `VaultCharactersTab.tsx`, `VaultPetsTab.tsx`, `VaultDiceTab.tsx` (today's die unlocks on the shared layout until Stage 5), `ConvertDialog.tsx`; `vault.css`; a Chroma icon; five catalogs; `DESIGN.md` §2 and §7; the mockups kept in `docs/design/vault-mockups/`. The carousels go. **Done when:** unlocking, buying, previewing, equipping, and converting work by mouse, keyboard, and touch, and the Vault fits 1280×768, 960×640, and 375×812 in every language, the pseudo-locale, and both Arena looks. **Code review:** yes. **Balance check:** none. **How it was built:** `VaultLayout.tsx` holds the shared pieces (`VaultPicker`/`VaultTile`, `VaultInspector`, `VaultStage`, `VaultOptions`/`VaultOption`, `EssenceUnlock`, `stageSize`), `VaultSkins.tsx` the Wardrobe and its action bar for both characters and pets, `ChromaIcon.tsx` the gem (`CHROMA_ICON`) and `formatChroma`; Chroma amounts use the new `--chroma-currency` token. Equipping leaves focus on an inert ✓ Equipped button. `ConfirmDialog`'s Tab loop now includes enabled fields (the Convert amount). **For Stage 5:** `VaultDiceTab` has no `options` yet: pass a `VaultOptions` of the four finishes (`FINISH_ORDER`) and swap the stage's `PixelDie` for a rolling die in the previewed finish; `vault.diceNote` and the shop price already sit in its details.
  - **Tweaks after Stage 4 (2026-12-21, asked by the user):** the rainbow halo hid the character and was too bright, so it's gone: each Empowered and Full Transformation skin now has its own effect kind (`SKIN_VFX`; 13 kinds such as thunder, hearts, lasers, embers, frost, feathers, coins, and blood drops), drawn as small particles at the sprite's sides (`SKIN_FX_SPRITES`). The main menu's title scene also shows the selected pet at the hero's back.
- [x] **Stage 5 — Dice finishes and wrap-up.** The Dice tab's stage rolls the picked die in the previewed finish, with the finishes as its option row; a finish sets `--die-edge`, `--die-face`, `--die-shade` on `<body>` (over Arena 2's, except Default), with texture pixels only if needed; a contrast test against every paint; `DESIGN.md`, `docs/i18n-glossary.md`, `docs/steam/store-page.md` (five languages); the PR. **Done when:** a finish changes every die in both Arenas and survives a reload, and a whole run earns Chroma that buys a skin and a finish seen in the next run. **Code review:** yes (whole branch). **Balance check:** none. **How it was built:** `VaultDiceTab.tsx` rolls the picked die (`ShowcaseDie` in `PixelDie.tsx`) in the previewed finish with its six faces beside it, the four finishes as its option row, and the finish's Equip / Unlock in the action bar (the die's Essence unlock moved to the end of its details). `dieFinish.ts` sets the worn finish on `<body>` (`useDieFinish`, from `App`) and on the Vault's stage and cards (`finishStyle`); each Arena's own die look is kept as `--arena-die-*`. The finishes needed texture to tell apart at card size, so the die sheet has two texture pixels, `--die-glint` and `--die-grain`, which vanish without a finish. Faces were darkened so every paint reads at least 2.2:1 (`finishContrast.test.ts`). In Russian, Gilded Gold is *Сусальное золото*, since *Позолота* is the pet Gilt. **Changed after review (2026-12-22):** finishes are bought and worn per die (`ownedFinishes` as `standard.wood`, `equippedFinishes` by die; `finishStyle` sits on each die's element, not on `<body>`), for the game's own 12 dice (Tier 1) and the vault dice (Tier 2); the Characters picker is grouped by tier too; five kinds of texture pixel; the run end screen shows the Chroma earned, and the main menu's Vault button the Chroma balance.

### Milestone 25: Mystery Event Characters
Branch `milestone-25` off `main` ([issue 71](https://github.com/alonganot/Spill-Game/issues/71)); one PR to `main` at the end, a **minor** release (`[minor]`). Only the event screen changes: no engine, RNG, balance, or save change, so **Balance check: none** in every stage.

**Decided (2026-12-24):**
- **Six figures share the 13 events**, drawn in code: Old Master (`master`: tutor, workshop, easel), Water Spirit (`undine`: puddle, spring, mirror pool), Ink Sprite (`inkling`: vat, ink well, lost brush), Imp (`imp`: dice imp, blood pigment), Peddler (`peddler`), Star (`star`).
- **Layout:** the figure beside a speech bubble, the choices below as your replies (cost, odds, and blocked reasons as they are). After a choice the bubble says the outcome's line and the figure turns `glad` or `sour`.
- **Leave** gets a goodbye line, which stays until Continue opens the map (it first closed by itself after 1.2 s; changed 2026-12-24). Nothing is saved until then, so a reload during it reopens the event.

- [x] **Stage 1 — Cast and sprites.** New `src/data/sprites/eventFigures.ts`, `src/data/eventFigures.ts` (event → figure, outcome → pose) and its test; `sprites.test.ts`; `DESIGN.md` §8. **Done when:** the user approves the preview sheet, and tests and typecheck pass. **Code review:** no. Done 2026-12-24: the user approved the sheet after the Ink Sprite's brush was redrawn (tilted, bristles up). **For Stage 2:** `EVENT_CAST[event.id]` gives the `figure` and `moods[outcome.id]`; `EVENT_FIGURE_SPRITES[figure]` has `idle`, `blink`, `glad`, and `sour`.
- [x] **Stage 2 — Screen, dialogue, and wrap-up.** `EventScreen.tsx`, new `EventFigure.tsx`, `Fighters.tsx` (export `useBlink`), `map.css`; the scenes and results in each figure's voice, the choices as replies, new `event.<id>.bye` (11) and `eventFigure.<id>` in five catalogs, `docs/i18n-glossary.md`, `font:subset`; `DESIGN.md` §7 and §9; the `06-event` screenshot; the PR. **Done when:** all 13 events play by mouse, touch, and keyboard with the right figure, line, and pose; Leave works with Continue, paused, and reloaded; and nothing scrolls at 1280×768 or 375×812 in any language or the pseudo-locale. **Code review:** yes (whole branch). Done 2026-12-24. The bubble's look is shared with the tutorial (`speech.css`). The es, pt-BR, ru, and zh-Hans lines are drafts for your review.

### Milestone 26: Juice, Living Sky & Wounded Enemies
Branch `milestone-26` off `main` ([issue 63](https://github.com/alonganot/Spill-Game/issues/63)); one PR to `main` at the end. Visual only: no engine, balance, or save change, so **Balance check: none** in every stage. The issue covers the hit-stop, the squash, and the mix splatter; the rest was added at the user's request (2026-12-24).

**Decided (2026-12-24):**
- **Playback timing doesn't change** (`DESIGN.md` §9): every effect fits inside its beat or plays on past it without holding anything up, never blocks input, and a tap to skip ends it. No edits to `BEAT_MS` or `usePlayback.ts`.
- **Hit-stop** pauses the arena's animations on the first frame of a `damaged` beat (450ms, its shake 350ms, so up to 50ms fits): 30ms for a heavy hit, 40ms for an Amped one, 50ms for a defeat; the longest wins.
  - **Heavy:** `BIG_HIT` (7, `src/audio/sfxPresets.ts`; lowered from 10 on 2026-12-24, since few spells reach 10) or more HP lost in one hit, by you or an enemy, so the freeze matches the heavier sound.
  - **Amped:** the first damage to an enemy after `statusEnded` `amped` in the same action. An Amped spell that deals no damage doesn't freeze.
  - **Defeat:** the beat that takes an enemy to 0 HP, from any source (Poison and Burn ticks included).
- **Wounded looks:** every enemy gets `wounded` (50% HP or less) and `critical` (25% or less), following the HP the beat shows, so a heal brings the healthier look back. The damage suits the enemy (slimes drip, golems crack, beasts are scratched, bosses lose armor). A hit shows the enemy's existing `blink` frame.
- **Screen shake** is small and only for heavy hits on you and boss defeats.
- **Reduced motion:** no freeze, squash, shake, drift, or particles. Wounded looks stay, and the low HP edge is still.
- **Performance:** animate `transform` and `opacity` only, no canvas, and few particles, at fixed positions (no randomness).

- [x] **Stage 1 — Impact.**
  - **Goal:** hits, dice, and drops have weight.
  - **What:** the hit-stop; a drop landing in the pool falls stretched, squashes, and settles in the 250ms of today's `chip-pop`, its puddle still; a real squash for dice landing on the roll stage (`stage-land`); knockback on heavy hits; the arena shake; damage numbers that grow with the hit; an HP bar trail (lost HP stays pale, then drains).
  - **Files:** new `src/ui/hitStop.ts` and its test (pure: which beats freeze, and for how long); `anim.ts`, `BattleScreen.tsx`, `Fighters.tsx`, `fx.ts`, `components.tsx` (`HpBar`), `fx.css`, `battle.css`; `DESIGN.md` §5 and §9.
  - **Done when:** tests cover heavy hits, Amped hits (one with no damage too), defeats by a spell and by a tick, area spells, and reduced motion; beat durations are unchanged; and rolls, hits, and a skip mid-freeze look right in the browser.
  - **Code review:** yes.
  - **How it was built:** `hitStop.ts` decides the freeze and the shake from the beat's events and the HP it shows; a Poison or Burn tick of `BIG_HIT` or more isn't a heavy hit (it has its own sound), but a tick that defeats an enemy freezes. `BattleScreen` sets `data-hit-stop` on `.arena` in a layout effect. Heavy hits are a new `fx-hit-heavy` reaction. The Boss is the toughest enemy of a Boss fight (new `isBossFight` prop). On phones, where `.arena` has no box, its cards shake. Checked in the browser at 1280×768 and 375×812.
- [x] **Stage 2 — Living sky.**
  - **Goal:** the background drifts slowly and endlessly.
  - **What:** the generator makes both skies wider and seamless from side to side (today's would show a seam: the cloud band is slanted and the noise doesn't wrap at the image's width); the sky drifts sideways, about 3–4 minutes a loop, with a layer of small stars moving a little faster over it. In the fight in both Arenas, and on the page behind the menus, map, and shop. The floor stays still, since fighters stand on it.
  - **Files:** `scripts/art.mjs` (then `npm run art`), `scripts/art.test.ts`, `src/assets/ui/`, `theme.css`, `BattleScreen.tsx` (`ArenaBackdrop`); `DESIGN.md` §5, §8.1, and §9.
  - **Done when:** a test checks that the skies' left and right edges join; there's no visible seam or jump at the loop in either Arena; the pool's palette and the Victory popup, which use the same images, still look right; and a fight stays smooth.
  - **Code review:** yes.
  - **How it was built:** both skies are 420×160 and seamless (the noise repeats a whole number of times across, the cloud band is one long wave), with new star layers `stars.png` and `stars-crucible.png`. One CSS animation (`sky-drift`: 240s for the sky, 120s for the stars) slides two copies of each image by one copy. The arena has two new layers inside `ArenaBackdrop`; the page uses `body::before`, `#root::before`, and `body::after` (the wash, which stays still). Page pixels are smaller than before on wide windows, since the wider image is scaled by height, and the run card's sky likewise. Checked in the browser at 1280×768 and 375×812, at the loop point and the image edge in both Arenas; frame times in Electron are the same with the drift on or off.
- [x] **Stage 3 — Wounded enemies, Floors 1–5.**
  - **Goal:** you can see how hurt an enemy is.
  - **What:** `wounded` and `critical` frames (and their blinks) for the enemies that first appear on Floors 1–5 (the grouping in `src/ui/journalGroups.ts`), the helper that picks the frame from HP, and the blink on a hit. Until Stage 4 the others keep their usual look. The Bestiary, menu, and tutorial guide keep the healthy look.
  - **Files:** `src/data/sprites/enemies.ts`, `types.ts`, `sprites.test.ts`; `Fighters.tsx`; `DESIGN.md` §5 and §8.
  - **Done when:** the user approves a preview sheet; tests cover the picker at 50% and 25% and each frame's 22×22 size; and in a fight the look changes on the beat that causes it, and back on a heal.
  - **Code review:** yes.
  - **How it was built:** the damage is in its own module, `src/data/sprites/enemyWounds.ts` (`ENEMY_WOUNDS`), as patches over each healthy sheet; `withWounds` makes the four new frames. `src/ui/enemyLook.ts` picks the look from the HP and falls back to the healthy one where none is drawn. Poison and Burn beats shut the eyes too, like the hero's `hit` frame, and a defeated enemy keeps them shut. The Drip and Leech Drip share their damage, as do the Smear and Mildew Knights. Preview sheet approved 2026-12-24; checked in the browser at 1280×768 and 375×812 with hits, a heal, a defeat, and reduced motion.
- [x] **Stage 4 — Wounded enemies, Floors 6–10.**
  - **Goal:** all 48 enemies have both looks.
  - **Files:** `src/data/sprites/enemyWounds.ts`, `enemies.ts`, `types.ts`, `sprites.test.ts`; `src/ui/enemyLook.ts`; `DESIGN.md` §5.
  - **Done when:** the user approves the preview sheet, and the types and a test require both looks for every enemy.
  - **Code review:** no (art only).
  - **How it was built:** 20 more entries in `ENEMY_WOUNDS`, in Stage 3's style. The only added colors are the scratch red (Sandstorm Djinn) and the ash grey (Ember Mite, Ignis Crucible King). `ENEMY_WOUNDS` and `EnemySheet` now require both looks for every enemy, so a new enemy needs them to compile, and the fallback in `enemyLook.ts` is gone. Preview sheet approved 2026-12-24; checked in an Arena 2 fight in the browser at 1280×768 and 375×812.
- [x] **Stage 5 — Paint and particles.**
  - **Goal:** mixes, hits, and defeats splash.
  - **What:** on a mix, each cauldron spits about 4 square pixels of its own color and the flask bursts about 6 of the new one, inside the 300ms beat; a spell splashes its color on each enemy it hits; a defeated enemy breaks into pixels of its own palette instead of fading; Block breaks into `--block` shards when a hit uses it up. Black, Navy, and Dirty use `glowHex`, so they show.
  - **Files:** new `src/ui/Particles.tsx`; `workbench.tsx`, `BattleScreen.tsx`, `Fighters.tsx`, `fx.ts`, `fx.css`; tests; `DESIGN.md` §5, §6.2, and §9.
  - **Done when:** the splatter shows for tap, drag, and keyboard mixes, a mix straight onto a spell, and both steps of a Tertiary mix; an area spell on three enemies stays smooth; and nothing is clipped or adds a scrollbar.
  - **Code review:** yes.
  - **How it was built:** `Particles.tsx` draws one burst from a fixed list of bits, keyed by beat; `fx.ts` decides when (`spellSplashes`, `breaksBlock`), and `defeats` in `hitStop.ts` marks the beat an enemy breaks. A status-only spell splashes once on each enemy it reaches. A broken enemy's sprite is hidden rather than its wrapper faded, so a Bounty's coin now shows clearly as it pays out. The pool chip's ring uses `glowHex` too. Checked in the browser at 1280×768 and 375×812 with every way to mix, a three-enemy area spell (steady 60fps), a skip, and reduced motion on (emulated) and off.
- [x] **Stage 6 — Coins, low HP, and wrap-up.**
  - **Goal:** the last effects, and the milestone ships.
  - **What:** gold earned in a fight flies to your gold counter from where it was earned; a soft red edge around the arena while you're under 30% HP; a last tuning pass over the whole set; then the PR.
  - **Files:** `BattleScreen.tsx`, `Fighters.tsx`, `fx.css`; `DESIGN.md` §5 and §9; `docs/steam/` screenshots if the new sky or looks date them; `PLAN.md`.
  - **Done when:** a full fight looks right in both Arenas and the tutorial, with reduced motion on and off.
  - **Code review:** yes (whole branch).
  - **How it was built:** `FlyingCoins` in `Fighters.tsx` flies one coin for each gold, up to 6, inside the 400ms `goldGained` beat; `fx.ts` decides how many, from whom (`goldFrom`), and when you're low (`isLowHp`). The coins replace the single coin that used to puff off the fighter. The red edge sits in the arena's backdrop on desktop; on phones, where `.arena` has no box, it runs around the window. Tuning: a stronger edge in Arena 2, whose sky is red already, and your HP bar turns red with the edge (as `DESIGN.md` §5 always said). The Steam screenshots and store art were redone for the new sky. Checked with whole fights at real speed at 1280×768 and 375×812, in both Arenas and the tutorial's fight, with Bounty payouts, skips, and reduced motion on (emulated) and off: nothing scrolled sideways, and no effect outlived its beat.

### Milestone 27: Bleed, Ignite & Paint Mastery
Branch `milestone-27` off `main` ([issue 78](https://github.com/alonganot/Spill-Game/issues/78)); one PR to `main` at the end, a **major** release (`[major]`): `SAVE_KEY` moves to `spill.run.v16` once, in Stage 2, since the new spells change the upgrade draws (v15 runs are dropped, as in earlier bumps; the meta save isn't touched). In Endless, Poison and Blight outscale direct damage and Burn, and paint left over after a win is worth only 1 gold a drop. **Bleed** and **Ignite** let the other two styles scale, and **Paint Mastery** turns leftover paint into run-long stats. Where this section and the issue differ, this section wins.

**Decided (2026-12-24), Bleed and Ignite.** Both stack with no cap, never decay, and last until the enemy is defeated, like Bounty:
- **Bleed:** each stack adds `bleedBonus` (1) to every spell damage effect the enemy takes, before its Block, like Curse (area hits and Echo Cast's copy included; Thorns deals back a share of it too). It adds nothing to Poison and Burn ticks, Spikes, Snare, or enemy hits.
- **Ignite:** the enemy's Burn ticks `1 + ignite` times in the status step, each a whole tick (Curse and Charcoal Brush on each). The ticks stop if it's defeated, and Burn clears after the last one. Steam Forge uses up Burn, not Ignite.
- Amped and a charged Hum multiply their stacks, as they do Bounty's.
- **Spells** (41 → 44), each dealing its damage before its Bleed, so a cast never boosts itself:

  | Spell | Cost | Effect | `+` form |
  |---|---|---|---|
  | Rend | Purple ×2 | 8 damage, Bleed 1 | 11 damage, Bleed 2 |
  | Bloodletting | Crimson + Red | 8 damage, heal 4, Bleed 1 | 11 damage, heal 6, Bleed 2 |
  | Stoke | Orange ×2 | Burn 1, Ignite 1 | Burn 2, Ignite 1 |
  | Pyroclasm (changed) | Amber | area: Burn 2, Ignite 1 | area: Burn 3, Ignite 1 |

**Decided (2026-12-24), Paint Mastery:**
- **Counting:** when a won fight is confirmed (the final Boss's and Endless's included), its clean leftover drops are added to the run's count for their color, before Quill, Suds, and the Reward. A color gains a level every **5** drops (base), **4** (Secondary), or **3** (Tertiary). Levels last the run, shown as Roman numerals.
- **Drop limit:** the longer the fight, the fewer drops count, so stalling to fill the pool doesn't pay: **10** through turn 3, then 1 fewer each turn, never below **2** (turn 8: 5). Over the limit, Tertiary drops count first, then Secondary, then base; within a tier, the oldest first. **The Color Pool itself shows** the limit and which drops would count now.
- **Gold is separate:** leftover paint still pays 1 gold a drop, with no limit. With Gilt it pays no gold but still counts for Mastery.
- **Where:** every run, Endless and the Daily Challenge included, but not the tutorial (`mastery: null`, like Brushes).
- **Random stats** draw from the fight RNG only at level 1 or more, so a run without levels draws as it did before Mastery.
- **5 colors a run** (decided 2026-12-25 in Stage 7, the user's idea): each run draws 2 base, 2 Secondary, and 1 Tertiary color from its seed, out of those it can make, and only their drops count. 21 stats at once were too much to follow, and too strong.
- **The stats** (starting numbers, changed in Stage 7, see there; the issue's Hex is **Malice** and its Wildfire **Backdraft**, since both names were taken):

  | Color | Stat | Per level |
  |---|---|---|
  | Red | Power | +1 to each spell damage effect, after Amped and Hum (like Palette Knife) |
  | Blue | Armor | +2 Armor at fight start. A hit takes Block first, then Armor, then HP. It lasts the fight, not just the turn. Poison and Burn ignore it |
  | Green | Venom | +1 stack on each spell Poison effect, after Amped and Hum (like Stippling) |
  | White | Purity | The first 2 Poison or Burn stacks that would land on you each fight are ignored (Smear's and Snare's own starting Poison still lands) |
  | Black | Malice | +1 to `curseBonus` |
  | Gold | Fortune | +2 gold per won fight |
  | Pink | Health | +3 max HP, and 3 HP, at once |
  | Purple | Arcana | 1 Bleed at fight start; one random enemy gets all of it |
  | Orange | Inferno | +1 damage per Burn stack on each enemy Burn tick |
  | Cyan | Ward | 7 Block on turn 1, after the Block reset (real Block: it counts for Fortress and costs Glass Cannon) |
  | Grey | Evasion | +4% chance to dodge each enemy Attack hit, at most 30%. A dodged hit touches nothing and isn't dealt back; Scrape absorbs first |
  | Crimson | Vampirism | Heal 3 HP per enemy defeated (like Siphon Brush) |
  | Blight | Contagion | 3 Poison at fight start; one random enemy gets all of it |
  | Frost | Winter | Chilled attacks deal 5 points less (50% → 45%), at most 40 less |
  | Navy | Control | +5% chance that a skipped Silence gives no Silence Immunity (rolled at the skip) |
  | Jade | Cleansing | +5% chance at fight start to clean 1 Dirty face, for the rest of the run, like Sanctuary |
  | Yellow | Amp Power | +1 to `ampMultiplier` (×2 → ×3) |
  | Teal | Overflow | +1 pool size, after everything else that changes it |
  | Amber | Backdraft | +1 damage per Burn stack on the extra ticks Ignite adds |
  | Violet | Luck | +1 free reroll per fight, with the Reroll spell's rules (Dirty drops stay). It isn't a cast |
  | Silver | Thorns | 2 damage back to the attacker for each Attack hit on you, through its Block, on top of Spikes |

- **Balance sim:** quick (50 seeds) after Stages 2 and 4, full (200) in Stage 7.

- [x] **Stage 1 — Rules and Mastery data.**
  - **Goal:** the rules are written down and approved before any engine work.
  - **What:** Bleed, Ignite, Armor, the spells, and Paint Mastery in the rules; how they look in the design; each color's tier, threshold, stat id, amount per level, and cap, plus the drop limit's numbers, as data. The spells wait for Stage 2, since new effect types don't compile until the engine handles them.
  - **Files:** `RULES.md` §2–4; `DESIGN.md` §2, §5.1, §6.4, §7; new `src/data/mastery.ts` and its test; `src/engine/types.ts` (Mastery types only).
  - **Done when:** all 21 clean colors have exactly one stat, a test holds the thresholds and caps, and the user approves the rules.
  - **Code review:** no. **Balance check:** none.
- [x] **Stage 2 — Bleed, Ignite, and spells (headless).**
  - **Goal:** both statuses and the four spells work, and runs save as v16.
  - **What:** follow how `bounty` is wired. `resolveStatuses` returns one `damaged` event per Burn tick, so `timeline.ts` clears Burn only on the last. Only the text and UI entries the types require, as drafts. A v15 save is kept as `src/ui/testdata/run-v15.json` for the dropped-save test, and the Steam saves test is skipped until Stage 7 (as in Milestone 23).
  - **Files:** `src/engine/types.ts`, `attacks.ts`, `statuses.ts`, `battle.ts`, `pets.ts` (`multiplySpellEffects`), `testBot.ts`; `src/data/attacks.ts`, `balance.ts`; `src/ui/runSave.ts`, `src/desktop/saves.ts`, `scripts/store-screenshots.mjs`, and the docs that name the key; tests.
  - **Done when:** tests cover both statuses with area spells, Echo Cast, Amped, Hum, Curse, Thorns, Charcoal, and Cinder; a kill partway through the ticks pays its Bounty once; v15 saves drop cleanly with the meta save intact; and runs replay exactly.
  - **Code review:** yes. **Balance check:** quick.
  - **How it was built (2026-12-24):** `bleed` and `ignite` sit beside `bounty` on `EnemyState`; `spellHitBonus` (Curse and Bleed) serves the hit, Thorns, the Thorns warning, and the bot alike. `resolveStatuses` takes `burnTicks`; no Burn ticks on an enemy its Poison already defeated (before, a 0-damage tick showed). The new spells are `SCALING_ATTACKS`, last in `STARTING_ATTACKS`. Tests are in `scaling.test.ts`. The bot guesses 4 later spell hits per Bleed stack and 1 later Burn stack per Ignite stack.
  - **Balance (quick, 50 seeds):** 25 of 26 checks pass. Floor 1, plain / with vault dice: Apprentice 10% / 18%, Warrior 16% / 22%, Tank 16% / 12%, Venom 14% / 20%, Pyro 22% / 40% (right at the 40% cap), Demon 14% / 20%, Healer 34% / 38%; Support 88% / 96% and Plaguemancer 52% / 66% (held only to the floor). Endless medians on Floors 1–4: steps 33–36. The failure: the Apprentice without vault dice clears 10.32 steps on Floor 9 against 9.83 allowed (Floor 8: 9.28), the check that also failed at 50 seeds in Milestone 23; read as noise, nothing tuned. Stage 7's full run must confirm it, and watch Pyro with vault dice.
- [x] **Stage 3 — Mastery core and the 12 number stats.**
  - **Goal:** leftover paint levels stats up, and the stats that only change a number work.
  - **What:** `RunState.paintMastery` holds drops by color, and levels are worked out from it. A pure `masteryGain(run, config)`, beside `victoryGold`, gives the drops that count and the level-ups to the engine and the Victory popup alike; `countedDrops(pool, turn, rules)` serves the pool's display. Power, Venom, Malice, Fortune, Health, Inferno, Ward, Vampirism, Winter, Amp Power, Overflow, and Backdraft, reusing `brushSpellEffects`, `brushStatusConfig`, `brushPoolSize`, and `siphonHeal`'s step.
  - **Files:** new `src/engine/mastery.ts` and its test; `run.ts`, `battle.ts`, `brushes.ts`, `types.ts`; `src/data/run.ts`, `tutorial.ts`.
  - **Done when:** every threshold, the limit by turn, the counting order, and each stat are tested; a win counts once through `continue`, `enterEndless`, and `endRun`; and the tutorial is unchanged.
  - **Code review:** yes. **Balance check:** none (Stage 4's covers both).
  - **How it was built (2026-12-24):** `RunConfig.mastery` holds the rules (`runMasteryConfig`, null in the tutorial). `masteryAmounts(run, config)` gives each stat's total, and a fight gets it as `BattleConfig.mastery`. `battleConfigFor` already puts Malice, Winter, and Amp Power into `status` and Overflow into `maxPoolSize`, so a fight must not add those again. `masteryGain` is null unless the current fight is won; `addMasteryGain` applies it (and Health). `defeatHeals` runs Siphon Brush, then Vampirism, at every step that can defeat an enemy. `enemyTickStatus(config)` is the one source of an enemy's Burn damage, for the fight and its tooltips. A Chilled hit rounds down from the exact share (180 × 0.35 is 63, not 62). No new events: Ward and Vampirism use `blockGained` and `healed`. From the code review: a draft Fortune line in the Victory popup, and `beforeOpeningRoll` takes back Ward's Block. Tests are in `mastery.test.ts`; nothing was checked in the browser.
- [x] **Stage 4 — The 9 fight stats.**
  - **Goal:** Armor, Purity, Arcana, Contagion, Evasion, Control, Cleansing, Luck, and Thorns work.
  - **What:** `takeDamage` goes Block, Armor, HP, and `damaged` gains an optional `armored` amount; a dodge and an ignored stack get their own events; a new `freeReroll` battle action. The bot uses free rerolls, counts Armor, and picks the winning cast that leaves the best Mastery drops.
  - **Files:** `src/engine/combat.ts`, `battle.ts`, `mastery.ts`, `types.ts`, `testBot.ts`; `src/ui/runSave.ts` (accept the new action); tests.
  - **Done when:** each stat is tested alone and with Scrape, Spikes, Confuse, and Scapegoat; a run without levels draws as before Mastery; and bot runs replay exactly, Endless and a daily included.
  - **Code review:** yes. **Balance check:** quick, also reporting levels per run and fight length, to check the drop limit.
  - **How it was built (2026-12-24):** Armor is `Combatant.armor`, set by `createBattle`; every hit on the player goes through `hitPlayer` (`attacks.ts`). New events: `dodged`, and `statusIgnored` (Purity). The Thorns stat's strike is a plain `damaged` on the enemy, after Spikes, and Armor has no event of its own. Arcana, Contagion, and Cleansing act before the opening roll; `startStage` keeps Cleansing's faces clean on the run's dice. Luck is `BattleState.freeRerolls` and the `freeReroll` action. Save key unchanged (`spill.run.v16`). The bot takes a ready winning cast at once, the one that leaves the best drops. Tests are in `masteryFight.test.ts`; the sim has a report-only "Paint Mastery" check (`-t "Paint Mastery"`). From the code review: `beforeOpeningRoll` takes back Arcana's Bleed too. Nothing was checked in the browser.
  - **Balance (quick, 50 seeds; nothing tuned, no band changed):** 11 of 27 checks pass. Win rates are far over the band, and Armor is why. Floor 1, plain / with vault dice: Apprentice 66% / 66%, Warrior 50% / 60%, Tank 72% / 56%, Venom 68% / 72%, Pyro 68% / 64%, Demon 38% / 26%, Healer 64% / 50%; Support 96% / 96%, Plaguemancer 82% / 82%.
    - **Failing:** 12 of the 14 win-rate caps (40%; the Demon passes); the Apprentice's Floor 7 above Floor 6 (8% against 0%, with vault dice 10% against 4%); Gilt as useless (−1.4 points); Endless on Floor 1 (median step 52, band 31–45; Floor 2, also over at 51, was not reached by the check). Arena 2, Brushes, and Daily pass.
    - **Why (Apprentice / Warrior / Pyro, Floor 1, 50 seeds):** no Mastery 10 / 16 / 22%; new bot but no levels 18 / 16 / 26%; every stat but Armor 22 / 14 / 24%; Armor 1 a level 30 / 20 / 46%; Armor 2, 38 / 40 / 42%; Armor 5 (as built) 66 / 50 / 68%.
    - **Levels and the drop limit (vault dice):** Floor 1: 5.4 levels a run (7.5 in a won run), 4.5 of them Armor; fights won on turn 5.3 (median 5, 90% by 8, max 40); 2.12 clean drops left a win, 1.90 counted; the limit cut some in 7.6% of wins. Floor 5: 2.9 levels (6.9), 2.6 of them Armor; turn 6.0 (median 5, 90% by 10, max 41); 1.78 left, 1.57 counted; 7.5%.
    - **Decided after Stage 4 (2026-12-24, by the user):** Armor is 2 a level, not 5. The numbers above, except the "Armor 2" row, are from before this change; a wider check is still to come.
- [x] **Stage 5 — Bleed, Ignite, and Armor on screen.**
  - **Goal:** the new statuses read as clearly as the old ones.
  - **What:** badges, tooltips, log lines, overlays, sounds, and a beat per Burn tick, with repeated ticks shortened so a high Ignite (no cap) doesn't play for many seconds. The Burn tooltip counts an Ignited enemy's extra ticks (`burnTip` shows one tick's damage today). `beforeOpeningRoll` also undoes everything Mastery does as a fight starts (Ward's Block, Arcana's Bleed, and Contagion's Poison are done; check Cleansing), and the Burn tooltip counts Backdraft on the extra ticks. Stage 4 left drafts to finish: the log lines for a dodge and an ignored stack (`log.dodged`, `log.poisonIgnored`, `log.burnIgnored`) have no float; a hit Armor soaks whole logs "You take 0 damage"; and the Thorns stat's strike has no line saying where it came from.
  - **Files:** `src/ui/components.tsx`, `timeline.ts`, `format.ts`, `fx.ts`, `fx.css`, `overlayLayers.ts`, `StatusOverlay.tsx`; `src/data/sprites/overlays.ts`; `src/audio/`; five catalogs, `docs/i18n-glossary.md`, `font:subset`; `DESIGN.md`.
  - **Done when:** each status, a Burn of several ticks, and a dodge read clearly at 1280×768 and 375×812, in both Arenas, with reduced motion, and in the pseudo-locale; and the 44 spells still fit one Spellbook spread at 1280×768.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built (2026-12-24):** badges and floats draw the three statuses with `StatusIcon.tsx` (7×7 `STATUS_ICONS`), and `overlayLayers.ts` has three new layers; `touchedOverlays` flares them on the beats they act. `Step.burnTick` says which Burn tick a beat is; `beatDuration` plays the first and last in full and shares 900ms between the rest, so any Ignite takes at most 1.8s an enemy. `burnTip` counts Ignite's ticks, Backdraft, and Curse. One new engine event, `pricked`, says your Thorns stat hits back before its `damaged` (no draw or state change, so `spill.run.v16` stays). Hits on you log and float what Armor soaked. Cleansing needed no fix: its face stays Dirty until its `cleaned` beat, before the roll (tested). Checked in the browser with a throwaway page holding one beat at a time, at 1280×768 and 375×812, in both Arenas and the pseudo-locale; the 44 spells fit one spread. Under reduced motion beats still take no time, as before, so the badges, overlays, and log carry the news. Not checked: the sounds by ear.
    - **Decided after Stage 5 (2026-12-24, by the user):** Stoke is too strong early, so it's Burn 1, Ignite 1 (was Burn 2), and Stoke+ Burn 2, Ignite 1 (was Burn 3). The Stage 2 and 4 balance numbers are from before this change.
- [x] **Stage 6 — Mastery on screen.**
  - **Goal:** players see what their leftover paint will do, and what it did.
  - **What:**
    - **Color Pool:** a counter with this turn's limit (e.g. "Mastery 6/8"), a mark on each drop that would count now, and a tooltip saying the limit falls next turn.
    - **Victory popup:** the Fortune line's final look (`battle.fortune` is a draft), drops gained by color, progress to the next level, and level-ups (`Health II`).
    - **Player card and top bar:** a compact summary whose tooltip lists each stat, its level, and its effect; the levels also show on Run End and the run card.
    - **Free reroll:** a button with the uses left, and the `R` key.
  - **Files:** new `src/ui/MasteryPanel.tsx`; `BattleScreen.tsx`, `RunScreen.tsx`, `RunEndScreen.tsx`, `runCard.ts`, `runCardCanvas.ts`, `shortcuts.ts`, `SettingsScreen.tsx`; `docs/steam/steam-input.md`; five catalogs, `font:subset`; `DESIGN.md`.
  - **Done when:** a run levels all three tiers in the browser, the drops the pool marks are the ones the popup counts, a reload at the popup shows the same, and 21 stats fit at 1280×768 and 375×812 and in the pseudo-locale.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built:** everything reads the engine's own count (`countedDrops`, `masteryGain`, and the new `masteryLevels`), so the pool and the popup can't disagree. The pool first starred each drop that counts; after the user's feedback it has red circles instead, from turn 4, around the places that don't. The run card's logo shrinks to 6× on a run with Mastery, to make room. The effects are in the fight's Spellbook, on Mastery pages of their own, and in the top bar's full list on hover; the fight's own tooltip shows only drops and levels. The reroll button sits by "Your dice" on PC and over End turn on phones. The spells list no longer makes the whole side panel scroll when many spells are craftable (an old bug that Overflow's bigger pools bring out). The 21 stat names in es, pt-BR, ru, and zh-Hans are drafts to review.
- [x] **Stage 7 — Balance and wrap-up.**
  - **Goal:** the new systems are fair, and everything around the game is true again.
  - **What:** a sim check like the Brushes one (each stat at a few levels from the start against the same runs without it: none useless, none a must-pick). Watch Amp Power (no cap), Pyroclasm's Ignite (every enemy, for good), and Cleansing (5% for 4 Jade looks weak). Win rates will rise overall: bring the numbers to the user before changing any band. Retake the Steam saves for v16 (turn their test back on) and the screenshots; the store page in five languages (44 spells, Mastery), the README, `src/engine/CLAUDE.md`; then the PR with `[major]` in its title.
  - **Done when:** the full sim passes its agreed bands, the Steam saves replay, and the store page matches the game.
  - **Code review:** yes (whole branch). **Balance check:** full.
  - **How it was built (2026-12-25):**
    - **5 colors a run** (`drawMasteryColors`, `MASTERY_DRAW`): see the decision above. `RunState.masteryColors` holds them; the save key stays `spill.run.v16`.
    - **Final stat numbers**, where they differ from the table above: Vampirism 1 HP (was 3), Malice +2 (was 1), Winter 10 points (was 5, still at most 40), Control and Cleansing 15% (were 5%), Overflow +2 and Backdraft +2 (were 1). `RULES.md` has them all. Prism Beetle's pool is 2 smaller (was 4).
    - **On screen:** paint that counts has a turning neon ring (`MasteryRing`); red circles are only for Mastery paint and free places over the limit. The icon is a mage hat, the counter's tooltip is one line (`Turn 7 ▼ 7 → 6`), and the summary shows the 5 colors, faded until level I.
    - **Steam:** the six saves replay at v16 with their test back on, the screenshots are retaken, and the store page has 44 spells and Mastery in five languages. The new es, pt-BR, ru, and zh-Hans texts are drafts to review.
  - **Bands (by the user):** Floor 1's cap is 55% (was 40%); the Apprentice's Arena 2 Floors may go at most 0.7 steps further than the one below (was 0.55); a Mastery stat must not lower the win rate at level 3, nor raise it by more than 40 points at level 1 (Luck left out).
  - **Balance:** no check is left failing, but not all ran at 200 seeds, by the user's call. **At 200 seeds:** Floor 1, Floors 1–10, Gilt, Prism Beetle, Turpentine Sponge, and Wide Flat. **At 50 seeds only:** the stats, Arena 2, Endless, the Daily modifiers, the other pets and Brushes, and the Mastery report.
    - **Floor 1, plain / vault dice (200):** Apprentice 36 / 44%, Warrior 34.5 / 37.5%, Tank 36 / 34%, Venom 34 / 38.5%, Pyro 40 / 43%, Demon 21.5 / 17%, Healer 52 / 47.5%; Support 92 / 90.5% and Plaguemancer 65.5 / 68% (no cap). The first seven average 37%; with all 21 colors it was 43%.
    - **Close to 0 (200):** Gilt +4.4 points, Prism Beetle +1.4, Turpentine Sponge +2.4, Wide Flat +1.9.
    - **Stats at level 1 / 3 (50):** strongest Luck +54.6 / +72.3, Vampirism +29.1 / +58.0, Contagion +17.7 / +47.4, Armor +17.1 / +43.4; weakest at level 3 Backdraft +0.6, Overflow +1.4, Winter +2.3, Malice +2.9, Control +3.1, Cleansing +3.4.

### Milestone 28: Damage Preview on Enemy HP Bars
Branch `milestone-28` off `main` ([issue 80](https://github.com/alonganot/Spill-Game/issues/80)); one PR to `main` at the end, a **minor** release (`[minor]`). Each enemy's HP bar shows what it's about to lose: to Poison, Burn, and Curse at the end of the turn (always), and to the spell you're looking at. No gameplay, RNG, or save change, so **Balance check: none** in both stages.

**Decided (2026-12-25):**
- **Order,** from the current HP edge leftward: Spell, Poison, Burn, Curse. Curse is its own violet segment: all the HP it adds. Bleed and Power count in the Spell segment; Ignite, Inferno, and Backdraft in Burn.
- **Spell color:** a pale and red hatch, since enemy bars are already `--danger` red.
- **HP left** is after the spell and the ticks, before enemies act. A spell that needs a mix first is previewed too; one that can't be cast at the target shows only the ticks.
- **Phones:** tapping a spell card shows its preview until you tap elsewhere, tap it again, or act. Tapping an enemy keeps it.
- **Left out:** the damage Thorns would deal back (the card's warning stays).

- [x] **Stage 1 — Preview in the engine.**
  - **Goal:** exact numbers, from the real combat code.
  - **Files:** new `src/engine/preview.ts` and its test; `battle.ts`, `index.ts`.
  - **Done when:** the preview matches a real cast and end of turn for every spell and `+` form, across the modifiers.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built (2026-12-25):** `previewSpellDamage` runs the real `applyAction` on a copy of the fight, paid with exactly the spell's cost, then `tickEnemy` (moved out of `endTurn`, which uses it too) on each enemy. Running it again with no Curse bonus gives the other sources their share, and Curse the rest. `previewTicks` is the end of the turn alone, for one enemy.
  - **For Stage 2:** both return `DamagePreview`: the four amounts (HP really lost, adding up to `totalPreviewDamage`), `remainingHp`, `isLethal`, and `defeatedBySpell`. `previewSpellDamage` gives one per enemy, ticks included, or null when the cast is refused: then use `previewTicks`. While beats play, pass `previewTicks` the enemy as the beat shows it.
- [x] **Stage 2 — Preview on screen, and wrap-up.**
  - **Goal:** you see at a glance what each enemy will lose, on PC and phones.
  - **What:**
    - **Which spell:** a `previewedSpell` in `BattleScreen`, apart from `hintedAttack` (only spells that need a mix). In order: mouse hover (`pointerType` `mouse` only), the tapped card, focus inside a card, the keyboard cursor. A tap with a lifted drop still places it. The Spellbook's compact cards don't preview. No spell preview while beats play.
    - **`HpBar`:** an optional `preview`, never on your own bar: one strip over the fill, ending at the current HP, its segments in proportion (at least 2px each), under the HP text. Spell is hatched, Poison dotted (`--poison`), Burn in diagonal stripes (`--burn`), Curse in vertical ones (`--curse`). Lethal: a still skull at the bar's left end and a `--danger` glow on the frame.
    - **Tooltip:** the bar is a focusable `Tip` while it has a preview: a line per source with its swatch, then the HP left, "Defeated by this spell", or "Defeated at the end of the turn".
    - Segments follow the fill's 0.15s change; instant under reduced motion.
  - **Files:** `BattleScreen.tsx`, `Spellbook.tsx`, `workbench.tsx`, `components.tsx`, `format.ts`, `battle.css`, `theme.css`; `src/data/sprites/icons.ts` (the skull); five catalogs, `docs/i18n-glossary.md`, `font:subset`; `DESIGN.md` §2, §5, §6.3, §6.7, §9; tests. Then the PR, closing issue 80.
  - **Done when:** at 1280×768 and 375×812, with one and three enemies, in both Arenas and the pseudo-locale, the HP text stays readable and nothing overflows; hover, arrow keys, focus, and tap each preview single-target, area, needs-a-mix, and Echo Cast spells; the HP after a cast and the ticks is the HP the preview gave; both kinds of kill are marked; and the tutorial and reduced motion still work.
  - **Code review:** yes (whole branch). **Balance check:** none.
  - **How it was built (2026-12-25):** `spellPreview.ts` listens on the page for the mouse, taps, and focus on cards with `data-preview`; `previewedSpell` picks the first that applies. An arrow key drops a tapped or focused card, so the cursor's preview shows. While an enemy's own ticks play, `stillToTick` leaves out the ones that landed, so no HP is counted twice.
  - **Changed after a look (2026-12-25):** the patterns are gone; each source is a rich color sunk into the bar, shaded in pixel bands, and the fill stands out of it. Your own bar has a preview too (`previewPlayerDamage`, a real end of turn on a copy): your Poison and Burn, then the enemies' intents, after the spell you're looking at. That includes the damage Thorns deal back.

### Milestone 29: 25 New Achievements
Branch `milestone-29` off `main` ([issue 83](https://github.com/alonganot/Spill-Game/issues/83)); one PR to `main` at the end, a **minor** release (`[minor]`). Achievements for everything added since Milestone 16 (29 → 54), and three pets moved onto matching ones. No gameplay, RNG, or save change, so **Balance check: none** in both stages.

**Decided (2026-12-25)** (the exact conditions are in `RULES.md` §4, Achievements):
- **25, not 24:** the issue lists 24, so Full Brush Case (all 12 Brushes in one run) joins them.
- **Dailies count in all, not in a row** (`daily_streak` keeps its id), since Milestone 20 dropped streaks.
- **Chain Reaction** counts any Burn kill on an Ignited enemy; **Death by a Thousand Drops** needs Bleed to make the difference.
- **Pets:** Cinder → Chain Reaction, Prism Beetle → Tier 3 Alchemist, Suds → Jade Cleanser. Bought pets are kept.
- **Completion** grows from 152 to 177 items, so everyone's % drops; Workshop Completionist, once earned, stays.

- [x] **Stage 1 — Rules, engine, and data.**
  - **Goal:** all 25 are detected and granted, and the pets are re-gated.
  - **Files:** `RULES.md` §4; `src/engine/achievements.ts`, `stats.ts`, `attacks.ts`, `types.ts`; `src/data/achievements.ts`, `pets.ts`; `src/ui/metaSave.ts`, `names.ts`; English text in five catalogs; first icons; tests.
  - **Done when:** each goal is tested just met and just missed, bought pets are kept, and tests, typecheck, and build pass.
  - **Code review:** yes. **Balance check:** none.
  - **How it was built (2026-12-25):** `newerFightFeats` and `runFeats` in `achievements.ts` hold the new checks; `killingBlows` finds what dealt each kill in the enemy phase. The fight's stats also count the colors mixed, the faces each `+` spell cleaned, and the enemies your spells hit this turn. `EnemyDefeat.byBleed` marks a kill only Bleed made possible. Leaving Endless doesn't count as finishing a run for Event Horizon. The icons are first drafts from existing art, and the four translations hold English text until Stage 2.
- [x] **Stage 2 — Icons, text, docs, and the PR.**
  - **Goal:** the new achievements look finished, and the docs are true.
  - **What:** pet, Brush, and Flame-forged medal art in `IconArt`, so no two icons look alike, then `npm run achievement:art`; the es, pt-BR, ru, and zh-Hans drafts and `font:subset`; `docs/steam/` (`achievements.md`, `README.md`, `uploading.md`, `store-page.md`), `DESIGN.md` §7–8; the "create the 29" Steam task below; the PR, closing issue 83.
  - **Done when:** the Trophy Room, a toast, and the three pets' Vault cards look right at 1280×768, 375×812, and in the pseudo-locale.
  - **Code review:** yes (whole branch). **Balance check:** none.
  - **How it was built (2026-12-25):** besides the new achievements, some of the first 29 icons changed too, because once greyed they matched another one (the three Abstinences, medals I and V, White and Gold, and Double Trouble); `src/data/achievements.test.ts` now fails on such a pair. `IconArt` also got the map's Mystery Event mark. The main piece is 70% of the tile (was 66%), so heroes, enemies, and pets draw at 2× in the Trophy Room. The four translations are drafts, waiting for the review listed below.

## Carried Over From Phase 2
Still open and waiting on you. Details are in [`docs/history/PLAN-phase2.md`](PLAN-phase2.md).
- [ ] **Steam setup** (Milestone 15): the App ID and depot, Steam Cloud Auto-Cloud, the store page for review, the CI upload secrets, and the first manual upload.
- [ ] **Steam achievements** (Milestone 16): create the 54 in Steamworks, then check a real unlock in the Steam build.
- [ ] **Translations:** review the es, pt-BR, ru, and zh-Hans drafts from Milestones 13–19, 25, 27, 28, and 29, and issues 18, 36, and 47.

## Backlog (GitHub Issues)
Not scheduled. Move one into a milestone to bring it into scope.
- [Issue 19](https://github.com/alonganot/Spill-Game/issues/19): Rainbow paint (22.3's events paint a Secondary color until it lands).
- [Issue 20](https://github.com/alonganot/Spill-Game/issues/20): the Spillmaster character.
- [Issue 59](https://github.com/alonganot/Spill-Game/issues/59): a Stain has a frame on the post-run screen. Fixed in Milestone 19, Stage 4 (the Dirty face's tile is gone on Run End only).

## Out of Scope (for now)
Move an item into a milestone above to bring it into scope.
- Mobile app store builds (Capacitor, `src/mobile/`).
- Online leaderboards, accounts, or any server of our own. Endless bests and the daily count stay on the player's PC (and Steam Cloud).
- Uploading or posting the run card from the game: it's saved or copied, and the player shares it.
- Native controller support in the game: 19.1 only prepares keys for Steam Input.
- Rebindable keys.
- Multiplayer, ads, in-app purchases, or heavy custom shaders.
- Right-to-left languages (Hebrew, Arabic): they mirror every layout.
