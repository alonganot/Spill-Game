# CLAUDE.md — Spill

## Overview
**Spill** is a turn-based roguelite combat game built with TypeScript, React, and Vite. V1 is a PC game (a web build that also ships as a Windows app via Electron) that stays playable on a phone-sized window. An iPhone and iPad app is being built from the same web build (Milestone 31).
Players roll colored dice each turn, mix colors to create new colors (Secondary mixes, then two-step Tertiary ones), and combine/spend colors to trigger elemental attacks and effects. A run is 27 steps on a branching map (3 Acts of 9: fights, elites, events, rests, and a Boss, with a shop after every won fight) on one Floor of a 10-Floor tower in two Arenas (Floors 1–5 and 6–10); clearing Floors unlocks paints, mixes, and medals (`RULES.md` §4). A won run can go on in Endless Mode, and a Daily Challenge offers one fixed run a day.

## Source of Truth Docs
- `CLAUDE.md` — Tech stack, architecture boundaries, and engineering workflow; each folder below has its own `CLAUDE.md` with the detail.
- `PLAN.md` — Milestones, scope, and current progress for the current phase (Phase 4).
- `docs/history/` — The finished roadmaps, archived: `PLAN-v1.md` (Phase 1, Milestones 0–11), `PLAN-phase2.md` (Phase 2, Milestones 12–18), and `PLAN-phase3.md` (Phase 3, Milestones 19–29). Read them only to see why a past decision was made; don't edit them. `PLAN-android.md` there is a parked plan, not a finished one: leave it unread until the user asks to start Android.
- `RULES.md` — Core combat rules, color pool behavior, turn structure, and status mechanics.
- `DESIGN.md` — Visual design system ("Cosmic Paint Workshop"): color tokens, typography, borders, screen layouts, and sprite rules for `src/ui/` and UI sprites.
- `docs/mobile/` — Setting up the mobile app's outside accounts (`ads.md`: AdMob; `purchases.md`: the App Store products, gift codes, and test accounts).
- `docs/steam/` — Steam guide, store page (must stay true), art, achievements, uploads (`docs/steam/CLAUDE.md`).

## Tech Stack & Directory Map
TypeScript (`strict: true`); React + Vite (mobile-first, touch-friendly); Electron + electron-builder for Windows; Capacitor for iPhone and iPad; Vitest for unit and simulation tests.
- `src/engine/` — Pure TS combat and run rules; no React/DOM/Capacitor (`src/engine/CLAUDE.md`, incl. the balance sim).
- `src/data/` — Balance configs and content tables; no gameplay numbers in the engine (`src/data/CLAUDE.md`).
- `src/ui/` — React views, touch controls, screen flow (`src/ui/CLAUDE.md`).
- `src/i18n/` — All player-facing text and translations (`src/i18n/CLAUDE.md`).
- `src/desktop/` — The game's side of the Electron bridge; no Electron imports (`src/desktop/CLAUDE.md`).
- `electron/` — Electron main process, Steamworks, desktop builds (`electron/CLAUDE.md`).
- `src/audio/` — Sound effects (synthesized from presets, no sound files) and licensed music: the Web Audio graph, `sfxFor`/`musicFor`. No React; `src/ui/useAudio.ts` wires it to the page (`DESIGN.md` §11).
- `src/mobile/` — The mobile app's side of the game over Capacitor's plugins (the saves' copy, sound, vibration, ads, purchases, error log); does nothing elsewhere (`src/mobile/CLAUDE.md`).
- `ios/` — The Xcode project of the iPhone and iPad app, made by Capacitor (`capacitor.config.json`) and built only on GitHub Actions: there is no Mac (`.github/CLAUDE.md`).
- `src/storeArt/` — Dev-only page for Steam art and achievement icons; never part of the build (`docs/steam/CLAUDE.md`).

## Commands
- `npm run dev` — play in the browser (Vite dev server).
- `npm test` / `npm run typecheck` / `npm run build` — Vitest, `tsc -b`, and the production web build (`dist/`).
- Balance, Electron, Steam, store-art, and font commands live in the folder `CLAUDE.md` files.

## Releases
Automatic on every merge to `main` (version from `v*` tags; `package.json` stays `0.0.0-dev`). Read `.github/CLAUDE.md` before choosing a PR title (release markers) or changing the run save format.

## Engineering & Collaboration Rules
- Read `CLAUDE.md`, `PLAN.md`, and `RULES.md` before starting work (and `DESIGN.md` before any UI work), plus the `CLAUDE.md` of each folder you touch.
- Any UI, CSS, or sprite work must follow `DESIGN.md`. Update `DESIGN.md` when a token, utility, or visual rule changes.
- Work in small, atomic increments — one clear goal per task.
- Write/update Vitest unit tests alongside engine rules and bug fixes.
- Keep functions modular and typed; avoid over-engineering or speculative abstractions.
- Do not build out-of-scope features unless explicitly moved into the active milestone in `PLAN.md`.
- Keep `PLAN.md` updated as tasks/milestones progress, and update `RULES.md` if gameplay rules change.

## Working with Claude
- **Plans come in stages.** Each stage has a goal, files, a "done when", a code review yes/no, and a balance check (scale or "none"), and must be doable alone in a fresh session (progress in `PLAN.md` checkboxes and commits on the branch). After each stage: stop, ask the user to `/clear` or start a new session, and give a ready-to-paste prompt for the next stage (branch, what's done, what to do, which docs to read).
- **Code review.** Run `/code-review medium --max-findings all` without being asked as the last step of a stage, before commit/PR, when it changes engine/data logic, a multi-file feature or UI flow, save/i18n/Steam/Electron plumbing, or about 100+ lines of game code. Skip it for docs-only work, a single balance number, one-line fixes, or regenerated assets; if unsure, ask while planning. Fix every finding automatically (don't ask which), rerun `npm test` and `npm run typecheck`, then report what was found and fixed.
- **Balance sim.** Never run `npm run test:balance` unasked. When a plan touches gameplay in `src/engine/` or `src/data/`, ask whether to run it and at what scale: none / one character (`-t`) / quick (`SPILL_BALANCE_SEEDS=50`) / full (200 seeds, all characters, in the background). If the change can't affect gameplay, say so and skip without asking.
- **Code exploration.** No graph tool (graphify was considered and declined on 2026-12-06): start from the folder `CLAUDE.md` files.
