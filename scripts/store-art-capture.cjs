// Electron side of `npm run store:art` (scripts/store-art.mjs): opens each capsule
// page in an offscreen window at exactly its size, at 1 device pixel per CSS pixel,
// and saves what it draws as a PNG (keeping transparency for the library logo).
const fs = require('node:fs');
const { app, BrowserWindow } = require('electron');

app.commandLine.appendSwitch('force-device-scale-factor', '1');
app.disableHardwareAcceleration();

const jobs = JSON.parse(process.argv[process.argv.length - 1]);

async function capture({ url, width, height, transparent, file }) {
  const win = new BrowserWindow({
    show: false,
    width,
    height,
    useContentSize: true,
    frame: false,
    transparent,
    backgroundColor: transparent ? '#00000000' : '#0a0c16',
    webPreferences: { offscreen: true, sandbox: true, contextIsolation: true },
  });
  win.webContents.setFrameRate(10);
  // Vite may still be optimizing dependencies on a first run and drop a load: try again.
  for (let attempt = 1; ; attempt++) {
    try {
      await win.loadURL(url);
      break;
    } catch (error) {
      if (attempt === 3) throw error;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  // Fonts, images, and two frames, so the capsule has finished drawing.
  await win.webContents.executeJavaScript(`
    (async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map((img) => img.decode().catch(() => {})));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    })()
  `);
  await new Promise((r) => setTimeout(r, 500));
  // Through the DevTools protocol, so a capsule bigger than the screen (the 3840px library
  // hero) still draws at its own size: a window would be clamped to the screen.
  const dbg = win.webContents.debugger;
  dbg.attach('1.3');
  await dbg.sendCommand('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  if (transparent) await dbg.sendCommand('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await new Promise((r) => setTimeout(r, 500));
  const { data } = await dbg.sendCommand('Page.captureScreenshot', {
    format: 'png',
    captureBeyondViewport: true,
    clip: { x: 0, y: 0, width, height, scale: 1 },
  });
  dbg.detach();
  const png = Buffer.from(data, 'base64');
  // A PNG's IHDR holds its width and height at bytes 16 and 20.
  const size = { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
  if (size.width !== width || size.height !== height) {
    throw new Error(`${file}: captured ${size.width}×${size.height}, expected ${width}×${height}`);
  }
  fs.writeFileSync(file, png);
  console.log(`${width}×${height}  ${file}`);
  win.destroy();
}

// Each capsule closes its window before the next opens: don't quit in between.
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
  try {
    for (const job of jobs) await capture(job);
    app.exit(0);
  } catch (error) {
    console.error(error);
    app.exit(1);
  }
});
