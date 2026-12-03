import { useEffect, useRef } from 'react';
import { CHARACTER_ORDER, CHARACTERS, type CharacterDef, type CharacterId } from '../data/characters';
import { floorBoss } from '../data/encounters';
import { FLOOR_ORDER, FLOORS, type FloorId } from '../data/floors';
import { HERO_SPRITES } from '../data/sprites';
import { DieFaces } from './DiceEditor';
import { CharacterFloorMedals } from './FloorMedals';
import { COLOR_LABEL, formatEssence, formatMultiplier } from './format';
import { isFloorUnlocked, isUnlocked, type MetaSave } from './metaSave';
import { PaintDrop } from './PaintDrop';
import { FrameGems } from './components';
import { PixelSprite } from './PixelSprite';
import { useDesktop } from './useMediaQuery';

interface CharacterSelectProps {
  meta: MetaSave;
  onSelect: (id: CharacterId) => void;
  onSelectFloor: (floor: FloorId) => void;
  /** Starts a run on the selected Floor as the selected character. */
  onStart: () => void;
  /** Opens the Vault, where characters are unlocked. */
  onOpenVault: () => void;
  onBack: () => void;
}

/**
 * Before a new run (RULES.md §4): the Floor picker, then a carousel of the
 * unlocked characters with the selected one big in the middle. Characters are
 * unlocked in the Vault, not here.
 */
export function CharacterSelect({ meta, onSelect, onSelectFloor, onStart, onOpenVault, onBack }: CharacterSelectProps) {
  const startRef = useRef<HTMLButtonElement>(null);
  const selected = CHARACTERS[meta.selected];
  const owned = CHARACTER_ORDER.filter((id) => isUnlocked(meta, id));
  const locked = CHARACTER_ORDER.length - owned.length;

  // Keyboard users land on Start run, the usual next step.
  useEffect(() => {
    startRef.current?.focus();
  }, []);

  return (
    <main className="screen character-select" aria-labelledby="character-select-title">
      <header className="character-head">
        <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}>
          ←
        </button>
        <h2 id="character-select-title">New run</h2>
        <span className="essence-balance" aria-label={`Essence: ${meta.essence}`}>
          {formatEssence(meta.essence)}
        </span>
      </header>

      <FloorPicker meta={meta} onSelectFloor={onSelectFloor} />

      <HeroCarousel owned={owned} selected={meta.selected} clears={meta.characterFloorClears} onSelect={onSelect} />

      {locked > 0 && (
        <p className="carousel-vault muted small">
          {locked} more {locked === 1 ? 'character' : 'characters'} to unlock with Essence in the{' '}
          <button type="button" className="link-btn" onClick={onOpenVault}>
            Vault
          </button>
          .
        </p>
      )}

      <footer className="character-footer">
        <button type="button" ref={startRef} className="btn btn-primary" onClick={onStart}>
          Start {FLOORS[meta.selectedFloor].name} as {selected.name}
        </button>
      </footer>
    </main>
  );
}

/**
 * The unlocked characters in `CHARACTER_ORDER`, the selected one big in the
 * middle (sprite, name, max HP, Floor medals, description, starting dice) with the previous
 * and next ones small and dimmed at the sides (with two characters, the other
 * one on both sides, so the middle hero stays centered). ◀ ▶ step through them
 * and wrap; with only one character there's nothing to step to, so they're left out.
 */
