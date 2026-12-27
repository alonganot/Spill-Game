# Credits

## Sound effects
Made for Spill: every sound effect is synthesized by the game itself (`src/audio/sfxPresets.ts`), so none comes from a third party.

## Music
Licensed tracks bundled in `src/assets/music/`. Each one's license allows commercial use (selling the game on Steam). Keep this list in step with `src/audio/credits.ts`, which credits them in Settings.

All six tracks are the loop versions from **Buzzy Bits** by Dylann Taylor ([dylanntaylor.com](https://www.dylanntaylor.com), [the pack](https://www.dylanntaylor.com/library/p/buzzy-bits)), downloaded on 2026-12-04 under the free **Dylann Taylor Standard License** ([full terms](https://www.dylanntaylor.com/license)). It allows music packaged inside a shipped game, including commercial sales. It does not allow sharing the audio files themselves, registering them with Content ID, or training AI on them. That's why the `.ogg` files are git-ignored in this public repo and kept in the private repo `alonganot/Spill-Music`, which the release job fetches them from. A Studio License is needed only past a $50,000 budget or $25,000 in paid media.

| Mood | File | Track |
|---|---|---|
| Menu | `menu.ogg` | Golden Grove |
| Fight | `fight.ogg` | Bloom |
| Elite | `elite.ogg` | Pixel Pollen |
| Boss | `boss.ogg` | Hive and Seek |
| Calm (shop, reward) | `calm.ogg` | Sunny Sprites |
| Run end | `end.ogg` | Low Key Buzzing |

## Fonts
- Pixelify Sans and Inter, via `@fontsource-variable` (SIL Open Font License 1.1).
- **Fusion Pixel Font** by TakWolf ([github.com/TakWolf/fusion-pixel-font](https://github.com/TakWolf/fusion-pixel-font)), 12px proportional, release 2026.11.10, SIL Open Font License 1.1, for Simplified Chinese. The game ships a subset (`src/assets/fonts/fusion-pixel-zh-hans.woff2`, made by `npm run font:subset`) with the license beside it (`fusion-pixel-OFL.txt`).

## Purchases on iPhone and iPad
The iPhone and iPad app buys through **@capgo/native-purchases** 9.0.1 by Martin Donadieu / Capgo ([source](https://github.com/Cap-go/capacitor-native-purchases)), used unchanged under the [Mozilla Public License 2.0](https://www.mozilla.org/MPL/2.0/). The other versions of the game never run it.
