import { useState, type CSSProperties, type ReactNode } from 'react';
import { CHARACTER_ORDER, characterFloor, CHARACTERS, type CharacterDef, type CharacterId, type CharacterTier } from '../data/characters';
import { floorUnlocking, type ArenaId, type FloorId } from '../data/floors';
import { PET_ORDER, PETS, type PetDef, type PetId } from '../data/pets';
import { HERO_SPRITES, petSprite } from '../data/sprites';
import { VAULT_DICE, VAULT_DIE_ORDER, vaultDieFloor, type VaultDieDef, type VaultDieId } from '../data/vault';
import { AchievementIcon } from './AchievementIcon';
import { ConfirmDialog } from './ConfirmDialog';
import { DieFaces } from './DieFaces';
import { CharacterFloorMedals } from './FloorMedals';
import { t, tId } from '../i18n';
import { dieTip, formatEssence } from './format';
import { achievementName, characterDescription, characterName, colorName, dieName, petKindName, petName } from './names';
import {
  canBuyCharacter,
  canBuyDie,
  canBuyPet,
  earnedAchievements,
  isColorUnlocked,
  isDieUnlocked,
  isPetUnlocked,
  isUnlocked,
  type MetaSave,
} from './metaSave';
import { PetText } from './PetText';
import { PixelSprite } from './PixelSprite';
import { Tip } from './Tooltip';
import { useDesktop } from './useMediaQuery';
import { coinText } from './CoinIcon';

interface VaultScreenProps {
  meta: MetaSave;
  /** The Arena of the run in progress (1 when there is none): during an Arena 2 run the screen takes its warm look (DESIGN.md §2.6). */
  arena?: ArenaId;
  /** Spends the character's cost. */
  onUnlockCharacter: (id: CharacterId) => void;
  /** Spends the die's cost; it joins the shop's dice in later runs. */
  onUnlockDie: (id: VaultDieId) => void;
  /** Spends the pet's cost; it can then be picked on the New run screen. */
  onUnlockPet: (id: PetId) => void;
  onBack: () => void;
}

/** The Vault's character rows: the starter (tier 0) leads the Tier 1 row rather than sitting alone. */
const TIERS: readonly CharacterTier[] = [1, 2];

function tierTitle(tier: CharacterTier): string {
  return t('vault.tier', { tier });
}

/** The characters shown in a tier's row: Tier 1 also holds the starter, first. */
function inTierRow(id: CharacterId, tier: CharacterTier): boolean {
  const own = CHARACTERS[id].tier;
  return own === tier || (tier === 1 && own === 0);
}

/** Something waiting for the unlock confirm: what it is, its name and cost, and what confirming does. */
interface Pending {
  kind: 'character' | 'die' | 'pet';
  name: string;
  cost: number;
  unlock: () => void;
}

/**
 * Every Essence unlock in one place (RULES.md §4, Characters and Vault): the
 * characters, the pets (RULES.md §4, Pets), then the vault dice. Unlocking only; the
 * character and pet for a run are picked on the New run screen.
 */
