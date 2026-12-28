import type { CharacterId } from '../../characters';
import { hasSkins, SKINS, isSkinId, type SkinDef, type SkinId } from '../../cosmetics';
import type { PetId } from '../../pets';
import { HERO_SPRITES } from '../heroes';
import { petSprite, type PetFrame } from '../pets';
import type { HeroFrame, SpriteSheet } from '../types';
import { HERO_SKIN_SPRITES } from './heroes';
import { PET_SKIN_SPRITES } from './pets';

export { HERO_SKIN_SPRITES } from './heroes';
export { HUM_SKIN_SPRITES, PET_SKIN_SPRITES, SCRAPE_SKIN_SPRITES } from './pets';

/** The skin, if it is a real skin worn by this owner; anything else is the default look. */
function skinOf(owner: string, skin: SkinId | null | undefined): SkinDef | null {
  if (!isSkinId(skin)) return null;
  const def = SKINS[skin];
  return def.owner === owner ? def : null;
}

/** A character's sheet in a skin (RULES.md §4, Chroma & Cosmetics); no skin, or another's, is the default look. */
export function heroSkinSprite(id: CharacterId, skin: SkinId | null | undefined): SpriteSheet<HeroFrame> {
  const def = skinOf(id, skin);
  return def && hasSkins(id) ? HERO_SKIN_SPRITES[id][def.tier] : HERO_SPRITES[id];
}

/** A pet's sheet in a skin, falling back to the default look; Hum's belly (`F`) takes its favorite color either way. */
export function petSkinSprite(id: PetId, skin: SkinId | null | undefined, favorite?: string | null): SpriteSheet<PetFrame> {
  const def = skinOf(id, skin);
  if (!def) return petSprite(id, favorite);
  const sheet = PET_SKIN_SPRITES[id][def.tier];
  if (id !== 'hum' || !favorite) return sheet;
  return { ...sheet, palette: { ...sheet.palette, F: favorite } };
}

/** The light effect a worn skin adds (null for a Recolor or the default look). */
export function skinVfx(owner: string, skin: SkinId | null | undefined): SkinDef['vfx'] {
  return skinOf(owner, skin)?.vfx ?? null;
}
