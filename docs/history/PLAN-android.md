# Parked Plan: Google Play (Android)

> **Parked 2026-12-26, not started.** Unlike the other files here, this one is still to be built. The iPhone app ships first (Milestone 31 in [`PLAN.md`](../../PLAN.md)). To bring it back: move the milestone below into `PLAN.md`, give it the next number, update it to what Milestone 31 really built, and delete this file.

### Milestone: Google Play
One branch off `main`. The iPhone game also ships on **Google Play**, from the same Capacitor project. It's free, with the same optional ads, Gems, bundles, and revive rules as on iPhone, and no change to the rules, content, or balance.

**Reused from Milestone 31:** Capacitor, `src/mobile/`, the phone layout, the revive rule, the ad offers, the Gem wallet and store screen, and most of the store text.

**To decide before Stage 1:**
- **App ID:** it can't change after the first upload. Suggested: the iPhone app's.
- **Tablets:** supported at launch or not.
- **Saves:** on the device only, or also in Android's backup. Gems must survive a lost phone in the way chosen for iPhone, and whether they move between an iPhone and an Android phone needs its own decision.
- **Achievements:** in the game only, or also Play Games.

**Stages:**
- [ ] **Stage 1 — Android app.**
  - **Goal:** the whole game runs as an installed Android app.
  - **What:** the Android project; the back button, pausing sound in the background, haptics, and saves the system won't clear; icons and launch screen; a GitHub Actions build. Android also builds on Windows, so no Mac is needed.
  - **Files:** `android/`, `src/mobile/`, the Capacitor config, `.github/workflows/`; tests.
  - **Done when:** a full run plays offline on a real phone, and a run and the meta save survive closing the app and updating it.
  - **Code review:** yes. **Balance check:** none.
- [ ] **Stage 2 — Android polish.**
  - **Goal:** the phone layout holds on Android's many screens.
  - **What:** camera cutouts and gesture bars, small and large screens, and speed and battery on a mid-range phone.
  - **Files:** `src/ui/`, `DESIGN.md`.
  - **Done when:** every screen is checked on a small and a large phone, in all 5 languages.
  - **Code review:** yes. **Balance check:** none.
- [ ] **Stage 3 — Ads and purchases on Android.**
  - **Goal:** the ad offers, Gems, and bundles work as on iPhone.
  - **What:** Android's ad units and consent screen, and Google Play billing behind the same adapters. Every purchase is paid out exactly once, also after a crash, a refund, or a late approval.
  - **Files:** `src/mobile/`, `android/`; tests.
  - **Needs first:** the Google Play account with its payments profile, the products created there, and a first build on a test track.
  - **Done when:** test ads and a test purchase of each product work on a real phone, and an interrupted purchase is paid on the next launch.
  - **Code review:** yes. **Balance check:** none.
- [ ] **Stage 4 — Store page and launch.**
  - **Goal:** the game is live on Google Play.
  - **What:** signed uploads from CI, with the keys only in secrets; the store page, screenshots, data safety form, and age rating (declaring the ads and purchases); the closed test; then review.
  - **Files:** `.github/workflows/`, `docs/mobile/`.
  - **Done when:** the store page is public and installs the current version.
  - **Code review:** yes. **Balance check:** none.

**Needs you:** a Google Play developer account (one-time fee), its identity, tax, and bank forms, an Android phone, and testers. Google can require a closed test with a minimum number of testers before a new personal account may publish, so check its current rules early.
