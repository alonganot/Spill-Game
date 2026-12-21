import type { PetId } from '../../engine/types';
import { mirror } from './helpers';
import type { SpriteSheet } from './types';

// ---------- Pets (Milestone 17, DESIGN.md §8) ----------

export type PetFrame = 'idle' | 'blink';

/** Scrape's extra poses: `armed` (blade raised and lit, eyes narrowed) and `asleep` (curled up, eyes shut). */
export type ScrapeFrame = PetFrame | 'armed' | 'asleep';

/** Hum's extra pose: `furious` (charged: a face flushed orange to red, big glaring eyes under thick brows). */
export type HumFrame = PetFrame | 'furious';

/** Pets are 22×22 like the fighters (11-wide left halves, mirrored), small creatures standing on the bottom rows. */
const PET_OUTLINE = '#0f0d1a';

/** The blink frame: the eyes' lower row (with the pupil) shuts to a dark line, the upper row takes `fill`. */
function petBlink(rows: readonly string[], fill: Readonly<Record<number, string>>): string[] {
  return rows.map((row, i) => (row.includes('p') ? row.replace(/[wp]/g, 'k') : row.replace(/w/g, fill[i] ?? 'k')));
}

// Scrape: a steel pill bug with a palette-knife blade for a fin and a cyan gem on its brow.
const SCRAPE = [
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '.........kk',
  '.........kl',
  '.........kl',
  '......kkkkl',
  '....kklllls',
  '...klsssdss',
  '..klssdsssd',
  '..kssdsssds',
  '.ksssdssskg',
  '.kssDDDDDDD',
  '.ksDDwwDDDD',
  '.ksDDwpDDDD',
  '.kssDDDDDDD',
  '..kssssssss',
  '..kdddddddd',
  '...kDk...kD',
  '....kk....k',
];

// Scrape armed: the blade rises and lights up in the gem's cyan, and the eyes narrow (their inner corner cut)
// around glowing cyan pupils.
const SCRAPE_ARMED = [
  '...........',
  '...........',
  '..........k',
  '.........kg',
  '.........kl',
  '.........kg',
  '.........kl',
  '.........kg',
  '......kkkkg',
  '....kklllls',
  '...klsssdss',
  '..klssdsssd',
  '..kssdsssds',
  '.ksssdssskg',
  '.kssDDDDDDD',
  '.ksDDwDDDDD',
  '.ksDDwgDDDD',
  '.kssDDDDDDD',
  '..kssssssss',
  '..kdddddddd',
  '..kDk....kD',
  '..kk......k',
];

// Scrape asleep (used for this fight): the blade folds away, the gem goes dark, the eyes shut to a pale
// line, and the legs tuck under.
const SCRAPE_ASLEEP = [
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '......kkkkk',
  '....kklllll',
  '...klsssdss',
  '..klssdsssd',
  '..kssdsssds',
  '.ksssdssskd',
  '.kssDDDDDDD',
  '.ksDDDDDDDD',
  '.ksDssDDDDD',
  '.kssDDDDDDD',
  '..kssssssss',
  '..kdddddddd',
  '...kkkkkkkk',
  '...........',
];

// Quill: a round ink-blue bird with a white quill feather for a crest and a gold nib for a beak.
const QUILL = [
  '...........',
  '...........',
  '..........k',
  '.........kf',
  '.........kf',
  '........kfF',
  '.........kF',
  '......kkkkk',
  '....kkbbbbb',
  '...kbblllbb',
  '..kbblllbbb',
  '..kbbwwbbbb',
  '.kbbbwpbbbb',
  '.kbbbbbbkyy',
  '.kbbbbbbbky',
  '.kbdbbbbbbb',
  '.kbddbbllll',
  '.kbdbbbllll',
  '..kbdbbblll',
  '...kddbbbll',
  '....kkkkkkk',
  '......y..y.',
];

