# docs/steam — Steam store and release material

Start with `README.md`, a plain-language guide to Steam and how Spill uses it (flavors, Steamworks, Cloud saves, uploads, GitHub releases, the steps left). Also here: the store page text in five languages (`store-page.md`), capsule art, screenshots, the achievements to create in Steamworks with their icons (`achievements.md`), the trailer plan, a suggested controller layout built on the fight's keys (`steam-input.md`: update it when a key changes), and the upload guide (`uploading.md`).

- **The store page must stay true:** update `store-page.md` when a feature lands (e.g. achievements) or a count changes.

## Commands
- `npm run store:art` — redraw the Steam capsule art (`art/`, from the dev-only `store-art.html` page in `src/storeArt/`, never part of the build).
- `npm run store:screenshots` — recapture the 1920×1080 store screenshots (`screenshots/`, the built game on a throwaway profile, driven from the seeded saves in `saves/`).
- Rerun both after a visual change, and commit the PNGs; `scripts/steam-assets.test.ts` checks the sizes.
- `npm run achievement:art` — redraw the Steam achievement icons (`achievements/<id>.png` and `<id>_locked.png`, 256×256, from `AchievementIcon` on the same dev-only page). Rerun it after an icon or sprite it uses changes, and commit the PNGs.
