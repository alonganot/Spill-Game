import type { CharacterId } from './characters';
import { ENEMIES } from './enemies';

/**
 * Pixel-art sprites drawn in code. Each frame is a list of rows; each char is
 * one pixel, looked up in the palette. `.` is transparent.
 */
export interface SpriteSheet<Frame extends string = string> {
  palette: Readonly<Record<string, string>>;
  frames: Readonly<Record<Frame, readonly string[]>>;
}

export const TRANSPARENT = '.';

export type EnemyFrame = 'idle' | 'blink';
export type HeroFrame = 'idle' | 'cast' | 'hit';
export type EnemyId = keyof typeof ENEMIES;

/** Builds a symmetric frame from left halves: each row is mirrored onto the right. */
function mirror(halves: readonly string[]): string[] {
  return halves.map((half) => half + [...half].reverse().join(''));
}

/** Copy of `rows` with some rows replaced, for frames that differ only slightly. */
function withRows(rows: readonly string[], changes: Readonly<Record<number, string>>): string[] {
  return rows.map((row, i) => changes[i] ?? row);
}

// Enemies are 22×22 (drawn as 11-wide left halves, mirrored).

const SLIME = [
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '.........kk',
  '.......kkbb',
  '......kbbbl',
  '.....kbbbbl',
  '....kbbbbbb',
  '....kbbwwbb',
  '...kbbbwpbb',
  '...kbbbwwbb',
  '..kbbbbbdbb',
  '..kbbbbbbbd',
  '.kbbbbbbbbb',
  '.kbbbbbbbbb',
  '.kdbbbbbbbb',
  'kddbbbbbbbb',
  'kdddddbbbbb',
  '.kkdddddddd',
  '...kkkkkkkk',
];

const THORN = [
  '...........',
  '...........',
  '..........k',
  '.........kt',
  '...k.....kt',
  '...tk...kgg',
  '....tk.kggg',
  '.....kkgggl',
  '.yy..kggggg',
  'kyyyykggwwg',
  'kyyyykggwpg',
  '.kyyykggwwg',
  '..kkkkggggg',
  '....tkggggd',
  '.....kdgggg',
  '.....tkdggg',
  '.......kddd',
  '........kkk',
  '.........kt',
  '..........k',
  '...........',
  '...........',
];

const GOLEM = [
  '...........',
  '...........',
  '......kkkkk',
  '.....kslsss',
  '.....kssrss',
  '.....kseess',
  '.....kssssd',
  '.....kdssss',
  '.kkkk.kkkkk',
  '.kssk.kslss',
  'kslsk.kssss',
  'kssskkksrss',
  'kssrkdsssss',
  'kssskdsssss',
  'kdddkdsssdd',
  '.kkk.kddddd',
  '.....kssk..',
  '.....kssk..',
  '....kdddk..',
  '....kkkkk..',
  '...........',
  '...........',
];

const INK = [
  '...........',
  '........kkk',
  '......kkiii',
  '.....kiilii',
  '....kiiliii',
  '...kiiiiiii',
  '..kiiieeiii',
  '..kiiieeiii',
  '.kiiiiiiiii',
  '.kiiiiiiiii',
  'kiiiikkkkkk',
  'kiiiikwkwkw',
  'kiiiiikkkkk',
  'kiiiiiiiiii',
  'kdiiiiiiiii',
  '.kdiiiiiiii',
  '.kddiiiiiii',
  '..kkddiddii',
  '....kdkkdik',
  '....kk..kdk',
  '.........k.',
  '...........',
];

const BLOT = [
  '....k......',
  '...kik....k',
  '....k...kki',
  '......kkiii',
  '.k...kiiiii',
  'kik.kiilrii',
  '.k.kiiliiii',
  '...kiiiiiii',
  '..kiiieeeii',
  '..kiiieekii',
  '.kiiiiiiiii',
  '.kiibiiiiii',
  'kiiiikkkkkk',
  'kiiiikwkwkw',
  'kiiiikkkkkk',
  'kiiiiiiiiii',
  'kigiiiiiiii',
  '.kiiiiiiiii',
  '..kiiiiiiii',
  '...kkiikiii',
  '..k..kkkkkk',
  '.kik.......',
];

const DRIP = [
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '..........k',
  '.........kb',
  '........kbb',
  '.......kbbl',
  '......kbbbl',
  '.....kbbbbb',
  '....kbbbbbb',
  '....kbbwwbb',
  '...kbbbwpbb',
  '...kbbbwwbb',
  '...kbbbbbbb',
  '...kdbbbbbb',
  '....kdbbbbb',
  '....kddbbbb',
  '.....kkdddd',
  '.......kkkk',
  '...........',
];

const MOLD = [
  '...........',
  '........s..',
  '...s.......',
  '.......kkkk',
  '.....kkgggg',
  '....kgglggg',
  '...kglgggsg',
  '...kgggggss',
  '..kgsgggggg',
  '..kggggwwgg',
  '..kggggwpgg',
  '..kggggwwgg',
  '..kdggggggg',
  '..kdgggkkkk',
  '...kdgggggg',
  '....kddgggg',
  '.....kkdddd',
  '.......kttt',
  '.......kttt',
  '......kdttt',
  '......kkkkk',
  '...........',
];

const CINDER = [
  '..y........',
  '..oy.......',
  '..ok.......',
  '...ok..kkkk',
  '....okkrrrr',
  '.....krrrrr',
  '....krrrrrr',
  '....krrwwrr',
  '....krrwprr',
  '....krrrrrr',
  '....krrkkkk',
  '.....krrrrr',
  '...k..kdrrr',
  '..krk.krrrr',
  '..krrkkrrrr',
  '...kkdkrrrr',
  '......kdrrr',
  '......kdrrr',
  '.......kdk.',
  '.......kkk.',
  '...........',
  '...........',
];

