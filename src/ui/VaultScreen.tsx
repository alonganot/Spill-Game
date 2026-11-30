import { useState } from 'react';
import { CHARACTER_ORDER, CHARACTERS, TIER_COSTS, type CharacterDef, type CharacterId, type CharacterTier } from '../data/characters';
import { floorUnlocking } from '../data/floors';
import { HERO_SPRITES } from '../data/sprites';
import { VAULT_DICE, VAULT_DIE_ORDER, vaultDieFloor, type VaultDieDef, type VaultDieId } from '../data/vault';
import { ConfirmDialog } from './ConfirmDialog';
import { DieFaces } from './DiceEditor';
import { dieTip, formatEssence } from './format';
import { canBuyCharacter, canBuyDie, isDieUnlocked, isUnlocked, type MetaSave } from './metaSave';
import { PixelSprite } from './PixelSprite';
import { Tip } from './Tooltip';

interface VaultScreenProps {
  meta: MetaSave;
  /** Spends the character's cost. */
  onUnlockCharacter: (id: CharacterId) => void;
  /** Spends the die's cost; it joins the shop's dice in later runs. */
  onUnlockDie: (id: VaultDieId) => void;
  onBack: () => void;
}

const TIERS: readonly CharacterTier[] = [0, 1, 2];

function tierTitle(tier: CharacterTier): string {
  return tier === 0 ? 'Starter' : `Tier ${tier} · ${formatEssence(TIER_COSTS[tier])}`;
}

/** Something waiting for the unlock confirm: its name and cost, and what confirming does. */
interface Pending {
  name: string;
  cost: number;
  /** An extra line after the cost, if any. */
  note?: string;
  unlock: () => void;
}

/**
 * Every Essence unlock in one place (RULES.md §4, Characters and Vault): the
 * characters, then the vault dice. Unlocking only; the character for a run is
 * picked on the New run screen.
 */
