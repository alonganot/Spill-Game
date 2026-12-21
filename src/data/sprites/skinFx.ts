import type { VfxKind } from '../cosmetics';
import type { SpriteSheet } from './types';
import type { OverlayFrame } from './overlays';

/**
 * A skin effect's particle (DESIGN.md §8): one small sheet per effect kind, two frames that CSS swaps, like the
 * status overlays'. Drawn small and around the sprite, never over it, so the skin stays the star.
 */
export const SKIN_FX_SPRITES: Readonly<Record<VfxKind, SpriteSheet<OverlayFrame>>> = {
  // A --coin glint with a pale gold core (the Amped spark's).
  sparkle: {
    palette: { y: '#f2c94c', W: '#fff8c4' },
    frames: {
      a: ['..y..', '..y..', 'yyWyy', '..y..', '..y..'],
      b: ['.....', '..y..', '.yWy.', '..y..', '.....'],
    },
  },
  // A pale --frame-light star with a --chroma-cyan heart.
  stars: {
    palette: { w: '#e6f4ff', c: '#6be6ff' },
    frames: {
      a: ['..w..', '.wcw.', 'wcccw', '.wcw.', 'w...w'],
      b: ['.....', '..w..', '.wcw.', '..w..', '.....'],
    },
  },
  // A small --orange ember with a --bounty core, flickering.
  embers: {
    palette: { r: '#ef4b4b', o: '#ff9229', y: '#ffd36b' },
    frames: {
      a: ['.o.', 'oyo', 'ror', '.r.'],
      b: ['...', '.o.', 'oyo', '.r.'],
    },
  },
  // A --frost snowflake, its arms catching the light.
  frost: {
    palette: { c: '#a6ecff', W: '#f4f0e6' },
    frames: {
      a: ['c...c', '.cWc.', '.WWW.', '.cWc.', 'c...c'],
      b: ['..c..', '.cWc.', 'cWWWc', '.cWc.', '..c..'],
    },
  },
  // A --yellow zigzag bolt with a pale core (the Amped spark's).
  thunder: {
    palette: { y: '#ffe94d', W: '#fff8c4' },
    frames: {
      a: ['..yy', '.yW.', 'yWy.', '.Wyy', '..W.', '.y..', 'y...'],
      b: ['...y', '..yW', '.yWy', 'yWy.', '..yy', '.y..', 'y...'],
    },
  },
  // A --pink heart with a --crimson shade and a --white shine.
  hearts: {
    palette: { p: '#ff7eb6', P: '#b5173f', W: '#f4f0e6' },
    frames: {
      a: ['.p.p.', 'pWppp', 'ppppP', '.ppP.', '..P..'],
      b: ['.....', '.p.p.', '.pWp.', '..P..', '.....'],
    },
  },
  // A short --red beam with a --white core, zipping across.
  lasers: {
    palette: { r: '#ef4b4b', W: '#f4f0e6' },
    frames: {
      a: ['.rrrrrr.', 'rWWWWWWr', '.rrrrrr.'],
      b: ['..rrrr..', '.rWWWWr.', '..rrrr..'],
    },
  },
  // A --black smoke puff with a --purple rim.
  shadow: {
    palette: { k: '#2b2238', p: '#a663f0' },
    frames: {
      a: ['.pp..', 'pkkp.', 'pkkkp', '.pkkp', '..pp.'],
      b: ['..pp.', '.pkkp', 'pkkkp', 'pkkp.', '.pp..'],
    },
  },
  // A --green toxic bubble with a --heal shine, then its pop.
  toxic: {
    palette: { g: '#45c95a', G: '#7dea9a' },
    frames: {
      a: ['.gg.', 'gG.g', 'g..g', '.gg.'],
      b: ['g..g', '....', '....', 'g..g'],
    },
  },
  // A --chroma-cyan soap bubble with a --white shine, then its pop.
  bubbles: {
    palette: { c: '#6be6ff', W: '#f4f0e6' },
    frames: {
      a: ['.cc.', 'cW.c', 'c..c', '.cc.'],
      b: ['.cc.', 'c.Wc', 'c..c', '.cc.'],
    },
  },
  // A --paint-gold coin on a --bronze rim (the Bounty coin's colors), turning edge-on.
  coins: {
    palette: { k: '#8c6d46', y: '#d9a520', Y: '#fff1a8' },
    frames: {
      a: ['.kk.', 'kYyk', 'kyyk', '.kk.'],
      b: ['.k..', '.Yk.', '.yk.', '.k..'],
    },
  },
  // A --white feather with a --frame-light quill, tilting as it falls.
  feathers: {
    palette: { w: '#f4f0e6', s: '#c9d3e3' },
    frames: {
      a: ['..w', '.ww', '.ws', 'wws', 'ws.', 's..'],
      b: ['.w.', '.ww', '.ws', '.ws', '.s.', '.s.'],
    },
  },
  // A --crimson drop with a --red shine.
  blood: {
    palette: { r: '#ef4b4b', d: '#b5173f' },
    frames: {
      a: ['.r.', 'rrd', 'rdd', '.d.'],
      b: ['...', '.r.', 'rdd', '.d.'],
    },
  },
};
