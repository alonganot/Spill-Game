import type { CharacterId } from './characters';
import type { PetId } from '../engine/types';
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

// Arena 2 (Milestone 18.3): Floors 6-10, the Molten Crucible.

// Floor 6, the Shifting Sands.
const SCARAB = [
  '...........',
  '...........',
  '...........',
  '...........',
  '.......k...',
  '........k..',
  '........kkk',
  '.......kddd',
  '......kdwwd',
  '......kdwpd',
  '....kkkkkkk',
  '...kslllsss',
  '..ksllssssg',
  '..kslsssggg',
  '.kssssssgGg',
  '.kssssssssg',
  '.kdssssssss',
  '.kddsssssss',
  '..kdddddddk',
  '...d..d..d.',
  '..d...d..d.',
  '...........',
];

const WISP = [
  '...........',
  '.....l.....',
  '...l..kkkkk',
  '.....klllll',
  '....klsssss',
  '...klsswwss',
  '...kssswpss',
  '...ksssssss',
  '....kdsoooo',
  '.....kdssss',
  '..l...kdsss',
  '.......ksss',
  '......ksssd',
  '.....ksssdd',
  '......kdsss',
  '.......kdss',
  '.l......kss',
  '........kds',
  '.........kd',
  '..l.......k',
  '...........',
  '...........',
];

const DJINN = [
  '...........',
  '.......kkkk',
  '.....kkyttt',
  '....ktytttt',
  '....kttttkr',
  '....kkkkkkk',
  '.....kbbbbb',
  '.....kbeebb',
  '.....kbbbbb',
  '.....kbbddd',
  '..kk..kbbbb',
  '.kbbkkbbbbb',
  'kbllbbblbbb',
  'kbbbbkkkkkk',
  'kbbbkbblbbb',
  '.kbkbbbbbbb',
  '..k.kdbbbbb',
  '.....kdssss',
  '......ksSss',
  '.......kssS',
  '........kss',
  '.........kk',
];

const PHARAOH = [
  '...........',
  '.......kkkk',
  '.....kkgbgb',
  '....kgbgbgr',
  '...kgbgbgbg',
  '...kbgkkkkk',
  '..kbgkGgggg',
  '..kgbkgeegg',
  '..kbgkgkkgg',
  '.kgbgkggggd',
  '.kbgbkggggg',
  '.kgbgbkgkkk',
  'kbgbgbkkggd',
  'kgbgbkkkkgd',
  'kggrrggbkkk',
  'kbbbbbbbbgg',
  'kgggrgggggg',
  '.kbbbbbbbbb',
  '..kgggggggg',
  '...kdddkddd',
  '...kdddkddd',
  '...kkkkkkkk',
];

// Floor 7, the Forge.
const CRAB = [
  '...........',
  '..kk.......',
  '.kook.k....',
  '.kok.kok...',
  '.kok..kok..',
  '.koookok...',
  '..kooook...',
  '...kook.kw.',
  '....kok.kp.',
  '.....kok.k.',
  '...kkkkkkkk',
  '..ksslsssss',
  '.kslsssysss',
  '.ksssyyysss',
  '.ksssssyyyy',
  '.kdssssssss',
  '..kdddddddd',
  '..kkkkkkkkk',
  '..l.l..l...',
  '.l..l...l..',
  '.l...l...l.',
  '...........',
];

const MITE = [
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '....y......',
  '...........',
  '.......y...',
  '...........',
  '........kkk',
  '......kkrrr',
  '.....krroyy',
  '..k.krroooy',
  '...kroowwoo',
  '....krowpoo',
  '..kkrroooor',
  '.k.krrrrrrr',
  '...kdrrdrrd',
  '..k.kdddddd',
  '.k...kkkkkk',
  '..k...k.k..',
  '...........',
];

const SENTINEL = [
  '...........',
  '.......kkkk',
  '......kssss',
  '.....kslsss',
  '.....ksskkk',
  '.....kskyyy',
  '.....ksskkk',
  '.....kdssss',
  '..kkkkkkkkk',
  '.ksslskssss',
  '.kslsskssyy',
  '.ksssksyyoy',
  '.kssskssyyy',
  '.kdssksssss',
  '.kyk.kdsssd',
  '.kkk.kddddd',
  '.....kssk..',
  '.....kssk..',
  '....kdssk..',
  '....kdddk..',
  '....kkkkk..',
  '...........',
];

const IGNIS = [
  '...y..y..y.',
  '...o..o..o.',
  '..kgkkgkkgk',
  '..kgggggggg',
  '..kgrgggrgg',
  '..kkkkkkkkk',
  '...kddddddd',
  '...kdddyydd',
  '...kdddddod',
  '...kddkoooo',
  '...kdddkkkk',
  '.kkkkdddddd',
  'kddddkdddod',
  'kdoddkddooo',
  'kdddkddoyyo',
  'kddkdddooyo',
  'kdkddddddoo',
  '.kkdddodddd',
  '..kdddddddd',
  '..kdddk....',
  '..koook....',
  '..kkkkk....',
];

// Floor 8, the Clockwork Sky.
const HOURGLASS = [
  '...........',
  '...........',
  '...........',
  '...........',
  '......kkkkk',
  '......kdddd',
  '......kwpdd',
  '......kkkkk',
  '......kclcc',
  '.......kcss',
  '........kss',
  '.........ks',
  '........kcs',
  '.......kccs',
  '...d..kcsss',
  '..d.dkkssss',
  '.d...kkkkkk',
  '..dd..kdddd',
  '....d.kkkkk',
  '.....d.....',
  '...........',
  '...........',
];

const JELLY = [
  '...........',
  '...........',
  '...........',
  '........kkk',
  '......kkvvv',
  '.....kvllvv',
  '....kvlvvvv',
  '....kvvvvvv',
  '...kvvvwwvv',
  '...kvvvwpvv',
  '...kvvvvvvv',
  '...kddddddd',
  '....t..t..t',
  '.....t..t.t',
  '....t..t..t',
  '.....t.t..t',
  '....t...t.t',
  '.....t.t..t',
  '......t...t',
  '.....t..t..',
  '...........',
  '...........',
];

