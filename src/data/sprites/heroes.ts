import type { CharacterId } from '../characters';
import { bandRow } from './helpers';
import { TRANSPARENT, type HeroFrame, type SpriteSheet } from './types';

// Heroes are 22×22, like the enemies, and face right (DESIGN.md §8). Each frame
// is built from layers: the held item, then the body, then the head on top.
// The body and pose are shared; each character brings a head, colors, and item.

const HERO_SIZE = 22;
const EMPTY_ROW = TRANSPARENT.repeat(HERO_SIZE);

/** Stacks layers: each later layer's opaque pixels cover the earlier ones. Short rows count as transparent. */
function overlay(...layers: readonly (readonly string[])[]): string[] {
  const out = Array.from({ length: HERO_SIZE }, () => Array<string>(HERO_SIZE).fill(TRANSPARENT));
  for (const layer of layers) {
    layer.forEach((row, y) => {
      [...row].forEach((char, x) => {
        if (char !== TRANSPARENT) out[y]![x] = char;
      });
    });
  }
  return out.map((row) => row.join(''));
}

/** A layer from short strings, each placed at a row and column: `[row, column, pixels]`. */
function place(cells: readonly (readonly [number, number, string])[]): string[] {
  const out = Array.from({ length: HERO_SIZE }, () => Array<string>(HERO_SIZE).fill(TRANSPARENT));
  for (const [y, x, pixels] of cells) {
    if (y < 0 || y >= HERO_SIZE) continue;
    [...pixels].forEach((char, i) => {
      if (char !== TRANSPARENT) out[y]![x + i] = char;
    });
  }
  return out.map((row) => row.join(''));
}

/** `rows` placed from row `top` down. */
const fromRow = (top: number, rows: readonly string[]): string[] => [...Array<string>(top).fill(EMPTY_ROW), ...rows];

// Body: robe c (light l, dark d), belt b with buckle g, paint stains r and q, boots f, hand s.
// The idle hand is at row 14 and the raised cast hand at row 8, both at columns 17–19.
const HERO_BODY_IDLE = fromRow(10, [
  '......kkcccckk',
  '....kcllccccccdk',
  '...kclcccccccccdkk',
  '...kclccrcccccdkcdss',
  '...kclcccccccdkkkkss',
  '...kbbbbbgbbbbbk',
  '...kclcccccccqdk',
  '..kclccccccccccdk',
  '..kddddddddddddddk',
  '....kffk..kffk',
  '...kfffk..kfffk',
  '...kkkkk..kkkkk',
]);

const HERO_BODY_CAST = fromRow(8, [
  '.................sss',
  '................kcdk',
  '......kkcccckk.kcdk',
  '....kcllcccccckcdk',
  '...kclcccccccccdk',
  '...kclccrcccccdk',
  '...kclcccccccccdk',
  '...kbbbbbgbbbbbk',
  '...kclcccccccqdk',
  '..kclccccccccccdk',
  '..kddddddddddddddk',
  '....kffk..kffk',
  '...kfffk..kfffk',
  '...kkkkk..kkkkk',
]);

/** Face rows 6–10: two hair pixels at the back, the brow, white eyes with pupils, and a mouth o. */
const heroFace = (hair = 'aa', brow = 'ssssssss') => [
  `....k${hair}${brow}k`,
  `....k${hair}sswwswwsk`,
  `....k${hair}sswpswpsk`,
  `....k${hair[0]}Ssssssossk`,
  '.....kSSssssssk',
];

/** A two-pixel brush staff with bristles y/Y and a ferrule n, its top at `top`. */
function brush(top: number): string[] {
  const cells: [number, number, string][] = [
    [top, 18, 'kk'],
    [top + 1, 17, 'kyyk'],
    [top + 2, 17, 'kYyk'],
    [top + 3, 17, 'kyyk'],
    [top + 4, 17, 'knnk'],
  ];
  for (let y = top + 5; y < top + 19; y++) cells.push([y, 17, 'ktTk']);
  cells.push([top + 19, 18, 'kk']);
  return place(cells);
}