export function VaultScreen({ meta, onUnlockCharacter, onUnlockDie, onBack }: VaultScreenProps) {
  const [pending, setPending] = useState<Pending | null>(null);

  return (
    <main className="screen character-select vault" aria-labelledby="vault-title">
      <header className="character-head">
        <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}>
          ←
        </button>
        <h2 id="vault-title">Vault</h2>
        <span className="essence-balance" aria-label={`Essence: ${meta.essence}`}>
          {formatEssence(meta.essence)}
        </span>
      </header>

      <section className="vault-section" aria-labelledby="vault-characters">
        <h3 id="vault-characters" className="vault-title">
          Characters
        </h3>
        {TIERS.map((tier) => (
          <section key={tier} className="character-tier" aria-label={tierTitle(tier)}>
            <h4 className="subhead tier-title">{tierTitle(tier)}</h4>
            <ul className="character-cards">
              {CHARACTER_ORDER.filter((id) => CHARACTERS[id].tier === tier).map((id) => (
                <li key={id}>
                  <CharacterCard
                    character={CHARACTERS[id]}
                    unlocked={isUnlocked(meta, id)}
                    buyable={canBuyCharacter(meta, id)}
                    affordable={meta.essence >= CHARACTERS[id].unlockCost}
                    onUnlock={() =>
                      setPending({
                        name: CHARACTERS[id].name,
                        cost: CHARACTERS[id].unlockCost,
                        unlock: () => onUnlockCharacter(id),
                      })
                    }
                  />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>

      <section className="vault-section" aria-labelledby="vault-dice">
        <h3 id="vault-dice" className="vault-title">
          Dice
        </h3>
        <p className="muted small vault-note">
          Dice with mixed paint on their faces. An unlocked die can show up in the shop's Dice for sale in your later runs.
        </p>
        <ul className="character-cards vault-dice">
          {VAULT_DIE_ORDER.map((id) => (
            <li key={id}>
              <VaultDieCard
                def={VAULT_DICE[id]}
                unlocked={isDieUnlocked(meta, id)}
                buyable={canBuyDie(meta, id)}
                affordable={meta.essence >= VAULT_DICE[id].unlockCost}
                onUnlock={() =>
                  setPending({
                    name: `the ${VAULT_DICE[id].die.name} Die`,
                    cost: VAULT_DICE[id].unlockCost,
                    note: 'It can show up in the shop from your next run.',
                    unlock: () => onUnlockDie(id),
                  })
                }
              />
            </li>
          ))}
        </ul>
      </section>

      {pending && (
        <ConfirmDialog
          title={`Unlock ${pending.name}?`}
          body={[`You will have ${formatEssence(meta.essence - pending.cost)} remaining.`, 'Unlocks are permanent.', pending.note]
            .filter(Boolean)
            .join(' ')}
          confirmLabel={`Unlock · ${formatEssence(pending.cost)}`}
          onConfirm={() => {
            pending.unlock();
            setPending(null);
          }}
          onCancel={() => setPending(null)}
        />
      )}
    </main>
  );
}

/** An Unlock button in Essence, or the reason it can't be pressed yet; "Unlocked" once owned. */
function UnlockAction(props: {
  unlocked: boolean;
  cost: number;
  affordable: boolean;
  /** Undefined when it isn't gated (or the gate is passed). */
  gateFloor?: number;
  onUnlock: () => void;
}) {
  const { unlocked, cost, affordable, gateFloor, onUnlock } = props;
  if (unlocked) return <span className="character-selected-tag">Unlocked</span>;
  return (
    <button type="button" className="btn btn-buy" disabled={!affordable || gateFloor !== undefined} onClick={onUnlock}>
      Unlock · {formatEssence(cost)}
      {gateFloor !== undefined ? (
        <span className="buy-reason">Unlocks after clearing Floor {gateFloor}</span>
      ) : (
        !affordable && <span className="buy-reason">Not enough Essence</span>
      )}
    </button>
  );
}

interface CharacterCardProps {
  character: CharacterDef;
  unlocked: boolean;
  /** Its paint is unlocked, so it can be bought (always true for characters that need none). */
  buyable: boolean;
  affordable: boolean;
  onUnlock: () => void;
}

function CharacterCard({ character, unlocked, buyable, affordable, onUnlock }: CharacterCardProps) {
  const needs = character.requiredColor;
  return (
    <article
      className={`character-card${unlocked ? '' : ' locked'}`}
      aria-label={`${character.name}${unlocked ? ', unlocked' : ', locked'}`}
    >
      <div className="character-sprite" aria-hidden="true">
        <PixelSprite sprite={HERO_SPRITES[character.id]} frame="idle" size={64} label="" />
      </div>
      <div className="character-info">
        <div className="character-name-row">
          <h5 className="character-name">{character.name}</h5>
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
          <UnlockAction
            unlocked={unlocked}
            cost={character.unlockCost}
            affordable={affordable}
            gateFloor={!buyable && needs ? floorUnlocking(needs) : undefined}
            onUnlock={onUnlock}
          />
        </div>
      </div>
    </article>
  );
}

interface VaultDieCardProps {
  def: VaultDieDef;
  unlocked: boolean;
  /** Its Floor gate is passed. */
  buyable: boolean;
  affordable: boolean;
  onUnlock: () => void;
}

function VaultDieCard({ def, unlocked, buyable, affordable, onUnlock }: VaultDieCardProps) {
  const { die } = def;
  return (
    <article
      className={`character-card vault-die-card${unlocked ? '' : ' locked'}`}
      aria-label={`${die.name} Die${unlocked ? ', unlocked' : ', locked'}`}
    >
      <div className="character-info">
        <div className="character-name-row">
          <h5 className="character-name">{die.name} Die</h5>
          <span className="vault-die-price" aria-label={`Shop price ${def.price} gold`}>
            🪙 {def.price}g in shop
          </span>
        </div>
        <Tip text={dieTip(die.name, die.faces)} focusable>
          <span className="vault-die-faces">
            <DieFaces die={die} />
          </span>
        </Tip>
        <p className="character-desc muted">{def.description}</p>
        <div className="character-action">
          <UnlockAction
            unlocked={unlocked}
            cost={def.unlockCost}
            affordable={affordable}
            gateFloor={buyable ? undefined : vaultDieFloor(die.id)}
            onUnlock={onUnlock}
          />
        </div>
      </div>
    </article>
  );
}
