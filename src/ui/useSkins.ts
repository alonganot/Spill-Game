import type { CharacterId } from '../data/characters';
import type { SkinVfx } from '../data/cosmetics';
import type { PetId } from '../data/pets';
import { heroSkinSprite, petSkinSprite, skinVfx, type HeroFrame, type PetFrame, type SpriteSheet } from '../data/sprites';
import { equippedSkin, type MetaSave } from './metaSave';
import { useMeta } from './useMeta';

/** A sheet in its worn skin, with that skin's effect. */
export interface SkinnedSheet<Frame extends string> {
  sprite: SpriteSheet<Frame>;
  vfx: SkinVfx;
}

/**
 * A character as it looks in a run: its equipped skin (RULES.md §4, Chroma & Cosmetics), or the default
 * look. The Journal and the tutorial don't use this: they keep the default look.
 */
export function useHeroSkin(id: CharacterId): SkinnedSheet<HeroFrame> {
  return heroSkin(useMeta(), id);
}

/** `useHeroSkin` for a given meta save. */
export function heroSkin(meta: Pick<MetaSave, 'equippedSkins'>, id: CharacterId): SkinnedSheet<HeroFrame> {
  const skin = equippedSkin(meta, id);
  return { sprite: heroSkinSprite(id, skin), vfx: skinVfx(id, skin) };
}

/** A pet as it looks in a run, in its equipped skin; Hum's belly takes `favorite` (a hex) when given. */
export function usePetSkin(id: PetId, favorite?: string | null): SkinnedSheet<PetFrame> {
  return petSkin(useMeta(), id, favorite);
}

/** `usePetSkin` for a given meta save. */
export function petSkin(meta: Pick<MetaSave, 'equippedSkins'>, id: PetId, favorite?: string | null): SkinnedSheet<PetFrame> {
  const skin = equippedSkin(meta, id);
  return { sprite: petSkinSprite(id, skin, favorite), vfx: skinVfx(id, skin) };
}
