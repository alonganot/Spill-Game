import { FLOORS_PER_ARENA, isFlameForgeFloor, MEDAL_FLOORS, medalFloorOf, type FloorId, type MedalFloor } from '../data/floors';
import {
  flameForged,
  MEDAL_PALETTES,
  MEDAL_SOCKET_PALETTE,
  MEDAL_SPRITE,
  type FlameFrame,
  type MedalFrame,
  type SpriteSheet,
} from '../data/sprites';
import { t, tId } from '../i18n';
import { forgedSummary, medalSummary } from './format';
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

/** Each medal Flame-forged, once: in the 1-pixel rim (medal rows) and the full aura (Victory). */
const forgeAll = (size: 'rim' | 'aura') =>
  Object.fromEntries(MEDAL_FLOORS.map((f) => [f, flameForged(MEDALS[f], size)])) as Record<MedalFloor, SpriteSheet<FlameFrame>>;
const FORGED_RIM = forgeAll('rim');
const FORGED_AURA = forgeAll('aura');

/** The Arena 2 Floor that Flame-forges a medal slot (Floor N + 5). */
const forgeFloorOf = (slot: MedalFloor) => (slot + FLOORS_PER_ARENA) as FloorId;

/** A Flame-forged medal: its two aura frames stacked, flickering in turn (still under reduced motion). */
function ForgedMedal({ sprite, size, inset = 0 }: { sprite: SpriteSheet<FlameFrame>; size: number; inset?: number }) {
  // `inset` pulls the rim into the space around it, so the medal and its numeral don't move.
  return (
    <span className="forged-medal" style={inset ? { margin: `-${inset}px 0` } : undefined}>
      <PixelSprite sprite={sprite} frame="a" size={size} label="" className="floor-medal-sprite forged-frame-a" />
      <PixelSprite sprite={sprite} frame="b" size={size} label="" className="floor-medal-sprite forged-frame-b" />
    </span>
  );
}

/** What a medal slot's tooltip says: Flame-forged (with or without its Floor N win), cleared, or not yet. */
function medalTip(slot: MedalFloor, cleared: boolean, forged: boolean, name: string): string {
  const forge = forgeFloorOf(slot);
  if (forged) return t(cleared ? 'medal.tipForged' : 'medal.tipForgedOnly', { floor: slot, forge, name });
  return t(cleared ? 'medal.tipCleared' : 'medal.tipNotCleared', { floor: slot, name });
}

interface CharacterFloorMedalsProps {
  /** The Floors won with this character (Floors 6–10 Flame-forge the slot five below). */
  clearedFloors: readonly FloorId[];
  characterName: string;
  /** The medal's height in CSS px (10 sprite pixels, so a multiple of 10). */
  size?: number;
}

/**
 * A character's five Floor medals (RULES.md §4, Progression): a tier medal for
 * each Floor won with it (I Bronze to V Prismatic), an empty socket for the rest.
 * A slot whose Floor N + 5 is won too (even without Floor N) shows Flame-forged,
 * in a flame rim. Each one explains itself on hover or tap. Screen readers get one summary
 * sentence instead of five tooltips, since the carousel and Vault rows are live
 * regions that would read every medal on each ◀ ▶.
 */
export function CharacterFloorMedals({ clearedFloors, characterName, size = 20 }: CharacterFloorMedalsProps) {
  const won = MEDAL_FLOORS.filter((f) => clearedFloors.includes(f));
  // The rim adds one sprite pixel on each side.
  const scale = Math.max(1, Math.floor(size / 10));
  const forgedText = forgedSummary(clearedFloors);
  return (
    <div className="floor-medals-row">
      <span className="sr-only">{medalSummary(clearedFloors, characterName)}</span>
      {forgedText && <span className="sr-only">{forgedText}</span>}
      <ul className="floor-medals" aria-hidden="true">
        {MEDAL_FLOORS.map((floor) => {
          const cleared = won.includes(floor);
          const forged = clearedFloors.includes(forgeFloorOf(floor));
          const lit = cleared || forged;
          return (
            <li key={floor} className={`floor-medal tier-${floor}${lit ? ' cleared' : ''}${forged ? ' forged' : ''}`}>
              <Tip text={medalTip(floor, cleared, forged, characterName)}>
                <span className="floor-medal-body" aria-hidden="true">
                  {forged ? (
                    <ForgedMedal sprite={FORGED_RIM[floor]} size={scale * 12} inset={scale} />
                  ) : (
                    <PixelSprite
                      sprite={cleared ? MEDALS[floor] : SOCKET}
                      frame={cleared ? 'medal' : 'socket'}
                      size={size}
                      label=""
                      className="floor-medal-sprite"
                    />
                  )}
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
  /** The character didn't have this medal yet (for Floors 6–10: this Flame-forged medal). */
  isNew: boolean;
}

/**
 * The medal a won Floor earns, on the final fight's Victory popup (RULES.md §4,
 * Progression): the tier medal big (Flame-forged in its full aura on Floors 6–10),
 * its name, and whether it's new for the character.
 */
export function MedalAward({ floor: wonFloor, characterName, isNew }: MedalAwardProps) {
  const floor = medalFloorOf(wonFloor);
  const forged = isFlameForgeFloor(wonFloor);
  const medal = tId(`medal.${floor}`);
  const title = forged
    ? t(isNew ? 'medal.forgedEarned' : 'medal.forgedAlreadyEarned', { medal })
    : t(isNew ? 'medal.earned' : 'medal.alreadyEarned', { medal });
  return (
    <div className={`medal-award floor-medal tier-${floor} cleared${forged ? ' forged' : ''}${isNew ? ' new' : ''}`} role="status">
      <span className="medal-award-sprite" aria-hidden="true">
        {forged ? (
          <ForgedMedal sprite={FORGED_AURA[floor]} size={80} />
        ) : (
          <PixelSprite sprite={MEDALS[floor]} frame="medal" size={50} label="" className="floor-medal-sprite" />
        )}
      </span>
      <div className="medal-award-text">
        <p className="medal-award-title">
          {title}
          {isNew && <span className="medal-award-new">{t('medal.new')}</span>}
        </p>
        <p className="muted small">{t('medal.clearedWith', { floor: wonFloor, name: characterName })}</p>
      </div>
    </div>
  );
}