// Hum: a fuzzy gold bumble critter with frost wings; its belly is its favorite color (`F`, set at render).
const HUM = [
  '...........',
  '...........',
  '...........',
  '........k..',
  '.........k.',
  '..........k',
  '.kkk...kkkk',
  'kAAak.kyyyy',
  'kAaaakyyyyy',
  '.kaaakyYyyy',
  '..kkkyyYyyy',
  '....kyywwyy',
  '....kyywpyy',
  '...kyyyyyyy',
  '...ksssssss',
  '...kyyFFFFF',
  '...kyFFFFFF',
  '...ksssssss',
  '...kdyFFFFF',
  '....kddyyyy',
  '.....kkdddd',
  '.......kkkk',
];

// Hum furious (charged): the face flushes from its yellow brow through orange to red cheeks with crimson
// edges, and big white eyes glare (crimson irises, dark pupils) under thick brows slammed toward the center.
const HUM_FURIOUS = [
  '...........',
  '...........',
  '...........',
  '........k..',
  '.........k.',
  '..........k',
  '.kkk...kkkk',
  'kAAak.kyyyy',
  'kAaaakyYYyy',
  '.kaaakooooo',
  '..kkkrkkooo',
  '....krwwkko',
  '....krwcpwo',
  '...kcrrrroo',
  '...ksssssss',
  '...kyyFFFFF',
  '...kyFFFFFF',
  '...ksssssss',
  '...kdyFFFFF',
  '....kddyyyy',
  '.....kkdddd',
  '.......kkkk',
];

// Smear: a green poison slug with eyes on stalks and blight spots.
const SMEAR = [
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '......kk...',
  '.....kwwk..',
  '.....kwpk..',
  '......kgk..',
  '......kgk..',
  '....kkkgkkk',
  '...kgglgggg',
  '..kgllgggbg',
  '..kglgggggg',
  '.kgggbggggg',
  '.kggggggggk',
  '.kggggggggg',
  'kdggggbgggg',
  'kddgggggggg',
  'kdddddggggg',
  '.kkdddddddd',
  '...kkkkkkkk',
];

// Cinder: an ember fox cub with a flame crest and a glowing belly.
const CINDER_PET = [
  '...........',
  '...........',
  '...........',
  '...........',
  '...k......k',
  '...kk....ky',
  '...kok...ky',
  '...kookkkyo',
  '...kooooooo',
  '..koooooooo',
  '..koowwoooo',
  '..koowpoooo',
  '..kooooYYYY',
  '...kcoYYYYk',
  '....kccoooo',
  '...kroooyyy',
  '..krrooyyyy',
  '..krrooyyyy',
  '..kcrroooyy',
  '...kccrrooo',
  '....kkcckkk',
  '...........',
];

// Gilt: a round gold toad with a coin on its belly.
const GILT = [
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '..kkkk.....',
  '.kgYwwk....',
  '.kgwwpkkkkk',
  '.kgggggggYg',
  'kggggggggYg',
  'kgkkkkkkkkk',
  'kgggggggggg',
  '.kggyyyoooo',
  '.kgyyyoyYYy',
  '.kgyyyoyYyy',
  'kggyyyoyyyy',
  'kogyyyyoooo',
  'kooggyyyyyy',
  '.kkkoogkkkk',
  '...kkkk....',
];

// Prism Beetle: a small beetle whose shell runs through the Chroma Aura colors.
const PRISM_BEETLE = [
  '...........',
  '...........',
  '......k....',
  '.......k...',
  '........k..',
  '.......kkkk',
  '......khhhh',
  '......khwwh',
  '......khwph',
  '....kkkkkkk',
  '...kmmmmmck',
  '..kmmmmccck',
  '..kmmmcccyk',
  'kkmmmcccyyk',
  '.kmmcccyyek',
  '.kmcccyyeek',
  'kkmccyyeeek',
  '.kcccyyeeek',
  '..kcyyeeeek',
  '..kkyeeeeek',
  '...kkkkkkkk',
  '..k.k..k...',
];

/** Hum's favorite color when none is known (the Vault and New run picker): Purple paint. */
const HUM_DEFAULT_FAVORITE = '#a663f0';

