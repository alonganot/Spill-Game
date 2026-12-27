# Ads (Google AdMob): setting up the account

The mobile app's two ad offers (revive, and 200 Chroma) already work with **Google's test ads**. This guide sets up your own AdMob account, so the app can ask for consent and, at launch time, show real ads. Everything is done in a browser at [admob.google.com](https://admob.google.com). Menu names were checked on 2026-12-27.

**The one rule: never watch or tap your own real ads.** Google can close the account for it. Every build uses test ads unless it was made with `VITE_REAL_ADS=1`, and only Milestone 31's last stage does that. A test ad says "Test mode" at the top.

## 1. Create the account
1. Sign in at admob.google.com with the Google account that should own it.
2. Fill in your country, time zone, and currency (the currency can't be changed later), and accept the terms.
3. Fill in the payment details when AdMob asks. Real ads stay limited until Google has approved the account.

## 2. Add the app
1. **Apps** → **Add app**.
2. Platform **iOS**. "Is the app listed on a supported app store?" → **No** (it's linked in Stage 7, once it's live).
3. Name: `Spill`. Click **Add**.
4. **Apps** → **All apps**: copy the **App ID** (it has a `~` in it).

## 3. Create the two ad units
Do this twice: **Apps** → **Spill** → **Ad units** → **Add ad unit** → **Rewarded** → **Select**.

| Name | Reward amount | Reward item |
|---|---|---|
| `Revive` | 1 | Revive |
| `Chroma` | 200 | Chroma |

The game decides what an ad pays, so these two numbers are only labels. Copy each unit's ID (it has a `/` in it).

## 4. Create the two messages
Both are under **Privacy & messaging**.

- **European regulations** (the EU, UK, and Swiss consent form): **Create** → select Spill → languages: English, plus Spanish, Portuguese (Brazil), Russian, and Chinese (Simplified) → turn on **Do not consent** → targeting **Countries subject to GDPR (EEA, UK, and Switzerland)** → add the privacy policy's link → **Publish**. The privacy policy is written in Stage 6, so a draft waits for it.
- **IDFA** (a short explanation, then Apple's tracking prompt): **IDFA** → **Create message** → select Spill → the same languages → **Publish**. Without this message Apple's prompt never appears, and ads are never personalized.

A player in Europe who hasn't answered the European message sees that one first. The tracking prompt can then wait for a later launch.

## 5. Give the IDs to Claude
None of the three is secret. They go in:
- the App ID: `GADApplicationIdentifier` in `ios/App/App/Info.plist`, in place of Google's sample one. **The messages only show once it's there**, with test ads too.
- the two ad units: `REAL_AD_UNITS` in `src/mobile/admob.ts`. A `VITE_REAL_ADS=1` build without them has no ads at all.

## 6. Choose which ads may show
**Blocking controls** in AdMob: set the highest content rating to fit the App Store age rating (Stage 6), and block categories you don't want beside the game.

## Trying it on an iPhone
- **Tracking prompt:** iOS asks once per install. Delete the app and install it again to see it again.
- **The EU form, simplest:** use a VPN with a server in the EU, then install the app again.
- **The EU form, without a VPN:** build with `VITE_ADS_EU_DEVICE=<the phone's test ID>`. Google's SDK writes that ID in the phone's system log at launch ("UMPDebugSettings.testDeviceIdentifiers"), which takes a log viewer on a PC to read. It can change when the app is installed again. Never set it in a store build.
- After answering the form, **Settings → Ads → Ad privacy** opens it again. The button is there only where the law asks for it.
- Failed loads are in **Settings → Error log**, with Google's reason.
