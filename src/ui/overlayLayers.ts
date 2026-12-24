import type { BattleEvent } from '../engine';
import type { StageFx, Who } from './fx';
import type { Step, Vitals } from './timeline';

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
  | 'drag'
  // Milestone 27: Bleed and Ignite on enemies, Armor on you.
  | 'bleed'
  | 'ignite'
  | 'armor';

/** Draw order, back to front: the frame first, the head-top marks last. */
export const OVERLAY_ORDER: readonly OverlayKind[] = [
  'block',
  'spikes',
  'chill',
  'drag',
  'armor',
  // The coals lie under the flames.
  'ignite',
  'burn',
  'bleed',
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
    bleed: (v.bleed ?? 0) > 0,
    ignite: (v.ignite ?? 0) > 0,
    armor: (v.armor ?? 0) > 0,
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
    case 'bleed':
    case 'ignite':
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

/**
 * The overlays a beat touches on `who` beyond its sprite reaction: what a Cleanse strips, the Armor a hit went through,
 * the Bleed a spell's hit adds to (`spell`: the beat is part of a cast), and the Ignite behind each Burn tick after the first.
 */
export function touchedOverlays({ event, burnTick, enemies }: Pick<Step, 'event' | 'burnTick' | 'enemies'>, who: Who, spell: boolean): OverlayKind[] {
  if (who === 'player') return event?.type === 'damaged' && event.target === 'player' && event.armored ? ['armor'] : cleansedOverlays(event);
  if (who === 'pet' || event?.type !== 'damaged' || event.target !== 'enemy' || event.enemy !== who) return [];
  if (burnTick) return burnTick.index > 0 ? ['ignite'] : [];
  return spell && event.source === 'attack' && (enemies[who]?.bleed ?? 0) > 0 ? ['bleed'] : [];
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
const SINGLE: ReadonlySet<OverlayKind> = new Set(['block', 'silence', 'immune', 'bounty', 'slow', 'scapegoat', 'drag', 'ignite', 'armor']);
const PAIRS: ReadonlySet<OverlayKind> = new Set(['scare', 'confuse']);

/** How many particles a layer draws: Burn and Bleed grow with their stacks; small pixels draw fewer. */
export function particleCount(kind: OverlayKind, v: Vitals, px: number): number {
  return Math.min(px > 3 ? 3 : 2, fullCount(kind, v));
}

function fullCount(kind: OverlayKind, v: Vitals): number {
  if (kind === 'burn') return Math.max(1, v.statuses.burn) + 1;
  if (kind === 'bleed') return Math.max(1, v.bleed ?? 0);
  return SINGLE.has(kind) ? 1 : PAIRS.has(kind) ? 2 : 3;
}
