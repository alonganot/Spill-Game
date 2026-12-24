# src/data — balance and content tables

Balance configs, color recipes, attack/skill definitions, enemy definitions, and stage/reward tables. Gameplay numbers live here, not hardcoded in `src/engine/`.

- Ids only, no player-facing text: every word a player sees comes from `src/i18n/catalogs/en.ts` (`src/i18n/CLAUDE.md`); `src/ui/names.ts` turns ids into names.
- Numbers from here reach text as `{params}`, so a balance change still shows the right number.
- A gameplay change here may call for the balance sim (`src/engine/CLAUDE.md`); ask before running it.
- `sprites/` holds every code-drawn sprite, one module per kind (`enemies.ts`, `enemyWounds.ts`, `heroes.ts`, `pets.ts`, `medals.ts`, `overlays.ts`, `icons.ts`, `ui.ts`, shared `types.ts` and `helpers.ts`), and `skins/` (the user's skin sheets, generated from the Sprite Lab's wardrobe export: regenerate with `npm run skins -- <wardrobe.json>` rather than hand-edit). Import from `src/data/sprites` (its `index.ts`), never a module inside it, and add a new sheet to `sprites/sprites.test.ts`.
