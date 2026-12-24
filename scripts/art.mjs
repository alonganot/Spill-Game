// Seeded pixel art too big to draw as sprite grids (DESIGN.md §8.1): the galaxy
// sky and the stone floor tile, Arena 2's crucible sky and basalt floor tile, and each sky's layer of small stars.
// The skies drift, so they and their stars repeat from side to side with no seam. Pure functions; `gen-art.mjs` writes the PNGs.
import { deflateSync, inflateSync } from 'node:zlib';

/** A deterministic generator in [0, 1) (an LCG; never Math.random, so the art never changes by itself). */
function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Smooth value noise over a 64×64 lattice that wraps. It also repeats every `period` (a whole number) across. */
function valueNoise(seed) {
  const next = random(seed);
  const size = 64;
  const grid = Array.from({ length: size * size }, next);
  const at = (x, y) => grid[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  const smooth = (t) => t * t * (3 - 2 * t);
  return (x, y, period) => {
    const xi = Math.floor(x);
    const left = xi % period;
    const right = (xi + 1) % period;
    const yi = Math.floor(y);
    const fx = smooth(x - xi);
    const fy = smooth(y - yi);
    const a = at(left, yi);
    const b = at(right, yi);
    const c = at(left, yi + 1);
    const d = at(right, yi + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

/** Five octaves of noise, about 0..1, repeating every `period` across. */
function fbm(noise, x, y, period) {
  let total = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 5; i++) {
    total += amp * noise(x * freq, y * freq, period * freq);
    amp *= 0.5;
    freq *= 2;
  }
  return total;
}

const BAYER_4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16);

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Seven steps from empty space to the brightest cloud, in two hue families.
const VIOLET = ['#07060d', '#100d26', '#1a1844', '#272a66', '#3a3e8a', '#5a64b8', '#a8b8ff'].map(rgb);
const BLUE = ['#07060d', '#081226', '#0c2048', '#123570', '#1a5090', '#2e86c0', '#9ce8ff'].map(rgb);

/** An RGBA image: width, height, and a Uint8Array of pixels. */
function image(width, height) {
  return { width, height, pixels: new Uint8Array(width * height * 4) };
}

function setPixel(img, x, y, [r, g, b], alpha = 1) {
  if (x < 0 || y < 0 || x >= img.width || y >= img.height) return;
  const i = (y * img.width + x) * 4;
  const p = img.pixels;
  p[i] = Math.round(p[i] + (r - p[i]) * alpha);
  p[i + 1] = Math.round(p[i + 1] + (g - p[i + 1]) * alpha);
  p[i + 2] = Math.round(p[i + 2] + (b - p[i + 2]) * alpha);
  p[i + 3] = 255;
}

/** A two-armed spiral galaxy with a bright cross-shaped core. */
function spiral(img, cx, cy, scale, rotation, hue) {
  const color = rgb(hue);
  const steps = 120;
  for (let arm = 0; arm < 2; arm++) {
    for (let i = 0; i < steps; i++) {
      const a = i * 0.09;
      const r = a * scale * 0.9;
      const angle = a + arm * Math.PI;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r * 0.42;
      const x = px * Math.cos(rotation) - py * Math.sin(rotation);
      const y = px * Math.sin(rotation) + py * Math.cos(rotation);
      setPixel(img, Math.round(cx + x), Math.round(cy + y), color, Math.max(0.15, 1 - i / steps));
    }
  }
  const white = [255, 255, 255];
  for (const [dx, dy] of [[-1, 0], [0, 0], [1, 0], [0, -1], [0, 1]]) setPixel(img, cx + dx, cy + dy, white);
}

/** A sky's size: wide enough that one copy covers most windows at full height, and a multiple of 4, so the dithering repeats too. */
const SKY_WIDTH = 420;
const SKY_HEIGHT = 160;
/** Noise cells across a sky, for the clouds and for their hue. Whole numbers, so the noise repeats at its edge. */
const CLOUD_CELLS = 19;
const HUE_CELLS = 13;

/** A dithered nebula band in two hue families (`[far, near]` palettes, 7 steps each), filling the whole image. */
function clouds(img, cloudSeed, hueSeed, [first, second]) {
  const { width: w, height: h } = img;
  const cloud = valueNoise(cloudSeed);
  const hues = valueNoise(hueSeed);
  const cloudScale = CLOUD_CELLS / w;
  const hueScale = HUE_CELLS / w;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // A band of denser cloud across the upper middle, in one long wave, so it ends where it starts.
      const middle = 0.4 + 0.17 * Math.sin((x / w - 0.5) * 2 * Math.PI);
      const band = Math.exp(-((y / h - middle) ** 2) / 0.03);
      let density = fbm(cloud, x * cloudScale, y * cloudScale, CLOUD_CELLS) * 0.9 + band * 0.45 - 0.35;
      density = Math.max(0, Math.min(0.999, density * 1.5));
      const level = density * 6 + BAYER_4[(y % 4) * 4 + (x % 4)] - 0.5;
      const step = Math.max(0, Math.min(6, Math.round(level)));
      const palette = fbm(hues, x * hueScale, y * hueScale, HUE_CELLS) > 0.45 ? second : first;
      setPixel(img, x, y, palette[step]);
    }
  }
}

