import type { EventFigureId, EventMood } from '../eventFigures';
import { SPILLMASTER_SPRITE } from './heroes';
import { mirror, withRows } from './helpers';
import type { SpriteSheet } from './types';

// ---------- Mystery Event figures (Milestone 25, DESIGN.md §8) ----------

/** `glad` and `sour` are the figure's reaction to your choice's outcome. */
export type EventFigureFrame = 'idle' | 'blink' | EventMood;

// Figures are 22×22 like the fighters (11-wide left halves, mirrored).
const OUTLINE = '#0f0d1a';

/** The four frames from the idle half and each other frame's changed rows. */
function figureFrames(
  idle: readonly string[],
  changes: Readonly<Record<Exclude<EventFigureFrame, 'idle'>, Readonly<Record<number, string>>>>,
): Record<EventFigureFrame, string[]> {
  return {
    idle: mirror(idle),
    blink: mirror(withRows(idle, changes.blink)),
    glad: mirror(withRows(idle, changes.glad)),
    sour: mirror(withRows(idle, changes.sour)),
  };
}

// The Old Master: a painter's ghost under a crimson beret, his long beard over a wispy robe.
const MASTER = [
  '...........',
  '.........kk',
  '......kkkrr',
  '....kkrrrRR',
  '...krrrrrrr',
  '...kcrrrrrr',
  '....kkkkkkk',
  '....kssffss',
  '....ksswwss',
  '....ksswpss',
  '....kssssss',
  '...kfffssff',
  '...kffffffk',
  '..kkfffffff',
  '.kbkkffffff',
  '.kbbbkfffff',
  '.kbbbbkffff',
  '.kkbbbbkfff',
  '..kbbbbbkff',
  '...kbbbbbkk',
  '...kbkkbbbk',
  '....k..kkk.',
];

// The Water Spirit: a standing drop of moonlit water, a crescent-gold gem on her brow, arms like ripples.
const UNDINE = [
  '..........k',
  '.........kl',
  '.........kl',
  '........klc',
  '.......klcc',
  '......klccy',
  '.....klcccy',
  '.....klcccc',
  '....klcwwcc',
  '....kccwpcc',
  '....kccwpcc',
  '....kcfcccc',
  '....kdcccck',
  '.....kdcccc',
  '...k..kkddd',
  '..klk..kccc',
  '..kck.kcccl',
  '..kdckkcccl',
  '...kdcccccl',
  '....kkccccc',
  '..kk.kdcccc',
  '.klckkddddd',
];

// The Ink Sprite: a small navy blob dripping at the hem, a paintbrush stuck in its head (`INKLING_BRUSH`).
const INKLING = [
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '...........',
  '.....kkkkkk',
  '....klllnnn',
  '...klnnnnnn',
  '..klnnwwwnn',
  '..knnnwwpnn',
  '..knnnwppnn',
  '..knnnwwwnn',
  '..knfnnnnnn',
  '..knnnnnnkk',
  '.kndnnnnnnn',
  '.knddnnnnnn',
  '.knkkddkddd',
  '..k..kk.kkk',
];

// The Imp: violet, bone horns, yellow eyes, a toothy grin, and a die in each hand.
const IMP = [
  '..k........',
  '.khk.......',
  '.khhk...kkk',
  '..khhkkkvvv',
  '...khhvvvvv',
  '....kvvvvvv',
  '.kk.kvvvvvv',
  'kvvkkvkkvvv',
  'kVvvvvyykvv',
  '.kVvvvyypvv',
  '..kkvvyypvv',
  '....kvvvvvv',
  '....kvkvvvv',
  '....kvkkkkk',
  '....kvvkwkw',
  '.....kvvkkk',
  '.kkkkk.kvvv',
  '.kwwwk.kvVV',
  '.kwpwkkvvVV',
  '.kwwwkvkvvv',
  '.kkkkk.kvvk',
  '......kkkk.',
];

// The Peddler: a hooded trader with a great moustache, jars of paint hung on the pack at each side.
const PEDDLER = [
  '........kkk',
  '......kkggg',
  '.....kgglll',
  '....kgglggg',
  '....kggkkkk',
  '...kggkssss',
  '...kggkwwss',
  '...kggkwpss',
  '...kggkssss',
  '...kggksstt',
  '.kkkggkmmmm',
  'kcckggkmssk',
  'kRRkgggksss',
  'kRRkkgggkkk',
  'kkkkbkggggg',
  'kBBkbbkgggy',
  'kBBkbbkgggg',
  'kkkkbbkgdgg',
  '.kbbbbkgdgg',
  '.kkkkkkgdgg',
  '.....kggddd',
  '.....kkkkkk',
];

