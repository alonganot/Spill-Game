// Turns the Sprite Lab's wardrobe export into src/data/sprites/skins/{heroes,pets}.ts (DESIGN.md §8, Skins).
// Usage: npm run skins -- <wardrobe.json>
// Checks each sheet has its base's frames and 22×22 size (empty columns past 22 are cropped).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [, , src, outDir = 'src/data/sprites/skins'] = process.argv;
if (!src) throw new Error('Usage: npm run skins -- <wardrobe.json>');
const lib = JSON.parse(readFileSync(src, 'utf8')).library;

const HERO_FRAMES = ['idle', 'cast', 'hit'];
const PET_FRAMES = { scrape: ['idle', 'blink', 'armed', 'asleep'], hum: ['idle', 'blink', 'furious'] };
const W = 22;
const H = 22;

function crop(rows, name) {
  if (rows.length !== H) throw new Error(`${name}: ${rows.length} rows`);
  return rows.map((row) => {
    if (row.length === W) return row;
    if (row.length > W && /^\.*$/.test(row.slice(W))) return row.slice(0, W); // only empty columns go
    throw new Error(`${name}: row of ${row.length}: ${row}`);
  });
}

function sheet(key, tier) {
  const s = lib[key]?.[String(tier)];
  if (!s) throw new Error(`missing ${key} ${tier}`);
  const [kind, id] = key.split(':');
  const want = kind === 'hero' ? HERO_FRAMES : (PET_FRAMES[id] ?? ['idle', 'blink']);
  const names = s.frames.map((f) => f.name);
  if (names.join() !== want.join()) throw new Error(`${key} ${tier}: frames ${names}`);
  const frames = Object.fromEntries(s.frames.map((f) => [f.name, crop(f.rows, `${key} ${tier} ${f.name}`)]));
  const used = new Set(Object.values(frames).flat().join('').replaceAll('.', ''));
  const palette = Object.fromEntries(Object.entries(s.palette).filter(([c]) => used.has(c)));
  for (const c of used) if (!palette[c]) throw new Error(`${key} ${tier}: '${c}' not in palette`);
  return { name: s.name, frames, palette };
}

const q = (s) => `'${s}'`;
function emit(constName, type, { name, frames, palette }) {
  const pal = Object.entries(palette).map(([c, hex]) => `${c}: ${q(hex)}`).join(', ');
  const fr = Object.entries(frames)
    .map(([f, rows]) => `    ${f}: [\n${rows.map((r) => `      ${q(r)},`).join('\n')}\n    ],`)
    .join('\n');
  return `// ${name}\nconst ${constName}: SpriteSheet<${type}> = {\n  palette: { ${pal} },\n  frames: {\n${fr}\n  },\n};\n`;
}

const upper = (id) => id.toUpperCase();
const HEADER = (what) =>
  `// Generated from the Sprite Lab wardrobe export (the user's own art): ${what}, one sheet per tier\n// (1 Recolor, 2 Empowered, 3 Full Transformation), each its base's size and frames. Edit the art in the\n// Sprite Lab and regenerate (npm run skins) rather than by hand; the shimmer and aura effects are not in the art (SkinFx).\n`;

// Heroes
const heroIds = Object.keys(lib).filter((k) => k.startsWith('hero:')).map((k) => k.slice(5));
let heroes = HEADER('character skins') + `import type { CharacterId } from '../../characters';\nimport type { SkinTier } from '../../cosmetics';\nimport type { HeroFrame, SpriteSheet } from '../types';\n\n`;
for (const id of heroIds) for (const t of [1, 2, 3]) heroes += emit(`${upper(id)}_${t}`, 'HeroFrame', sheet(`hero:${id}`, t)) + '\n';
heroes += `/** Each character's three skin sheets, by tier. */\nexport const HERO_SKIN_SPRITES: Readonly<Record<CharacterId, Readonly<Record<SkinTier, SpriteSheet<HeroFrame>>>>> = {\n`;
for (const id of heroIds) heroes += `  ${id}: { 1: ${upper(id)}_1, 2: ${upper(id)}_2, 3: ${upper(id)}_3 },\n`;
heroes += `};\n`;
writeFileSync(join(outDir, 'heroes.ts'), heroes);

// Pets
const petIds = Object.keys(lib).filter((k) => k.startsWith('pet:')).map((k) => k.slice(4));
const petType = (id) => (id === 'scrape' ? 'ScrapeFrame' : id === 'hum' ? 'HumFrame' : 'PetFrame');
let pets = HEADER('pet skins') + `import type { PetId } from '../../pets';\nimport type { SkinTier } from '../../cosmetics';\nimport type { HumFrame, PetFrame, ScrapeFrame } from '../pets';\nimport type { SpriteSheet } from '../types';\n\n`;
for (const id of petIds) for (const t of [1, 2, 3]) pets += emit(`${upper(id)}_${t}`, petType(id), sheet(`pet:${id}`, t)) + '\n';
pets += `/** Scrape's skins, with its \`armed\` and \`asleep\` poses. */\nexport const SCRAPE_SKIN_SPRITES: Readonly<Record<SkinTier, SpriteSheet<ScrapeFrame>>> = { 1: SCRAPE_1, 2: SCRAPE_2, 3: SCRAPE_3 };\n\n`;
pets += `/** Hum's skins, with its \`furious\` pose; \`F\` is its favorite color, set at render as on its own sheet. */\nexport const HUM_SKIN_SPRITES: Readonly<Record<SkinTier, SpriteSheet<HumFrame>>> = { 1: HUM_1, 2: HUM_2, 3: HUM_3 };\n\n`;
pets += `/** Each pet's three skin sheets, by tier. */\nexport const PET_SKIN_SPRITES: Readonly<Record<PetId, Readonly<Record<SkinTier, SpriteSheet<PetFrame>>>>> = {\n`;
for (const id of petIds) {
  if (id === 'scrape') pets += `  scrape: SCRAPE_SKIN_SPRITES,\n`;
  else if (id === 'hum') pets += `  hum: HUM_SKIN_SPRITES,\n`;
  else pets += `  ${id}: { 1: ${upper(id)}_1, 2: ${upper(id)}_2, 3: ${upper(id)}_3 },\n`;
}
pets += `};\n`;
writeFileSync(join(outDir, 'pets.ts'), pets);
console.log('heroes', heroIds.length, 'pets', petIds.length);
