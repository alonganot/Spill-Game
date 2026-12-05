// Saves the Steam store and library images (src/storeArt/capsules.ts) as PNGs in
// docs/steam/art/, each at exactly Steam's size: `npm run store:art`.
// It serves the dev-only store-art page with Vite and captures every capsule in an
// offscreen Electron window (scripts/store-art-capture.cjs). Commit the PNGs it writes.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import electron from 'electron';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({ root, logLevel: 'silent', server: { port: 5190 } });
await server.listen();
const url = server.resolvedUrls?.local[0];
if (!url) throw new Error('Vite dev server has no local URL');

const { CAPSULES, ART_DIR } = await server.ssrLoadModule('/src/storeArt/capsules.ts');
const outDir = resolve(root, ART_DIR);
mkdirSync(outDir, { recursive: true });

const jobs = CAPSULES.map((c) => ({
  url: `${url}store-art.html?capsule=${c.id}`,
  width: c.width,
  height: c.height,
  transparent: c.transparent === true,
  file: resolve(outDir, `${c.id}.png`),
}));

const code = await new Promise((done) => {
  const child = spawn(electron, [resolve(root, 'scripts/store-art-capture.cjs'), JSON.stringify(jobs)], {
    stdio: 'inherit',
  });
  child.on('exit', done);
});
await server.close();
process.exit(code ?? 1);
