import { useEffect, useRef, type CSSProperties } from 'react';
import { CHARACTER_ORDER, CHARACTERS, type CharacterDef, type CharacterId } from '../data/characters';
import { floorBoss } from '../data/encounters';
import type { Color } from '../engine';
import { arenaFor, floorPaintUnlock, FLOOR_ORDER, FLOORS, floorTertiaryUnlocks, type ArenaId, type FloorId } from '../data/floors';
import { PET_ORDER, PETS, type PetId } from '../data/pets';
import { SkinnedHero, SkinnedPet } from './SkinFx';
import { DieFaces } from './DieFaces';
import { CharacterFloorMedals } from './FloorMedals';
import { t, tId } from '../i18n';
import { formatEssence, formatMultiplier } from './format';
import { characterDescription, characterName, colorName, dieName, enemyName, floorDescription, floorName, petKindName, petName } from './names';
import { tRich } from './rich';
import { isFloorUnlocked, isPetUnlocked, isUnlocked, type MetaSave } from './metaSave';
import { PetText } from './PetText';
import { PaintDrop } from './PaintDrop';
import { isMythic, MythicBadge, MythicCorners } from './Mythic';
import { FrameGems } from './components';
import { useDesktop } from './useMediaQuery';

interface CharacterSelectProps {
  meta: MetaSave;
  onSelect: (id: CharacterId) => void;
  onSelectFloor: (floor: FloorId) => void;
  /** Picks the run's pet, or none (null). */
  onSelectPet: (id: PetId | null) => void;
  /** Which step shows; kept by the caller, so a trip to the Vault and back keeps it. */
  step: NewRunStep;
  onStep: (step: NewRunStep) => void;
  /** Starts a run on the selected Floor as the selected character. */
  onStart: () => void;
  /** Opens the Vault, where characters and pets are unlocked. */
  onOpenVault: () => void;
  onBack: () => void;
}

/** The New run screen's steps: the Floor and character, then the pet. */
export type NewRunStep = 'character' | 'pet';

/**
 * Before a new run (RULES.md §4), in two steps under the same Floor picker. First a carousel of
 * the unlocked characters with the selected one big in the middle; then, once a pet is unlocked,
 * the pet step in its place: the chosen hero in the middle with the pet flying at his back, ◀ ▶
 * to switch pets (No pet first), and its details. Both steps' panels share one spot (stacked,
 * the inactive one hidden), so the screen keeps its height when the step changes.
 * Characters and pets are unlocked in the Vault, not here.
 */
