import type { CSSProperties, ReactNode } from 'react';
import type { SkinVfx, SkinVfxSpec, VfxKind } from '../data/cosmetics';
import { SKIN_FX_SPRITES } from '../data/sprites';
import { spritePixel } from './overlayLayers';
import { Particle } from './StatusOverlay';
import { PixelSprite } from './PixelSprite';
import { HeroAura, isMythic } from './Mythic';
import { useHeroSkin, usePetSkin } from './useSkins';
import type { CharacterId } from '../data/characters';
import type { PetId } from '../data/pets';

type Spot = readonly [number, number];

/**
 * Where a skin's particles start, as % of the sprite box (their centers): out along the sides, clear of the
 * body, the head-top marks (Silence, Slow, Confuse), and the feet (Burn), so they never hide the skin or read as
 * a status. Rising effects start low, falling ones high; a laser crosses the box at chest and knee height.
 * The first spots are the Empowered ones; a Full Transformation draws them all.
 */
const RISE: readonly Spot[] = [[10, 62], [90, 48], [16, 34], [86, 76], [92, 22]];
const FALL: readonly Spot[] = [[10, 22], [90, 30], [14, 50], [88, 12], [8, 40]];
const SIDES: readonly Spot[] = [[10, 36], [90, 56], [14, 74], [88, 22], [8, 54]];
const LASER: readonly Spot[] = [[50, 40], [50, 70], [50, 54]];

const SPOTS: Readonly<Record<VfxKind, readonly Spot[]>> = {
  sparkle: SIDES,
  stars: SIDES,
  embers: RISE,
  frost: FALL,
  thunder: SIDES,
  hearts: RISE,
  lasers: LASER,
  shadow: RISE,
  toxic: RISE,
  bubbles: RISE,
  coins: SIDES,
  feathers: FALL,
  blood: FALL,
};

/** How many particles: an Empowered skin draws a few, a Full Transformation more; small sprites fewer. */
export function vfxCount(vfx: SkinVfxSpec, px: number): number {
  const spots = SPOTS[vfx.kind].length;
  if (px <= 3) return 2;
  return Math.min(spots, vfx.strong ? 5 : 3);
}

/**
 * A worn skin's light effect (DESIGN.md §8–9): small pixel particles of its kind (sparkles, stars, embers,
 * frost, thunder, hearts, lasers, shadow, toxic, bubbles, coins, feathers, blood) moving around the sprite,
 * never over it; a Full Transformation draws more of them. Built on the status overlays' particles and loops;
 * decorative only, and still under reduced motion. Sits inside a positioned box the sprite's size.
 */
export function SkinFx({ vfx, size }: { vfx: SkinVfx; size: number }) {
  if (!vfx) return null;
  const px = spritePixel(size);
  const spots = SPOTS[vfx.kind].slice(0, vfxCount(vfx, px));
  return (
    <div
      className={`skin-fx skin-fx-${vfx.kind}${vfx.strong ? ' skin-fx-strong' : ''}`}
      style={{ '--fpx': `${px}px` } as CSSProperties}
      aria-hidden="true"
    >
      {spots.map(([x, y], i) => (
        <Particle key={i} particle={SKIN_FX_SPRITES[vfx.kind]} px={px} x={x} y={y} i={i} />
      ))}
    </div>
  );
}

/** A sprite with its skin's effect around it (outside the fight, whose stages draw their own). */
function Skinned({ vfx, size, className, children }: { vfx: SkinVfx; size: number; className?: string; children: ReactNode }) {
  return (
    <span className={`skinned${className ? ` ${className}` : ''}`}>
      {children}
      <SkinFx vfx={vfx} size={size} />
    </span>
  );
}

interface SkinnedSpriteProps {
  size: number;
  label?: string;
  /** On the sprite, or on its wrapper when the skin has an effect. */
  className?: string;
}

/** A character's idle sprite as it looks in a run: in its equipped skin, with that skin's effect. */
export function SkinnedHero({ id, size, label = '', className, aura = false }: SkinnedSpriteProps & { id: CharacterId; aura?: boolean }) {
  const { sprite, vfx } = useHeroSkin(id);
  if (aura && isMythic(id))
    return (
      <span className={`mythic-hero mythic-flow${className ? ` ${className}` : ''}`}>
        <HeroAura sprite={sprite} frame="idle" size={size} />
        <PixelSprite sprite={sprite} frame="idle" size={size} label={label} />
        <SkinFx vfx={vfx} size={size} />
      </span>
    );
  if (!vfx) return <PixelSprite sprite={sprite} frame="idle" size={size} label={label} className={className} />;
  return (
    <Skinned vfx={vfx} size={size} className={className}>
      <PixelSprite sprite={sprite} frame="idle" size={size} label={label} />
    </Skinned>
  );
}

/** A pet's idle sprite in its equipped skin, with that skin's effect; Hum's belly takes `favorite` (a hex). */
export function SkinnedPet({ id, size, label = '', className, favorite }: SkinnedSpriteProps & { id: PetId; favorite?: string | null }) {
  const { sprite, vfx } = usePetSkin(id, favorite);
  if (!vfx) return <PixelSprite sprite={sprite} frame="idle" size={size} label={label} className={className} />;
  return (
    <Skinned vfx={vfx} size={size} className={className}>
      <PixelSprite sprite={sprite} frame="idle" size={size} label={label} />
    </Skinned>
  );
}
