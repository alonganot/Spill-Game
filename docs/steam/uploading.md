# Uploading Spill to Steam

How a build gets from this repo to Steam (SteamPipe). Uploads always go live on the
**`beta`** branch. Making a build the one players get (the `default` branch) is a click
in Steamworks: **SteamPipe → Builds → Set build live on default**. Nothing here does that.

## Once, before the first upload

1. **App ID:** put Spill's App ID in `STEAM_APP_ID` (`electron/steam.cjs`). Until then
   it's 480 (Spacewar), and `npm run steam:vdf` refuses to write an upload script.
2. **Steamworks app setup:**
   - **Depot:** Steamworks makes one with the app, numbered App ID + 1. If yours differs,
     set it as the `STEAM_DEPOT_ID` environment variable (locally) and repo variable (CI).
   - **Branch:** create a `beta` branch (SteamPipe → Builds).
   - **Launch option:** executable `Spill.exe`, OS Windows.
   - **Steam Cloud** (Application → Steam Cloud): quota ~1 MB, Auto-Cloud root
     `WinAppDataRoaming`, subdirectory `Spill/saves`, pattern `*.json`.
   - **Achievements** (App Admin → Stats & Achievements): create the 29 from
     [`achievements.md`](achievements.md), with their icons, none hidden.
   - Publish these changes in Steamworks.
3. **The Steamworks DLL:** copy the SDK's `sdk/redistributable_bin/win64/steam_api64.dll` to
   `steamworks_sdk/redistributable_bin/win64/` in this repo. It's git-ignored, because
   Valve's license keeps it out of public repos. `npm run dist:steam` fails without it.
4. **steamcmd:** download it from Valve
   (<https://steamcdn-a.akamaihd.net/client/installer/steamcmd.zip>), unzip it anywhere,
   and run `steamcmd.exe +quit` once so it updates itself.

## Uploading by hand

```powershell
npm run dist:steam
```

```powershell
npm run steam:vdf
```

```powershell
steamcmd.exe +login <your Steamworks account> +run_app_build "C:\path\to\Spill-Game\release\steam\vdf\app_build.vdf" +quit
```

- `npm run steam:vdf` prints the path of the `app_build.vdf` it wrote. Give it a version
  (`npm run steam:vdf -- 7.2.0`) to name the build; otherwise it's `0.0.0-dev`.
- steamcmd asks for your password and Steam Guard code the first time.
- In Steamworks, **SteamPipe → Builds** lists the new build, already live on `beta`. In the
  Steam client: Spill → Properties → Betas → `beta`, then let it update.
- Check in the build that came from Steam:
  - the Steam overlay opens with Shift+Tab
  - your achievements show in the overlay (on launch the game sends Steam any it lacks)
  - no update notice on the main menu
  - Steam Cloud carries progress to a second PC

## Uploading from CI (the release workflow)

Every release (`.github/workflows/release.yml`) can also upload the same version to
`beta`. It's off until all of this is set up:

1. **A build account:** a separate Steam account, added in Steamworks (Users & Permissions)
   with only *Edit App Metadata* and *Publish App Changes To Steam* for Spill. It's used
   by CI alone, so your own account's login never leaves your PC.
2. **Its cached login:** on your PC, log steamcmd in as that account once
   (`steamcmd.exe +login <build account> +quit`, entering its password and Steam Guard
   code), then encode the login steamcmd saved:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\path\to\steamcmd\config\config.vdf")) | Set-Clipboard
   ```

3. **Repo secrets** (Settings → Secrets and variables → Actions → Secrets):
   - `STEAM_USERNAME`: the build account's name.
   - `STEAM_CONFIG_VDF`: the base64 text you just copied.
4. **The DLL for CI:** add `steamworks_sdk/redistributable_bin/win64/steam_api64.dll` to the
   private repo `alonganot/Spill-Music`, at that same path. The release job already reads
   that repo for the music.
5. **Repo variables** (same page, Variables tab):
   - `STEAM_UPLOAD` = `true` turns the upload on.
   - `STEAM_DEPOT_ID`, only if the depot isn't App ID + 1.

If the cached login expires, the upload step fails asking for a login: repeat step 2.

## Launch day: stop the GitHub releases

Set the repo variable **`GITHUB_RELEASES` = `off`**. Releases are still tagged (the
version keeps counting) and uploaded to Steam, but no GitHub Release or installer is
published, so GitHub builds stop getting updates. The repo and its old releases stay public.