const GNATS = [
  '...........',
  '...........',
  '...ww......',
  '..wwww.....',
  '...kbk.....',
  '..kbebk....',
  '...kbk.....',
  '....k......',
  '.........ww',
  '........www',
  '.........kb',
  '........kbe',
  '........kbb',
  '.ww......kb',
  'wwww......k',
  '.kbk.......',
  'kbebk......',
  '.kbk.......',
  '..k........',
  '...........',
  '...........',
  '...........',
];

const SHELL = [
  '...........',
  '...........',
  '...........',
  '...........',
  '......kkkkk',
  '....kksslss',
  '...ksslllss',
  '..ksslsssds',
  '..kslssdsss',
  '.kssssdssss',
  '.ksdsssssds',
  '.kssdssssds',
  '.kdssssdsss',
  'kkddsssssss',
  'kbkkddddddd',
  'kbbbkkkkkkk',
  'kbwwbbbbbbb',
  'kbwpbbbbbbb',
  '.kbbbbbbbbb',
  '..kkkkkkkkk',
  '...........',
  '...........',
];

const KNIGHT = [
  '..........r',
  '.........rr',
  '........krr',
  '......kkkkk',
  '.....kaalaa',
  '....kaalaaa',
  '....kaaaaaa',
  '....kkkkkkk',
  '....kaeekdk',
  '....kkkkkkk',
  '...kdaaaaaa',
  '..kiiaalaaa',
  '.kiiiaaaaaa',
  'kiiiiaaaaaa',
  'kiiiikaaaaa',
  'kiiiiikdddd',
  '.kiiiiiiiii',
  '.kiiiiiiiii',
  '..kkiiikiii',
  '....kkkkkkk',
  '...........',
  '...........',
];

const SMUDGE = [
  '...e....e..',
  '...ee..eee.',
  '...eeeeeeee',
  '...eereeeer',
  '..kkkkkkkkk',
  '.kmmmmlmmmm',
  'kmmlmmmmmmm',
  'kmlmmeemmmm',
  'kmmmmeekmmm',
  'kmmmmmmmmmm',
  'kmmmkkkkkkk',
  'kmmmkwkwkwk',
  'kmmmmkkkkkk',
  'kdmmmmmmmmm',
  'kdmmmmmmmmm',
  '.kdmmmmmmmm',
  '.kddmmmmmmm',
  '..kdddmmmmm',
  '...kkdddddd',
  '.....kkkkkk',
  '...........',
  '...........',
];

// ---------- Floors 2-5 (Milestone 10.7) ----------

const TURP_BAT = [
  '...........',
  '...........',
  '...........',
  '...........',
  '.......k...',
  '.......kk..',
  'k......kukk',
  'mk....kuuuu',
  'mmk..kuuwwu',
  'mmmkkuuuwpu',
  'mmmmmkuuuuu',
  'mmmmmmkuuuu',
  'kmmmmmkuluu',
  '.kmmmmkduuu',
  '..kmmk.kdfu',
  '...kk...kkk',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
];

const BEETLE = [
  '...........',
  '...........',
  '...........',
  '...........',
  '........kkk',
  '......kksss',
  '.....ksslss',
  '....ksllsss',
  '...kslssssk',
  '...ksssssdk',
  '..ksssssssk',
  '..kssssssdk',
  '..kdssssssk',
  '..kddsssddk',
  '...kkddddkk',
  '....kbbbbbb',
  '...kbbwwbbb',
  '...kbbwpbbb',
  '..g.kbbbbbb',
  '.g...kkkkkk',
  '...........',
  '...........',
];

const GLAZE = [
  '...........',
  '.......kkkk',
  '......kllcc',
  '.......kccc',
  '......kcccc',
  '.....kcclcc',
  '....kcclccc',
  '...kcclcccc',
  '..kcclcceec',
  '..kcccccekc',
  '.kcccccccrc',
  '.kcccccrccc',
  '.kccccrcccc',
  '.kccccccccc',
  '.kdcccccccc',
  '..kdcccccdd',
  '..kddccccdd',
  '...kddddddd',
  '....kkkkkkk',
  '...kcck....',
  '...kkkk....',
  '...........',
];

const COLOSSUS = [
  '...k.....k.',
  '..klk...klk',
  '..klk..kllk',
  '.kssskkssss',
  '.ksssssssss',
  'kssslssssss',
  'ksslssssssd',
  'kssaaaaaaaa',
  'kssakkkkkkk',
  'kssakeekkke',
  'kssakkkkkkk',
  'kssaaaaaaaa',
  'kssssssssss',
  'ksdssslssss',
  'ksdssssssss',
  'kdsssssssds',
  'kddsssssdds',
  '.kdddsssddd',
  '.kaaakdddaa',
  '.kaaak.kaaa',
  '.kkkkk.kkkk',
  '...........',
];

const MOTH = [
  '...s.......',
  '.......k...',
  's.......k..',
  '..kkk...kk.',
  '.kmmmk..kbb',
  'kmmlmmk.kbb',
  'kmlmmdmkbww',
  'kmmmdmmkbwp',
  'kmmmmmmkbbb',
  '.kmmmmkkbbb',
  '..kkkkmkbbb',
  '.kmmmmmkbbb',
  'kmmdmmmkkbb',
  'kmmmlmmk.kb',
  '.kmmmmk..kk',
  '..kkkk.....',
  '.....s.....',
  '...........',
  '..s........',
  '...........',
  '...........',
  '...........',
];

const NEWT = [
  '...........',
  '...........',
  '...........',
  '........y..',
  '.......yoy.',
  '.......kok.',
  '......kkokk',
  '.....kooooo',
  '....koooooo',
  '....koowwoo',
  '....koowpoo',
  '....kooooor',
  '.....kdoooo',
  '....kkooooo',
  '...koookooo',
  '..kook.kooo',
  '..kk..kdyoy',
  '......kdoyo',
  '.....kdooyo',
  '....kkokkkk',
  '...kok.....',
  '...kk......',
];

