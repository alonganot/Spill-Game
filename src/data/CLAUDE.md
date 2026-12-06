# src/data — balance and content tables

Balance configs, color recipes, attack/skill definitions, enemy definitions, and stage/reward tables. Gameplay numbers live here, not hardcoded in `src/engine/`.

- Ids only, no player-facing text: every word a player sees comes from `src/i18n/catalogs/en.ts` (`src/i18n/CLAUDE.md`); `src/ui/names.ts` turns ids into names.
- Numbers from here reach text as `{params}`, so a balance change still shows the right number.
- A gameplay change here may call for the balance sim (`src/engine/CLAUDE.md`); ask before running it.
