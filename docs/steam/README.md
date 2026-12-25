# Spill on Steam: how it works

A plain-language guide to Steam and to how Spill is set up for it (Milestone 15). Start here if you're new to Steam.

The other files in this folder:
- [`uploading.md`](uploading.md): the exact upload steps.
- [`achievements.md`](achievements.md): the 54 achievements to create in Steamworks, with their API names and icons (`achievements/`).
- [`store-page.md`](store-page.md): the text to paste into Steamworks.
- [`trailer-plan.md`](trailer-plan.md): the trailer's shot list.
- [`steam-input.md`](steam-input.md): a suggested controller layout, built on the game's keys.
- `art/`, `screenshots/`, and `saves/`: the store images, and the saved game moments behind the screenshots.

## 1. Steam basics

- **Steamworks** is Valve's site for developers (partner.steamgames.com), where you manage the game.
- **App ID:** your game's number on Steam. You get it after paying the **Steam Direct fee** (US$100 per game; Valve pays it back once the game earns $1,000). Until then the code uses **480, "Spacewar"**, a free test app Valve gives every developer.
- **Depot:** a container for your game's files. Spill has one Windows depot, usually numbered App ID + 1.
- **Build:** one upload of your files. Valve's command-line uploader is **steamcmd**, and the upload system is called **SteamPipe**.
- **Branches:** each build is set "live" on a branch.
  - **`default`** is what every player gets.
  - **`beta`** is a private branch for testing; you pick who can see it.
  - Going live means pointing `default` at a tested build, with one click in Steamworks.
- **Steam updates the game for players.** When you put a new build live, Steam downloads it for everyone, so the Steam version must not update itself.
- **Steam Cloud:** Steam copies chosen files between a player's PCs. With **Auto-Cloud** you just tell Steam which folder and files, and the game needs no extra code.
- **Overlay:** the Shift+Tab screen Steam draws over a game (friends, chat, screenshots).
- **Store page:** you fill in the text, tags, images, and screenshots. It goes up as **"Coming soon"** so people can wishlist the game. Wishlists matter a lot: Steam emails everyone who wishlisted when the game launches.
- **Valve reviews** the store page, and later the build, before each goes public (usually a few days). The "Coming soon" page has to be public for at least two weeks before launch, so it goes up early.

## 2. What was built (Milestone 15)

### Two versions of the desktop app
The same game builds in two flavors:

| | GitHub version | Steam version |
|---|---|---|
| Build command | `npm run dist:win` | `npm run dist:steam` |
| Output | An installer, `Spill-Setup-x.y.z.exe` | A plain folder, `release/steam/win-unpacked/` (Steam does the installing) |
| Updates | Updates itself from GitHub Releases | Never updates itself; Steam does it |
| Steam features | None | Steamworks, the overlay, achievements |

- Each build stamps its flavor inside itself (`electron-builder.steam.cjs` for the Steam one), and the game reads it at startup.
- The GitHub version doesn't even include the Steam code.
- `SPILL_FLAVOR=steam` makes a dev run act as the Steam version.

### Steamworks (`electron/steam.cjs`)
- **Steamworks** is Valve's library that lets a game talk to the Steam client. It comes as Valve's `steam_api64.dll` (Steamworks SDK 1.65), and the `steamworks-ffi-node` package lets the code call it.
- **The game never depends on Steam.** If Steam is closed or out of date, or the DLL is missing, Steam features turn off and the game still plays. SDK 1.65 needs a recent Steam client.
- **Achievements (Milestone 16):** the game keeps its own record of the 54 achievements and mirrors each unlock to Steam (`src/desktop/achievements.ts`). They show on Steam only once they're created and published in Steamworks with the same API names: see [`achievements.md`](achievements.md).
- **The App ID is `STEAM_APP_ID` in `electron/steam.cjs`** (480 until the real one exists).
- **The DLL isn't in this public repo,** because Valve's license forbids sharing it.
  - On your PC it sits in the git-ignored `steamworks_sdk/redistributable_bin/win64/` folder. Copy it there from the SDK's `sdk/redistributable_bin/win64/`.
  - For automatic releases, it comes from the private `alonganot/Spill-Music` repo, the same way the music does.

### Steam Cloud saves (`src/desktop/saves.ts`)
- **Before:** saves lived only inside the app's browser storage, which Steam Cloud can't see.
- **Now:** both desktop versions also write two files:
  - `%APPDATA%\Spill\saves\meta.json`: Essence, unlocks, and medals.
  - `run.json`: the run in progress.
