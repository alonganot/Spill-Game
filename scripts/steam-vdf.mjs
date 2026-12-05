// Writes the SteamPipe build script that uploads the Steam build (`npm run dist:steam`)
// to Steam: release/steam/vdf/app_build.vdf, for `steamcmd +run_app_build`.
// Used by the release workflow and by hand (docs/steam/uploading.md).
//
//   node scripts/steam-vdf.mjs [version]     # version defaults to package.json's
//
// The App ID is STEAM_APP_ID in electron/steam.cjs, the one place it lives. The depot
// is App ID + 1 (the depot Steamworks makes with a new app) unless STEAM_DEPOT_ID says
// otherwise. The build goes live on the `beta` branch only (STEAM_BRANCH overrides it);
// making it the default branch stays a click in Steamworks.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Valve's Spacewar test app: Steamworks runs with it, but nothing can be uploaded to it. */
export const SPACEWAR_APP_ID = 480;

/** The branch every upload goes live on. Never `default`: going live for players is done by hand. */
export const DEFAULT_BRANCH = 'beta';

/** A VDF string: quoted, with backslashes and quotes escaped. */
const quote = (value) => `"${String(value).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/**
 * The app build script. Paths are relative to the script's own folder (release/steam/vdf/).
 * @param {object} build
 * @param {number} build.appId
 * @param {number} build.depotId
 * @param {string} build.version   shown in Steamworks' build list
 * @param {string} build.branch    the branch it goes live on
 */
export function appBuildVdf({ appId, depotId, version, branch }) {
  for (const [name, id] of [['App ID', appId], ['depot ID', depotId]]) {
    if (!Number.isSafeInteger(id) || id <= 0) throw new Error(`Steam ${name} must be a positive whole number, not ${id}.`);
  }
  if (appId === SPACEWAR_APP_ID) {
    throw new Error(`STEAM_APP_ID in electron/steam.cjs is still ${SPACEWAR_APP_ID} (Spacewar): set Spill's own App ID first.`);
  }
  if (!/^[a-z0-9_-]+$/i.test(branch) || branch.toLowerCase() === 'default') {
    throw new Error(`Uploads go live on a test branch such as "beta", never "${branch}".`);
  }
  return `"AppBuild"
{
\t"AppID" ${quote(appId)}
\t"Desc" ${quote(`Spill v${version}`)}
\t"ContentRoot" ${quote('../win-unpacked/')}
\t"BuildOutput" ${quote('../steampipe-output/')}
\t"SetLive" ${quote(branch)}
\t"Depots"
\t{
\t\t${quote(depotId)}
\t\t{
\t\t\t"FileMapping"
\t\t\t{
\t\t\t\t"LocalPath" "*"
\t\t\t\t"DepotPath" "."
\t\t\t\t"Recursive" "1"
\t\t\t}
\t\t\t"FileExclusion" "*.pdb"
\t\t}
\t}
}
`;
}

function main() {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const { STEAM_APP_ID } = createRequire(import.meta.url)('../electron/steam.cjs');
  const version = process.argv[2] ?? JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')).version;
  const depotId = process.env.STEAM_DEPOT_ID ? Number(process.env.STEAM_DEPOT_ID) : STEAM_APP_ID + 1;
  const vdf = appBuildVdf({ appId: STEAM_APP_ID, depotId, version, branch: process.env.STEAM_BRANCH || DEFAULT_BRANCH });
  const dir = resolve(root, 'release/steam/vdf');
  mkdirSync(dir, { recursive: true });
  const file = resolve(dir, 'app_build.vdf');
  writeFileSync(file, vdf);
  console.log(file);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
