# Spill-Game
Spill is a turn-based roguelite: roll paint dice, mix colors, and cast spells across a 27-step run on a branching map, with Brushes and Mystery Events along the way. Each run draws 5 Mastery colors: paint of those colors left over after a won fight makes you stronger for the rest of the run (Paint Mastery).

## Play
- Browser: `npm install`, then `npm run dev`.
- Windows app (development): `npm run electron:dev`.
- Windows installer: `npm run dist:win` builds `release/Spill-Setup-<version>.exe`.
- Steam build: `npm run dist:steam` builds the unpacked app in `release/steam/win-unpacked/` (it needs the Steamworks DLL, see `CLAUDE.md`).

## Releasing an update
Merge to `main`. A GitHub Action picks the next version (patch, minor, or major, from the size of the change), builds the Windows installer, and publishes it to GitHub Releases. Installed games show an "Update available" notice on the main menu and update in one click. Add `[major]`, `[minor]`, `[patch]`, or `[skip release]` to the PR title to override the choice.

Once the repo variable `STEAM_UPLOAD` is on, the same job also uploads the Steam build to the Steam `beta` branch (`docs/steam/uploading.md`).

See `CLAUDE.md` for the full command list and project layout.