const QUEEN = [
  '.......kkkk',
  '.....kkcccc',
  '....kccsccc',
  '...kcsssccc',
  '..kccscccss',
  '.kcccccccss',
  '.kcssccsccc',
  'kcsssccsscc',
  'kcccccccccc',
  'kkggggggggg',
  '.kkkkffffff',
  '....kffeeff',
  '....kffeekf',
  '....kffffff',
  '....kfkkkkf',
  '...kdffffff',
  '..kddkfffff',
  '.kdd.kdffff',
  '.kd..kddfff',
  '.....kdddff',
  '.....kkkkkk',
  '...........',
];

const SLUG = [
  '...........',
  '...........',
  '...........',
  '...ww......',
  '...wp......',
  '....k......',
  '....k......',
  '....kkkkkkk',
  '...kttttttt',
  '..kttllttll',
  '..ktltttttt',
  '.kttttttttt',
  '.kttttttttt',
  '.kdtttttttt',
  'kddtttttttt',
  'kdddttttttt',
  'kddddddtttt',
  '.kkkddddddd',
  '....kkkkkkk',
  '...........',
  '...........',
  '...........',
];

const WRAITH = [
  '...........',
  '........kkk',
  '......kkggg',
  '.....kgglgg',
  '....kgglggg',
  '....kgggggg',
  '...kggeeggg',
  '...kggerggg',
  '...kggggggg',
  '..kggggkkkk',
  '..kgggkgggg',
  'kkgggggkkkg',
  'kgggggggggg',
  '.kggggggggg',
  '..kgggggggg',
  '..kdggggggg',
  '...kdgggggg',
  '...kddggdgg',
  '...kdkdkdkd',
  '...k.k.k.k.',
  '...........',
  '...........',
];

const LEECH = [
  '...........',
  '...........',
  '.....kkkkkk',
  '...kkmmmmmm',
  '..kmmlmmmmm',
  '.kmmlmmmeem',
  '.kmlmmmmekm',
  'kmmmmmmmmmm',
  'kmmmmkkkkkk',
  'kmmmktktktk',
  'kmmmkrrrrrr',
  'kmmmkrrrrrr',
  'kmmmktktktk',
  'kmmmmkkkkkk',
  'kdmmmmmmmmm',
  'kdmmmmmmmmm',
  '.kdmmmmlmmm',
  '.kddmmmmmmm',
  '..kddmmmmmm',
  '...kkdddddd',
  '.....kkkkkk',
  '...........',
];

const SHARD = [
  '...k.......',
  '..klk...k..',
  '..kck..klk.',
  '.klcck.kcck',
  '.kccck.kccc',
  'kkkkkkkkkkk',
  'kssssssssss',
  'ksseessssss',
  'kssekssssss',
  'kssssssssss',
  '.kkssssssss',
  'klckksssscc',
  'kcccksssclc',
  'kcdcksssccc',
  '.kkkkssssdd',
  '....kssssss',
  '....ksskkss',
  '....kssk.ks',
  '...kdddk.kd',
  '...kkkkk.kk',
  '...........',
  '...........',
];

const HOUND = [
  '...........',
  '..y........',
  '...k......y',
  '..khk......',
  '..khhk.....',
  '..khhhkkkkk',
  '..khhhhhhhh',
  '...khhhhhhh',
  '...khhwwhhh',
  '...khhwphhh',
  '...khhhhhhh',
  '....khhhhkk',
  '....khhhkll',
  '.....khhkll',
  '.....khhhkr',
  '....khhhhhh',
  '...khlhhhhh',
  '..khhhhkhhh',
  '..khhhk.khh',
  '..kkkk..kkk',
  '.o.......o.',
  '...........',
];

const VOID = [
  '.........kk',
  '........kvv',
  '.......kvvv',
  '......kvvlv',
  '.....kvvlvv',
  '.....kvkkkk',
  '....kvkkkkk',
  '....kvkkekk',
  '....kvkkkkk',
  '...kvvvkkkk',
  '...kvvvvvvv',
  '..kvlvvvvvv',
  '..kvlvvvvvv',
  '.kvvvvvcvvv',
  '.kvvvvvcvbv',
  '.kvvvvvvvbv',
  'kvvvgvvvvvv',
  'kvvvgvvvvvv',
  'kvvvvvvvvvv',
  'kkvkvkvkvkv',
  '.k.k.k.k.k.',
  '...........',
];

const ERASURE = [
  '...........',
  '..kkkkkkkkk',
  '.keeeeeeeee',
  'keeleeeeeee',
  'kelleeeeeee',
  'keeeeeeeeee',
  'keeewweeeee',
  'keeewpeeeee',
  'keeeeeeeeee',
  'keeekkkkkkk',
  'keeekrrrrrr',
  'keeeekkkkkk',
  'kssssssssss',
  'kssslssssss',
  'kssssssssss',
  'kdddddddddd',
  '.kddddddddd',
  '..kkkkkkkkk',
  '...........',
  '.g....g....',
  '...g.....g.',
  '.....g.....',
];

// Mildew Knight: the Smear Knight's armor, overgrown with spores.
const MILDEW_KNIGHT = withRows(KNIGHT, {
  4: '.....kaslaa',
  6: '....kaasaas',
  12: '.kiisaaasaa',
  16: '.kiisiiiiii',
});

// Leech Drip: a Drip with fangs.
const LEECH_DRIP = withRows(DRIP, { 16: '...kdbbfbbb', 17: '....kdbbbbb' });