const WEAVER = [
  '...........',
  '...........',
  '........kkk',
  '......kkggg',
  '.....kgffff',
  '....kgffffk',
  '....kgfkffk',
  '....kgffffk',
  '....kgffffk',
  '....kgfffff',
  '.....kgffff',
  '......kkggg',
  '..LL....kkk',
  '.L..LL.kddd',
  'L.....kdrdr',
  'L...LLkdddd',
  '...L...kkkk',
  '..L...L.L..',
  '.L...L...L.',
  'L...L....L.',
  '...........',
  '...........',
];

const ARCHON = [
  '......yyyyy',
  '.....y.....',
  '......yyyyy',
  '........kkk',
  'ww.....kfff',
  'wlw....kfef',
  'wllw...kfff',
  '.wllw...kkk',
  '.wlllwkkvvv',
  '..wllwkvvvl',
  '..wlwkvvvvl',
  '...wwkvvvvv',
  '....kvvvvvv',
  '....kvvdvvv',
  '...kvvvdvvv',
  '...kvvvvdvv',
  '..kvvvvvdvv',
  '..kvvvvvvdv',
  '...kkvvvvvv',
  '.....kkvvvv',
  '.......kkkk',
  '..y........',
];

// Floor 9, the Gilded Vault.
const AUTOMATON = [
  '..........r',
  '..........k',
  '......kkkkk',
  '.....kbllbb',
  '.....kbwwbb',
  '.....kbwpbb',
  '.....kbbbbb',
  '.....kbkkkk',
  '.....kdbbbb',
  '...kkkkkkkk',
  '.kkbbkbbbbb',
  'kbbk.kbbkkk',
  'kblk.kbkddd',
  'kbbk.kbkddk',
  'kbbk.kbkddd',
  'kddk.kbbkkk',
  '.kk..kdbbbb',
  '.....kkkkkk',
  '......kbbk.',
  '......kbbk.',
  '.....kdddk.',
  '.....kkkkk.',
];

const MIMIC = [
  '...........',
  '...........',
  '...y.......',
  '........y..',
  '..kkkkkkkkk',
  '.kbbbbbbbbb',
  '.kbgbbbbbbb',
  '.kbgbbwwbbb',
  '.kbgbbwpbbb',
  '.kkkkkkkkkk',
  '.kwkwkwkwkw',
  '.krrrrrrrrr',
  '.krrrrrrttt',
  '.kwkwkwkwkw',
  '.kkkkkkkkkk',
  '.kbgbbbbbbb',
  '.kbgbbbbbyy',
  '.kbgbbbbbyk',
  '.kbgbbbbbbb',
  '.kddddddddd',
  '..kkkkkkkkk',
  '...........',
];

const BASTION = [
  '..........r',
  '.........rr',
  '.......kkkk',
  '......kglgg',
  '......kgggg',
  '......kgkkk',
  '......kgkee',
  '......kgkkk',
  '......kdggg',
  'kkkkk.kkkkk',
  'kgggk.kgglg',
  'kgbgkkkgggg',
  'kbbbkggkggg',
  'kgbgkggkggd',
  'kgbgkggkggg',
  'kgbgk.kdddd',
  'kgggk.kggkg',
  '.kgk..kggk.',
  '..k...kggk.',
  '.....kdddk.',
  '.....kkkkk.',
  '...........',
];

const SOVEREIGN = [
  '.....g...g.',
  '.....gg.ggg',
  '.....gggggg',
  '.....grgggr',
  '....kkkkkkk',
  '....kiiiiii',
  '....kilikkk',
  '....kiiikee',
  '....kiiikkk',
  '....kdiiiii',
  'kkkkkkkkkkk',
  'kiiliikiiii',
  'kiliikiiiii',
  'kiiiikiikkk',
  '.kddkiikggg',
  '..kk.kiiigr',
  '.....kiiiii',
  '.....kddddd',
  '....kiiik..',
  '....kiiik..',
  '...kddddk..',
  '...kkkkkk..',
];

// Floor 10, the Prism Throne.
const OOZE = [
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '........kkk',
  '.......kSSs',
  '......ksSss',
  '......kspps',
  '......kspps',
  '.....kssssd',
  '....kssssss',
  '...ksSsssss',
  '..kssssssds',
  '..ksssssddd',
  '.kssssssssd',
  '.ksdsssssss',
  'kssdssddsss',
  'kdddddddddd',
  '.kkdkkkkdkk',
  '...k....k..',
];

const SHADE = [
  '...........',
  '.......kkkk',
  '.....kkhhhh',
  '....khhhhhh',
  '...khhlhhhh',
  '...khhhhhhh',
  '...khhwwhhh',
  '...khhwwhhh',
  '..khhhhhhhh',
  '..khhhhhkkh',
  '..khhhhhhhh',
  '.krhhhhhhhh',
  '.kohhhhhhhh',
  'kyhhhhhhhhh',
  'kghhhhhhhhh',
  'kbhhhhhhhhh',
  'kvhhhhhhhhh',
  'kvhhhhhhhhh',
  '.kvhhkkhhkh',
  '..kk...kk.k',
  '...........',
  '...........',
];

const ALCHEMIST = [
  '.........kk',
  '........kpp',
  '.......kppp',
  '......kpplp',
  '.....kppppp',
  '.....kpkkkk',
  '.....kpkkek',
  '.....kpkbbb',
  '..k.kppkbbb',
  '.kqkkppkbbb',
  'kqQqkppkbbb',
  'kqqqkpppkbb',
  '.kkkpppppkb',
  '...kpppyppp',
  '...kppypppp',
  '...kppypppp',
  '..kpppypppp',
  '..kpppypppp',
  '.kppppypppp',
  '.kddddddddd',
  '.kkkkkkkkkk',
  '...........',
];