/** A sword (blade e/E, gold guard g, grip T) held at row `grip`. */
function sword(grip: number): string[] {
  const tip = grip - 11;
  const cells: [number, number, string][] = [[tip, 18, 'kk']];
  for (let y = tip + 1; y < grip - 1; y++) cells.push([y, 17, 'keEk']);
  cells.push([grip - 1, 15, 'kggggg'], [grip, 17, 'kTTk'], [grip + 1, 17, 'kTTk'], [grip + 2, 17, 'kggk'], [grip + 3, 18, 'kk']);
  return place(cells);
}

/** A steel shield with a gold cross, in front of the body, its top at `top`. */
function shield(top: number): string[] {
  const rows = ['.kkkkkk.', 'kWwwwwwk', 'kWwyywwk', 'kwyyyywk', 'kwwyywwk', 'kwwyywwk', '.kwwwwk.', '..kkkk..'];
  return place(rows.map((pixels, i) => [top + i, 12, pixels] as const));
}

/** Closed eyes for the hit frame. */
const squint = (rows: readonly string[]) => rows.map((row) => row.replace(/ww/g, 'ss').replace(/wp/g, 'kk'));

interface HeroLayers {
  /** Held behind the body, idle and raised. Default: the brush. */
  idle?: readonly string[];
  cast?: readonly string[];
  /** Over everything, idle and raised (the Tank's shield). */
  front?: readonly string[];
  castFront?: readonly string[];
  /** Over the body, under the head (the Healer's long robe). */
  robe?: readonly string[];
}

/** A hero sheet from a palette, a head, and the held item; the hit frame closes the idle eyes. */
function heroSheet(palette: Readonly<Record<string, string>>, head: readonly string[], layers: HeroLayers = {}): SpriteSheet<HeroFrame> {
  const { idle = brush(2), cast = brush(-1), front = [], castFront = [], robe = [] } = layers;
  const idleFrame = overlay(idle, HERO_BODY_IDLE, robe, head, front);
  return { palette, frames: { idle: idleFrame, cast: overlay(cast, HERO_BODY_CAST, robe, head, castFront), hit: squint(idleFrame) } };
}

const HERO_BASE_PALETTE = {
  k: '#14121a',
  s: '#f1c7a1',
  S: '#c98f6a',
  w: '#ffffff',
  p: '#14121a',
  o: '#8a3a3a',
  b: '#6b4a2b',
  g: '#f2c94c',
  r: '#e5484d',
  q: '#45c95a',
  f: '#3a2f4a',
  t: '#c08a4c',
  T: '#7a5230',
  n: '#c9d2e3',
  y: '#f2c94c',
  Y: '#fff3b0',
} as const;

// Apprentice: a red cap with a dark band, brown hair, a blue robe, and a gold brush.
export const HERO_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#e5484d', H: '#ff8a8a', j: '#a8282f', a: '#6b4a2b', c: '#3e7bfa', l: '#86afff', d: '#2a4fb0' },
  [
    '',
    '.......kkkkkk',
    '......khhHHhhk',
    '.....khHHhhhhhk',
    '....khhhhhhhhhhkk',
    '....kjjjjjjjjjjjjk',
    ...heroFace(),
  ],
);

// Warrior: a steel helmet with a red plume and cheek guards, a red tunic, and a sword.
const WARRIOR_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#9aa3b5', H: '#dfe6f0', j: '#5b6478', R: '#ff8a8a', c: '#b33a3a', l: '#e5737a', d: '#7a2226', e: '#f4f8ff', E: '#aab8cc' },
  [
    '........krrk',
    '.......krRrrk',
    '......khHHhhhk',
    '.....khHhhhhhhk',
    '....khHhhhhhhhhk',
    '....kjjjjjjjjjjk',
    ...heroFace('hj', 'jjssssss'),
  ],
  { idle: sword(14), cast: sword(8) },
);

// Tank: a broad steel helmet, a blue tunic, and a gold-crossed shield held in front.
const TANK_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#5b6478', H: '#8a94a8', j: '#3a4152', a: '#3a4152', c: '#2f5fd0', l: '#86afff', d: '#1e3f94', W: '#f4f8ff', w: '#ffffff' },
  [
    '',
    '......kkkkkkkk',
    '.....khHHhhhhhk',
    '....khHhhhhhhhhk',
    '...khhhhhhhhhhhhk',
    '...kjjjjjjjjjjjjk',
    ...heroFace(),
  ],
  { idle: [], cast: [], front: shield(12), castFront: shield(9) },
);