export const ENEMY_SPRITES: Record<EnemyId, SpriteSheet<EnemyFrame>> = {
  puddleSlime: {
    palette: { k: '#13213d', b: '#3e9bfa', l: '#b4dcff', d: '#2559b3', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(SLIME),
      blink: mirror(withRows(SLIME, { 10: '....kbbbbbb', 11: '...kbbkkkbb', 12: '...kbbbbbbb' })),
    },
  },
  thornSprite: {
    palette: { k: '#122a19', g: '#3fb950', l: '#9be6a6', d: '#22793a', t: '#d2b46a', y: '#c7f5cf', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(THORN),
      blink: mirror(withRows(THORN, { 9: 'kyyyykggggg', 10: 'kyyyykgkkgg', 11: '.kyyykggggg' })),
    },
  },
  rustGolem: {
    palette: { k: '#221913', s: '#8a7e72', l: '#bdb2a4', d: '#585048', r: '#c0612b', e: '#f2c94c' },
    frames: {
      idle: mirror(GOLEM),
      blink: mirror(withRows(GOLEM, { 5: '.....kskkss' })),
    },
  },
  inkBlob: {
    palette: { k: '#09070d', i: '#3b2a57', l: '#8466b5', d: '#241933', e: '#e5484d', w: '#ece4f6' },
    frames: {
      idle: mirror(INK),
      blink: mirror(withRows(INK, { 6: '..kiiiiiiii', 7: '..kiiikkiii' })),
    },
  },
  theBlot: {
    palette: {
      k: '#09070d',
      i: '#2d2542',
      l: '#5a4d78',
      e: '#f2c94c',
      w: '#ece4f6',
      r: '#e5484d',
      b: '#3e7bfa',
      g: '#3fb950',
    },
    frames: {
      idle: mirror(BLOT),
      blink: mirror(withRows(BLOT, { 8: '..kiiiiiiii', 9: '..kiiikkkii' })),
    },
  },
  drip: {
    palette: { k: '#1d1030', b: '#9b5de5', l: '#d4b8ff', d: '#6a3aa8', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(DRIP),
      blink: mirror(withRows(DRIP, { 12: '....kbbbbbb', 13: '...kbbbkkbb', 14: '...kbbbbbbb' })),
    },
  },
  moldPuff: {
    palette: { k: '#16210f', g: '#7bbf4a', l: '#c4e89a', d: '#4b7a2a', s: '#d6f24c', t: '#e8dcc0', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(MOLD),
      blink: mirror(withRows(MOLD, { 9: '..kgggggggg', 10: '..kggggkkgg', 11: '..kgggggggg' })),
    },
  },
  cinderImp: {
    palette: { k: '#2a0f08', r: '#e5484d', o: '#f08a24', y: '#f2c94c', d: '#8f2a1c', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(CINDER),
      blink: mirror(withRows(CINDER, { 7: '....krrrrrr', 8: '....krrkkrr' })),
    },
  },
  gnatSwarm: {
    palette: { k: '#141018', b: '#5a5470', w: '#cfe8ff', e: '#e5484d' },
    frames: {
      idle: mirror(GNATS),
      blink: mirror(withRows(GNATS, { 5: '..kbbbk....', 11: '........kbb', 16: 'kbbbk......' })),
    },
  },
  varnishShell: {
    palette: { k: '#24170a', s: '#c98a2e', l: '#f2c94c', d: '#7a4d16', b: '#8fae9c', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(SHELL),
      blink: mirror(withRows(SHELL, { 16: 'kbbbbbbbbbb', 17: 'kbkkbbbbbbb' })),
    },
  },
  smearKnight: {
    palette: { k: '#0e0d14', a: '#6f7a91', l: '#b5bfd4', d: '#3f4659', i: '#2d2542', r: '#e5484d', e: '#f2c94c' },
    frames: {
      idle: mirror(KNIGHT),
      blink: mirror(withRows(KNIGHT, { 8: '....kaaakdk' })),
    },
  },
  grandSmudge: {
    palette: { k: '#0b0a10', m: '#4a3d6b', l: '#7b68a6', d: '#2c2342', e: '#f2c94c', w: '#ece4f6', r: '#e5484d' },
    frames: {
      idle: mirror(SMUDGE),
      blink: mirror(withRows(SMUDGE, { 7: 'kmlmmmmmmmm', 8: 'kmmmmkkkmmm' })),
    },
  },

  // Floors 2-5 (Milestone 10.7).
  turpBat: {
    palette: { k: '#2a1708', u: '#b0703a', l: '#e0a86a', d: '#6e4016', m: '#d9a066', w: '#ffffff', p: '#14121a', f: '#ece4f6' },
    frames: {
      idle: mirror(TURP_BAT),
      blink: mirror(withRows(TURP_BAT, { 8: 'mmk..kuuuuu', 9: 'mmmkkuuukku' })),
    },
  },
  lacquerBeetle: {
    palette: { k: '#1a0c10', s: '#9c2f3a', l: '#f08a8f', d: '#5c1720', b: '#2a1f2e', g: '#3a2a33', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(BEETLE),
      blink: mirror(withRows(BEETLE, { 16: '...kbbbbbbb', 17: '...kbbkkbbb' })),
    },
  },
  glazeGolem: {
    palette: { k: '#0c2129', c: '#4fb3c9', l: '#bff0f7', d: '#2a6f80', e: '#f2c94c', r: '#1c3f4a' },
    frames: {
      idle: mirror(GLAZE),
      blink: mirror(withRows(GLAZE, { 8: '..kcclccccc', 9: '..kccccckkc' })),
    },
  },
  varnishColossus: {
    palette: { k: '#1c1208', s: '#c98a2e', l: '#f2c94c', d: '#7a4d16', a: '#5b4a3a', e: '#e5484d' },
    frames: {
      idle: mirror(COLOSSUS),
      blink: mirror(withRows(COLOSSUS, { 9: 'kssakkkkkkk' })),
    },
  },
  sporeMoth: {
    palette: { k: '#1a1f0c', m: '#a3b86c', l: '#e2f0b0', d: '#5d6e30', b: '#4a3a2a', s: '#d6f24c', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(MOTH),
      blink: mirror(withRows(MOTH, { 6: 'kmlmmdmkbbb', 7: 'kmmmdmmkbkk' })),
    },
  },
  emberNewt: {
    palette: { k: '#2a0f08', o: '#f08a24', r: '#c0392b', y: '#f2c94c', d: '#8f2a1c', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(NEWT),
      blink: mirror(withRows(NEWT, { 9: '....koooooo', 10: '....kookkoo' })),
    },
  },
  mildewKnight: {
    palette: { k: '#0e140c', a: '#6e8a6a', l: '#b8d4a8', d: '#3c5238', i: '#2f3d24', r: '#d6f24c', e: '#d6f24c', s: '#d6f24c' },
    frames: {
      idle: mirror(MILDEW_KNIGHT),
      blink: mirror(withRows(MILDEW_KNIGHT, { 8: '....kaaakdk' })),
    },
  },
  mildewQueen: {
    palette: { k: '#121a08', c: '#6a8f3a', l: '#a8cf6a', d: '#3f5a1f', s: '#d6f24c', g: '#c9b98f', f: '#e8dcc0', e: '#9b5de5' },
    frames: {
      idle: mirror(QUEEN),
      blink: mirror(withRows(QUEEN, { 11: '....kffffff', 12: '....kffkkff' })),
    },
  },
  leechDrip: {
    palette: { k: '#24080f', b: '#c0392b', l: '#f59a9a', d: '#7a1a24', w: '#ffffff', p: '#14121a', f: '#ece4f6' },
    frames: {
      idle: mirror(LEECH_DRIP),
      blink: mirror(withRows(LEECH_DRIP, { 12: '....kbbbbbb', 13: '...kbbbkkbb', 14: '...kbbbbbbb' })),
    },
  },
  thinnerSlug: {
    palette: { k: '#0b2420', t: '#6fd3c0', l: '#c8f5ee', d: '#2f8a7c', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(SLUG),
      blink: mirror(withRows(SLUG, { 3: '...kk......', 4: '...kk......' })),
    },
  },
  solventWraith: {
    palette: { k: '#0e1e24', g: '#9fd8e0', l: '#e6fbff', d: '#5a8fa0', e: '#14121a', r: '#e5484d' },
    frames: {
      idle: mirror(WRAITH),
      blink: mirror(withRows(WRAITH, { 6: '...kggggggg', 7: '...kggkkggg' })),
    },
  },
  solventLeech: {
    palette: { k: '#1a0610', m: '#7a2e4a', l: '#c46a8a', d: '#4a1528', t: '#ece4f6', e: '#f2c94c', r: '#e5484d' },
    frames: {
      idle: mirror(LEECH),
      blink: mirror(withRows(LEECH, { 5: '.kmmlmmmmmm', 6: '.kmlmmmmkkm' })),
    },
  },
  shardGolem: {
    palette: { k: '#140c22', c: '#b48ef0', l: '#efe0ff', d: '#6a4aa8', e: '#f2c94c', s: '#585048' },
    frames: {
      idle: mirror(SHARD),
      blink: mirror(withRows(SHARD, { 7: 'kssssssssss', 8: 'ksskkssssss' })),
    },
  },
  crackleHound: {
    palette: { k: '#0d0b18', h: '#3a3550', l: '#6f68a0', y: '#f2c94c', o: '#f08a24', r: '#e5484d', w: '#9fe6ff', p: '#14121a' },
    frames: {
      idle: mirror(HOUND),
      blink: mirror(withRows(HOUND, { 8: '...khhhhhhh', 9: '...khhkkhhh' })),
    },
  },
  voidPainter: {
    palette: { k: '#07060d', v: '#1e1a33', l: '#4a4270', e: '#9fe6ff', c: '#e5484d', b: '#3e9bfa', g: '#3fb950' },
    frames: {
      idle: mirror(VOID),
      blink: mirror(withRows(VOID, { 7: '....kvkkkkk' })),
    },
  },
  theErasure: {
    palette: { k: '#1a0a12', e: '#f29bb5', l: '#ffd6e3', d: '#b0577a', s: '#3e7bfa', r: '#e5484d', w: '#ffffff', p: '#14121a', g: '#a0a0b0' },
    frames: {
      idle: mirror(ERASURE),
      blink: mirror(withRows(ERASURE, { 6: 'keeeeeeeeee', 7: 'keeekkeeeee' })),
    },
  },
};