export function CharacterSelect({ meta, onSelect, onSelectFloor, onSelectPet, step, onStep, onStart, onOpenVault, onBack }: CharacterSelectProps) {
  const startRef = useRef<HTMLButtonElement>(null);
  const selected = CHARACTERS[meta.selected];
  const owned = CHARACTER_ORDER.filter((id) => isUnlocked(meta, id));
  const locked = CHARACTER_ORDER.length - owned.length;
  const ownedPets = PET_ORDER.filter((id) => isPetUnlocked(meta, id));
  const lockedPets = PET_ORDER.length - ownedPets.length;
  // With no pet unlocked there's nothing to pick, so the character step starts the run itself.
  const hasPetStep = ownedPets.length > 0;
  const petStep = step === 'pet' && hasPetStep;

  // Keyboard users land on the step's main button (Choose a pet, or Start run).
  useEffect(() => {
    startRef.current?.focus();
  }, [petStep]);

  // On the pet step, Escape goes back a step like its ← button, before the screen stack's Escape
  // (capture phase, then `preventDefault`) leaves for the menu.
  useEffect(() => {
    if (!petStep) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      onStep('character');
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [petStep, onStep]);

  const startLabel =
    meta.selectedPet === null
      ? t('newRun.start', { floor: floorName(meta.selectedFloor), character: characterName(selected.id) })
      : t('newRun.startWithPet', {
          floor: floorName(meta.selectedFloor),
          character: characterName(selected.id),
          pet: petName(meta.selectedPet),
        });
  /** One step's part of a shared spot: shown, or hidden but still taking its room (and out of reach). */
  const layer = (active: boolean, extra = '') => ({
    className: `${extra}step-layer${active ? '' : ' step-hidden'}`,
    inert: !active,
    'aria-hidden': !active || undefined,
  });
  const vaultLink = (
    <button type="button" className="link-btn" onClick={onOpenVault}>
      {t('newRun.vault')}
    </button>
  );

  return (
    <main className="screen character-select" aria-labelledby="character-select-title">
      <header className="character-head">
        <button
          type="button"
          className="icon-btn"
          aria-label={petStep ? t('newRun.backToCharacter') : t('ui.back')}
          onClick={petStep ? () => onStep('character') : onBack}
        >
          ←
        </button>
        <h2 id="character-select-title">{petStep ? t('newRun.petTitle') : t('newRun.title')}</h2>
        <span className="essence-balance" aria-label={t('ui.essence', { amount: meta.essence })}>
          {formatEssence(meta.essence)}
        </span>
      </header>

      <FloorPicker meta={meta} onSelectFloor={onSelectFloor} />

      <div className="step-stack">
        <div {...layer(!petStep)}>
          <HeroCarousel owned={owned} selected={meta.selected} clears={meta.characterFloorClears} onSelect={onSelect} />
        </div>
        {hasPetStep && (
          <div {...layer(petStep)}>
            <PetCarousel hero={selected.id} owned={ownedPets} picked={meta.selectedPet} onSelectPet={onSelectPet} />
          </div>
        )}
      </div>

      {/* What's left to unlock: its own shared spot under the panels, so they stay the same height. */}
      {(locked > 0 || lockedPets > 0) && (
        <div className="step-stack">
          <div {...layer(!petStep)}>
            {locked > 0 && <p className="carousel-vault muted small">{tRich('newRun.moreToUnlock', { vault: vaultLink }, { count: locked })}</p>}
            {!hasPetStep && <MorePets count={lockedPets} onOpenVault={onOpenVault} />}
          </div>
          {hasPetStep && <div {...layer(petStep)}>{lockedPets > 0 && <MorePets count={lockedPets} onOpenVault={onOpenVault} />}</div>}
        </div>
      )}

      <footer className="character-footer">
        <div className="step-stack">
          {hasPetStep && (
            <button type="button" ref={petStep ? undefined : startRef} {...layer(!petStep, 'btn btn-primary ')} onClick={() => onStep('pet')}>
              {t('newRun.toPet')}
            </button>
          )}
          <button
            type="button"
            ref={petStep || !hasPetStep ? startRef : undefined}
            {...layer(petStep || !hasPetStep, 'btn btn-primary ')}
            onClick={onStart}
          >
            {startLabel}
          </button>
        </div>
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
    <section
      className={`hero-carousel ornate-frame${isMythic(selected) ? ' mythic-frame mythic-flow' : ''}`}
      aria-label={t('newRun.carousel')}
      aria-roledescription="carousel"
    >
      {isMythic(selected) ? (
        <>
          <MythicCorners />
          <MythicBadge />
        </>
      ) : (
        <FrameGems />
      )}
      <div className="carousel-stage">
        {many && (
          <button type="button" className="carousel-arrow" aria-label={t('newRun.prev', { name: characterName(prev) })} onClick={() => onSelect(prev)}>
            <span className="carousel-arrow-icon" aria-hidden="true" />
          </button>
        )}
        {many && <SideHero character={CHARACTERS[prev]} side="prev" onClick={() => onSelect(prev)} />}
        <div className="carousel-hero" aria-live="polite">
          <div className="carousel-sprite bob bob-slow" aria-hidden="true">
            <SkinnedHero id={hero.id} size={big ? 176 : 132} aura />
          </div>
          <div className="character-name-row carousel-name-row">
            <h3 className="carousel-name">{characterName(hero.id)}</h3>
            <span className="character-hp" aria-label={t('newRun.maxHp', { hp: hero.maxHp })}>
              ❤ {hero.maxHp}
            </span>
          </div>
          <CharacterFloorMedals clearedFloors={clears[hero.id] ?? []} characterName={characterName(hero.id)} size={big ? 30 : 20} />
          {many && (
            <p className="carousel-count muted small" aria-hidden="true">
              {index + 1} / {owned.length}
            </p>
          )}
        </div>
        {many && <SideHero character={CHARACTERS[next]} side="next" onClick={() => onSelect(next)} />}
        {many && (
          <button type="button" className="carousel-arrow carousel-arrow-next" aria-label={t('newRun.next', { name: characterName(next) })} onClick={() => onSelect(next)}>
            <span className="carousel-arrow-icon" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="carousel-details">
        <p className="character-desc muted">{characterDescription(hero.id)}</p>
        <ul className="character-dice carousel-dice" aria-label={t('newRun.startingDice')}>
          {hero.dice.map((die, i) => (
            <li key={i} className="character-die">
              <span className="die-name">{dieName(die)}</span>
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
      <SkinnedHero id={character.id} size={66} />
      <span className="carousel-side-name">{characterName(character.id)}</span>
    </button>
  );
}

/**
 * The pet step (RULES.md §4, Pets): the chosen hero big in the middle with the picked pet flying
 * at his back, ◀ ▶ through No pet and every unlocked pet (wrapping), then the pet's name, how it
 * works, and its effect and drawback. Switching picks it for good (`selectedPet`).
 */
function PetCarousel({
  hero,
  owned,
  picked,
  onSelectPet,
}: {
  hero: CharacterId;
  owned: readonly PetId[];
  picked: PetId | null;
  onSelectPet: (id: PetId | null) => void;
}) {
  const big = useDesktop();
  const choices: readonly (PetId | null)[] = [null, ...owned];
  const index = Math.max(0, choices.indexOf(picked));
  const at = (step: number) => choices[(index + step + choices.length) % choices.length]!;
  const prev = at(-1);
  const next = at(1);
  const name = (id: PetId | null) => (id === null ? t('newRun.noPet') : petName(id));
  const heroSize = big ? 176 : 132;
  const petSize = big ? 110 : 88;
  return (
    <section
      className={`hero-carousel pet-carousel ornate-frame${isMythic(hero) ? ' mythic-frame mythic-flow' : ''}`}
      aria-label={t('newRun.pet')}
      aria-roledescription="carousel"
    >
      {isMythic(hero) ? <MythicCorners /> : <FrameGems />}
      <div className="carousel-stage">
        <button type="button" className="carousel-arrow" aria-label={t('newRun.prevPet', { name: name(prev) })} onClick={() => onSelectPet(prev)}>
          <span className="carousel-arrow-icon" aria-hidden="true" />
        </button>
        <div className="carousel-hero" aria-live="polite">
          <div
            className="picker-party"
            style={{ '--pet-size': `${petSize}px` } as CSSProperties}
            aria-hidden="true"
          >
            {picked && (
              <span key={picked} className="picker-pet pet-fly">
                <SkinnedPet id={picked} size={petSize} />
              </span>
            )}
            <span className="carousel-sprite bob bob-slow">
              <SkinnedHero id={hero} size={heroSize} aura />
            </span>
          </div>
          <div className="character-name-row carousel-name-row">
            <h3 className="carousel-name">{name(picked)}</h3>
            {picked && <span className="pet-kind">{petKindName(PETS[picked].kind)}</span>}
          </div>
          <p className="carousel-count muted small" aria-hidden="true">
            {index + 1} / {choices.length}
          </p>
        </div>
        <button
          type="button"
          className="carousel-arrow carousel-arrow-next"
          aria-label={t('newRun.nextPet', { name: name(next) })}
          onClick={() => onSelectPet(next)}
        >
          <span className="carousel-arrow-icon" aria-hidden="true" />
        </button>
      </div>
      {/* Every choice's text in one spot, only the picked one shown: the panel is as tall as the longest,
          so nothing moves (or brings a scrollbar) when switching pets. */}
      <div className="carousel-details step-stack">
        {choices.map((id) => (
          <div
            key={id ?? 'none'}
            className={`step-layer${id === picked ? '' : ' step-hidden'}`}
            inert={id !== picked}
            aria-hidden={id !== picked || undefined}
          >
            {id === null ? <p className="muted">{t('newRun.noPetDesc')}</p> : <PetText id={id} />}
          </div>
        ))}
      </div>
    </section>
  );
}

/** A muted line counting the pets still locked, with a Vault link (like the characters'). */
function MorePets({ count, onOpenVault }: { count: number; onOpenVault: () => void }) {
  return (
    <p className="carousel-vault muted small">
      {tRich(
        'newRun.morePets',
        {
          vault: (
            <button type="button" className="link-btn" onClick={onOpenVault}>
              {t('newRun.vault')}
            </button>
          ),
        },
        { count },
      )}
    </p>
  );
}

/**
 * The tower's ten Floors as buttons under an "Arena 1" and an "Arena 2" label
 * (locked ones disabled; each Arena's buttons in its own colors, whichever Floor
 * is picked; side by side on desktop, stacked on phones), then the picked Floor's details: its
 * scaling, Essence multiplier, boss, and what its first clear unlocks (RULES.md §4,
 * Floors). Picking a Floor 6–10 puts the screen on Arena 2's sky (DESIGN.md §5).
 */
function FloorPicker({ meta, onSelectFloor }: { meta: MetaSave; onSelectFloor: (floor: FloorId) => void }) {
  const floor = FLOORS[meta.selectedFloor];
  const cleared = floor.id <= meta.highestFloorCleared;
  // The paint a first clear opens: a base paint (Floors 2-4), a Tertiary mix (Floors 5-9), or Rainbow (Floor 10).
  const paint = floorUnlockColor(floor.id);
  return (
    <section className={`floor-picker${arenaFor(floor.id) === 2 ? ' arena-2' : ''}`} aria-labelledby="floor-picker-title">
      <h3 id="floor-picker-title" className="subhead tier-title">
        {t('floorPick.title')}
      </h3>
      <div className="floor-arenas">
        {ARENAS.map((arena) => (
          <div key={arena} className={`floor-arena floor-arena-${arena}`}>
            <p className="floor-arena-label" id={`floor-arena-${arena}`}>
              {t('floorPick.arena', { arena })}
            </p>
            <div className="floor-buttons" role="group" aria-labelledby={`floor-arena-${arena}`}>
              {FLOOR_ORDER.filter((id) => arenaFor(id) === arena).map((id) => {
          const open = isFloorUnlocked(meta, id);
          const done = id <= meta.highestFloorCleared;
          const label = t(!open ? 'floorPick.locked' : done ? 'floorPick.cleared' : 'floorPick.open', { floor: id, previous: id - 1 });
          return (
            <button
              key={id}
              type="button"
              className={`floor-btn floor-btn-arena-${arena}${meta.selectedFloor === id ? ' selected' : ''}${done ? ' cleared' : ''}`}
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
          </div>
        ))}
      </div>
      <div className="floor-detail">
        <p className="floor-detail-title">
          <strong>{floorName(floor.id)}</strong>
          {cleared && <span className="floor-cleared-tag">{t('floorPick.clearedTag')}</span>}
        </p>
        <p className="muted small">{floorDescription(floor.id)}</p>
        <ul className="floor-stats">
          <li>
            {t('floorPick.enemies', { hp: formatMultiplier(floor.enemyHpScale), power: formatMultiplier(floor.enemyPowerScale) })}
          </li>
          <li>
            {tRich('floorPick.essence', {
              multiplier: <strong className="floor-essence">{formatMultiplier(floor.essenceMultiplier)}</strong>,
            })}
          </li>
          <li>{t('floorPick.boss', { name: enemyName(floorBoss(floor.id)) })}</li>
        </ul>
        <p className={`floor-unlock${cleared ? ' done' : ''}`}>
          {paint && <PaintDrop color={paint} size={20} />}
          {firstClearText(floor.id, cleared)}
        </p>
      </div>
    </section>
  );
}

/** The Arenas, in order: the picker groups their Floors under a label each. */
const ARENAS: readonly ArenaId[] = [1, 2];

/** The color a Floor's first clear opens, if any: a base paint, a Tertiary color to mix (Milestone 18), or Rainbow. */
function floorUnlockColor(id: FloorId): Color | undefined {
  return floorPaintUnlock(id) ?? floorTertiaryUnlocks(id)[0];
}

/** What a Floor's first clear opens: the next Floor and maybe a paint or a Tertiary mix, or the top of the tower. */
function firstClearText(id: FloorId, cleared: boolean): string {
  const next = FLOOR_ORDER.find((f) => f === id + 1);
  const color = floorUnlockColor(id);
  const mix = floorTertiaryUnlocks(id).length > 0;
  const params = { next: next ?? 0, color: color ? colorName(color) : '' };
  // Every Floor that opens a Tertiary color (5-9) also opens the next Floor.
  const which = next && color ? (mix ? 'Mix' : 'Both') : next ? 'Floor' : color ? 'Paint' : null;
  if (cleared) return which ? tId(`floorPick.cleared${which}`, params) : t('floorPick.clearedTop');
  return which ? tId(`floorPick.unlocks${which}`, params) : t('floorPick.top');
}
