# src/i18n — player-facing text

The English source catalog (`catalogs/en.ts`), one catalog per translation, `t(key, params)` with plurals (`Intl.PluralRules`), the language list and system-language match, and the dev-only pseudo-locale (`en-XA`). No React; `src/ui/useLocale.ts` wires it to the page and the language setting. Term choices per language live in `docs/i18n-glossary.md`.

## Writing player-facing text
- Every word a player sees comes from `catalogs/en.ts`, never from a component, `src/data/`, or `src/engine/` (the engine and data know things only by id; `src/ui/names.ts` turns ids into names).
- Write whole sentences with `{params}`, never fragments joined in code: other languages change the word order. Numbers from `src/data/` arrive as params, so balance changes still show the right number.
- Use `plural({ one, other })` when a word follows a count, and `tRich` (`src/ui/rich.tsx`) when a sentence contains an element (a button, a bold number).
- A new key needs the same key in every translation (`catalogs.test.ts` fails otherwise): add the English text there and flag it for translation, using the terms in `docs/i18n-glossary.md`.
- Text must fit when it runs ~40% longer: check new screens with the pseudo-locale (Settings → Developer → Pseudo-locale).

## Commands
- `npm run font:subset` — rebuild the Chinese pixel font from the characters `catalogs/zh-Hans.ts` uses. Run it after changing that catalog.