/** Scatters `count` single pixels, picking the brightest color for the top 10% and the middle one for the next 30%. */
function speckle(img, seed, count, [bright, mid, dim]) {
  const next = random(seed);
  for (let i = 0; i < count; i++) {
    const x = Math.floor(next() * img.width);
    const y = Math.floor(next() * img.height);
    const b = next();
    setPixel(img, x, y, b > 0.9 ? bright : b > 0.6 ? mid : dim);
  }
}

/** The arena sky: a dithered nebula band, a star field, and nine spiral galaxies, all clear of the side edges (420×160). */
export function nebula() {
  const img = image(SKY_WIDTH, SKY_HEIGHT);
  clouds(img, 7, 91, [VIOLET, BLUE]);
  speckle(img, 3, 780, [rgb('#ffffff'), rgb('#cfe8ff'), rgb('#6a7aa8')]);
  spiral(img, 112, 26, 1.1, -0.4, '#a6ecff');
  spiral(img, 122, 80, 0.7, 0.3, '#d0b8ff');
  spiral(img, 24, 98, 0.5, 0.6, '#a8d8ff');
  spiral(img, 196, 34, 0.8, 0.5, '#d0b8ff');
  spiral(img, 246, 78, 1, -0.6, '#a8d8ff');
  spiral(img, 168, 104, 0.5, -0.2, '#a6ecff');
  spiral(img, 318, 28, 0.6, -0.5, '#a6ecff');
  spiral(img, 384, 62, 1.1, 0.4, '#a8d8ff');
  spiral(img, 330, 106, 0.7, 0.2, '#d0b8ff');
  return img;
}

/** The small stars that drift over the arena sky, on a clear background (420×160). */
export function stars() {
  const img = image(SKY_WIDTH, SKY_HEIGHT);
  speckle(img, 13, 210, [rgb('#ffffff'), rgb('#cfe8ff'), rgb('#8a9ac8')]);
  return img;
}

// Arena 2 (the Molten Crucible): the same seven steps in crimson (`--arena2-sky-1`) and amber (`--arena2-sky-2`).
const CRIMSON = ['#07060d', '#12060c', '#200913', '#3a0f1e', '#4c1322', '#6a1e26', '#c06850'].map(rgb);
const AMBER = ['#07060d', '#130806', '#270c0a', '#46140e', '#6b1d12', '#93331a', '#e08a48'].map(rgb);

/** A small molten glow: a bright core fading out over `radius` pixels. */
function glow(img, cx, cy, radius, hue) {
  const color = rgb(hue);
  for (let y = -radius; y <= radius; y++) {
    for (let x = -radius; x <= radius; x++) {
      const d = Math.hypot(x, y) / radius;
      if (d <= 1) setPixel(img, cx + x, cy + y, color, (1 - d) ** 2 * 0.8);
    }
  }
  setPixel(img, cx, cy, rgb('#fff2c8'));
}

/** Arena 2's sky (420×160): a warm crimson and amber nebula, sparks, and nine molten glows, all clear of the side edges. */
export function nebulaCrucible() {
  const img = image(SKY_WIDTH, SKY_HEIGHT);
  clouds(img, 23, 57, [CRIMSON, AMBER]);
  speckle(img, 5, 600, [rgb('#ffd27a'), rgb('#ff7a2f'), rgb('#8a2a2a')]);
  glow(img, 108, 30, 6, '#ff7a2f');
  glow(img, 26, 92, 4, '#ffb04a');
  glow(img, 120, 104, 3, '#ff7a2f');
  glow(img, 192, 40, 4, '#ffb04a');
  glow(img, 250, 74, 6, '#ff7a2f');
  glow(img, 170, 108, 3, '#ffb04a');
  glow(img, 316, 32, 5, '#ff7a2f');
  glow(img, 386, 66, 4, '#ffb04a');
  glow(img, 332, 110, 3, '#ff7a2f');
  return img;
}

/** The small sparks that drift over Arena 2's sky, on a clear background (420×160). */
export function starsCrucible() {
  const img = image(SKY_WIDTH, SKY_HEIGHT);
  speckle(img, 17, 170, [rgb('#ffe0a8'), rgb('#ffb04a'), rgb('#b8502f')]);
  return img;
}