/** Hum's sheet, with its `furious` pose (charged, in the fight; DESIGN.md §5). */
// --coin fuzz with --paint-gold-shine / --paint-gold shades, --black stripes, --frost / --frame-light wings; furious, an --orange / --red / --crimson flush.
export const HUM_SPRITE: SpriteSheet<HumFrame> = {
  palette: {
    k: PET_OUTLINE,
    y: '#f2c94c',
    Y: '#fff1a8',
    d: '#d9a520',
    s: '#2b2238',
    a: '#a6ecff',
    A: '#e6f4ff',
    F: HUM_DEFAULT_FAVORITE,
    w: '#ffffff',
    p: '#14121a',
    o: '#ff9229',
    r: '#ef4b4b',
    c: '#b5173f',
  },
  frames: { idle: mirror(HUM), blink: mirror(petBlink(HUM, { 11: 'y' })), furious: mirror(HUM_FURIOUS) },
};

/** Scrape's sheet, with its `armed` and `asleep` poses (the fight shows them; DESIGN.md §5). */
// --frame / --frame-light / --stone / --frame-dark steel, a --gem.
export const SCRAPE_SPRITE: SpriteSheet<ScrapeFrame> = {
  palette: { k: PET_OUTLINE, s: '#9fb3c8', l: '#e6f4ff', d: '#3e4a62', D: '#1a2638', g: '#2ed3e6', w: '#ffffff', p: '#14121a' },
  frames: {
    idle: mirror(SCRAPE),
    blink: mirror(petBlink(SCRAPE, { 15: 'D' })),
    armed: mirror(SCRAPE_ARMED),
    asleep: mirror(SCRAPE_ASLEEP),
  },
};

// Suds: a soap-bubble blob with a foam crown, a shine on its side, and a bubble floating off it.
const SUDS = [
  '...........',
  '...........',
  '.....kk....',
  '....kllk...',
  '....kllk...',
  '.....kk....',
  '........kkk',
  '......kkfff',
  '.....kffffF',
  '...kkffFfff',
  '..kfffffFFl',
  '..kfllccccc',
  '.kflcccwwcc',
  '.klccccwpcc',
  '.kccccccccc',
  '.kcllcccccc',
  '.kclccccccc',
  '.kdcccccccd',
  '.kddcccccdd',
  '..kdddddddd',
  '...kkkkkkkk',
  '...........',
];

// Tock: a clock beetle, its shell a clock face with a hand at twelve, hour ticks, and a bronze rim.
const TOCK = [
  '...........',
  '...........',
  '...........',
  '...k.......',
  '....k......',
  '....kkkkkkk',
  '...kyyyyyyy',
  '...kywwyyyy',
  '...kywpyyyy',
  '..kkkkkkkkk',
  '.kooooooooo',
  '.kogffffffh',
  'kogfffffffh',
  'kogfffffffh',
  'kogfffffffh',
  'kohfffffffh',
  'kogfffffffh',
  'kogffffffff',
  '.kogfffffff',
  '.kooggfffhh',
  '..kkooooooo',
  '...kk.k..k.',
];

// Snare: a stone-grey spider with a red mark on its back and long jointed legs (no thread: it hunts by ambush).
const SNARE = [
  '...........',
  '...........',
  '...........',
  '...........',
  '.......kkkk',
  '......kllll',
  '.l...klssss',
  'l.l.klsssss',
  '...kklsswws',
  '..l.ksswpss',
  '.l..kssssss',
  'l..kkkkkkkk',
  '..l.kssssss',
  '.l.ksssssrr',
  'l..ksssssrr',
  '..lksssssrr',
  '.l.ksssssss',
  'l...kdsssss',
  '..l..kddddd',
  '.l.....kkkk',
  'l..........',
  '...........',
];

/** A sleeping pet's "z" (5×5), floating up off Scrape once it's used for the fight; --frame-light. */
export const SLEEP_Z_SPRITE: SpriteSheet<'z'> = {
  palette: { z: '#e6f4ff' },
  frames: { z: ['zzzzz', '...z.', '..z..', '.z...', 'zzzzz'] },
};