// The hero is 16×16 and faces right, holding a paintbrush.
const HERO_IDLE = [
  '................',
  '......kkkk......',
  '.....khhhhk.k...',
  '....khhhhhhkk...',
  '....kkkkkkkk....',
  '....kssssssk....',
  '....kspssspk....',
  '....kssssssk....',
  '.....kssssk...y.',
  '....kcccccck..y.',
  '...kclcccccck.t.',
  '...kclcccccckst.',
  '...kcccccccck.t.',
  '....kkkkkkkk..t.',
  '....kck..kck....',
  '....kkk..kkk....',
];

const HERO_CAST = [
  '................',
  '......kkkk......',
  '.....khhhhk.k.y.',
  '....khhhhhhkk.y.',
  '....kkkkkkkk..t.',
  '....kssssssk..t.',
  '....kspssspk..t.',
  '....kssssssk.st.',
  '.....kssssk.kc..',
  '....kcccccckc...',
  '...kclcccccck...',
  '...kclcccccck...',
  '...kcccccccck...',
  '....kkkkkkkk....',
  '....kck..kck....',
  '....kkk..kkk....',
];

export const HERO_SPRITE: SpriteSheet<HeroFrame> = {
  palette: {
    k: '#14121a',
    s: '#f1c7a1',
    h: '#e5484d',
    c: '#3e7bfa',
    l: '#86afff',
    p: '#14121a',
    t: '#a0703c',
    y: '#f2c94c',
  },
  frames: {
    idle: HERO_IDLE,
    cast: HERO_CAST,
    hit: withRows(HERO_IDLE, { 6: '....kskssksk....' }),
  },
};

