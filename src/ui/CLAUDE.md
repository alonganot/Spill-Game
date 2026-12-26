# src/ui — React views and screen flow

React views, touch controls, visual feedback, and screen flow. Consumes engine state and dispatches actions; no game rules here.

- Read `DESIGN.md` before any UI, CSS, or sprite work, and follow it. Update `DESIGN.md` when a token, utility, or visual rule changes.
- Text: every word comes from `src/i18n/catalogs/en.ts` (`src/i18n/CLAUDE.md`). `names.ts` turns engine/data ids into names; `tRich` (`rich.tsx`) renders a sentence that contains an element (a button, a bold number).
- Check new screens with the pseudo-locale (Settings → Developer → Pseudo-locale): text must fit when it runs ~40% longer.
- `useLocale.ts` wires `src/i18n/` to the page and the language setting; `useAudio.ts` wires `src/audio/` to the page (`DESIGN.md` §11).
- Touch (`DESIGN.md` §4.3): `touch.css` loads last, for touch screens only; `idle.ts` rests animations on a device left alone. `:hover` rules are wrapped in `(hover: hover)` by `scripts/hover-css.mjs`, so never rely on them, or on a `title`, for information.
- `runSave.ts`: changing the run save format (`SAVE_KEY`) drops old saves and makes the next release **major** (`.github/CLAUDE.md`).
- `UpdateNotice.tsx` shows the update notice on the main menu; the menu also shows the running version (`APP_VERSION`, injected from `package.json` by `vite.config.ts`).
- The day comes from `useToday()` (`useToday.ts`, which turns over at local midnight): pass it down rather than reading the clock in a component.
