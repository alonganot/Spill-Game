// Saves every achievement's Steam icon (DESIGN.md §8, Achievement icons) as a 256×256 PNG in
// docs/steam/achievements/: `<id>.png` unlocked and `<id>_locked.png` greyed, the two Steamworks
// asks for. `npm run achievement:art`. Like `store:art` (scripts/store-art.mjs), it serves the
// dev-only store-art page with Vite and captures each icon in an offscreen Electron window.
// Commit the PNGs it writes.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import electron from 'electron';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({ root, logLevel: 'silent', server: { port: 5191 } });
await server.listen();
const url = server.resolvedUrls?.local[0];
if (!url) throw new Error('Vite dev server has no local URL');

const { ACHIEVEMENT_ART_DIR, ACHIEVEMENT_ICON_SIZE: size } = await server.ssrLoadModule('/src/storeArt/capsules.ts');
const { ACHIEVEMENT_ORDER } = await server.ssrLoadModule('/src/data/achievements.ts');
const outDir = resolve(root, ACHIEVEMENT_ART_DIR);
mkdirSync(outDir, { recursive: true });

const jobs = ACHIEVEMENT_ORDER.flatMap((id) =>
  [false, true].map((locked) => ({
    url: `${url}store-art.html?achievement=${id}${locked ? '&locked' : ''}`,
    width: size,
    height: size,
    transparent: false,
    file: resolve(outDir, `${id}${locked ? '_locked' : ''}.png`),
  })),
);

const code = await new Promise((done) => {
  const child = spawn(electron, [resolve(root, 'scripts/store-art-capture.cjs'), JSON.stringify(jobs)], { stdio: 'inherit' });
  child.on('exit', done);
});
await server.close();
process.exit(code ?? 1);