/** Each pet's sheet. Every color is a §2 value; Hum's belly (`F`) is its favorite color, from `petSprite`. */
export const PET_SPRITES: Readonly<Record<PetId, SpriteSheet<PetFrame>>> = {
  scrape: SCRAPE_SPRITE,
  // --blue body (light and dark shades as the Apprentice's robe), a --white / --silence quill, a --coin nib.
  quill: {
    palette: { k: PET_OUTLINE, b: '#3f86ff', l: '#86afff', d: '#2a4fb0', f: '#f4f0e6', F: '#c9c3d8', y: '#f2c94c', w: '#ffffff', p: '#14121a' },
    frames: { idle: mirror(QUILL), blink: mirror(petBlink(QUILL, { 11: 'b' })) },
  },
  hum: HUM_SPRITE,
  // --green with a --heal shine, a deep green shade, and --blight spots.
  smear: {
    palette: { k: PET_OUTLINE, g: '#45c95a', l: '#7dea9a', d: '#1f6b2e', b: '#8e9c1e', w: '#ffffff', p: '#14121a' },
    frames: { idle: mirror(SMEAR), blink: mirror(petBlink(SMEAR, { 6: 'g' })) },
  },
  // --orange fur, --red and --crimson shades, a --bounty / --paint-gold-shine glow.
  cinder: {
    palette: { k: PET_OUTLINE, o: '#ff9229', r: '#ef4b4b', c: '#b5173f', y: '#ffd36b', Y: '#fff1a8', w: '#ffffff', p: '#14121a' },
    frames: { idle: mirror(CINDER_PET), blink: mirror(petBlink(CINDER_PET, { 10: 'o' })) },
  },
  // --coin skin with a --paint-gold-shine sheen, a --paint-gold belly, and the Bounty coin's bronze.
  gilt: {
    palette: { k: PET_OUTLINE, g: '#f2c94c', Y: '#fff1a8', y: '#d9a520', o: '#8c6d46', w: '#ffffff', p: '#14121a' },
    frames: { idle: mirror(GILT), blink: mirror(petBlink(GILT, { 8: 'g' })) },
  },
  // The Chroma Aura hues (§6.6) on the shell, a --surface-3 head.
  prism_beetle: {
    palette: { k: PET_OUTLINE, m: '#ff6ad5', c: '#6be6ff', y: '#f2c94c', e: '#5ff0a0', h: '#1c2a4a', w: '#ffffff', p: '#14121a' },
    frames: { idle: mirror(PRISM_BEETLE), blink: mirror(petBlink(PRISM_BEETLE, { 7: 'h' })) },
  },
  // Suds: --white foam with a --silence shade, a --charged body with a --frame-light shine and an --end-dark shade.
  suds: {
    palette: { k: PET_OUTLINE, f: '#f4f0e6', F: '#c9c3d8', l: '#e6f4ff', c: '#6be6ff', d: '#2eaed0', w: '#ffffff', p: '#14121a' },
    frames: { idle: mirror(SUDS), blink: mirror(petBlink(SUDS, { 12: 'c' })) },
  },
  // Tock: a --paint-gold head, a --white clock face with a --coin rim and --bg hand and ticks, the Bounty coin's bronze edge.
  tock: {
    palette: { k: PET_OUTLINE, y: '#d9a520', g: '#f2c94c', o: '#8c6d46', f: '#f4f0e6', h: '#14121a', w: '#ffffff', p: '#14121a' },
    frames: { idle: mirror(TOCK), blink: mirror(petBlink(TOCK, { 7: 'y' })) },
  },
  // Snare: a --stone body with a --frame shine and legs, a --surface-3 shade, and a --red mark.
  snare: {
    palette: { k: PET_OUTLINE, s: '#3e4a62', l: '#9fb3c8', d: '#1c2a4a', r: '#ef4b4b', w: '#ffffff', p: '#14121a' },
    frames: { idle: mirror(SNARE), blink: mirror(petBlink(SNARE, { 8: 's' })) },
  },
};

/** A pet's sheet; Hum's belly takes its favorite color (a hex) when one is given. */
export function petSprite(id: PetId, favorite?: string | null): SpriteSheet<PetFrame> {
  const sheet = PET_SPRITES[id];
  if (id !== 'hum' || !favorite) return sheet;
  return { ...sheet, palette: { ...sheet.palette, F: favorite } };
}
