import { useEffect, useRef, useState } from 'react';
import { CHARACTER_ORDER, CHARACTERS, TIER_COSTS, type CharacterDef, type CharacterId, type CharacterTier } from '../data/characters';
import { floorBoss } from '../data/encounters';
import { FLOOR_ORDER, FLOORS, floorUnlocking, type FloorId } from '../data/floors';
import { HERO_SPRITES } from '../data/sprites';
import { ConfirmDialog } from './ConfirmDialog';
import { DieFaces } from './DiceEditor';
import { COLOR_LABEL, formatEssence, formatMultiplier } from './format';
import { canBuyCharacter, isFloorUnlocked, isUnlocked, type MetaSave } from './metaSave';
import { PaintDrop } from './PaintDrop';
import { PixelSprite } from './PixelSprite';

interface CharacterSelectProps {
  meta: MetaSave;
  onSelect: (id: CharacterId) => void;
  /** Spends the character's cost; it becomes the selected one. */
  onUnlock: (id: CharacterId) => void;
  onSelectFloor: (floor: FloorId) => void;
  /** Starts a run on the selected Floor as the selected character. */
  onStart: () => void;
  onBack: () => void;
}

const TIERS: readonly CharacterTier[] = [0, 1, 2];

function tierTitle(tier: CharacterTier): string {
  return tier === 0 ? 'Starter' : `Tier ${tier} · ${formatEssence(TIER_COSTS[tier])}`;
}

/** Before a new run: pick a Floor and a character, or spend Essence to unlock one (RULES.md §4). */
export function CharacterSelect({ meta, onSelect, onUnlock, onSelectFloor, onStart, onBack }: CharacterSelectProps) {
  const [confirming, setConfirming] = useState<CharacterDef | null>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const selected = CHARACTERS[meta.selected];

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

      {TIERS.map((tier) => (
        <section key={tier} className="character-tier" aria-label={tierTitle(tier)}>
          <h3 className="subhead tier-title">{tierTitle(tier)}</h3>
          <ul className="character-cards">
            {CHARACTER_ORDER.filter((id) => CHARACTERS[id].tier === tier).map((id) => (
              <li key={id}>
                <CharacterCard
                  character={CHARACTERS[id]}
                  unlocked={isUnlocked(meta, id)}
                  buyable={canBuyCharacter(meta, id)}
                  selected={meta.selected === id}
                  affordable={meta.essence >= CHARACTERS[id].unlockCost}
                  onSelect={() => onSelect(id)}
                  onUnlock={() => setConfirming(CHARACTERS[id])}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}

      <footer className="character-footer">
        <button type="button" ref={startRef} className="btn btn-primary" onClick={onStart}>
          Start {FLOORS[meta.selectedFloor].name} as {selected.name}
        </button>
      </footer>

      {confirming && (
        <ConfirmDialog
          title={`Unlock ${confirming.name}?`}
          body={`Spend ${formatEssence(confirming.unlockCost)} of your ${formatEssence(meta.essence)}. Unlocks are permanent.`}
          confirmLabel={`Unlock · ${formatEssence(confirming.unlockCost)}`}
          onConfirm={() => {
            onUnlock(confirming.id);
            setConfirming(null);
          }}
          onCancel={() => setConfirming(null)}
        />
      )}
    </main>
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

interface CharacterCardProps {
  character: CharacterDef;
  unlocked: boolean;
  /** Its paint is unlocked, so it can be bought (always true for characters that need none). */
  buyable: boolean;
  selected: boolean;
  affordable: boolean;
  onSelect: () => void;
  onUnlock: () => void;
}

function CharacterCard({ character, unlocked, buyable, selected, affordable, onSelect, onUnlock }: CharacterCardProps) {
  const needs = character.requiredColor;
  return (
    <article
      className={`character-card${selected ? ' selected' : ''}${unlocked ? '' : ' locked'}`}
      aria-label={`${character.name}${unlocked ? '' : ', locked'}${selected ? ', selected' : ''}`}
    >
      <div className="character-sprite" aria-hidden="true">
        <PixelSprite sprite={HERO_SPRITES[character.id]} frame="idle" size={64} label="" />
      </div>
      <div className="character-info">
        <div className="character-name-row">
          <h4 className="character-name">{character.name}</h4>
          <span className="character-hp" aria-label={`Max HP ${character.maxHp}`}>
            ❤ {character.maxHp}
          </span>
        </div>
        <p className="character-desc muted">{character.description}</p>
        <ul className="character-dice" aria-label="Starting dice">
          {character.dice.map((die, i) => (
            <li key={i} className="character-die">
              <span className="die-name">{die.name}</span>
              <DieFaces die={die} />
            </li>
          ))}
        </ul>
        <div className="character-action">
          {!unlocked ? (
            <button type="button" className="btn btn-buy" disabled={!affordable || !buyable} onClick={onUnlock}>
              Unlock · {formatEssence(character.unlockCost)}
              {!buyable && needs ? (
                <span className="buy-reason">Unlocks after clearing Floor {floorUnlocking(needs)}</span>
              ) : (
                !affordable && <span className="buy-reason">Not enough Essence</span>
              )}
            </button>
          ) : selected ? (
            <span className="character-selected-tag">Selected</span>
          ) : (
            <button type="button" className="btn btn-menu" onClick={onSelect}>
              Select
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