// Venom: a pointed green hood shading the brow, a dark green robe, and a poison-green brush.
const VENOM_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#3a8f4a', H: '#6fcf7a', j: '#22592c', c: '#2e5d36', l: '#4f9a5a', d: '#1c3a22', y: '#8be36b', Y: '#d4ffb0', t: '#6b5a3a', T: '#4a3a2a' },
  [
    '.........k',
    '........khk',
    '.......khHhk',
    '......khHhhhk',
    '.....khHhhhhhk',
    '....khhhhhhhhhhk',
    ...heroFace('hj', 'jjjjjjjj'),
  ],
);

// Demon: bone horns, black hair, red eyes, a crimson coat, and a brush of violet shadow paint.
const DEMON_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, s: '#e3a88f', S: '#b97a66', p: '#e5484d', h: '#2a2233', H: '#4a3d5c', j: '#1a1422', n: '#e8dcc0', c: '#8b1e3f', l: '#c94a6b', d: '#5a1028', y: '#9b5de5', Y: '#d4b8ff', t: '#3a2f4a', T: '#241c30' },
  [
    '..kk..........kk',
    '..knk........knk',
    '...knkkkkkkkknk',
    '....khhHhhhhhhhk',
    '....khhhhhhhhhhk',
    '....khhhjhhjhhhk',
    ...heroFace('hh'),
  ],
);

// Healer: a halo, golden hair to the shoulders, a long white robe, and a glowing brush.
const HEALER_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, a: '#fff3b0', h: '#f2c94c', H: '#fff3b0', j: '#c79a2a', c: '#e9e6f2', l: '#ffffff', d: '#b8b2cc', b: '#c79a2a', g: '#fff3b0', y: '#fff3b0', Y: '#ffffff' },
  [
    '......aaaaaa',
    '.......kkkkkk',
    '......khhHHhhk',
    '.....khHhhhhhhk',
    '....khhhhhhhhhhk',
    '....khhjhhhhjhhk',
    ...heroFace('hh'),
    '....khk',
    '....khk',
  ],
  { robe: place([[19, 2, 'kclccccccccdk'], [20, 2, 'kcccccccccccdk'], [21, 2, 'kkkkkkkkkkkkkk']]) },
);

// Pyro: flame hair, an ember-orange coat, and a brush with a flame tip.
const PYRO_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#e5484d', F: '#f08a24', R: '#ffd166', c: '#c4561a', l: '#f08a24', d: '#7a3210', y: '#ffd166', Y: '#ffffff', t: '#5a3a22', T: '#3a2414' },
  [
    '.......R....R',
    '......RF..R.RF',
    '.....kFRFFRFFRk',
    '....kFFFRFFFRFFk',
    '....khhhhhhhhhhk',
    '....khFhhhFhhhhk',
    ...heroFace('hh'),
  ],
);

// Support: long pale hair, a pink masquerade mask with a ribbon, a frost-blue robe, and a pink brush.
const SUPPORT_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#f4f0e6', H: '#ffffff', v: '#ff7eb6', V: '#c94a8a', c: '#a6ecff', l: '#ffffff', d: '#5fb8d6', y: '#ff7eb6', Y: '#ffd6e8' },
  [
    '',
    '.......kkkkkk',
    '......khhHHhhk',
    '.....khHhhhhhhk',
    '....khhhhhhhhhhk',
    '...khhhhhhhhhhhk',
    '...khhhssssssssk',
    '..Vkhhvvwwvwwvvk',
    '..Vkhhvvwpvwpvvk',
    '...khhSssssossk',
    '...khhkSSssssssk',
    '...khhk',
    '...kkk',
  ],
);

