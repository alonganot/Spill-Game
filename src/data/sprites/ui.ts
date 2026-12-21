import { withRows } from './helpers';
import { FLAME_PALETTE } from './medals';
import { TRANSPARENT, type SpriteSheet } from './types';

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