// Character heroes (Milestone 10): the Apprentice's 16×16 body and pose, with a
// new head, outfit colors, and held item. Row 6 is always the face, at columns 4–11.

/** A hero sheet from its idle and cast frames; the hit frame squints the idle face. */
function heroSheet(palette: Readonly<Record<string, string>>, idle: readonly string[], cast: readonly string[]): SpriteSheet<HeroFrame> {
  const face = idle[6]!;
  return { palette, frames: { idle, cast, hit: withRows(idle, { 6: `${face.slice(0, 4)}kskssksk${face.slice(12)}` }) } };
}

const HERO_BASE_PALETTE = { k: '#14121a', s: '#f1c7a1', p: '#14121a' } as const;

// Warrior: a steel helmet with a red plume, a red tunic, and a sword.
const WARRIOR_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#9aa3b5', c: '#b33a3a', l: '#e5737a', t: '#6b4a2b', b: '#dfe6f0', g: '#f2c94c', r: '#e5484d' },
  withRows(HERO_IDLE, {
    0: '.......rr.......',
    1: '.....kkkkkk.....',
    2: '....khhhhhhk....',
    3: '....khhhhhhk....',
    6: '....kspssspk..b.',
    7: '....kssssssk..b.',
    8: '.....kssssk...b.',
    9: '....kcccccck..b.',
    10: '...kclcccccckggg',
    13: '....kkkkkkkk..g.',
  }),
  withRows(HERO_CAST, {
    0: '.......rr.....b.',
    1: '.....kkkkkk...b.',
    2: '....khhhhhhk..b.',
    3: '....khhhhhhk..b.',
    4: '....kkkkkkkk.ggg',
  }),
);

// Tank: a broad helmet, a bulkier blue body, and a gold-crossed shield in front.
const TANK_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#5b6478', c: '#2f5fd0', l: '#86afff', w: '#c9d2e3', y: '#f2c94c' },
  withRows(HERO_IDLE, {
    1: '.....kkkkkk.....',
    2: '....khhhhhhk....',
    3: '...khhhhhhhhk...',
    4: '...kkkkkkkkkk...',
    8: '.....ksssskkkkkk',
    9: '...kccccccckwywk',
    10: '..kclcccccckyyyk',
    11: '..kclcccccckwywk',
    12: '..kcccccccckwwwk',
    13: '...kkkkkkkk.kwk.',
  }),
  withRows(HERO_IDLE, {
    1: '.....kkkkkk.....',
    2: '....khhhhhhk....',
    3: '...khhhhhhhhk...',
    4: '...kkkkkkkkkk...',
    6: '....kspssspkkkkk',
    7: '....ksssssskwywk',
    8: '.....ksssskkyyyk',
    9: '...kccccccckwywk',
    10: '..kclcccccckwwwk',
    11: '..kclcccccckkwk.',
    12: '..kcccccccck....',
    13: '...kkkkkkkk.....',
  }),
);

// Venom: a pointed green hood, a dark green robe, and a poison-tipped brush.
const VENOM_HEAD = {
  0: '........k.......',
  1: '.......khk......',
  2: '.....khhhhk.....',
  3: '....khhhhhhk....',
  4: '....khkkkkhk....',
};
const VENOM_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#3a8f4a', c: '#2e5d36', l: '#6fcf7a', t: '#4a3a2a', y: '#8be36b' },
  withRows(HERO_IDLE, VENOM_HEAD),
  withRows(HERO_CAST, { ...VENOM_HEAD, 2: '.....khhhhk...y.', 3: '....khhhhhhk..y.', 4: '....khkkkkhk..t.' }),
);

// Demon: bone horns, black hair, red eyes, a crimson coat, and a brush of shadow paint.
const DEMON_HEAD = {
  0: '....n......n....',
  1: '....nnkkkknn....',
  2: '.....khhhhk.....',
};
const DEMON_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, s: '#e3a88f', p: '#e5484d', h: '#2a2233', n: '#e8dcc0', c: '#8b1e3f', l: '#c94a6b', t: '#3a2f4a', y: '#9b5de5' },
  withRows(HERO_IDLE, DEMON_HEAD),
  withRows(HERO_CAST, { ...DEMON_HEAD, 2: '.....khhhhk...y.', 3: '....khhhhhhk..y.' }),
);

// Healer: a halo, golden hair, a long white robe, and a glowing brush.
const HEALER_HEAD = {
  0: '.....aaaaaa.....',
  2: '.....khhhhk.....',
  3: '....khhhhhhk....',
};
const HEALER_ROBE = {
  13: '....kcccccck....',
  14: '....kcccccck....',
  15: '....kkkkkkkk....',
};
const HEALER_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, a: '#fff3b0', h: '#f2c94c', c: '#e9e6f2', l: '#ffffff', t: '#a0703c', y: '#fff3b0' },
  withRows(HERO_IDLE, { ...HEALER_HEAD, ...HEALER_ROBE, 13: '....kcccccck..t.' }),
  withRows(HERO_CAST, { ...HEALER_HEAD, ...HEALER_ROBE, 2: '.....khhhhk...y.', 3: '....khhhhhhk..y.' }),
);

// Pyro: flame hair, an ember-orange coat, and a brush with a flame tip.
const PYRO_HEAD = {
  0: '.....f.r..f.....',
  1: '....frfkkfrf....',
  2: '.....khhhhk.k...',
};
const PYRO_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#e5484d', f: '#f08a24', r: '#ffd166', c: '#c4561a', l: '#f08a24', t: '#5a3a22', y: '#ffd166', z: '#e5484d' },
  withRows(HERO_IDLE, { ...PYRO_HEAD, 8: '.....kssssk...y.', 9: '....kcccccck..z.' }),
  withRows(HERO_CAST, { ...PYRO_HEAD, 1: '....frfkkfrf..y.', 2: '.....khhhhk.k.z.' }),
);

