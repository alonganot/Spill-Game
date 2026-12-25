// Saves the Steam store screenshots (docs/steam/screenshots/) from the real game at exactly
// 1920×1080: `npm run store:screenshots` (it builds first). For each shot it starts the
// built game in Electron on a throwaway profile, loads the meta save and a seeded run save
// from docs/steam/saves/, drives the page like a player, and captures it over the DevTools
// protocol. Your own saves are never touched. Commit the PNGs it writes.
//   node scripts/store-screenshots.mjs [shot-name]   (after `npm run build`)
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import electron from 'electron';

const root = fileURLToPath(new URL('..', import.meta.url));
const SAVES = resolve(root, 'docs/steam/saves');
const OUT = resolve(root, 'docs/steam/screenshots');
const SIZE = { width: 1920, height: 1080 };
// The save keys in src/ui/metaSave.ts and src/ui/runSave.ts.
const META_KEY = 'spill.meta.v1';
const RUN_KEY = 'spill.run.v16';
// Settings (src/ui/settings.ts): English and muted, whatever this PC's language, since the steps below
// find buttons and drops by their English text.
const SETTINGS_KEY = 'spill.settings.v1';
const SETTINGS = JSON.stringify({ language: 'en', muted: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readSave = (name) => JSON.stringify(JSON.parse(readFileSync(join(SAVES, `${name}.json`), 'utf8')));

/** Clicks the first button whose text starts with `text` (the English catalog); throws if there's none. */
const clickText = (text) => `(() => {
  const button = [...document.querySelectorAll('button')].find((b) => b.innerText.trim().startsWith(${JSON.stringify(text)}));
  if (!button) throw new Error('no button ' + ${JSON.stringify(JSON.stringify(text))});
  button.click();
})()`;

// Puts two drops that mix into the bowl the way a player taps them: a drop, then a bowl slot.
const MIX = `(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const chips = [...document.querySelectorAll('[data-tutorial^="chip:"]')];
  const color = (el) => (el.getAttribute('aria-label') || el.innerText || '').toLowerCase();
  for (const [a, b] of [['red', 'blue'], ['blue', 'green'], ['red', 'green']]) {
    const first = chips.find((c) => color(c).includes(a));
    const second = chips.find((c) => c !== first && color(c).includes(b));
    if (!first || !second) continue;
    first.click(); await sleep(250);
    document.querySelector('[data-tutorial="bowl-slot:0"]')?.click(); await sleep(250);
    second.click(); await sleep(250);
    document.querySelector('[data-tutorial="bowl-slot:1"]')?.click(); await sleep(600);
    return a + ' + ' + b;
  }
  throw new Error('no two drops that mix');
})()`;

/** `run`: a save in docs/steam/saves/ (null: no run in progress). `steps`: page scripts, '@wait ms', or '@mix'. */
// The Act map (Milestone 22) comes second, so the store's first two images show a fight and the branching run.
const SHOTS = [
  { name: '01-mixing', run: 'mixing', steps: [clickText('Continue'), '@wait 3500', '@mix'] },
  { name: '02-map', run: 'map', steps: [clickText('Continue'), '@wait 2500'] },
  { name: '03-statuses', run: 'statuses', steps: [clickText('Continue'), '@wait 4000'] },
  { name: '04-boss', run: 'boss', steps: [clickText('Continue'), '@wait 4000'] },
  { name: '05-shop', run: 'shop', steps: [clickText('Continue'), '@wait 2500'] },
  // Taken before the figure's first blink (2.8 s in, Fighters.tsx), so its eyes are open.
  { name: '06-event', run: 'event', steps: [clickText('Continue'), '@wait 1200'] },
  { name: '07-new-run', run: null, steps: [clickText('New run'), '@wait 500', clickText('Campaign'), '@wait 1500'] },
  { name: '08-vault', run: null, steps: [clickText('Vault'), '@wait 1500'] },
];

/** A minimal DevTools-protocol client for the game's page. */
async function connect(port) {
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await sleep(500);
    try {
      const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      target = pages.find((t) => t.type === 'page');
    } catch {
      // Not listening yet.
    }
  }
  if (!target) throw new Error('the game never opened a page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let lastId = 0;
  const pending = new Map();
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    pending.get(msg.id)?.(msg);
    pending.delete(msg.id);
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++lastId;
      pending.set(id, (msg) => (msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result)));
      ws.send(JSON.stringify({ id, method, params }));
    });
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result?.value;
  };
  const fit = () => send('Emulation.setDeviceMetricsOverride', { ...SIZE, deviceScaleFactor: 1, mobile: false });
  return { send, evaluate, fit, close: () => ws.close() };
}

async function shoot(shot, port, meta) {
  const profile = mkdtempSync(join(tmpdir(), 'spill-shot-'));
  const game = spawn(electron, ['.', `--remote-debugging-port=${port}`], {
    cwd: root,
    stdio: 'ignore',
    env: { ...process.env, SPILL_USER_DATA: profile },
  });
  try {
    const page = await connect(port);
    await page.fit();
    await sleep(1500);
    const run = shot.run ? readSave(shot.run) : null;
    await page.evaluate(`(() => {
      localStorage.setItem(${JSON.stringify(SETTINGS_KEY)}, ${JSON.stringify(SETTINGS)});
      localStorage.setItem(${JSON.stringify(META_KEY)}, ${JSON.stringify(meta)});
      ${run ? `localStorage.setItem(${JSON.stringify(RUN_KEY)}, ${JSON.stringify(run)});` : `localStorage.removeItem(${JSON.stringify(RUN_KEY)});`}
      location.reload();
    })()`);
    await sleep(3000);
    await page.fit();
    await sleep(500);
    for (const step of shot.steps) {
      if (step.startsWith('@wait')) await sleep(Number(step.split(' ')[1]));
      else if (step === '@mix') await page.evaluate(MIX);
      else await page.evaluate(step).catch((error) => {
        throw new Error(`${shot.name}: ${error.message}`);
      });
      await sleep(300);
    }
    const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, ...SIZE, scale: 1 } });
    const png = Buffer.from(data, 'base64');
    const size = { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
    if (size.width !== SIZE.width || size.height !== SIZE.height) {
      throw new Error(`${shot.name}: captured ${size.width}×${size.height}`);
    }
    writeFileSync(join(OUT, `${shot.name}.png`), png);
    console.log(`1920×1080  docs/steam/screenshots/${shot.name}.png`);
    page.close();
  } finally {
    game.kill();
    await sleep(1000);
    // Retries: on a busy machine the closing game can still hold its profile for a moment.
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
  }
}

const only = process.argv[2];
const meta = readSave('meta');
mkdirSync(OUT, { recursive: true });
for (const [i, shot] of SHOTS.entries()) {
  if (!only || shot.name === only) await shoot(shot, 9400 + i, meta);
}
process.exit(0);