// The Star: a fallen star with a face.
const STAR = [
  '..........k',
  '.........ky',
  '.........kY',
  '........kyY',
  '........kyY',
  '.......kyyY',
  'kkkkkkkkyyy',
  'kyyyyyyyyyy',
  '.koyyyywwyy',
  '..koyyywpyy',
  '...koyywpyy',
  '....kyfyyyy',
  '....kyyyyyk',
  '...kyyyyyyy',
  '...kyyyyyyy',
  '..kyyyyyyyy',
  '..kyyyyokkk',
  '.kyyyokk...',
  '.kyyok.....',
  '.kook......',
  '..kk.......',
  '...........',
];

/** Pixels drawn over a mirrored frame, for a part that isn't symmetric: row → start column and pixels. */
type Patch = Readonly<Record<number, readonly [number, string]>>;

/** The Ink Sprite's brush, leaning to the right: the handle in the ink, the bristles up and wet with paint. */
const INKLING_BRUSH: Patch = {
  0: [15, 'kkkk'],
  1: [14, 'kmmmk'],
  2: [13, 'kbmmmk'],
  3: [12, 'kbbbmmk'],
  4: [12, 'kbbbbk'],
  5: [11, 'kttbbk'],
  6: [10, 'kotTtk'],
  7: [9, 'kookTk'],
  8: [8, 'kook.k'],
  9: [7, 'kook'],
};

/** The Star's tail, streaming off to the upper right. */
const STAR_TAIL: Patch = {
  0: [15, 'm..o..'],
  1: [14, 'm..o..v'],
  2: [14, '..o..v.'],
  3: [15, 'o..v...'],
  4: [15, '..v....'],
};

function patched(rows: readonly string[], patch: Patch): string[] {
  return rows.map((row, y) => {
    const change = patch[y];
    if (!change) return row;
    const [x, pixels] = change;
    return row.slice(0, x) + pixels + row.slice(x + pixels.length);
  });
}

function patchedFrames(frames: Readonly<Record<EventFigureFrame, string[]>>, patch: Patch): Record<EventFigureFrame, string[]> {
  return {
    idle: patched(frames.idle, patch),
    blink: patched(frames.blink, patch),
    glad: patched(frames.glad, patch),
    sour: patched(frames.sour, patch),
  };
}

const STAR_FRAMES = figureFrames(STAR, {
  blink: { 8: '.koyyyyyyyy', 9: '..koyyykkyy', 10: '...koyyyyyy' },
  glad: { 8: '.koyyyykkyy', 9: '..koyykyyky', 10: '...koyyyyyy', 12: '....kyyyykk', 13: '...kyyyyykr', 14: '...kyyyyyyk' },
  sour: { 8: '.koyyykyyky', 9: '..koyyykkyy', 10: '...koykyyky', 12: '....kyyyykk', 13: '...kyyyykyy' },
});

const { idle, blink, glad, sour } = SPILLMASTER_SPRITE.frames;