// Support: long pale hair, a pink masquerade mask with a ribbon, a frost-blue robe, and a glowing pink brush.
// Rows 1–8 replace the head; the cast frame keeps its raised brush and arm at the right.
const SUPPORT_HEAD: Readonly<Record<number, string>> = {
  0: '................',
  1: '.....kkkkkk.....',
  2: '....khhhhhhk....',
  3: '...khhhhhhhk....',
  4: '..khhhhhhhhk....',
  5: '..khkmssssmk....',
  6: '..kmkmpmmmpk....',
  7: '..khkssssssk....',
  8: '..kk.kssssk...y.',
};
// Row 8 keeps the cast frame's arm from column 12 on.
const supportHead = (rows: readonly string[]) =>
  withRows(
    rows,
    Object.fromEntries(
      Object.entries(SUPPORT_HEAD).map(([i, row]) => {
        const cut = i === '8' ? 12 : 13;
        return [i, row.slice(0, cut) + rows[Number(i)]!.slice(cut)];
      }),
    ),
  );
const SUPPORT_IDLE = withRows(HERO_IDLE, SUPPORT_HEAD);
const SUPPORT_SPRITE: SpriteSheet<HeroFrame> = {
  palette: { ...HERO_BASE_PALETTE, h: '#f4f0e6', m: '#ff7eb6', c: '#a6ecff', l: '#ffffff', t: '#a0703c', y: '#ff7eb6' },
  frames: {
    idle: SUPPORT_IDLE,
    cast: supportHead(HERO_CAST),
    // The mask stays on when hit: the eyes squint behind it.
    hit: withRows(SUPPORT_IDLE, { 6: '..kmkmkmmmkk....' }),
  },
};

// Plaguemancer: a grey plague hood with a long beak, a blight-green robe with crimson trim, and a black brush.
const PLAGUE_HEAD = {
  1: '......kkkk......',
  2: '.....khhhhk.....',
  3: '....khhhhhhk....',
  4: '....khkkkkhk....',
  6: '....kspssspkkk..',
  7: '....kssssssbbbk.',
};
const PLAGUEMANCER_SPRITE = heroSheet(
  { ...HERO_BASE_PALETTE, h: '#9a96a8', b: '#d6cfb8', p: '#8e9c1e', c: '#5f6b14', l: '#b5173f', t: '#2b2238', y: '#8f86a8' },
  withRows(HERO_IDLE, PLAGUE_HEAD),
  withRows(HERO_CAST, { ...PLAGUE_HEAD, 2: '.....khhhhk...y.', 3: '....khhhhhhk..y.', 4: '....khkkkkhk..t.', 6: '....kspssspkkkt.', 7: '....kssssssbbbt.' }),
);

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
};

export function enemySprite(enemyId: string): SpriteSheet<EnemyFrame> | undefined {
  return Object.hasOwn(ENEMY_SPRITES, enemyId) ? ENEMY_SPRITES[enemyId as EnemyId] : undefined;
}

// The "Spill" title logo: 7-row letters, one paint color each, with paint
// dripping off a few of them and a dark outline so it reads on any background.

const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  S: ['.###.', '#...#', '#....', '.###.', '....#', '#...#', '.###.'],
  P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
  I: ['###', '.#.', '.#.', '.#.', '.#.', '.#.', '###'],
  L: ['#...', '#...', '#...', '#...', '#...', '#...', '####'],
};

/** Letters with their palette chars, plus drips as [column, length] under the letter. */
const TITLE_LETTERS: readonly { glyph: string; ink: string; drip?: readonly [number, number] }[] = [
  { glyph: 'S', ink: 'r', drip: [2, 1] },
  { glyph: 'P', ink: 'p' },
  { glyph: 'I', ink: 'b', drip: [2, 3] },
  { glyph: 'L', ink: 'c', drip: [2, 1] },
  { glyph: 'L', ink: 'g', drip: [3, 2] },
];

/** Surrounds every inked pixel with a 1px outline of `edge`, growing the frame by 1px each side. */
function outlined(rows: readonly string[], edge: string): string[] {
  const width = (rows[0]?.length ?? 0) + 2;
  const padded = [TRANSPARENT.repeat(width), ...rows.map((r) => `${TRANSPARENT}${r}${TRANSPARENT}`), TRANSPARENT.repeat(width)];
  const inked = (y: number, x: number) => (padded[y]?.[x] ?? TRANSPARENT) !== TRANSPARENT;
  return padded.map((row, y) =>
    [...row]
      .map((char, x) => {
        if (char !== TRANSPARENT) return char;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (inked(y + dy, x + dx)) return edge;
        return char;
      })
      .join(''),
  );
}

function titleRows(): string[] {
  const dripRows = Math.max(...TITLE_LETTERS.map((l) => l.drip?.[1] ?? 0));
  const rows = Array.from({ length: 7 + dripRows }, () => '');
  TITLE_LETTERS.forEach(({ glyph, ink, drip }, i) => {
    const shape = GLYPHS[glyph]!;
    const width = shape[0]!.length;
    const gap = i === 0 ? '' : TRANSPARENT;
    rows.forEach((_, y) => {
      const cells =
        y < 7
          ? shape[y]!.replaceAll('#', ink)
          : [...TRANSPARENT.repeat(width)].map((c, x) => (drip && x === drip[0] && y - 7 < drip[1] ? ink : c)).join('');
      rows[y] += gap + cells;
    });
  });
  return outlined(rows, 'k');
}

export const TITLE_SPRITE: SpriteSheet<'logo'> = {
  palette: { k: '#14121a', r: '#e5484d', p: '#9b5de5', b: '#3e7bfa', c: '#22c3d6', g: '#3fb950' },
  frames: { logo: titleRows() },
};

// Workbench art (DESIGN.md §6.2): the mixing bowl's two cauldrons and the potion flask it pours into.
// `L` is the liquid (with `H` highlight and `D` shade on the flask); the bowl passes a paint's
// colors in at render time, as `dropPalette` does for drops.

export type CauldronFrame = 'pot';

