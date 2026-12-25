import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { OVERLAY_SPRITES, type OverlayFrame, type OverlayParticle, type SpriteSheet } from '../data/sprites';
import type { StageFx, Who } from './fx';
import { PixelSprite } from './PixelSprite';
import { spritePixel, overlayLayers, particleCount, type OverlayKind } from './overlayLayers';
import type { Vitals } from './timeline';

/** Each layer's particle and where its particles sit, as % of the sprite box (their centers). */
const LAYOUT: Record<OverlayKind, { particle: OverlayParticle; spots: readonly (readonly [number, number])[] }> = {
  // The shield sits low on the side facing the foe; `layout()` flips it for the hero, who faces right.
  block: { particle: 'shield', spots: [[14, 76]] },
  chill: { particle: 'frost', spots: [[12, 34], [88, 60], [24, 80]] },
  burn: { particle: 'flame', spots: [[36, 86], [64, 86], [50, 90]] },
  poison: { particle: 'droplet', spots: [[28, 60], [16, 44], [36, 48]] },
  curse: { particle: 'wisp', spots: [[76, 66], [84, 48], [66, 54]] },
  silence: { particle: 'rune', spots: [[50, 8]] },
  immune: { particle: 'ward', spots: [[50, 8]] },
  bounty: { particle: 'coin', spots: [[90, 12]] },
  // Milestone 18. Slow's hourglass sits beside Silence's rune; Confuse's stars circle the head.
  slow: { particle: 'hourglass', spots: [[30, 8]] },
  scare: { particle: 'sweat', spots: [[22, 22], [32, 14]] },
  confuse: { particle: 'star', spots: [[38, 4], [62, 10]] },
  scapegoat: { particle: 'target', spots: [[50, 56]] },
  // Spikes and Amped's sparks are on the side facing the foe (an enemy's left; flipped for the hero).
  spikes: { particle: 'spikeLeft', spots: [[8, 42], [6, 58], [10, 72], [12, 28]] },
  amped: { particle: 'spark', spots: [[18, 36], [12, 54], [24, 70]] },
  // Dragged (Milestone 18.3, only ever on the hero): a weight low on the back side, clear of Burn at the feet.
  drag: { particle: 'weight', spots: [[86, 78]] },
  // Milestone 27. Ignite's coals lie along the floor, under Burn's flames; Armor (the hero's) is on the chest.
  bleed: { particle: 'slash', spots: [[42, 62], [60, 58], [52, 74]] },
  ignite: { particle: 'coals', spots: [[50, 97]] },
  armor: { particle: 'plate', spots: [[50, 64]] },
};

/**
 * Layers placed by which way the fighter faces: the foe-facing ones (and Drag's, on the back side) are
 * flipped for the hero, who faces right.
 */
const FACING: ReadonlySet<OverlayKind> = new Set(['block', 'spikes', 'amped', 'drag']);

/** A layer's particle and spots for this fighter: the hero's foe-facing layers sit on its right, and Ignite heats the flames. */
function layout(kind: OverlayKind, who: Who, vitals: Vitals): (typeof LAYOUT)[OverlayKind] {
  const base = LAYOUT[kind];
  if (kind === 'burn' && (vitals.ignite ?? 0) > 0) return { ...base, particle: 'hotFlame' };
  if (!FACING.has(kind) || who !== 'player') return base;
  return {
    particle: base.particle === 'spikeLeft' ? 'spike' : base.particle,
    spots: base.spots.map(([x, y]) => [100 - x, y] as const),
  };
}

const HEAL_SPOTS: readonly (readonly [number, number])[] = [[30, 70], [50, 60], [70, 72], [40, 42], [62, 38], [50, 80]];

/** One particle: both frames stacked, swapped by CSS (also SkinFx's). */
export function Particle({ particle, px, x, y, i }: { particle: OverlayParticle | SpriteSheet<OverlayFrame>; px: number; x: number; y: number; i: number }) {
  const sheet = typeof particle === 'string' ? OVERLAY_SPRITES[particle] : particle;
  const rows = sheet.frames.a;
  const side = Math.max(rows.length, rows[0]?.length ?? 0) * px;
  return (
    <span className="ov-p" style={{ '--x': `${x}%`, '--y': `${y}%`, '--i': i } as CSSProperties}>
      <PixelSprite sprite={sheet} frame="a" size={side} label="" className="ov-a" />
      <PixelSprite sprite={sheet} frame="b" size={side} label="" className="ov-b" />
    </span>
  );
}

/** The flare animations (fx.css); restarted in place so a layer's particle loops never remount. */
const FLARES = new Set(['ov-pulse', 'ov-out']);

/**
 * One status layer. Its key stays the status, so its particles keep looping across beats;
 * a flare on a new beat restarts only the layer's own flare animation.
 */
function Layer({ kind, pulse, out, beatKey, children }: { kind: OverlayKind; pulse: boolean; out: boolean; beatKey: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!pulse) return;
    // getAnimations() is missing in some test DOMs; the flare is decoration, so skip it there.
    for (const anim of ref.current?.getAnimations?.() ?? []) {
      if ('animationName' in anim && FLARES.has((anim as CSSAnimation).animationName)) {
        anim.currentTime = 0;
        anim.play();
      }
    }
  }, [pulse, beatKey]);
  return (
    <div ref={ref} className={`ov ov-${kind}${pulse ? ' ov-pulse' : ''}${out ? ' ov-out' : ''}`}>
      {children}
    </div>
  );
}

interface StatusOverlayProps {
  vitals: Vitals;
  fx: StageFx | null;
  who: Who;
  /** Changes every beat, so a flare replays. */
  beatKey: string;
  /** The fighter sprite's size prop; particles use its pixel scale (`--fpx`, set by the stage). */
  size: number;
  /** Overlays this beat touches beyond `fx` (`touchedOverlays`). */
  touched?: readonly OverlayKind[];
  defeated: boolean;
}

/** Pixel-art status overlays on a fighter's sprite, plus the heal burst (DESIGN.md §5.1). Decorative only. */
export function StatusOverlay({ vitals, fx, who, beatKey, size, touched, defeated }: StatusOverlayProps) {
  const px = spritePixel(size);
  const layers = overlayLayers(vitals, fx, who, { touched, defeated });
  const heal = fx === 'heal' && !defeated;
  if (layers.length === 0 && !heal) return null;
  return (
    <div className="status-overlay" aria-hidden="true">
      {layers.map(({ kind, pulse, out }) => {
        const { particle, spots } = layout(kind, who, vitals);
        const count = particleCount(kind, vitals, px);
        return (
          <Layer key={kind} kind={kind} pulse={pulse} out={out} beatKey={beatKey}>
            {spots.slice(0, count).map(([x, y], i) => (
              <Particle key={i} particle={particle} px={px} x={x} y={y} i={i} />
            ))}
          </Layer>
        );
      })}
      {heal && (
        <div key={`heal-${beatKey}`} className="ov ov-heal">
          {HEAL_SPOTS.slice(0, px > 3 ? 6 : 4).map(([x, y], i) => (
            <Particle key={i} particle="sparkle" px={px} x={x} y={y} i={i} />
          ))}
        </div>
      )}
    </div>
  );
}