export function VaultScreen({ meta, arena = 1, onUnlockCharacter, onUnlockDie, onUnlockPet, onBack }: VaultScreenProps) {
  const [pending, setPending] = useState<Pending | null>(null);

  return (
    <main className={`screen character-select vault${arena === 2 ? ' arena-2' : ''}`} aria-labelledby="vault-title">
      <header className="character-head">
        <button type="button" className="icon-btn" aria-label={t('ui.back')} onClick={onBack}>
          ←
        </button>
        <h2 id="vault-title">{t('vault.title')}</h2>
        <span className="essence-balance" aria-label={t('ui.essence', { amount: meta.essence })}>
          {formatEssence(meta.essence)}
        </span>
      </header>

      <section className="vault-section" aria-labelledby="vault-characters">
        <h3 id="vault-characters" className="vault-title">
          {t('vault.characters')}
        </h3>
        {TIERS.map((tier) => (
          <section key={tier} className="character-tier" aria-label={tierTitle(tier)}>
            <h4 className="subhead tier-title">{tierTitle(tier)}</h4>
            <VaultRow
              label={tierTitle(tier)}
              items={CHARACTER_ORDER.filter((id) => inTierRow(id, tier)).map((id) => ({
                key: id,
                node: (
                  <CharacterCard
                    character={CHARACTERS[id]}
                    unlocked={isUnlocked(meta, id)}
                    clearedFloors={meta.characterFloorClears[id] ?? []}
                    buyable={canBuyCharacter(meta, id)}
                    affordable={meta.essence >= CHARACTERS[id].unlockCost}
                    onUnlock={() =>
                      setPending({
                        kind: 'character',
                        name: characterName(id),
                        cost: CHARACTERS[id].unlockCost,
                        unlock: () => onUnlockCharacter(id),
                      })
                    }
                  />
                ),
              }))}
            />
          </section>
        ))}
      </section>

      <section className="vault-section" aria-labelledby="vault-pets">
        <h3 id="vault-pets" className="vault-title">
          {t('vault.pets')}
        </h3>
        <p className="muted small vault-note">{t('vault.petsNote')}</p>
        <VaultRow
          label={t('vault.pets')}
          className="vault-pets"
          items={PET_ORDER.map((id) => ({
            key: id,
            node: (
              <VaultPetCard
                def={PETS[id]}
                unlocked={isPetUnlocked(meta, id)}
                gate={petGate(meta, id)}
                gateIcon={petGateIcon(meta, id)}
                affordable={meta.essence >= PETS[id].unlockCost}
                onUnlock={() =>
                  setPending({ kind: 'pet', name: petName(id), cost: PETS[id].unlockCost, unlock: () => onUnlockPet(id) })
                }
              />
            ),
          }))}
        />
      </section>

      <section className="vault-section" aria-labelledby="vault-dice">
        <h3 id="vault-dice" className="vault-title">
          {t('vault.dice')}
        </h3>
        <p className="muted small vault-note">
          {t('vault.diceNote')}
        </p>
        <VaultRow
          label={t('vault.dice')}
          className="vault-dice"
          items={VAULT_DIE_ORDER.map((id) => ({
            key: id,
            node: (
              <VaultDieCard
                def={VAULT_DICE[id]}
                unlocked={isDieUnlocked(meta, id)}
                buyable={canBuyDie(meta, id)}
                affordable={meta.essence >= VAULT_DICE[id].unlockCost}
                onUnlock={() =>
                  setPending({
                    kind: 'die',
                    name: dieName(VAULT_DICE[id].die),
                    cost: VAULT_DICE[id].unlockCost,
                    unlock: () => onUnlockDie(id),
                  })
                }
              />
            ),
          }))}
        />
      </section>

      {pending && (
        <ConfirmDialog
          title={t(CONFIRM_TITLE[pending.kind], { name: pending.name })}
          body={t(CONFIRM_BODY[pending.kind], {
            essence: formatEssence(meta.essence - pending.cost),
          })}
          confirmLabel={t('vault.unlockButton', { essence: formatEssence(pending.cost) })}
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

const CONFIRM_TITLE = { character: 'vault.unlockCharacter', die: 'vault.unlockDie', pet: 'vault.unlockPet' } as const;
const CONFIRM_BODY = { character: 'vault.unlockBody', die: 'vault.unlockDieBody', pet: 'vault.unlockPetBody' } as const;

/** The icon of the achievement a pet still waits on (RULES.md §4, Pets), or null once it's earned. */
function petGateIcon(meta: MetaSave, id: PetId): ReactNode {
  const { unlockAchievement } = PETS[id];
  if (earnedAchievements(meta).includes(unlockAchievement)) return null;
  return <AchievementIcon id={unlockAchievement} unlocked size={38} />;
}

/**
 * Why a pet can't be bought yet (RULES.md §4, Pets), or undefined once it can: its achievement
 * first, then the paint it needs (Cinder: Gold).
 */
function petGate(meta: MetaSave, id: PetId): string | undefined {
  // Whether it's gated comes from the same rule the unlock uses; this only picks the reason.
  if (canBuyPet(meta, id)) return undefined;
  const { unlockAchievement, requiredColor } = PETS[id];
  if (!earnedAchievements(meta).includes(unlockAchievement)) {
    return t('vault.needsAchievement', { achievement: achievementName(unlockAchievement) });
  }
  if (requiredColor !== undefined && !isColorUnlocked(meta, requiredColor)) {
    return t('vault.needsPaint', { color: colorName(requiredColor), floor: floorUnlocking(requiredColor) });
  }
  return t('vault.cardLocked', { name: petName(id) });
}

/** Cards shown at once in a Vault row: three on desktop, one on phones. */
const ROW_SIZE_DESKTOP = 3;
const ROW_SIZE_PHONE = 1;

/**
 * One row of Vault cards: a window of up to three that wraps around the group,
 * with ◀ ▶ always available to move it one card at a time. A row that fits
 * shows no arrows.
 */
function VaultRow({ label, items, className = '' }: { label: string; items: readonly { key: string; node: ReactNode }[]; className?: string }) {
  const size = useDesktop() ? ROW_SIZE_DESKTOP : ROW_SIZE_PHONE;
  const [start, setStart] = useState(0);
  const count = items.length;
  const paged = count > size;
  const first = paged ? ((start % count) + count) % count : 0;
  const shown = paged ? Array.from({ length: size }, (_, i) => items[(first + i) % count]!) : items;
  const move = (step: number) => setStart((first + step + count) % count);
  return (
    <div className={`vault-row${paged ? ' paged' : ''}`}>
      {paged && (
        <button type="button" className="carousel-arrow vault-row-arrow" aria-label={t('vault.prevIn', { row: label })} onClick={() => move(-1)}>
          <span className="carousel-arrow-icon" aria-hidden="true" />
        </button>
      )}
      <ul className={`character-cards vault-row-cards ${className}`} style={{ '--row-size': size } as CSSProperties} aria-live="polite">
        {shown.map((item) => (
          <li key={item.key}>{item.node}</li>
        ))}
      </ul>
      {paged && (
        <button type="button" className="carousel-arrow carousel-arrow-next vault-row-arrow" aria-label={t('vault.nextIn', { row: label })} onClick={() => move(1)}>
          <span className="carousel-arrow-icon" aria-hidden="true" />
        </button>
      )}
      {paged && (
        <p className="vault-row-count muted small" aria-hidden="true">
          {first + 1} / {count}
        </p>
      )}
    </div>
  );
}

/** An Unlock button in Essence, or the reason it can't be pressed yet; "Unlocked" once owned. */
function UnlockAction(props: {
  unlocked: boolean;
  cost: number;
  affordable: boolean;
  /** Why it can't be bought yet; undefined when it isn't gated (or the gate is passed). */
  gate?: string;
  /** Art for the gate, drawn at the button's left (a pet's achievement icon). */
  gateIcon?: ReactNode;
  onUnlock: () => void;
}) {
  const { unlocked, cost, affordable, gate, gateIcon, onUnlock } = props;
  if (unlocked) return <span className="character-selected-tag">{t('vault.unlocked')}</span>;
  const text = (
    <>
      {t('vault.unlockButton', { essence: formatEssence(cost) })}
      {gate !== undefined ? (
        <span className="buy-reason">{gate}</span>
      ) : (
        !affordable && <span className="buy-reason">{t('vault.notEnoughEssence')}</span>
      )}
    </>
  );
  const icon = gate !== undefined ? gateIcon : undefined;
  return (
    <button type="button" className={`btn btn-buy${icon ? ' btn-buy-icon' : ''}`} disabled={!affordable || gate !== undefined} onClick={onUnlock}>
      {icon ? (
        <>
          {icon}
          <span className="btn-buy-text">{text}</span>
        </>
      ) : (
        text
      )}
    </button>
  );
}

interface CharacterCardProps {
  character: CharacterDef;
  unlocked: boolean;
  /** The Floors won with it, shown as medals. */
  clearedFloors: readonly FloorId[];
  /** Its paint is unlocked, so it can be bought (always true for characters that need none). */
  buyable: boolean;
  affordable: boolean;
  onUnlock: () => void;
}

function CharacterCard({ character, unlocked, clearedFloors, buyable, affordable, onUnlock }: CharacterCardProps) {
  return (
    <article
      className={`character-card${unlocked ? '' : ' locked'}`}
      aria-label={t(unlocked ? 'vault.cardUnlocked' : 'vault.cardLocked', { name: characterName(character.id) })}
    >
      <div className="character-sprite" aria-hidden="true">
        <PixelSprite sprite={HERO_SPRITES[character.id]} frame="idle" size={66} label="" />
      </div>
      <div className="character-info">
        <div className="character-name-row">
          <h5 className="character-name">{characterName(character.id)}</h5>
          <span className="character-hp" aria-label={t('newRun.maxHp', { hp: character.maxHp })}>
            ❤ {character.maxHp}
          </span>
        </div>
        <CharacterFloorMedals clearedFloors={clearedFloors} characterName={characterName(character.id)} />
        <p className="character-desc muted">{characterDescription(character.id)}</p>
        <ul className="character-dice" aria-label={t('newRun.startingDice')}>
          {character.dice.map((die, i) => (
            <li key={i} className="character-die">
              <span className="die-name">{dieName(die)}</span>
              <DieFaces die={die} />
            </li>
          ))}
        </ul>
        <div className="character-action">
          <UnlockAction
            unlocked={unlocked}
            cost={character.unlockCost}
            affordable={affordable}
            gate={buyable ? undefined : t('vault.unlocksAfter', { floor: characterFloor(character) })}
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
      aria-label={t(unlocked ? 'vault.cardUnlocked' : 'vault.cardLocked', { name: t('vault.dieName', { name: dieName(die) }) })}
    >
      <div className="character-info">
        <div className="character-name-row">
          <h5 className="character-name">{t('vault.dieName', { name: dieName(die) })}</h5>
          <span className="vault-die-price" aria-label={t('vault.shopPriceLabel', { price: def.price })}>
            {coinText(t('vault.shopPrice', { price: def.price }))}
          </span>
        </div>
        <Tip text={dieTip(dieName(die), die.faces)} focusable>
          <span className="vault-die-faces">
            <DieFaces die={die} />
          </span>
        </Tip>
        <p className="character-desc muted">{tId(`die.${die.id}.description`)}</p>
        <div className="character-action">
          <UnlockAction
            unlocked={unlocked}
            cost={def.unlockCost}
            affordable={affordable}
            gate={buyable ? undefined : t('vault.unlocksAfter', { floor: vaultDieFloor(die.id) })}
            onUnlock={onUnlock}
          />
        </div>
      </div>
    </article>
  );
}

interface VaultPetCardProps {
  def: PetDef;
  unlocked: boolean;
  /** Why it can't be bought yet (its achievement, or its paint); undefined once it can. */
  gate: string | undefined;
  /** The achievement's icon while that's the gate, so it's easy to find in the Trophy Room. */
  gateIcon: ReactNode;
  affordable: boolean;
  onUnlock: () => void;
}

/** A pet in the Vault: its name, how it works, its effect and drawback, and the unlock (RULES.md §4, Pets). */
function VaultPetCard({ def, unlocked, gate, gateIcon, affordable, onUnlock }: VaultPetCardProps) {
  const name = petName(def.id);
  return (
    <article
      className={`character-card vault-pet-card${unlocked ? '' : ' locked'}`}
      aria-label={t(unlocked ? 'vault.cardUnlocked' : 'vault.cardLocked', { name })}
    >
      <div className="character-sprite" aria-hidden="true">
        <PixelSprite sprite={petSprite(def.id)} frame="idle" size={66} label="" />
      </div>
      <div className="character-info">
        <div className="character-name-row">
          <h5 className="character-name">{name}</h5>
          <span className="pet-kind">{petKindName(def.kind)}</span>
        </div>
        <PetText id={def.id} />
        <div className="character-action">
          <UnlockAction unlocked={unlocked} cost={def.unlockCost} affordable={affordable} gate={gate} gateIcon={gateIcon} onUnlock={onUnlock} />
        </div>
      </div>
    </article>
  );
}
