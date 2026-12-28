import { TRANSPARENT, type SpriteSheet } from './types';

// The Mythic look (Milestone 32, DESIGN.md §7): the Spillmaster's aura, made from his own outline, and his frame's corners.

/** How far the aura reaches past the sprite, in its pixels. */
export const AURA_PAD = 3;

/** The aura's sets of Rainbow pixels, which fade in and out in turn. */
export const AURA_PHASES = [0, 1, 2, 3] as const;

const PHASES = AURA_PHASES.length;
/** Where each column's pixels start, so a set looks scattered instead of striped. */
const COLUMN_START = [0, 2, 1, 3, 1, 0, 3, 2] as const;

type AuraLayer = 'rim' | 'halo' | (typeof AURA_PHASES)[number];

/**
 * One layer of a frame's aura, `AURA_PAD` wider than the sprite on every side. `rim`: the empty pixels touching the
 * sprite, in gold. `halo`: every pixel the aura reaches, in Rainbow's slanted bands (the page blurs it into a glow). A
 * phase: a few of those one or two past the rim. Nothing is drawn under
 * his feet, where names and plinths are.
 */
export function auraRows(rows: readonly string[], layer: AuraLayer): string[] {
  const height = rows.length + 2 * AURA_PAD;
  const width = (rows[0]?.length ?? 0) + 2 * AURA_PAD;
  const solid = (x: number, y: number) => (rows[y - AURA_PAD]?.[x - AURA_PAD] ?? TRANSPARENT) !== TRANSPARENT;
  const distance = (x: number, y: number) => {
    let best = AURA_PAD + 1;
    for (let dy = -AURA_PAD; dy <= AURA_PAD; dy++) {
      for (let dx = -AURA_PAD; dx <= AURA_PAD; dx++) {
        if (solid(x + dx, y + dy)) best = Math.min(best, Math.abs(dx) + Math.abs(dy));
      }
    }
    return best;
  };
  const pixel = (x: number, y: number) => {
    if (y >= rows.length + AURA_PAD) return TRANSPARENT;
    const d = distance(x, y);
    if (layer === 'rim') return d === 1 ? 'g' : TRANSPARENT;
    const step = (y + (layer === 'halo' ? 0 : layer) + COLUMN_START[x % COLUMN_START.length]!) % PHASES;
    const lit = layer === 'halo' ? d >= 1 && d <= AURA_PAD : (d === 2 || d === 3) && step === 0;
    return lit ? String((Math.floor((x + y) / 3) % 6) + 1) : TRANSPARENT;
  };
  return Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => pixel(x, y)).join(''));
}

const AURA_PALETTE: SpriteSheet['palette'] = {
  g: 'var(--paint-gold)',
  ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [String(n), `var(--rainbow-${n})`])),
};

/** A sheet's aura: for each of its frames, the glow, the gold rim, and the Rainbow phases. */
export interface AuraSheets<Frame extends string> {
  halo: SpriteSheet<Frame>;
  rim: SpriteSheet<Frame>;
  phases: readonly SpriteSheet<Frame>[];
}

const made = new WeakMap<object, AuraSheets<string>>();

/** `auraRows` for every frame of a sheet, made once. */
export function auraSheets<Frame extends string>(sprite: SpriteSheet<Frame>): AuraSheets<Frame> {
  let sheets = made.get(sprite);
  if (!sheets) {
    const sheet = (layer: AuraLayer): SpriteSheet<string> => ({
      palette: AURA_PALETTE,
      frames: Object.fromEntries(Object.entries<readonly string[]>(sprite.frames).map(([frame, rows]) => [frame, auraRows(rows, layer)])),
    });
    sheets = { halo: sheet('halo'), rim: sheet('rim'), phases: AURA_PHASES.map(sheet) };
    made.set(sprite, sheets);
  }
  return sheets as AuraSheets<Frame>;
}

/** A gold fitting with a paint gem, for a Mythic frame's top left corner; the others mirror it. */
export const MYTHIC_CORNER_SPRITE: SpriteSheet<'corner'> = {
  palette: { k: '#3a2606', g: 'var(--paint-gold)', G: 'var(--paint-gold-shine)', q: 'var(--rainbow-1)', w: '#ffffff' },
  frames: {
    corner: ['.kkkk....', 'kgGGgkkk.', 'kGwqGgGgk', 'kGqqGkkk.', 'kgGGgk...', '.kgkk....', '.kGk.....', '.kgk.....', '..k......'],
  },
};
