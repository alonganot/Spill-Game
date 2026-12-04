# Music

Licensed music tracks, one per mood, named `<mood>.ogg`: `menu`, `fight`, `elite`, `boss`, `calm`, `end` (`src/audio/music.ts`). A mood without a file plays its stand-in (elite and boss → fight, end → menu) or silence.

Every file here needs a license that allows selling the game, and an entry in `CREDITS.md` and `src/audio/credits.ts`. Seamless loops, Ogg Vorbis at ~96–128 kbps, about 6 MB in all.

**The `.ogg` files are not in git** (`.gitignore`): their license forbids sharing the audio files, and this repo is public. They live in the private repo `alonganot/Spill-Music`, under the same names, as the files at its root.
- **Release builds:** `.github/workflows/release.yml` fetches them with the `SPILL_MUSIC_TOKEN` secret, and the release fails if a track is missing.
- **Your machine:** clone `Spill-Music` and copy its `.ogg` files here. Without them the game plays silence where music would go.
- **Changing a track:** commit the new file to `Spill-Music` and update `CREDITS.md` and `src/audio/credits.ts` here.
