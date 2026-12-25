import { ACHIEVEMENT_ICONS, type IconArt } from '../data/achievements';
import {
  BRUSH_SPRITE,
  CAULDRON_SPRITE,
  COIN_ICON,
  enemySprite,
  flameForged,
  FORBID_SPRITE,
  HERO_SPRITES,
  MAP_NODE_SPRITE,
  MEDAL_PALETTES,
  MEDAL_SPRITE,
  OVERLAY_SPRITES,
  petSprite,
  type FlameFrame,
  type MedalFrame,
  type SpriteSheet,
} from '../data/sprites';
import type { AchievementId } from '../engine';
import { PaintDrop } from './PaintDrop';
import { PixelDie } from './PixelDie';
import { PixelSprite } from './PixelSprite';

const MEDALS: Readonly<Record<1 | 2 | 3 | 4 | 5, SpriteSheet<MedalFrame>>> = {
  1: { ...MEDAL_SPRITE, palette: MEDAL_PALETTES[1] },
  2: { ...MEDAL_SPRITE, palette: MEDAL_PALETTES[2] },
  3: { ...MEDAL_SPRITE, palette: MEDAL_PALETTES[3] },
  4: { ...MEDAL_SPRITE, palette: MEDAL_PALETTES[4] },
  5: { ...MEDAL_SPRITE, palette: MEDAL_PALETTES[5] },
};

/** Each medal in its full flame aura, for the Flame-forged achievement. */
const FORGED_MEDALS: Readonly<Record<1 | 2 | 3 | 4 | 5, SpriteSheet<FlameFrame>>> = {
  1: flameForged(MEDALS[1], 'aura'),
  2: flameForged(MEDALS[2], 'aura'),
  3: flameForged(MEDALS[3], 'aura'),
  4: flameForged(MEDALS[4], 'aura'),
  5: flameForged(MEDALS[5], 'aura'),
};

/** One piece of art at `size` CSS px, from the game's own sprites (DESIGN.md §8, Achievement icons). */
function Art({ art, size }: { art: IconArt; size: number }) {
  switch (art.kind) {
    case 'drop':
      return <PaintDrop color={art.color} size={size} />;
    case 'die':
      return <PixelDie color={art.color} size={size} />;
    case 'particle':
      return <PixelSprite sprite={OVERLAY_SPRITES[art.particle]} frame="a" size={size} label="" />;
    case 'medal':
      return <PixelSprite sprite={MEDALS[art.tier]} frame="medal" size={size} label="" />;
    case 'forgedMedal':
      return <PixelSprite sprite={FORGED_MEDALS[art.tier]} frame="a" size={size} label="" />;
    case 'pet':
      return <PixelSprite sprite={petSprite(art.pet)} frame="idle" size={size} label="" />;
    case 'brush':
      return <PixelSprite sprite={BRUSH_SPRITE} frame={art.brush} size={size} label="" />;
    case 'hero':
      return <PixelSprite sprite={HERO_SPRITES[art.character]} frame={art.frame ?? 'idle'} size={size} label="" />;
    case 'enemy': {
      const sprite = enemySprite(art.enemy);
      return sprite ? <PixelSprite sprite={sprite} frame="idle" size={size} label="" /> : null;
    }
    case 'coin':
      return <PixelSprite sprite={COIN_ICON} frame="coin" size={size} label="" />;
    case 'cauldron':
      return <PixelSprite sprite={CAULDRON_SPRITE} frame="pot" size={size} label="" />;
    case 'event':
      return <PixelSprite sprite={MAP_NODE_SPRITE} frame="event" size={size} label="" />;
    case 'forbid':
      return <PixelSprite sprite={FORBID_SPRITE} frame="forbid" size={size} label="" />;
  }
}

interface AchievementIconProps {
  id: AchievementId;
  unlocked: boolean;
  /** The tile's side in CSS px. */
  size?: number;
}

/**
 * An achievement's icon: its art on a recessed tile, with a smaller piece in the corner.
 * A locked one is greyed. Decorative: its card or toast names the achievement.
 */
export function AchievementIcon({ id, unlocked, size = 64 }: AchievementIconProps) {
  const { art, corner } = ACHIEVEMENT_ICONS[id];
  return (
    <span
      className={unlocked ? 'ach-icon' : 'ach-icon locked'}
      style={{ width: size, height: size }}
      aria-hidden="true"
      data-achievement={id}
    >
      <span className="ach-icon-art">
        <Art art={art} size={Math.round(size * 0.7)} />
      </span>
      {corner && (
        <span className="ach-icon-corner">
          <Art art={corner} size={Math.round(size * 0.36)} />
        </span>
      )}
    </span>
  );
}