/** One floor tile (48×36): a 3×3 block of cool stones with dark grout, a lit top edge, and a few chips. */
export function floorStone() {
  const img = image(48, 36);
  const grout = rgb('#05060c');
  const tones = ['#4e5a70', '#465166', '#56627a', '#3f4a5e', '#4a566c'].map(rgb);
  const next = random(11);
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) setPixel(img, x, y, grout);
  for (let ty = 0; ty < 3; ty++) {
    for (let tx = 0; tx < 3; tx++) {
      const tone = tones[Math.floor(next() * tones.length)];
      const left = tx * 16 + 1;
      const top = ty * 12 + 1;
      for (let y = 0; y < 11; y++) for (let x = 0; x < 15; x++) setPixel(img, left + x, top + y, tone);
      for (let x = 0; x < 15; x++) {
        setPixel(img, left + x, top, [200, 230, 255], 0.12);
        setPixel(img, left + x, top + 10, [0, 0, 0], 0.25);
      }
      for (let c = 0; c < 3; c++) {
        const cx = left + 1 + Math.floor(next() * 12);
        const cy = top + 1 + Math.floor(next() * 8);
        const len = 1 + Math.floor(next() * 3);
        for (let i = 0; i < len; i++) setPixel(img, cx + i, cy, [0, 0, 0], 0.35);
      }
    }
  }
  return img;
}

/** Arena 2's floor tile (48×36): a 3×3 block of dark basalt (`--basalt`) with glowing gold veins (`--basalt-gold`) in the grout and across some stones. */
export function floorBasalt() {
  const img = image(48, 36);
  const vein = rgb('#b8862b');
  const hot = rgb('#f2c94c');
  // Lighter than `--basalt` itself, like the stone tile, since the arena's shade darkens the floor.
  const tones = ['#4a3634', '#54403a', '#43302f', '#5a443e', '#4e3a36'].map(rgb);
  const next = random(29);
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) setPixel(img, x, y, rgb('#140c0a'));
  for (let ty = 0; ty < 3; ty++) {
    for (let tx = 0; tx < 3; tx++) {
      const tone = tones[Math.floor(next() * tones.length)];
      const left = tx * 16 + 1;
      const top = ty * 12 + 1;
      for (let y = 0; y < 11; y++) for (let x = 0; x < 15; x++) setPixel(img, left + x, top + y, tone);
      for (let x = 0; x < 15; x++) {
        setPixel(img, left + x, top, [255, 190, 130], 0.08);
        setPixel(img, left + x, top + 10, [0, 0, 0], 0.3);
      }
      // About half the stones carry a crack of gold that wanders across them.
      if (next() < 0.55) {
        let y = top + 2 + Math.floor(next() * 7);
        for (let x = left; x < left + 15; x++) {
          setPixel(img, x, y, vein, 0.75);
          if (next() < 0.3) y = Math.max(top + 1, Math.min(top + 9, y + (next() < 0.5 ? -1 : 1)));
        }
      }
    }
  }
  // Gold seeps through the grout here and there, with a few hot specks.
  for (let i = 0; i < 18; i++) {
    const horizontal = next() < 0.5;
    const line = horizontal ? Math.floor(next() * 3) * 12 : Math.floor(next() * 3) * 16;
    const at = Math.floor(next() * (horizontal ? img.width : img.height));
    const len = 2 + Math.floor(next() * 4);
    for (let j = 0; j < len; j++) {
      const x = horizontal ? (at + j) % img.width : line;
      const y = horizontal ? line : (at + j) % img.height;
      setPixel(img, x, y, j === 1 && next() < 0.4 ? hot : vein, 0.85);
    }
  }
  return img;
}

// Minimal PNG codec: 8-bit RGBA, one IDAT, no row filtering.
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Encodes an image as a PNG file. */
export function encodePng({ width, height, pixels }) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) Buffer.from(pixels.buffer, pixels.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  return Buffer.concat([SIGNATURE, chunk('IHDR', header), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Decodes a PNG written by `encodePng` (unfiltered RGBA) back to an image. */
export function decodePng(file) {
  let offset = SIGNATURE.length;
  let width = 0;
  let height = 0;
  const data = [];
  while (offset < file.length) {
    const length = file.readUInt32BE(offset);
    const type = file.toString('ascii', offset + 4, offset + 8);
    const body = file.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
    } else if (type === 'IDAT') data.push(body);
    offset += length + 12;
  }
  const raw = inflateSync(Buffer.concat(data));
  const stride = width * 4;
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) pixels.set(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), y * stride);
  return { width, height, pixels };
}

/** Every generated file, by name under `src/assets/ui/`. */
export const ART = {
  'nebula.png': nebula,
  'stars.png': stars,
  'floor-stone.png': floorStone,
  'nebula-crucible.png': nebulaCrucible,
  'stars-crucible.png': starsCrucible,
  'floor-basalt.png': floorBasalt,
};
