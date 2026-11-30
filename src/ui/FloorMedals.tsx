import { FLOOR_ORDER, type FloorId } from '../data/floors';
import { MEDAL_PALETTES, MEDAL_SOCKET_PALETTE, MEDAL_SPRITE, type MedalFrame, type SpriteSheet } from '../data/sprites';
import { medalSummary } from './format';
import { PixelSprite } from './PixelSprite';
import { Tip } from './Tooltip';

const NUMERALS: Readonly<Record<FloorId, string>> = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V' };
const MEDAL_NAMES: Readonly<Record<FloorId, string>> = { 1: 'Bronze', 2: 'Silver', 3: 'Gold', 4: 'Cosmic Emerald', 5: 'Prismatic' };

/** Each Floor's medal recolored once, plus the shared empty socket. */
const MEDALS: Readonly<Record<FloorId, SpriteSheet<MedalFrame>>> = {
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
  const won = FLOOR_ORDER.filter((f) => clearedFloors.includes(f));
  return (
    <div className="floor-medals-row">
      <span className="sr-only">{medalSummary(clearedFloors, characterName)}</span>
      <ul className="floor-medals" aria-hidden="true">
        {FLOOR_ORDER.map((floor) => {
          const cleared = won.includes(floor);
          const text = cleared ? `Cleared Floor ${floor} with ${characterName}` : `Floor ${floor} not yet cleared with ${characterName}`;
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
export function MedalAward({ floor, characterName, isNew }: MedalAwardProps) {
  return (
    <div className={`medal-award floor-medal tier-${floor} cleared${isNew ? ' new' : ''}`} role="status">
      <span className="medal-award-sprite" aria-hidden="true">
        <PixelSprite sprite={MEDALS[floor]} frame="medal" size={50} label="" className="floor-medal-sprite" />
      </span>
      <div className="medal-award-text">
        <p className="medal-award-title">
          {MEDAL_NAMES[floor]} medal {isNew ? 'earned!' : 'already earned'}
          {isNew && <span className="medal-award-new">New</span>}
        </p>
        <p className="muted small">
          Floor {floor} cleared with {characterName}
        </p>
      </div>
    </div>
  );
}
