import { MEDAL_FLOORS, medalFloorOf, type FloorId, type MedalFloor } from '../data/floors';
import { MEDAL_PALETTES, MEDAL_SOCKET_PALETTE, MEDAL_SPRITE, type MedalFrame, type SpriteSheet } from '../data/sprites';
import { t, tId } from '../i18n';
import { medalSummary } from './format';
import { PixelSprite } from './PixelSprite';
import { Tip } from './Tooltip';

const NUMERALS: Readonly<Record<MedalFloor, string>> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V' };

/** Each Floor's medal recolored once, plus the shared empty socket. */
const MEDALS: Readonly<Record<MedalFloor, SpriteSheet<MedalFrame>>> = {
  1: { ...MEDAL_SPRITE, palette: MEDAL_PALETTES[1] },
  2: { ...MEDAL_SPRITE, palette: MEDAL_PALETTES[2] },
  3: { ...MEDAL_SPRITE, palette: MEDAL_PALETTES[3] },
  4: { ...MEDAL_SPRITE, palette: MEDAL_PALETTES[4] },
  5: { ...MEDAL_SPRITE, palette: MEDAL_PALETTES[5] },
};
const SOCKET: SpriteSheet<MedalFrame> = { ...MEDAL_SPRITE, palette: MEDAL_SOCKET_PALETTE };

interface CharacterFloorMedalsProps {
  /** The Floors won with this character. */
  clearedFloors: readonly FloorId[];
  characterName: string;
  /** The medal's height in CSS px (10 sprite pixels, so a multiple of 10). */
  size?: number;
}

/**
 * A character's five Floor medals (RULES.md §4, Progression): a tier medal for
 * each Floor won with it (I Bronze to V Prismatic), an empty socket for the rest.
 * Each one explains itself on hover or tap. Screen readers get one summary
 * sentence instead of five tooltips, since the carousel and Vault rows are live
 * regions that would read every medal on each ◀ ▶.
 */
export function CharacterFloorMedals({ clearedFloors, characterName, size = 20 }: CharacterFloorMedalsProps) {
  const won = MEDAL_FLOORS.filter((f) => clearedFloors.includes(f));
  return (
    <div className="floor-medals-row">
      <span className="sr-only">{medalSummary(clearedFloors, characterName)}</span>
      <ul className="floor-medals" aria-hidden="true">
        {MEDAL_FLOORS.map((floor) => {
          const cleared = won.includes(floor);
          const text = t(cleared ? 'medal.tipCleared' : 'medal.tipNotCleared', { floor, name: characterName });
          return (
            <li key={floor} className={`floor-medal tier-${floor}${cleared ? ' cleared' : ''}`}>
              <Tip text={text}>
                <span className="floor-medal-body" aria-hidden="true">
                  <PixelSprite
                    sprite={cleared ? MEDALS[floor] : SOCKET}
                    frame={cleared ? 'medal' : 'socket'}
                    size={size}
                    label=""
                    className="floor-medal-sprite"
                  />
                  <span className="floor-medal-num">
                    {NUMERALS[floor]}
                  </span>
                </span>
              </Tip>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export interface MedalAwardProps {
  floor: FloorId;
  characterName: string;
  /** The character didn't have this medal yet. */
  isNew: boolean;
}

/**
 * The medal a won Floor earns, on the final fight's Victory popup (RULES.md §4,
 * Progression): the tier medal big, its name, and whether it's new for the character.
 */
export function MedalAward({ floor: wonFloor, characterName, isNew }: MedalAwardProps) {
  // Floors 6-10 show their slot's medal until the Flame-forged look lands (Milestone 18.1 Stage 2).
  const floor = medalFloorOf(wonFloor);
  return (
    <div className={`medal-award floor-medal tier-${floor} cleared${isNew ? ' new' : ''}`} role="status">
      <span className="medal-award-sprite" aria-hidden="true">
        <PixelSprite sprite={MEDALS[floor]} frame="medal" size={50} label="" className="floor-medal-sprite" />
      </span>
      <div className="medal-award-text">
        <p className="medal-award-title">
          {t(isNew ? 'medal.earned' : 'medal.alreadyEarned', { medal: tId(`medal.${floor}`) })}
          {isNew && <span className="medal-award-new">{t('medal.new')}</span>}
        </p>
        <p className="muted small">{t('medal.clearedWith', { floor: wonFloor, name: characterName })}</p>
      </div>
    </div>
  );
}