function HeroCarousel({
  owned,
  selected,
  clears,
  onSelect,
}: {
  owned: readonly CharacterId[];
  selected: CharacterId;
  /** The Floors won with each character, for its medals. */
  clears: MetaSave['characterFloorClears'];
  onSelect: (id: CharacterId) => void;
}) {
  const big = useDesktop();
  const index = Math.max(0, owned.indexOf(selected));
  const at = (step: number) => owned[(index + step + owned.length) % owned.length]!;
  const prev = at(-1);
  const next = at(1);
  const many = owned.length > 1;
  const hero = CHARACTERS[selected];
  return (
    <section className="hero-carousel ornate-frame" aria-label="Character" aria-roledescription="carousel">
      <FrameGems />
      <div className="carousel-stage">
        {many && (
          <button type="button" className="carousel-arrow" aria-label={`Previous character: ${CHARACTERS[prev].name}`} onClick={() => onSelect(prev)}>
            <span className="carousel-arrow-icon" aria-hidden="true" />
          </button>
        )}
        {many && <SideHero character={CHARACTERS[prev]} side="prev" onClick={() => onSelect(prev)} />}
        <div className="carousel-hero" aria-live="polite">
          <div className="carousel-sprite bob bob-slow" aria-hidden="true">
            <PixelSprite sprite={HERO_SPRITES[hero.id]} frame="idle" size={big ? 176 : 132} label="" />
          </div>
          <div className="character-name-row carousel-name-row">
            <h3 className="carousel-name">{hero.name}</h3>
            <span className="character-hp" aria-label={`Max HP ${hero.maxHp}`}>
              ❤ {hero.maxHp}
            </span>
          </div>
          <CharacterFloorMedals clearedFloors={clears[hero.id] ?? []} characterName={hero.name} size={big ? 30 : 20} />
          {many && (
            <p className="carousel-count muted small" aria-hidden="true">
              {index + 1} / {owned.length}
            </p>
          )}
        </div>
        {many && <SideHero character={CHARACTERS[next]} side="next" onClick={() => onSelect(next)} />}
        {many && (
          <button type="button" className="carousel-arrow carousel-arrow-next" aria-label={`Next character: ${CHARACTERS[next].name}`} onClick={() => onSelect(next)}>
            <span className="carousel-arrow-icon" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="carousel-details">
        <p className="character-desc muted">{hero.description}</p>
        <ul className="character-dice carousel-dice" aria-label="Starting dice">
          {hero.dice.map((die, i) => (
            <li key={i} className="character-die">
              <span className="die-name">{die.name}</span>
              <DieFaces die={die} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** A neighbor in the carousel: small and dimmed; clicking it selects it (the arrows do the same, for keyboards). */
function SideHero({ character, side, onClick }: { character: CharacterDef; side: 'prev' | 'next'; onClick: () => void }) {
  return (
    <button type="button" className={`carousel-side ${side}`} tabIndex={-1} aria-hidden="true" onClick={onClick}>
      <PixelSprite sprite={HERO_SPRITES[character.id]} frame="idle" size={66} label="" />
      <span className="carousel-side-name">{character.name}</span>
    </button>
  );
}

/**
 * The tower's five Floors as a row of buttons (locked ones disabled), then the
 * picked Floor's details: its scaling, Essence multiplier, boss, and what its
 * first clear unlocks (RULES.md §4, Floors).
 */
function FloorPicker({ meta, onSelectFloor }: { meta: MetaSave; onSelectFloor: (floor: FloorId) => void }) {
  const floor = FLOORS[meta.selectedFloor];
  const cleared = floor.id <= meta.highestFloorCleared;
  return (
    <section className="floor-picker" aria-labelledby="floor-picker-title">
      <h3 id="floor-picker-title" className="subhead tier-title">
        Floor
      </h3>
      <div className="floor-buttons" role="group" aria-label="Floor">
        {FLOOR_ORDER.map((id) => {
          const open = isFloorUnlocked(meta, id);
          const done = id <= meta.highestFloorCleared;
          const label = `Floor ${id}${done ? ', cleared' : ''}${open ? '' : `, locked: clear Floor ${id - 1} to open`}`;
          return (
            <button
              key={id}
              type="button"
              className={`floor-btn${meta.selectedFloor === id ? ' selected' : ''}${done ? ' cleared' : ''}`}
              aria-pressed={meta.selectedFloor === id}
              aria-label={label}
              disabled={!open}
              onClick={() => onSelectFloor(id)}
            >
              <span className="floor-num">{id}</span>
              <span className="floor-mark" aria-hidden="true">
                {!open ? '🔒' : done ? '✓' : ''}
              </span>
            </button>
          );
        })}
      </div>
      <div className="floor-detail">
        <p className="floor-detail-title">
          <strong>{floor.name}</strong>
          {cleared && <span className="floor-cleared-tag">Cleared</span>}
        </p>
        <p className="muted small">{floor.description}</p>
        <ul className="floor-stats">
          <li>
            Enemies: HP {formatMultiplier(floor.enemyHpScale)}, attacks, Block, Poison, and heals{' '}
            {formatMultiplier(floor.enemyPowerScale)}
          </li>
          <li>
            Essence <strong className="floor-essence">{formatMultiplier(floor.essenceMultiplier)}</strong>
          </li>
          <li>Boss: {floorBoss(floor.id).name}</li>
        </ul>
        <p className={`floor-unlock${cleared ? ' done' : ''}`}>
          {floor.unlocksColor && <PaintDrop color={floor.unlocksColor} size={20} />}
          {firstClearText(floor.id, cleared)}
        </p>
      </div>
    </section>
  );
}

/** What a Floor's first clear opens: the next Floor and maybe a paint, or the top of the tower. */
function firstClearText(id: FloorId, cleared: boolean): string {
  const next = FLOOR_ORDER.find((f) => f === id + 1);
  const color = FLOORS[id].unlocksColor;
  const parts = [next && `Floor ${next}`, color && `${COLOR_LABEL[color]} paint`].filter(Boolean).join(' and ');
  if (cleared) return parts ? `Cleared: ${parts} unlocked` : 'Cleared: you topped the tower';
  return parts ? `First clear unlocks ${parts}` : 'The top of the tower';
}
