# Purchases (App Store): setting up the account

The mobile app's Store is ready to sell the 8 products in `src/data/gems.ts`, but they must exist at Apple first. Until they do, the Store says the prices didn't load. Everything here is done in a browser at [App Store Connect](https://appstoreconnect.apple.com), and needs your Apple Developer account and the app's page there (Milestone 31, Stage 1b). Menu names are from Apple's help pages, read on 2026-12-27; nobody has clicked through them yet.

## 1. The agreement, bank, and tax forms
Nothing can be sold, or even tested, before this. Only the account's owner can sign.
1. **Business** (at the top) → **Agreements** → **Paid Apps** → **View and Agree to Terms** → **Agree**. This can't be undone.
2. On the same page, add your bank account, and fill in every form under **Tax Forms**. Do this yourself, and never paste those details into a chat or this repo.
3. Wait until the agreement says **Active**. Apple may take a while to check the forms.

## 2. The 8 products
For each row: **Apps** → **Spill** → **In-App Purchases** (under Monetization) → **+** → **Consumable** → the reference name and product ID → **Create**.

| Product ID | Reference name | US price | Gives |
|---|---|---|---|
| `gems20` | 20 Gems | $0.99 | 20 Gems |
| `gems110` | 110 Gems | $4.99 | 110 Gems |
| `gems240` | 240 Gems | $9.99 | 240 Gems |
| `gems520` | 520 Gems | $19.99 | 520 Gems |
| `bundleSmall` | Small Bundle | $4.99 | 1,000 Essence, 2,000 Chroma, 50 Gems |
| `bundleMedium` | Medium Bundle | $9.99 | 2,000 Essence, 8,000 Chroma, 100 Gems |
| `bundleLarge` | Large Bundle | $19.99 | 4,000 Essence, 20,000 Chroma, 250 Gems |
| `bundleGiant` | Giant Bundle | $49.99 | 10,000 Essence, 60,000 Chroma, 650 Gems |

- **Copy each ID exactly,** capital letters included. An ID can't be changed, or used again after its product is deleted.
- **The type must be Consumable.** Any other can be bought only once.

Then, on each product's page:
1. **Price Schedule** → **Add Pricing** → base country **United States** → the price above → **Next** → leave the other countries as Apple fills them in → **Confirm**. The Store works out its savings from each player's own prices.
2. **Availability:** every country the app is sold in.
3. **App Store Localization:** a display name and a description in English, then the game's other languages. Apple's payment sheet shows the name. Use the reference name and the "Gives" column, and for the others the names the game uses (`store.bundleSmall` and so on in `src/i18n/catalogs/`).
4. **Review Information:** a screenshot of the Store with this product in it. It's only for Apple's reviewer.
5. Leave the App Store promotion image empty. The game doesn't handle a purchase that starts on the store page.

A change can take up to an hour to reach test purchases. The first products are sent to review together with a version of the app (Stage 7): pick all 8 on that version's page.

**Never delete a product or reuse its ID,** and never delete its row in `src/data/gems.ts`: a purchase of it that's still unpaid could then never be paid.

## 3. Test accounts
A test (sandbox) account buys for free, with Apple's real sheets.
1. **Users and Access** → **Sandbox** → **+** (the first time, **Create Test Accounts**).
2. Any name, an email address that was never an Apple Account (`you+spill1@…` works if your mail allows a plus sign), a password, and a country. The country decides the currency; make a second account to see another one.
3. **Create.**

On the iPhone, with the TestFlight build:
- Every purchase in a TestFlight build is free, on your own Apple Account too. That's enough to buy, cancel, and force-quit.
- For the test controls (Ask to Buy, clearing the purchase history, test codes), sign out in **Settings** → your name → **Media & Purchases**, then sign in at the bottom of **Settings** → **Developer** → **Sandbox Apple Account**. The Developer page needs [Developer Mode](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device). Whether it can be turned on without a Mac is still to be checked in Stage 5f.
- Never sign in to a test account in the normal Apple Account settings.

## 4. Gift codes (offer codes)
A code gives one product for free, and the game pays it like a purchase. Players type it in the Store under **Redeem code**, which opens Apple's own page, or in the App Store.

**Make the offer,** once for each product you give away: **Apps** → **Spill** → **In-App Purchases** → the product → **Offer Codes** → **Create Offer**.
1. A reference name, such as `Launch giveaway`. It can't be changed.
2. Who may use it: tick all three, which means everyone.
3. All countries → **Free Offer** → check it → **Confirm**.

An offer can't be edited: turn it off (**Deactivate**) and make a new one. At most 10 can be active at a time, and each customer can use one code per offer.

**Make the codes,** on the offer's page (click its name):

| For | Button | Choose |
|---|---|---|
| A giveaway, one word many players share | **Create Custom Codes** | The word (letters and numbers), how many may use it (up to 25,000 at a time), and an end date |
| Helping one player | **Create One-Time Use Codes** | At least 500, lasting up to 6 months, then **Download** the list and send one from it |
| Testing before launch | **Create Sandbox Codes** | At least 10; only test accounts can use them |

Codes can take up to an hour to work. The first two work only once the app is live. Keep downloaded lists out of this repo: it's public.

## 5. What the app does with a purchase
- `src/mobile/storekit.ts` talks to Apple, and `src/mobile/purchases.ts` pays each purchase exactly once.
- `autoFinishTransactions` must stay `false` in `capacitor.config.json`, or a purchase can be lost in a crash (a test checks it).
- **Refunds** are Apple's decision. The app takes back what the purchase gave the next time it looks. Apple can also refund only a part of the price: the app still takes back all of it.
- Errors are in **Settings → Error log** in test builds.