/** Each figure's sheet. Every color is a §2 value but the Peddler's skin and the Spillmaster's own (a hero's). */
export const EVENT_FIGURE_SPRITES: Readonly<Record<EventFigureId, SpriteSheet<EventFigureFrame>>> = {
  // --crimson beret with a --red shine, --silver skin, a --white beard, a --frame robe.
  master: {
    palette: { k: OUTLINE, r: '#b5173f', R: '#ef4b4b', c: '#b5173f', s: '#c9d3e3', f: '#f4f0e6', b: '#9fb3c8', m: '#ef4b4b', w: '#ffffff', p: '#14121a' },
    frames: figureFrames(MASTER, {
      blink: { 8: '....kssssss', 9: '....ksskkss' },
      glad: { 8: '....ksskkss', 9: '....kskssks', 12: '...kffffkkk', 13: '..kkffffkmm', 14: '.kbkkffffkk' },
      sour: { 8: '....ksskkss', 12: '...kfffffkk', 13: '..kkffffkff' },
    }),
  },
  // --cyan water with a --frost shine, an --end-dark shade, a --coin gem, --pink cheeks.
  undine: {
    palette: { k: OUTLINE, l: '#e6f4ff', c: '#6be6ff', d: '#2eaed0', y: '#f2c94c', f: '#ff7eb6', m: '#b5173f', w: '#ffffff', p: '#14121a' },
    frames: figureFrames(UNDINE, {
      blink: { 8: '....klccccc', 9: '....kcccccc', 10: '....kcckkcc' },
      glad: { 8: '....klccccc', 9: '....kcckkcc', 10: '....kckcckc', 12: '....kdccckk', 13: '.....kdcckm', 14: '...k..kkddk' },
      sour: { 8: '....klckkcc', 12: '....kdccckk', 13: '.....kdckcc' },
    }),
  },
  // --navy ink with a --navy-rim shine, an --orange brush with a --silver ferrule and --white bristles wet with --red, --pink cheeks.
  inkling: {
    palette: { k: OUTLINE, n: '#2a3f9e', l: '#7d92e0', d: '#26304a', o: '#ff9229', t: '#c9d3e3', T: '#7d889c', b: '#f4f0e6', f: '#ff7eb6', m: '#ef4b4b', w: '#ffffff', p: '#14121a' },
    frames: patchedFrames(figureFrames(INKLING, {
      blink: { 12: '..klnnnnnnn', 13: '..knnnnnnnn', 14: '..knnnkkknn', 15: '..knnnnnnnn' },
      glad: { 12: '..klnnnnnnn', 13: '..knnnkkknn', 14: '..knnknnnkn', 15: '..knnnnnnnn', 17: '..knnnnnkkk', 18: '.kndnnnnkmm', 19: '.knddnnnnkk' },
      sour: { 12: '..klnnkkknn', 17: '..knnnnnnkk', 18: '.kndnnnnknn' },
    }), INKLING_BRUSH),
  },
  // --purple skin with a --curse shine, --white horns, --yellow eyes.
  imp: {
    palette: { k: OUTLINE, v: '#a663f0', V: '#b58cff', h: '#f4f0e6', y: '#ffe94d', w: '#ffffff', p: '#14121a' },
    frames: figureFrames(IMP, {
      blink: { 8: 'kVvvvvvvvvv', 9: '.kVvvvkkkvv', 10: '..kkvvvvvvv' },
      glad: { 7: 'kvvkkvvvvvv', 8: 'kVvvvvkkkvv', 9: '.kVvvkvvvkv', 10: '..kkvvvvvvv', 12: '....kvkkkkk', 13: '....kvkwkwk', 14: '....kvvkwkw' },
      sour: { 7: 'kvvkkvvvvvv', 8: 'kVvvvvkkkkv', 12: '....kvvvvvv', 13: '....kvvvkkk', 14: '....kvvkvvv', 15: '.....kvvvvv' },
    }),
  },
  // A --teal hood with a --jade edge, --coin-bronze pack, a --white moustache, jars of --red and --blue paint.
  peddler: {
    palette: { k: OUTLINE, g: '#0e8a6a', l: '#88e6b0', d: '#1f6b2e', s: '#d2a679', t: '#b07a45', m: '#f4f0e6', b: '#8c6d46', c: '#c9d3e3', R: '#ef4b4b', B: '#3f86ff', y: '#f2c94c', w: '#ffffff', p: '#14121a' },
    frames: figureFrames(PEDDLER, {
      blink: { 6: '...kggkssss', 7: '...kggkkkss' },
      glad: { 6: '...kggkskks', 7: '...kggkkssk', 11: 'kcckggkmkkk', 12: 'kRRkgggkkRR' },
      sour: { 6: '...kggkkkss', 11: 'kcckggkmskk', 12: 'kRRkgggkkss' },
    }),
  },
  // --coin gold with a --paint-gold-shine ridge and a --paint-gold shade; a --chroma-magenta, --orange, --violet tail.
  star: {
    palette: { k: OUTLINE, y: '#f2c94c', Y: '#fff1a8', o: '#ff9229', f: '#ff7eb6', m: '#ff6ad5', v: '#d96bff', r: '#b5173f', w: '#ffffff', p: '#14121a' },
    frames: patchedFrames(STAR_FRAMES, STAR_TAIL),
  },
  // Built like a hero, since he becomes one (issue 20).
  spillmaster: { palette: SPILLMASTER_SPRITE.palette, frames: { idle, blink, glad, sour } },
};
