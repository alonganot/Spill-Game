// Draws the app icons from the hero's idle sprite: the Windows one (electron/icon.png, 256×256, with a
// border) and the iOS one (1024×1024). Run with `npm run icon` after changing HERO_SPRITE; the PNGs are committed.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const BACKGROUND = [0x14, 0x12, 0x1a];
const BORDER = [0x3e, 0x7b, 0xfa];

const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({ root, logLevel: 'silent', server: { middlewareMode: true } });
const { HERO_SPRITE, TRANSPARENT } = await server.ssrLoadModule('/src/data/sprites/index.ts');
await server.close();

const rows = HERO_SPRITE.frames.idle;
const height = rows.length;
const width = rows[0].length;

const hex = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));

/** The hero centered on the background, `margin` px or more from each side, as RGB rows or (`alpha`) RGBA rows. */
function draw(size, { margin, border, alpha }) {
  const channels = alpha ? 4 : 3;
  const scale = Math.floor((size - margin * 2) / Math.max(width, height));
  const offsetX = Math.floor((size - width * scale) / 2);
  const offsetY = Math.floor((size - height * scale) / 2);
  const pixels = Buffer.alloc(size * size * channels);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = x < border || y < border || x >= size - border || y >= size - border;
      let rgb = edge ? BORDER : BACKGROUND;
      const sx = Math.floor((x - offsetX) / scale);
      const sy = Math.floor((y - offsetY) / scale);
      const char = x >= offsetX && y >= offsetY ? rows[sy]?.[sx] : undefined;
      if (char && char !== TRANSPARENT && HERO_SPRITE.palette[char]) rgb = hex(HERO_SPRITE.palette[char]);
      pixels.set(alpha ? [...rgb, 255] : rgb, (y * size + x) * channels);
    }
  }
  return pixels;
}

// Minimal PNG encoder: 8-bit RGB or RGBA, no filtering.
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};

function png(size, pixels, alpha) {
  const stride = size * (alpha ? 4 : 3);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, alpha ? 6 : 2, 0, 0, 0], 8);
  const raw = Buffer.alloc(size * (stride + 1));
  for (let y = 0; y < size; y++) pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const ICONS = [
  { path: 'electron/icon.png', size: 256, margin: 16, border: 8, alpha: true },
  // Apple refuses an icon with an alpha channel, and iOS rounds the corners itself, so it has no border.
  { path: 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', size: 1024, margin: 128, border: 0, alpha: false },
];
for (const { path, size, alpha, ...look } of ICONS) {
  writeFileSync(fileURLToPath(new URL(`../${path}`, import.meta.url)), png(size, draw(size, { ...look, alpha }), alpha));
  console.log(`Wrote ${path} (${size}×${size})`);
}
