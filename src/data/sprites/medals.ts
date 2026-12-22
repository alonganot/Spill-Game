import { TRANSPARENT, type SpriteSheet } from './types';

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
export const FLAME_PALETTE = { R: '#ef4b4b', O: '#ff9229', Y: '#ffe94d' };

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

