# src/engine — combat and run rules

Pure TypeScript combat state, dice rolls, color mixing, attack/combo resolution, enemy turns, status effects, and stage/run state. A run is 15 fights on one of 10 Floors (Arena 1: Floors 1–5, Arena 2: Floors 6–10, `arenaFor` in `src/data/floors.ts`); Floor scaling, unlocks, and encounter tables are data, and the engine takes the Floor from `RunConfig`. Medals: Floors 1–5 earn them, Floors 6–10 Flame-forge the same slot (`medalFloorOf` in `src/data/floors.ts`; Completion counts both in `meta.ts`).

- **No React, DOM, or Capacitor imports.**
- Avoid hardcoded gameplay numbers here: they belong in `src/data/` (`src/data/CLAUDE.md`).
- The engine knows things only by id: no player-facing text (`src/i18n/CLAUDE.md`).
- Write/update Vitest unit tests alongside engine rules and bug fixes.
- Update `RULES.md` if gameplay rules change.

## Balance simulation
- `npm run test:balance` — the slow balance simulation (`balance.sim.test.ts`): a greedy bot over 200 seeded runs for each character, on Floor 1 with and without vault dice, plus the Apprentice across Floors 1–10, every character on Arena 2's Floors 6–10 with vault dice, every character with no pet and with each pet (Floor 1, same seeds), and a report of in-run achievement rates.
- Never run it unasked (see "Working with Claude" in the root `CLAUDE.md`).
- Smaller scale: `SPILL_BALANCE_SEEDS=<n>` sets the seeds per check (a positive integer; default 200). Narrow to one character or check with `-t`, e.g. `npm run test:balance -- -t "apprentice, vault dice false"`.
- The bands (Floor 1): the bot wins 3–40% of runs (the floor was 5% until Issue #47) (target 10–30%; Support and Plaguemancer are only held to the floor), at least 80% of runs get past fight 3, and no single fight takes more than 40% of runs. Across floors the win rate must not rise by more than 5 points a floor, and Floor 5 must be at least 3 points below Floor 1 (8 until Issue #47). Arena 2 (Milestone 18.3): the bot barely wins Floor 5, so Arena 2 is held to **fights won per run** (15 for a win) instead: for the Apprentice, each Floor 6–10 at most 0.3 above the one below and Floor 6 at most 1.5 below Floor 5; averaged over the characters with vault dice (Support and Plaguemancer left out), each Floor at most 0.25 above the one below and Floor 10 at least 1 below Floor 6; and no single Arena 2 fight takes more than 50% of a character's runs. Narrow to it with `-t "Arena 2"`. Pets: averaged over the characters (Support and Plaguemancer left out), each pet must raise the win rate (none useless) by at most 35 points (none a must-pick; loose on purpose, since Cinder and Prism Beetle sit near +30 and later Floors will make the game harder); Cinder is compared with Gold unlocked, the paint it needs. Narrow to it with `-t "pets"`.
- Vitest 5 hides a passing test's console output: add `--silent=false` (`npm run test:balance -- --silent=false`) to see the reports.
- Smaller runs are noisier: confirm a borderline result at 200 before tuning on it. Very small seed counts (e.g. 5) can fail the band assertions by noise alone; that's expected and not a problem. If unsure what scale to use, about 50 seeds is a good quick read.
