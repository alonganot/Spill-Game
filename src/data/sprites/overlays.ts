import type { SpriteSheet } from './types';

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
  | 'weight'
  | 'slash'
  | 'coals'
  | 'hotFlame'
  | 'plate';
export type OverlayFrame = 'a' | 'b';

/** Spikes point at the foe: right for the hero, mirrored (`spikeLeft`) for enemies. */
const SPIKE_SHEET: SpriteSheet<OverlayFrame> = {
  palette: { d: '#7d889c', s: '#c9d3e3', S: '#ffffff' },
  frames: {
    a: ['d...', 'dss.', 'dssS', 'dss.', 'd...'],
    b: ['d...', 'dsS.', 'dsss', 'dss.', 'd...'],
  },
};

const FLAME_FRAMES: SpriteSheet<OverlayFrame>['frames'] = {
  a: ['..y..', '..o..', '.oyo.', '.oyo.', 'roYor', 'royor', '.rrr.'],
  b: ['.....', '.o...', '.oy..', 'oyYo.', 'royor', 'royor', '.rrr.'],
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
    frames: FLAME_FRAMES,
  },
  // Burn on an Ignited enemy (Milestone 27): the same flames with an --ignite core.
  hotFlame: {
    palette: { r: '#ef4b4b', o: '#ff9229', y: '#ffc2a0', Y: '#fff6ee' },
    frames: FLAME_FRAMES,
  },
  // Ignite: a low bed of --ignite coals with a --burn rim, their white-hot spots shifting.
  coals: {
    palette: { r: '#b5442a', o: '#ff9229', i: '#ffc2a0', I: '#fff6ee' },
    frames: {
      a: ['..oo...oo....', '.oIio.oiio.o.', 'oiiioroiIioio', 'rrrrrrrrrrrrr'],
      b: ['..oo...oo....', '.oiio.oIio.o.', 'oiIioroiiioIo', 'rrrrrrrrrrrrr'],
    },
  },
  // Bleed: a --bleed slash with a dark edge, a drop falling from it.
  slash: {
    palette: { k: '#4a1026', r: '#ff5c8a', R: '#ffd0dc' },
    frames: {
      a: ['...rk', '..Rrk', '.Rrk.', 'Rrk..', 'rk...', '.r...', '.....', '.....'],
      b: ['...rk', '..rrk', '.rrk.', 'rrk..', 'rk...', '.....', '.....', '.r...'],
    },
  },
  // Armor: a small riveted --armor breastplate, a glint sliding down it.
  plate: {
    palette: { k: '#3a2416', a: '#c08a62', d: '#8a5a3a', A: '#f3d3b4' },
    frames: {
      a: ['kk...kk', 'kAakaak', 'kaAaadk', 'kaaaadk', 'kdaaadk', '.kaaak.', '..kkk..'],
      b: ['kk...kk', 'kAakaak', 'kaaaadk', 'kaaAadk', 'kdaaAdk', '.kaaak.', '..kkk..'],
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