/** A 16×12 iron cauldron on two legs; `L` is the pool in its mouth. */
export const CAULDRON_SPRITE: SpriteSheet<CauldronFrame> = {
  // --bg outline, iron from the stone and frame steels, an empty pool in --recess.
  palette: { k: '#0f0d1a', g: '#3a4256', G: '#7088a8', d: '#1f2533', L: '#070a14' },
  frames: {
    pot: [
      '..kkkkkkkkkkkk..',
      '.kGGGGGGGGGGGGk.',
      'kGkLLLLLLLLLLkGk',
      'kgkkkkkkkkkkkkgk',
      'kgggggggggggggdk',
      'kgGgggggggggggdk',
      'kgGgggggggggggdk',
      '.kgggggggggggdk.',
      '.kggggggggggddk.',
      '..kgggggggddk...',
      '...kkkkkkkkk....',
      '...kk.....kk....',
    ],
  },
};

export type FlaskFrame = 'empty' | 'filled' | 'cracked';

const FLASK_FILLED = [
  '....kkkk....',
  '....kTTk....',
  '....kwwk....',
  '....kwwk....',
  '...kwwwwk...',
  '..kwwwwwwk..',
  '.kwLLLLLLwk.',
  'kwLHLLLLLLwk',
  'kLHLLLLLLLLk',
  'kLLLLLLLLLDk',
  'kLLLLLLLLDDk',
  '.kLLLLLLDDk.',
  '..kkkkkkkk..',
];

const FLASK_EMPTY = FLASK_FILLED.map((row) => row.replace(/[LD]/g, 'g').replace(/H/g, 'w'));

/** A 12×13 round potion flask with a cork: clear glass, filled with a paint, or cracked (no recipe). */
export const FLASK_SPRITE: SpriteSheet<FlaskFrame> = {
  // Cork, glass from --frame-light's family, an empty inside in --surface-3; the liquid defaults to Cyan.
  palette: { k: '#0f0d1a', T: '#8a5a2b', w: '#c9e3f0', g: '#1c2a4a', L: '#2ed3e6', H: '#a6ecff', D: '#1d8fa0' },
  frames: {
    empty: FLASK_EMPTY,
    filled: FLASK_FILLED,
    cracked: withRows(FLASK_EMPTY, {
      6: '.kwggkgggwk.',
      7: 'kwgwgkggggwk',
      8: 'kgwggkkggggk',
      9: 'kgggggkkgggk',
      10: 'kggggggkkggk',
    }),
  },
};

export type MedalFrame = 'medal' | 'socket';

/**
 * Floor medals (RULES.md §4, Progression; DESIGN.md §7): a small ribboned medal
 * (8×10) for a Floor won with a character, and a thin empty ring for one not won yet.
 * `a`/`b` are the ribbon's two halves; `r` rim, `f` face, `s` shine, `d` shade.
 * Each Floor's tier recolors it with its own palette (`MEDAL_PALETTES`).
 */
export const MEDAL_SPRITE: SpriteSheet<MedalFrame> = {
  // Bronze: --red/--crimson ribbon, --bronze rim, --medal-bronze face, --gold-light shine, --bronze-dark shade.
  palette: { k: '#0f0d1a', a: '#ef4b4b', b: '#b5173f', r: '#8c6d46', f: '#b07a45', s: '#f0cf86', d: '#5a4430' },
  frames: {
    medal: [
      'kk....kk',
      'kak..kbk',
      '.kakkbk.',
      '..kabk..',
      '.kkkkkk.',
      'krssfdrk',
      'krsffdrk',
      'krffddrk',
      '.krrrrk.',
      '..kkkk..',
    ],
    socket: [
      '........',
      '........',
      '........',
      '........',
      '..rrrr..',
      '.r....r.',
      'r......r',
      'r......r',
      '.r....r.',
      '..rrrr..',
    ],
  },
};

/** `--bg`, the sprite outline (DESIGN.md §2.4). */
const MEDAL_OUTLINE = '#0f0d1a';

/**
 * Each Floor's medal: I Bronze, II Silver, III Gold, IV Cosmic Emerald, V Prismatic Chroma.
 * Every color is a DESIGN.md §2 token value (paints, frames, nebula, Chroma Aura, `--medal-*`).
 */
export const MEDAL_PALETTES: Readonly<Record<1 | 2 | 3 | 4 | 5, Readonly<Record<string, string>>>> = {
  1: MEDAL_SPRITE.palette,
  // --blue/--nebula-2 ribbon, --grey rim, --medal-silver face, --white shine, --black-rim shade.
  2: { k: MEDAL_OUTLINE, a: '#3f86ff', b: '#1f2f5e', r: '#9a96a8', f: '#c9c3d8', s: '#f4f0e6', d: '#8f86a8' },
  // --purple/--nebula-1 ribbon, --bronze rim, --paint-gold face, --paint-gold-shine shine, --gold shade.
  3: { k: MEDAL_OUTLINE, a: '#a663f0', b: '#3b1f5e', r: '#8c6d46', f: '#d9a520', s: '#fff1a8', d: '#c89d54' },
  // --cyan/--nebula-1 ribbon and rim, --green face, --frost shine, --nebula-2 shade.
  4: { k: MEDAL_OUTLINE, a: '#2ed3e6', b: '#3b1f5e', r: '#3b1f5e', f: '#45c95a', s: '#a6ecff', d: '#1f2f5e' },
  // The Chroma Aura colors (--chroma-*) with a --purple rim.
  5: { k: MEDAL_OUTLINE, a: '#ff6ad5', b: '#6be6ff', r: '#a663f0', f: '#f2c94c', s: '#ff6ad5', d: '#5ff0a0' },
};

/** An empty slot: a thin --stone-light ring, open in the middle so it stays light next to the medals. */
export const MEDAL_SOCKET_PALETTE: Readonly<Record<string, string>> = {
  r: '#544d70',
};