- **Steam syncs that folder.** You enter it once in Steamworks: root WinAppDataRoaming, path `Spill/saves`, pattern `*.json`.
- **On launch, the file wins:** if it differs from browser storage, the game loads the file. Steam has already resolved any conflict between PCs before the game starts.
- **One exception, the first sync:** if two PCs each had progress from before Steam Cloud, the one further along wins (higher Floor cleared, then more unlocks, medals, and Essence). The other copy is kept aside in the game's storage, so it can be recovered by hand.
- **Existing progress carries over:** the first launch writes current progress out to the files. A GitHub player who later moves to Steam keeps their progress.
- **A finished run is written as "empty", not deleted.** Otherwise a second PC would upload its old copy again.
- **Settings stay per PC,** since volume and screen size differ between machines.
- **Your own saves are safe during tests.** `SPILL_USER_DATA=<folder>` runs the game on a throwaway profile.

### Uploading to Steam
- **`npm run steam:vdf`** writes the upload script steamcmd needs. It refuses while the App ID is still 480, so nothing can be uploaded by mistake.
- **`uploading.md`** is a step-by-step guide for the first upload by hand.
- **The release workflow** (`.github/workflows/release.yml`) has Steam steps that build the Steam version and upload it to **`beta`** only, never `default`. Putting a build live for players is always your click in Steamworks.

### The store page (this folder)
- **`store-page.md`:** everything you paste into Steamworks:
  - the short and long descriptions in all five languages (the four translations are drafts to review)
  - tags and genres
  - which feature checkboxes to tick
  - system requirements
- **`art/`:** the 8 store and library images at Steam's exact sizes, drawn from the game's own sprites. `npm run store:art` redraws them.
- **`screenshots/`:** 8 real game screenshots at 1920×1080 (a fight, the Act map, statuses, a boss, the shop, a Mystery Event, New run, and the Vault). `npm run store:screenshots` retakes them after the game's look changes. The saved moments behind them are in `saves/`: seeded v16 run saves (`spill.run.v16`) that replay to each moment, checked by `src/ui/runSave.test.ts`. After a change to the run rules or the save format, play new ones to the same moments with the test bot.
- **`trailer-plan.md`:** a shot-by-shot plan for recording the trailer.
- **`scripts/steam-assets.test.ts`** checks the image sizes and keeps the short descriptions within Steam's 300-character limit.
- **The store page must stay true.** Update it when a feature lands (achievements, for example) or a count changes.

### Steam Deck
Not checked. Don't tick Steam Deck support in Steamworks until someone has tested it.

## 3. What happens to GitHub releases
**Nothing changes until you decide.**
- **Every merge to `main` still releases as before:** a version tag, a GitHub Release, and the installer. Installed games still see the update notice.
- **The only thing GitHub players notice is the save files.** The game also writes them to `%APPDATA%\Spill\saves\`. That's harmless, and it's what lets their progress move to Steam later.
- **On launch day**, set the repo variable `GITHUB_RELEASES` to `off` (GitHub → repo Settings → Secrets and variables → Actions → Variables). The GitHub Releases and installers stop, while version tags and Steam uploads keep going.
  - Installed GitHub copies keep working; they just stop getting updates.
  - Old releases stay up unless you delete them.

## 4. Merging to `main` before the App ID
It's safe. Every Steam step in the workflow runs only when the repo variable `STEAM_UPLOAD` is `true`. Until you set it, a merge does this:
- It releases as usual.
- It builds no Steam version, uploads nothing, and needs neither the DLL nor any Steam secrets.
- The released game is the GitHub version, with the save-file mirror.
- The store art, screenshots, and docs don't ship in the game.

## 5. What's left, in order
1. **Pay the Steam Direct fee** once Valve finishes the tax and ID check. You'll get the App ID.
2. **In Steamworks:**
   - Create the Windows depot and a `beta` branch.
   - Set the launch option to `Spill.exe`.
   - Turn on Steam Cloud Auto-Cloud: root WinAppDataRoaming, path `Spill/saves`, pattern `*.json`, about 1 MB quota.
3. **Put the App ID in the code:** set `STEAM_APP_ID` in `electron/steam.cjs`, and `STEAM_DEPOT_ID` if the depot isn't App ID + 1.
4. **Do the first upload by hand** with `uploading.md`. Then install the game from your Steam library's beta branch, and check the overlay (Shift+Tab) and Steam Cloud on two PCs.
5. **Create the 54 achievements** in Steamworks from [`achievements.md`](achievements.md) (API names, text, the icons in `achievements/`, none hidden), and publish them. Then, in the Steam version, unlock one (Tower Climber comes back on the next launch for anyone who has cleared Floor 1) and check it shows in the overlay.
6. **Fill in the store page** from this folder (tick Steam Achievements), set a price, and submit "Coming soon" for review.
7. **Turn on automatic uploads to `beta`:**
   - Make an upload-only Steam account.
   - Add the `STEAM_USERNAME` and `STEAM_CONFIG_VDF` repo secrets.
   - Put the DLL in `Spill-Music`.
   - Set `STEAM_UPLOAD=true`.
   - After that, every merge uploads to `beta` by itself.
8. **Launch day:** in Steamworks, set the tested build live on `default` and press Release. On GitHub, set `GITHUB_RELEASES=off`.
