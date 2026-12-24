import type { BattleEvent } from '../engine';
import type { StageFx, Who } from './fx';
import type { Vitals } from './timeline';

/** The fighters' grids are 22 pixels across (DESIGN.md §8). */
export const FIGHTER_GRID = 22;

/** A fighter sprite's pixel size in CSS px, for anything drawn in its pixels (overlay particles, the Block shell). */
export function spritePixel(size: number): number {
  return Math.max(1, Math.floor(size / FIGHTER_GRID));
}

/** A status drawn on a fighter's sprite (DESIGN.md §5.1). */
export type OverlayKind =
  | 'block'
  | 'spikes'
  | 'chill'
  | 'burn'
  | 'poison'
  | 'curse'
  | 'scapegoat'
  | 'amped'
  | 'scare'
  | 'silence'
  | 'immune'
  | 'slow'
  | 'confuse'
  | 'bounty'
  | 'drag';

/** Draw order, back to front: the frame first, the head-top marks last. */
export const OVERLAY_ORDER: readonly OverlayKind[] = [
  'block',
  'spikes',
  'chill',
  'drag',
  'burn',
  'poison',
  'curse',
  'scapegoat',
  'amped',
  'scare',
  'silence',
  'immune',
  'slow',
  'confuse',
  'bounty',
];

/** One overlay layer on this beat. */
export interface OverlayLayer {
  kind: OverlayKind;
  /** This beat applied or ticked it: the layer flares. */
  pulse: boolean;
  /** This beat removed it: the layer flares once and fades out. */
  out: boolean;
}

/** The statuses a fighter carries right now, in draw order. */
export function overlaysFor(v: Vitals): OverlayKind[] {
  const on: Record<OverlayKind, boolean> = {
    block: v.block > 0,
    chill: !!v.chilled,
    burn: v.statuses.burn > 0,
    poison: v.statuses.poison > 0,
    curse: !!v.cursed,
    silence: !!v.silenced,
    immune: !!v.silenceImmune && !v.silenced,
    bounty: (v.bounty ?? 0) > 0,
    slow: !!v.slowed,
    scare: (v.scared ?? 0) > 0,
    confuse: !!v.confused,
    scapegoat: !!v.scapegoat,
    amped: !!v.amped,
    // An enemy's Thorns are drawn like your Spikes; your Dragged is a weight on a chain (Milestone 18.3).
    spikes: !!v.spikes || !!v.thorns,
    drag: (v.dragged ?? 0) > 0,
  };
  return OVERLAY_ORDER.filter((kind) => on[kind]);
}

/** The overlay this beat's sprite reaction flares, if any. */
export function overlayPulse(fx: StageFx | null, who: Who): OverlayKind | null {
  switch (fx) {
    case 'guard':
      return 'block';
    case 'poison':
    case 'burn':
    case 'chill':
    case 'bounty':
      return fx;
    case 'curse':
    case 'silence':
    case 'slow':
    case 'scare':
    case 'confuse':
    case 'scapegoat':
    case 'amped':
    case 'spikes':
      return fx;
    case 'thorns':
      return 'spikes';
    case 'dragged':
      return 'drag';
    case 'gold':
      // Gold rising off an enemy is its Bounty paying out; off the player it's a Gold spell.
      return who === 'player' ? null : 'bounty';
    default:
      return null;
  }
}

/** The overlays a Cleanse beat strips off the player (all of a status, or some stacks). */
export function cleansedOverlays(event: BattleEvent | null): OverlayKind[] {
  if (event?.type !== 'cleansed') return [];
  const kinds: OverlayKind[] = [];
  if (event.poison > 0) kinds.push('poison');
  if (event.burn > 0) kinds.push('burn');
  return kinds;
}

interface LayerOptions {
  /** More overlays this beat touches, beyond the one its sprite reaction names (a Cleanse's). */
  touched?: readonly OverlayKind[];
  /** The fighter is down: only what the beat just removed still shows, fading out (a Bounty paying out). */
  defeated?: boolean;
}

/**
 * The layers to draw on this beat. A status the beat just removed (a Burn tick,
 * the last Poison stack, a paid Bounty, a spent Silence, a Cleanse) still gets
 * its layer, marked `out`, so it can flare and fade instead of vanishing as it fires.
 */
export function overlayLayers(v: Vitals, fx: StageFx | null, who: Who, options: LayerOptions = {}): OverlayLayer[] {
  const active = overlaysFor(v);
  const fromFx = overlayPulse(fx, who);
  const pulses = new Set<OverlayKind>([...(fromFx ? [fromFx] : []), ...(options.touched ?? [])]);
  const layers = OVERLAY_ORDER.filter((k) => active.includes(k) || pulses.has(k)).map((kind) => ({
    kind,
    pulse: pulses.has(kind),
    out: !active.includes(kind),
  }));
  return options.defeated ? layers.filter((l) => l.out) : layers;
}

/** Layers drawn as one mark (a shield, a rune, a coin, an hourglass, a target), or as a pair. */
const SINGLE: ReadonlySet<OverlayKind> = new Set(['block', 'silence', 'immune', 'bounty', 'slow', 'scapegoat', 'drag']);
const PAIRS: ReadonlySet<OverlayKind> = new Set(['scare', 'confuse']);

/** How many particles a layer draws: Burn grows with its stacks; small pixels draw fewer. */
export function particleCount(kind: OverlayKind, v: Vitals, px: number): number {
  const base = kind === 'burn' ? Math.min(3, Math.max(1, v.statuses.burn) + 1) : SINGLE.has(kind) ? 1 : PAIRS.has(kind) ? 2 : 3;
  return px > 3 ? base : Math.min(2, base);
}