const LEVIATHAN = [
  '..k........',
  '..kc.......',
  '..kcc..kkkk',
  '...kcckssss',
  '...kcksssls',
  '....kssssss',
  '...ksssswws',
  '...ksssswps',
  '...ksssssss',
  '....ksskkkk',
  '....kswkwkw',
  '.....kkkkkk',
  '.......kssd',
  '.......kssd',
  '..kkkkkkkkk',
  '.krrooyyggb',
  'krrooyyggbb',
  'krrooyyggbb',
  '.krrooyyggb',
  '..kkkkkkkkk',
  '.kv........',
  '...........',
];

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

  // Arena 2 (Milestone 18.3).
  dustScarab: {
    palette: { k: '#2a1a0a', s: '#d9a85a', l: '#f5d896', d: '#8a5a24', g: '#f2c94c', G: '#fff3b0', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(SCARAB),
      blink: mirror(withRows(SCARAB, { 8: '......kdddd', 9: '......kdkkd' })),
    },
  },
  sandWisp: {
    palette: { k: '#2a1f10', s: '#e8c98a', l: '#fff1cc', d: '#b08a4a', o: '#f08a24', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(WISP),
      blink: mirror(withRows(WISP, { 5: '...klssssss', 6: '...kssskkss' })),
    },
  },
  sandstormDjinn: {
    palette: { k: '#1a1008', b: '#4fb3c9', l: '#bff0f7', d: '#2a6f80', t: '#9b5de5', y: '#d4b8ff', r: '#f2c94c', e: '#f2c94c', s: '#e8c98a', S: '#b08a4a' },
    frames: {
      idle: mirror(DJINN),
      blink: mirror(withRows(DJINN, { 7: '.....kbkkbb' })),
    },
  },
  pharaohOfSands: {
    palette: { k: '#1a1008', g: '#f2c94c', G: '#fff3b0', b: '#3e7bfa', d: '#b07a45', e: '#9fe6ff', r: '#e5484d' },
    frames: {
      idle: mirror(PHARAOH),
      blink: mirror(withRows(PHARAOH, { 7: '..kgbkgddgg' })),
    },
  },
  magmaCrab: {
    palette: { k: '#1a0806', o: '#d9572a', s: '#4a2a24', l: '#7a4a3a', d: '#2a1410', y: '#f2c94c', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(CRAB),
      blink: mirror(withRows(CRAB, { 7: '...kook.kk.', 8: '....kok.kk.' })),
    },
  },
  emberMite: {
    palette: { k: '#2a0f08', r: '#c0392b', o: '#f08a24', y: '#f2c94c', d: '#8f2a1c', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(MITE),
      blink: mirror(withRows(MITE, { 13: '...kroooooo', 14: '....krokkoo' })),
    },
  },
  moltenSentinel: {
    palette: { k: '#0b0508', s: '#3a2a3a', l: '#6a5a70', d: '#1e141e', y: '#f2c94c', o: '#f08a24' },
    frames: {
      idle: mirror(SENTINEL),
      blink: mirror(withRows(SENTINEL, { 5: '.....kskooo' })),
    },
  },
  ignisCrucibleKing: {
    palette: { k: '#1a0604', y: '#ffe94d', o: '#f08a24', g: '#d9a520', r: '#e5484d', d: '#5a1a12' },
    frames: {
      idle: mirror(IGNIS),
      blink: mirror(withRows(IGNIS, { 7: '...kdddkkdd' })),
    },
  },
  hourglassMite: {
    palette: { k: '#141018', d: '#8a5a24', c: '#bff0f7', l: '#e6fbff', s: '#e8c98a', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(HOURGLASS),
      blink: mirror(withRows(HOURGLASS, { 6: '......kkkdd' })),
    },
  },
  aetherJelly: {
    palette: { k: '#1d1030', v: '#9b8cf0', l: '#e6dcff', d: '#5a4aa8', t: '#c4b0ff', w: '#ffffff', p: '#14121a' },
    frames: {
      idle: mirror(JELLY),
      blink: mirror(withRows(JELLY, { 8: '...kvvvvvvv', 9: '...kvvvkkvv' })),
    },
  },
  chronoWeaver: {
    palette: { k: '#0e0b18', L: '#6f68a0', g: '#d9a520', f: '#ece4f6', d: '#3a3550', r: '#e5484d' },
    frames: {
      idle: mirror(WEAVER),
      blink: mirror(withRows(WEAVER, { 14: 'L.....kdddd' })),
    },
  },
  aetherArchon: {
    palette: { k: '#1a1030', y: '#ffe94d', w: '#e6f4ff', l: '#b4dcff', f: '#cfe8ff', e: '#ffe94d', v: '#5a4aa8', d: '#3a2a70' },
    frames: {
      idle: mirror(ARCHON),
      blink: mirror(withRows(ARCHON, { 5: 'wlw....kfkf' })),
    },
  },
  brassAutomaton: {
    palette: { k: '#221408', b: '#c98a2e', l: '#f2c94c', d: '#7a4d16', w: '#9fe6ff', p: '#14121a', r: '#e5484d' },
    frames: {
      idle: mirror(AUTOMATON),
      blink: mirror(withRows(AUTOMATON, { 4: '.....kbbbbb', 5: '.....kbkkbb' })),
    },
  },
  coinMimic: {
    palette: { k: '#24170a', b: '#8a5a24', d: '#5a3a16', g: '#d9a520', y: '#f2c94c', w: '#ffffff', p: '#14121a', r: '#5a1020', t: '#ff7eb6' },
    frames: {
      idle: mirror(MIMIC),
      blink: mirror(withRows(MIMIC, { 7: '.kbgbbbbbbb', 8: '.kbgbbkkbbb' })),
    },
  },
  gildedBastion: {
    palette: { k: '#1c1208', g: '#f2c94c', l: '#fff3b0', d: '#b07a45', b: '#3e7bfa', r: '#e5484d', e: '#9fe6ff' },
    frames: {
      idle: mirror(BASTION),
      blink: mirror(withRows(BASTION, { 6: '......kgkkk' })),
    },
  },
  ironSovereign: {
    palette: { k: '#0a0a10', i: '#5a6070', l: '#9aa4b8', d: '#30343e', g: '#f2c94c', r: '#e5484d', e: '#ff9229' },
    frames: {
      idle: mirror(SOVEREIGN),
      blink: mirror(withRows(SOVEREIGN, { 7: '....kiiikkk' })),
    },
  },
  quicksilverOoze: {
    palette: { k: '#1a1f2a', s: '#c9d3e3', S: '#ffffff', d: '#7d889c', p: '#14121a' },
    frames: {
      idle: mirror(OOZE),
      blink: mirror(withRows(OOZE, { 9: '......kssss' })),
    },
  },
  prismShade: {
    palette: { k: '#05040a', h: '#2a2440', l: '#4a4270', w: '#9fe6ff', r: '#ef4b4b', o: '#ff9229', y: '#ffe94d', g: '#45c95a', b: '#3f86ff', v: '#d96bff' },
    frames: {
      idle: mirror(SHADE),
      blink: mirror(withRows(SHADE, { 6: '...khhhhhhh', 7: '...khhkkhhh' })),
    },
  },
  grandAlchemist: {
    palette: { k: '#120a1a', p: '#6a3aa8', l: '#d4b8ff', b: '#ece4f6', e: '#ffe94d', q: '#45c95a', Q: '#9be6a6', y: '#f2c94c', d: '#3f1f6a' },
    frames: {
      idle: mirror(ALCHEMIST),
      blink: mirror(withRows(ALCHEMIST, { 6: '.....kpkkkk' })),
    },
  },
  chromaLeviathan: {
    palette: {
      k: '#07121a',
      c: '#d96bff',
      s: '#0e8a6a',
      l: '#6fd3c0',
      d: '#065a44',
      w: '#ffffff',
      p: '#14121a',
      r: '#ef4b4b',
      o: '#ff9229',
      y: '#ffe94d',
      g: '#45c95a',
      b: '#3f86ff',
      v: '#d96bff',
    },
    frames: {
      idle: mirror(LEVIATHAN),
      blink: mirror(withRows(LEVIATHAN, { 6: '...ksssssss', 7: '...ksssskks' })),
    },
  },
};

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

