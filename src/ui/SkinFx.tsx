import type { CSSProperties, ReactNode } from 'react';
import type { SkinVfx } from '../data/cosmetics';
import { spritePixel } from './overlayLayers';
import { Particle } from './StatusOverlay';
import { PixelSprite } from './PixelSprite';
import { useHeroSkin, usePetSkin } from './useSkins';
import type { CharacterId } from '../data/characters';
import type { PetId } from '../data/pets';

/**
 * Where a skin's sparks sit, as % of the sprite box (their centers): along the sides and the shoulders,
 * clear of the head-top marks (Silence, Slow, Confuse) and the feet (Burn), so they never read as a status.
 */
const SPOTS: Readonly<Record<Exclude<SkinVfx, 'none'>, readonly (readonly [number, number])[]>> = {
  shimmer: [[16, 30], [84, 46], [22, 68]],
  aura: [[12, 56], [88, 40], [30, 24], [74, 72]],
};

/**
 * A worn skin's light effect (DESIGN.md §8–9): Empowered skins shimmer (a few gold-and-white sparks
 * twinkling on the silhouette), Full Transformations wear an aura (a soft Chroma glow behind the sprite and
 * sparks drifting up). Built from the status overlays' particles and loops; decorative only, and still under
 * reduced motion. Sits inside a positioned box the sprite's size.
 */
export function SkinFx({ vfx, size }: { vfx: SkinVfx; size: number }) {
  if (vfx === 'none') return null;
  const px = spritePixel(size);
  // Small sprites (2–3px pixels) draw fewer sparks, as the status overlays do.
  const spots = SPOTS[vfx].slice(0, px > 3 ? undefined : 2);
  return (
    <div className={`skin-fx skin-fx-${vfx}`} style={{ '--fpx': `${px}px` } as CSSProperties} aria-hidden="true">
      {spots.map(([x, y], i) => (
        <Particle key={i} particle="ward" px={px} x={x} y={y} i={i} />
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
export function SkinnedHero({ id, size, label = '', className }: SkinnedSpriteProps & { id: CharacterId }) {
  const { sprite, vfx } = useHeroSkin(id);
  if (vfx === 'none') return <PixelSprite sprite={sprite} frame="idle" size={size} label={label} className={className} />;
  return (
    <Skinned vfx={vfx} size={size} className={className}>
      <PixelSprite sprite={sprite} frame="idle" size={size} label={label} />
    </Skinned>
  );
}

/** A pet's idle sprite in its equipped skin, with that skin's effect; Hum's belly takes `favorite` (a hex). */
export function SkinnedPet({ id, size, label = '', className, favorite }: SkinnedSpriteProps & { id: PetId; favorite?: string | null }) {
  const { sprite, vfx } = usePetSkin(id, favorite);
  if (vfx === 'none') return <PixelSprite sprite={sprite} frame="idle" size={size} label={label} className={className} />;
  return (
    <Skinned vfx={vfx} size={size} className={className}>
      <PixelSprite sprite={sprite} frame="idle" size={size} label={label} />
    </Skinned>
  );
}