// Plaguemancer: a grey hood, sickly goggle eyes, a long bone beak, a blight-green robe with crimson trim, and a black brush.
const PLAGUEMANCER_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#9a96a8', H: '#c8c4d4', j: '#5e5a6c', B: '#d6cfb8', w: '#c9d23a', p: '#3a3f14', c: '#5f6b14', l: '#b5173f', d: '#3a420c', y: '#2b2238', Y: '#5a4a70', t: '#2b2238', T: '#1a1422', n: '#8f86a8' },
  [
    '',
    '.......kkkkkk',
    '......khhHHhhk',
    '.....khHhhhhhhk',
    '....khhhhhhhhhhk',
    '....khjjjjjjjjjk',
    '....khjssssssssk',
    '....khjsswwswwsk',
    '....khjsswpswpsk',
    '....khSsssssBBBBBk',
    '.....kSSssBBBBBk',
  ],
);

/** Every `z` pixel painted in Rainbow's bands (1 to 6). */
const banded = (rows: readonly string[]) => rows.map((row, y) => bandRow(row, y, 'z'));

/** The Spillmaster's staff: a brush twice as wide, its bristles z, its top at `top`. */
const wideBrush = (top: number) => overlay(brush(top), place([[top, 17, 'kkkk'], ...[1, 2, 3].map((dy) => [top + dy, 16, 'kzzzzk'] as const)]));

const SPILLMASTER_HERO = heroSheet(
  {
    ...HERO_BASE_PALETTE,
    '1': '#ef4b4b', '2': '#ff9229', '3': '#ffe94d', '4': '#4fd35f', '5': '#3f86ff', '6': '#a663f0',
    a: '#e9e6f2', B: '#a9a4c0', G: '#fff3b0', j: '#2a2560', c: '#3a3488', l: '#6f66d0', d: '#231f5a',
    b: '#c79a2a', r: '#f2c94c', q: '#ffffff', n: '#f2c94c', t: '#e9e6f2', T: '#a9a4c0',
  },
  banded([
    '....kkkk',
    '..kkzzzzkk',
    '.kgGkkzzzzkk',
    '.kgggkzzzzzzk',
    '..kkkzzzzzzzzk',
    '..kjjjjjgGjjjjjjk',
    '....kaassssssssk',
    '....kaasswwswwsk',
    '....kaasswpswpsk',
    '....kaSsssaoaask',
    '.....kSSsaaaask',
    '.........aaaa',
    '..........aa',
  ]),
  {
    idle: banded(wideBrush(2)),
    cast: banded(wideBrush(-1)),
    robe: banded(place([[12, 10, 'q'], [14, 6, 'q'], [16, 5, 'q'], [17, 8, 'g'], [18, 3, 'zzzzzzzzzzzzzz']])),
  },
);

/**
 * The Spillmaster (Milestone 30), a rainbow magician: a floppy hat in Rainbow's bands with a gold tip, a white
 * beard, a starry indigo robe with a banded hem, and a wide rainbow brush. He's met at his Mystery Event
 * (`EVENT_FIGURE_SPRITES`), so he also blinks and reacts; as a hero (Milestone 32) he uses only the first three.
 */
export const SPILLMASTER_SPRITE: SpriteSheet<HeroFrame | 'blink' | 'glad' | 'sour'> = {
  palette: SPILLMASTER_HERO.palette,
  frames: {
    ...SPILLMASTER_HERO.frames,
    blink: SPILLMASTER_HERO.frames.hit,
    // Ta-da: the brush up, and laughing eyes.
    glad: overlay(SPILLMASTER_HERO.frames.cast, fromRow(7, ['....kaassksssksk', '....kaasksksksks', '....kaSssaaaaask', '.....kSSsaooask'])),
    sour: overlay(SPILLMASTER_HERO.frames.idle, fromRow(7, ['....kaassBBssBBk', '....kaasswpswpsk', '....kaSsssaooask', '.....kSSssoaaok'])),
  },
};

/** Each character's hero sheet; the Apprentice is the original hero. */
export const HERO_SPRITES: Readonly<Record<CharacterId, SpriteSheet<HeroFrame>>> = {
  apprentice: HERO_SPRITE,
  warrior: WARRIOR_SPRITE,
  tank: TANK_SPRITE,
  venom: VENOM_SPRITE,
  demon: DEMON_SPRITE,
  healer: HEALER_SPRITE,
  pyro: PYRO_SPRITE,
  support: SUPPORT_SPRITE,
  plaguemancer: PLAGUEMANCER_SPRITE,
  spillmaster: SPILLMASTER_SPRITE,
};