/** Enemies with no art of their own: the tutorial's practice enemies borrow these sprites. */
const BORROWED_SPRITES: Readonly<Record<string, EnemyId>> = {
  practiceSlime: 'puddleSlime',
  practiceBlob: 'inkBlob',
};

export function enemySprite(enemyId: string): SpriteSheet<EnemyFrame> | undefined {
  const id = Object.hasOwn(BORROWED_SPRITES, enemyId) ? BORROWED_SPRITES[enemyId]! : enemyId;
  return Object.hasOwn(ENEMY_SPRITES, id) ? ENEMY_SPRITES[id as EnemyId] : undefined;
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

export type CauldronFrame = 'pot' | 'front';

// An 18×15 round iron cauldron on two legs: an oval mouth seen from a little above,
// with `L` the pool inside it, a neck under the rim, and a belly that bulges in the middle.
// `pot` is the whole cauldron; `front` is only the near half of the rim and the belly,
// drawn over a drop in the bowl so the drop sits down inside the pot, not on top of it.
const CAULDRON_POT = [
  '.....kkkkkkkk.....',
  '...kkGGGGGGGGkk...',
  '..kGGddddddddGGk..',
  '.kGdLLLLLLLLLLdGk.',
  '.kGLLLLLLLLLLLLGk.',
  '..kGGLLLLLLLLGGk..',
  '.kkkGGGGGGGGGGkkk.',
  '.kgGkkkkkkkkkkkgk.',
  'kgGgggggggggggggdk',
  'kgGgggggggggggggdk',
  'kggGggggggggggggdk',
  '.kgggggggggggggdk.',
  '..kgggggggggdddk..',
  '....kkkkkkkkkk....',
  '...kk........kk...',
];
/** The row where the near half of the rim starts. */
const CAULDRON_LIP = 5;

export const CAULDRON_SPRITE: SpriteSheet<CauldronFrame> = {
  // --bg outline, iron from the stone and frame steels, a dark inner wall, an empty pool in --recess.
  palette: { k: '#0f0d1a', g: '#3a4256', G: '#7088a8', d: '#1f2533', L: '#070a14' },
  frames: {
    pot: CAULDRON_POT,
    // The pool itself stays behind the drop; only the iron is in front of it.
    front: CAULDRON_POT.map((row, i) => (i < CAULDRON_LIP ? TRANSPARENT.repeat(row.length) : row.replaceAll('L', TRANSPARENT))),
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

/** `--red`, `--orange`, and `--yellow`: the flame aura's outer tongues, body, and hot core. */
const FLAME_PALETTE = { R: '#ef4b4b', O: '#ff9229', Y: '#ffe94d' };

export type FlameFrame = 'a' | 'b';

/**
 * The Flame-forged aura (RULES.md §4, Progression; DESIGN.md §2.4) at the Victory size:
 * fire tongues around the medal, 14×16, with the medal set at (3, 4) by `flameForged`.
 * Its two frames flicker. Where the medal is drawn, the medal covers it.
 */
export const FLAME_AURA_SPRITE: SpriteSheet<FlameFrame> = {
  palette: FLAME_PALETTE,
  frames: {
    a: [
      '..............',
      '..R........R..',
      '..R.......RR..',
      '.ROR......ROR.',
      '.RO........OR.',
      '.ROY......YOR.',
      '..ROY....YOR..',
      '..ROY....YOR..',
      '.ROY......YOR.',
      'ROY........YOR',
      'ROY........YOR',
      'ROY........YOR',
      '.ROY......YOR.',
      '..ROY....YOR..',
      '...ROYYYYOR...',
      '....ROOOOR....',
    ],
    b: [
      '...........R..',
      '.R.........R..',
      '.RR.......ROR.',
      '..OR.......OR.',
      '..RO......ORR.',
      '.ROY......YOR.',
      '.ROY.....YOR..',
      '..ROO....OOR..',
      '.ROY......YOR.',
      'ROO........OOR',
      'ROY........YOR',
      'ROO........OOR',
      '.ROY......YOR.',
      '..ROO....OOR..',
      '...ROOYYOOR...',
      '...RROOOORR...',
    ],
  },
};

/** The aura at the medal row's 8×10 size: a 1-pixel flame rim, 10×12, with the medal set at (1, 1). */
export const FLAME_RIM_SPRITE: SpriteSheet<FlameFrame> = {
  palette: FLAME_PALETTE,
  frames: {
    a: [
      '..........',
      '..........',
      '..........',
      '.Y......O.',
      '.O......Y.',
      '.O......O.',
      'R........R',
      'O........O',
      'R........O',
      '.O......R.',
      '..O....O..',
      '...ROOR...',
    ],
    b: [
      '..........',
      '..........',
      '..........',
      '.O......Y.',
      '.Y......O.',
      '.R......O.',
      'O........R',
      'R........O',
      'O........R',
      '.R......O.',
      '..R....R..',
      '...ORRO...',
    ],
  },
};

/** The two auras and where `flameForged` sets the medal inside each (its top-left pixel). */
export const FLAME_AURAS = {
  aura: { sheet: FLAME_AURA_SPRITE, left: 3, top: 4 },
  rim: { sheet: FLAME_RIM_SPRITE, left: 1, top: 1 },
} as const;

/** A medal (the `medal` frame of a medal sheet) set inside a flame aura: the aura's two frames with the medal drawn over them. */
export function flameForged(medal: SpriteSheet<MedalFrame>, size: keyof typeof FLAME_AURAS): SpriteSheet<FlameFrame> {
  const { sheet: aura, left, top } = FLAME_AURAS[size];
  const rows = medal.frames.medal;
  const set = (frame: readonly string[]) =>
    frame.map((line, y) => {
      const medalRow = rows[y - top];
      if (!medalRow) return line;
      return [...line].map((c, x) => (x >= left && medalRow[x - left] && medalRow[x - left] !== TRANSPARENT ? medalRow[x - left] : c)).join('');
    });
  return { palette: { ...aura.palette, ...medal.palette }, frames: { a: set(aura.frames.a), b: set(aura.frames.b) } };
}

/** The status overlay particles (DESIGN.md §5.1): one small sheet each, two frames that CSS swaps. */
export type OverlayParticle =
  | 'droplet'
  | 'flame'
  | 'frost'
  | 'wisp'
  | 'rune'
  | 'ward'
  | 'coin'
  | 'sparkle'
  | 'shield'
  | 'hourglass'
  | 'sweat'
  | 'star'
  | 'spike'
  | 'spikeLeft'
  | 'spark'
  | 'target'
  | 'weight';
export type OverlayFrame = 'a' | 'b';

/** Spikes point at the foe: right for the hero, mirrored (`spikeLeft`) for enemies. */
const SPIKE_SHEET: SpriteSheet<OverlayFrame> = {
  palette: { d: '#7d889c', s: '#c9d3e3', S: '#ffffff' },
  frames: {
    a: ['d...', 'dss.', 'dssS', 'dss.', 'd...'],
    b: ['d...', 'dsS.', 'dsss', 'dss.', 'd...'],
  },
};

const mirrored = (sheet: SpriteSheet<OverlayFrame>): SpriteSheet<OverlayFrame> => ({
  palette: sheet.palette,
  frames: { a: sheet.frames.a.map((r) => [...r].reverse().join('')), b: sheet.frames.b.map((r) => [...r].reverse().join('')) },
});

export const OVERLAY_SPRITES: Readonly<Record<OverlayParticle, SpriteSheet<OverlayFrame>>> = {
  // Poison: a --green droplet with a --heal shine, then a bubble.
  droplet: {
    palette: { g: '#45c95a', G: '#7dea9a', d: '#1f6b2e' },
    frames: {
      a: ['.g.', 'gGg', 'gGg', 'dgd', '.d.'],
      b: ['...', '.g.', 'g.g', 'd.d', '.d.'],
    },
  },
  // Burn: --red, --orange, and --bounty flames, flickering left.
  flame: {
    palette: { r: '#ef4b4b', o: '#ff9229', y: '#ffd36b', Y: '#fff1a8' },
    frames: {
      a: ['..y..', '..o..', '.oyo.', '.oyo.', 'roYor', 'royor', '.rrr.'],
      b: ['.....', '.o...', '.oy..', 'oyYo.', 'royor', 'royor', '.rrr.'],
    },
  },
  // Chill: a --frost crystal, then a smaller sparkle.
  frost: {
    palette: { c: '#a6ecff', w: '#e6f4ff', W: '#f4f0e6' },
    frames: {
      a: ['c.c.c', '.cwc.', 'cwWwc', '.cwc.', 'c.c.c'],
      b: ['.....', '..c..', '.cWc.', '..c..', '.....'],
    },
  },
  // Curse: a --curse wisp with a --crimson core, swaying.
  wisp: {
    palette: { p: '#b58cff', P: '#b5173f' },
    frames: {
      a: ['.p..', 'p...', '.p..', '.Pp.', 'pPPp', '.pp.'],
      b: ['..p.', '...p', '..p.', '.pP.', 'pPPp', '.pp.'],
    },
  },
  // Silence: a sealed rune X, --silence on a --nebula-2 indigo rim; it brightens to --white.
  rune: {
    palette: { k: '#1f2f5e', s: '#c9c3d8', S: '#f4f0e6' },
    frames: {
      a: ['kk...kk', 'ksk.ksk', '.kskSk.', '..kSk..', '.kSksk.', 'ksk.ksk', 'kk...kk'],
      b: ['kk...kk', 'kSk.kSk', '.kSkSk.', '..kSk..', '.kSkSk.', 'kSk.kSk', 'kk...kk'],
    },
  },
  // Silence Immunity: a --white and --coin ward spark.
  ward: {
    palette: { W: '#f4f0e6', y: '#f2c94c' },
    frames: {
      a: ['..W..', '..y..', 'Wy.yW', '..y..', '..W..'],
      b: ['.....', '..W..', '.WyW.', '..W..', '.....'],
    },
  },
  // Bounty: a --paint-gold coin on a --bronze rim, with a --paint-gold-shine glint.
  coin: {
    palette: { k: '#8c6d46', y: '#d9a520', Y: '#fff1a8', o: '#c89d54' },
    frames: {
      a: ['.kkk.', 'kyyyk', 'kyoyk', 'kyyok', '.kkk.'],
      b: ['.kkk.', 'kYYyk', 'kYoyk', 'kyyok', '.kkk.'],
    },
  },
  // Heal: a --pink and --heal sparkle.
  sparkle: {
    palette: { h: '#ff7eb6', H: '#7dea9a', W: '#f4f0e6' },
    frames: {
      a: ['..h..', '..H..', 'hHWHh', '..H..', '..h..'],
      b: ['.....', '..h..', '.hWh.', '..h..', '.....'],
    },
  },
  // Block: a small --block shield on a --nebula-2 rim, its --frame-light glint sliding down.
  shield: {
    palette: { k: '#1f2f5e', B: '#7fb2ff', b: '#3f86ff', W: '#e6f4ff' },
    frames: {
      a: ['kkkkk', 'kWBbk', 'kBBbk', 'kBBbk', '.kbk.', '..k..'],
      b: ['kkkkk', 'kBBbk', 'kBWbk', 'kBBbk', '.kbk.', '..k..'],
    },
  },
  // Slowed (Milestone 18): a small --yellow hourglass in a --medal-bronze frame, its sand stopped; only a glint moves.
  hourglass: {
    palette: { k: '#8c6d46', y: '#ffe94d', Y: '#fff8c4' },
    frames: {
      a: ['kkkkk', 'k.y.k', '.kyk.', '..k..', '.k.k.', 'kyyyk', 'kkkkk'],
      b: ['kkkkk', 'k.Y.k', '.kyk.', '..k..', '.k.k.', 'kyYyk', 'kkkkk'],
    },
  },
  // Scared: a pale --block sweat drop, sliding.
  sweat: {
    palette: { w: '#e6f4ff', b: '#7fb2ff' },
    frames: {
      a: ['.w.', 'wbw', 'wbw', '.w.'],
      b: ['...', '.w.', 'wbw', '.w.'],
    },
  },
  // Confused: a --violet and --pink star that turns (a plus, then a cross) as it circles.
  star: {
    palette: { v: '#d96bff', p: '#ff7eb6', W: '#f4f0e6' },
    frames: {
      a: ['..v..', '..v..', 'vvWvv', '..v..', '..v..'],
      b: ['p...p', '.p.p.', '..W..', '.p.p.', 'p...p'],
    },
  },
  // Spikes: --silver spikes on the side facing the foe, a --silver-shine glint on the point.
  spike: SPIKE_SHEET,
  spikeLeft: mirrored(SPIKE_SHEET),
  // Amped: crackling --yellow sparks with an --orange edge.
  spark: {
    palette: { y: '#ffe94d', Y: '#fff8c4', o: '#ff9229' },
    frames: {
      a: ['..yo', '.yY.', 'yyyo', '.Yy.', 'oy..'],
      b: ['....', '..y.', '.yYo', '.y..', '....'],
    },
  },
  // Scapegoat: a small --red target mark on the chest, its --white center blinking.
  target: {
    palette: { r: '#ef4b4b', W: '#f4f0e6' },
    frames: {
      a: ['.rrr.', 'r.W.r', 'rWrWr', 'r.W.r', '.rrr.'],
      b: ['.rrr.', 'r...r', 'r.r.r', 'r...r', '.rrr.'],
    },
  },
  // Dragged (Milestone 18.3): a --navy weight on a short --navy-rim chain; only a --frame-light glint moves.
  weight: {
    palette: { c: '#7d92e0', k: '#0f0d1a', n: '#2a3f9e', N: '#e6f4ff' },
    frames: {
      a: ['..c..', '.c.c.', '..c..', '.kkk.', 'knNnk', 'knnnk', '.kkk.'],
      b: ['..c..', '.c.c.', '..c..', '.kkk.', 'knnnk', 'knnNk', '.kkk.'],
    },
  },
};

/**
 * The gold coin icon shown wherever the game writes an amount of gold (DESIGN.md §8): a --paint-gold face, a
 * --medal-bronze rim and stamped bar, and a --paint-gold-shine glint at the top left. Drawn as pixels, not the
 * 🪙 emoji, which some Windows emoji fonts lack (it showed as a blank box there).
 */
export const COIN_ICON: SpriteSheet<'coin'> = {
  palette: { k: '#b07a45', y: '#d9a520', Y: '#fff1a8' },
  frames: {
    coin: ['..kkk..', '.kYYyk.', 'kYykyyk', 'kyykyyk', 'kyykyyk', '.kyyyk.', '..kkk..'],
  },
};

/** The flame beside the count of Daily Challenges won on the main menu (9×11): --red, --orange, and --yellow, like the Flame-forged aura. */
export const DAILY_ICON: SpriteSheet<'flame'> = {
  palette: FLAME_PALETTE,
  frames: {
    flame: [
      '....R....',
      '....RR...',
      '...ROR...',
      '..RROOR..',
      '.RROOOR.R',
      '.ROOYORRR',
      'RROYYOOOR',
      'ROOYYYOOR',
      'ROYYYYYOR',
      '.ROYYYOR.',
      '..RRRRR..',
    ],
  },
};

/**
 * The "without" mark on achievement icons (DESIGN.md §8, Achievement icons): a 9×9 ring with a
 * slash from top left to bottom right, in --danger.
 */
export const FORBID_SPRITE: SpriteSheet<'forbid'> = {
  palette: { r: '#e8484a' },
  frames: {
    forbid: [
      '..rrrrr..',
      '.rr....r.',
      'r.rr....r',
      'r..rr...r',
      'r...rr..r',
      'r....rr.r',
      'r.....rrr',
      '.r.....r.',
      '..rrrrr..',
    ],
  },
};

/**
 * A splat of Dirty paint (Issue #36, DESIGN.md §2.4): the Stain intent's icon and the splatter that
 * lands on the stained die face. 10×10, in Dirty's colors: a `--dirty-rim` outline so it reads on the
 * dark UI, `--dirty` paint, a dull highlight, and `--dirty-speck` tar specks, with two flung droplets.
 */
export const STAIN_SPRITE: SpriteSheet<'splat'> = {
  palette: { k: '#a89c6a', c: '#5e573a', h: '#86816b', x: '#26220f' },
  frames: {
    splat: [
      '.k...kk...',
      'kck.kcck..',
      '.kkkchcck.',
      '..kchccxck',
      '.kcccccck.',
      'kccxccccck',
      '.kcccccxk.',
      '..kccckkck',
      '.kckkk..k.',
      '..k.......',
    ],
  },
};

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

/**
 * The book's corner (DESIGN.md §7, Book): an 11×11 plate in the frame's metal with a `--gem` crystal in
 * its middle, drawn top left and mirrored by CSS for the other corners. Every color is a token, so
 * Arena 2's warm retune recolors it (§2.6).
 */
export const BOOK_CORNER_SPRITE: SpriteSheet<'corner'> = {
  palette: {
    k: 'var(--frame-dark)',
    L: 'var(--frame-light)',
    f: 'var(--frame)',
    d: 'var(--stone-dark)',
    G: 'var(--gem)',
    W: 'var(--frame-light)',
  },
  frames: {
    corner: [
      'kkkkkkkkkkk',
      'kLLLLLLLLLk',
      'kLfffkfffdk',
      'kLffkGkffdk',
      'kLfkGWGkfdk',
      'kLkGWGGGkdk',
      'kLfkGGGkfdk',
      'kLffkGkffdk',
      'kLfffkfffdk',
      'kLddddddddk',
      'kkkkkkkkkkk',
    ],
  },
};

/** A page's corner flourish (7×7, top left, mirrored by CSS): a thin scroll in `--border`. */
export const BOOK_FLOURISH_SPRITE: SpriteSheet<'flourish'> = {
  palette: { b: 'var(--border)' },
  frames: {
    flourish: ['bbbbbbb', 'b......', 'b.bbb..', 'b.b....', 'b.b.b..', 'b......', 'b......'],
  },
};

/** A map node's kind (Milestone 22.2), each its own shape so the map never relies on color alone (DESIGN.md §7, Map). */
export type MapNodeIcon = 'fight' | 'elite' | 'event' | 'rest' | 'boss';

/**
 * The map's node icons (11×11, DESIGN.md §7, Map): crossed swords (Fight), a horned skull with red eyes (Elite),
 * a `?` (Event), a campfire (Rest), and a jeweled crown (Boss). Every color is a §2 value:
 * --frame-light / --frame blades, --coin and --paint-gold-shine gold, --medal-bronze, --white bone, --danger,
 * --curse, and the flame paints.
 */
export const MAP_NODE_SPRITE: SpriteSheet<MapNodeIcon> = {
  palette: {
    S: '#e6f4ff',
    s: '#9fb3c8',
    g: '#f2c94c',
    G: '#fff1a8',
    b: '#b07a45',
    w: '#f4f0e6',
    r: '#e8484a',
    v: '#b58cff',
    V: '#e6f4ff',
    k: '#0f0d1a',
    ...FLAME_PALETTE,
  },
  frames: {
    fight: [
      'Ss.......sS',
      'sSs.....sSs',
      '.sSs...sSs.',
      '..sSs.sSs..',
      '...sSsSs...',
      '....sSs....',
      '...sSsSs...',
      '.gggs.sggg.',
      '..bb...bb..',
      '.bb.....bb.',
      'gg.......gg',
    ],
    elite: [
      'b.........b',
      'bb.......bb',
      '.bb.www.bb.',
      '..bwwwwwb..',
      '.wwwwwwwww.',
      '.wrrwwwrrw.',
      '.wrrwwwrrw.',
      '.wwwwkwwww.',
      '..wwwwwww..',
      '..wkwkwkw..',
      '...wwwww...',
    ],
    event: [
      '...vvvvv...',
      '..vvVVVvv..',
      '.vvv...vvv.',
      '.vv.....vv.',
      '........vv.',
      '......vvv..',
      '.....vvv...',
      '.....vv....',
      '...........',
      '.....vv....',
      '.....vv....',
    ],
    rest: [
      '.....R.....',
      '.....RR....',
      '....ROR....',
      '...ROOR.R..',
      '...ROYOROR.',
      '..ROYYYOR..',
      '..ROYYYOR..',
      '...RYYYR...',
      '.bb.RRR.bb.',
      '...bbbbb...',
      '.bb.....bb.',
    ],
    boss: [
      '.....G.....',
      '....grg....',
      'g....g....g',
      'gG..ggg..Gg',
      'ggg.gGg.ggg',
      'gGgggggggGg',
      'ggggggggggg',
      'grgggrgggrg',
      'ggggggggggg',
      'bbbbbbbbbbb',
      '.bbbbbbbbb.',
    ],
  },
};

// ---------- Brushes (Milestone 22.4, DESIGN.md §8) ----------

/** A Brush's handle or bristle colors: light, base, and dark palette chars. */
type BrushShades = readonly [light: string, base: string, dark: string];

/**
 * A paintbrush (12×12): a handle that tapers to a point at the top right, a silver ferrule, and a round head of bristles
 * at the bottom left, each in its own three shades. `extra` lays a small mark over the empty corners (any char but `.`
 * wins).
 */
function paintbrush(handle: BrushShades, bristle: BrushShades, extra: readonly string[] = []): string[] {
  const base = [
    '..........kk',
    '.........k1k',
    '........k12k',
    '.......k123k',
    '......k1223k',
    '.....k1223k.',
    '..kkkffskk..',
    '.k445fsk....',
    'k45556sk....',
    'k45556k.....',
    'k5566k......',
    '.kkkk.......',
  ];
  const shade: Record<string, string> = {
    '1': handle[0],
    '2': handle[1],
    '3': handle[2],
    '4': bristle[0],
    '5': bristle[1],
    '6': bristle[2],
  };
  return base.map((row, y) =>
    [...row]
      .map((c, x) => {
        const over = extra[y]?.[x];
        if (over && over !== TRANSPARENT) return over;
        return shade[c] ?? c;
      })
      .join(''),
  );
}

/**
 * The Brushes' icons (12×12, one frame each, keyed by Brush id): mostly a paintbrush whose handle, bristles, and corner
 * mark say what it does, the rest their own shapes (the Palette Knife's blade, the Sponge, the two wide brushes). Every
 * color is a §2 value: --silver ferrules, and the paints, status colors, and UI tokens. `any` stands for a Brush not
 * drawn yet (an event's random Brush), in silver and --frame greys.
 */
export const BRUSH_SPRITE: SpriteSheet<
  | 'palette_knife'
  | 'gesso_brush'
  | 'stippling_brush'
  | 'charcoal_brush'
  | 'siphon_brush'
  | 'golden_bristle'
  | 'turpentine_sponge'
  | 'wide_flat'
  | 'loaded_brush'
  | 'hake_brush'
  | 'hagglers_brush'
  | 'fresh_bristles'
  | 'any'
> = {
  palette: {
    S: '#e6f4ff',
    k: '#0f0d1a',
    w: '#b07a45',
    b: '#5e573a',
    f: '#c9d3e3',
    s: '#7d889c',
    W: '#f4f0e6',
    e: '#a6ecff',
    l: '#7fb2ff',
    g: '#45c95a',
    G: '#8e9c1e',
    B: '#2b2238',
    K: '#8f86a8',
    o: '#ff9229',
    r: '#ef4b4b',
    c: '#b5173f',
    p: '#ff7eb6',
    y: '#d9a520',
    Y: '#fff1a8',
    n: '#3f86ff',
    h: '#7dea9a',
    m: '#ffe94d',
    t: '#0e8a6a',
    u: '#a663f0',
    v: '#d96bff',
    N: '#2a3f9e',
    P: '#2e7fd3',
    V: '#9b5de5',
    A: '#e86a12',
    O: '#f08a24',
    L: '#ffc24d',
    C: '#e5484d',
    Q: '#ff6b6f',
    T: '#56647a',
    U: '#3e4a62',
    Z: '#26304a',
    M: '#9a93ab',
    E: '#393446',
    F: '#1f1c27',
    j: '#f2c94c',
    q: '#d8b48a',
    i: '#3fb950',
    a: '#22c3d6',
    z: '#c8f6ff',
    x: '#c9c3d8',
    X: '#9a96a8',
    H: '#9fb3c8',
    d: '#3a0f1e',
  },
  frames: {
    palette_knife: [
      '........kkk.',
      '.......kfrrk',
      '......kffrrk',
      '.....kfffsk.',
      '.....kffsk..',
      '.....kssk...',
      '....ksk.....',
      '...kwk......',
      '..kwwk......',
      '.kwwbk......',
      'kwwbk.......',
      '.kk.........',
    ],
    gesso_brush: paintbrush(['l', 'P', 'N'], ['S', 'W', 'x'], [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '.......kkkkk',
      '.......klWlk',
      '.......klllk',
      '........klk.',
      '.........k..',
    ]),
    stippling_brush: paintbrush(['v', 'V', 'B'], ['h', 'g', 'G'], [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '..........g.',
      '........g...',
      '...........g',
      '.........g..',
      '.......g....',
    ]),
    charcoal_brush: paintbrush(['L', 'A', 'd'], ['K', 'B', 'F'], [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '.........r..',
      '........ror.',
      '........omo.',
      '.........o..',
    ]),
    siphon_brush: paintbrush(['T', 'U', 'Z'], ['Q', 'C', 'c'], [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '........k.k.',
      '.......kpkpk',
      '.......kpppk',
      '........kpk.',
      '.........k..',
    ]),
    golden_bristle: paintbrush(['M', 'E', 'F'], ['Y', 'j', 'y'], [
      '..Y.........',
      '.YYY........',
      '..Y.........',
      '',
      '',
      '',
      '',
      '.........Y..',
      '........YYY.',
      '.........Y..',
    ]),
    turpentine_sponge: [
      '.........k..',
      '..k.....kek.',
      '.kek.....k..',
      '..k.........',
      '.kkkkkkkkkk.',
      'kmmmmmmmmmmk',
      'kmymmmmymmmk',
      'kmmmmymmmmyk',
      'kymmmmmmymmk',
      'kttttttttttk',
      'kttttttttttk',
      '.kkkkkkkkkk.',
    ],
    wide_flat: [
      '.kkkkkkkkkk.',
      'kvvvvvvvvvvk',
      'kuuuuuuuuuuk',
      'kuuuuuuuuuuk',
      'kffffffffffk',
      'kfsfsfsfsfsk',
      '.kkkkkkkkkk.',
      '....kwwk....',
      '....kwbk....',
      '....kwbk....',
      '....kwbk....',
      '.....kk.....',
    ],
    loaded_brush: paintbrush(['q', 'w', 'b'], ['L', 'O', 'A'], [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '.........k..',
      '........knk.',
      '.......knnnk',
      '.......knenk',
      '........kkk.',
    ]),
    hake_brush: [
      '............',
      '..kkkkkkkk..',
      '.kppppppppk.',
      '.kWeWWeWWek.',
      '.kWeWWeWWek.',
      '.kWWWWWWWWk.',
      '.kwwwwwwwwk.',
      '.kwbwwwwbwk.',
      '.kwwwwwwwwk.',
      '.kbbbbbbbbk.',
      '..kkkkkkkk..',
      '............',
    ],
    hagglers_brush: paintbrush(['h', 'i', 't'], ['q', 'w', 'b'], [
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '........kkk.',
      '.......kYyyk',
      '.......kyYyk',
      '.......kyyyk',
      '........kkk.',
    ]),
    // A Brush not drawn yet (an event's "a random Brush"): silver and grey.
    any: paintbrush(['S', 'H', 'T'], ['W', 'x', 'X']),
    fresh_bristles: paintbrush(['z', 'a', 't'], ['W', 'h', 'i'], [
      '..m.........',
      '..m.........',
      'mmWmm.......',
      '..m.........',
      '..m.........',
    ]),
  },
};
