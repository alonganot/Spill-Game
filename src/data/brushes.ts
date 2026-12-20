import type { BrushId, BrushNumbers, RunBrushConfig } from '../engine/types';

export type { BrushId } from '../engine/types';

/**
 * Brushes (Milestone 22.4, RULES.md §4 Brushes): passive items a run keeps once it has them, each at most once.
 * They come from Elite and Boss Rewards, the Shop (`ECONOMY.shop.brushPrice`), and Mystery Events. Ids and numbers
 * only; their names and effects are `brush.<id>.*` in the catalogs. Tuned in 22.4 Stage 3 (Siphon 2 -> 1, Hake 8 -> 10,
 * Haggler's 20% -> 15%), held by the balance sim's Brushes check (none useless, none a must-pick).
 */
export const BRUSH_ORDER: readonly BrushId[] = [
  'palette_knife',
  'gesso_brush',
  'stippling_brush',
  'charcoal_brush',
  'siphon_brush',
  'golden_bristle',
  'turpentine_sponge',
  'wide_flat',
  'loaded_brush',
  'hake_brush',
  'hagglers_brush',
  'fresh_bristles',
];

/** Each Brush's numbers, read by the engine through the run config (`runBrushConfig`). */
export const BRUSH_NUMBERS: Readonly<BrushNumbers> = {
  palette_knife: { damage: 2 },
  gesso_brush: { block: 2 },
  stippling_brush: { poison: 1 },
  charcoal_brush: { burnDamage: 2 },
  siphon_brush: { healPerKill: 1 },
  golden_bristle: { goldPerWin: 3 },
  turpentine_sponge: { dropsPerTurn: 1 },
  wide_flat: { poolSizeChange: 2 },
  loaded_brush: { extraDice: 1 },
  hake_brush: { maxHp: 10 },
  hagglers_brush: { discount: 0.15 },
  fresh_bristles: {},
};

export function isBrushId(value: unknown): value is BrushId {
  return typeof value === 'string' && (BRUSH_ORDER as readonly string[]).includes(value);
}

/** The run config's Brushes: every Brush can be had, with its numbers. */
export function runBrushConfig(): RunBrushConfig {
  return { pool: BRUSH_ORDER, numbers: BRUSH_NUMBERS };
}
