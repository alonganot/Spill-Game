import { useState } from 'react';
import { CHARACTER_ORDER, characterFloor, CHARACTERS, type CharacterId } from '../data/characters';
import { hasSkins, type SkinId, type SkinnedCharacterId } from '../data/cosmetics';
import { heroSkinSprite, skinVfx } from '../data/sprites';
import { t } from '../i18n';
import { DieFaces } from './DieFaces';
import { CharacterFloorMedals } from './FloorMedals';
import { formatEssence } from './format';
import { canBuyCharacter, equippedSkin, isUnlocked, type MetaSave } from './metaSave';
import { characterDescription, characterName, dieName } from './names';
import { PixelSprite } from './PixelSprite';
import { useDesktop, useWindowSize } from './useMediaQuery';
import { EssenceUnlock, stageSize, VaultInspector, VaultLayout, VaultPicker, VaultStage, VaultTile, VaultTileGroup, type VaultQuestion } from './VaultLayout';
import { askSkin, SkinAction, SkinOptions, SkinSprite } from './VaultSkins';

interface VaultCharactersTabProps {
  meta: MetaSave;
  selected: CharacterId;
  onSelect: (id: CharacterId) => void;
  onAsk: (question: VaultQuestion) => void;
  onUnlock: (id: CharacterId) => void;
  onBuySkin: (id: SkinId) => void;
  onEquipSkin: (owner: SkinnedCharacterId, id: SkinId | null) => void;
}

/** The picker's groups: Tier 1 (led by the free starter, tier 0), Tier 2, and Tier 3 (the Spillmaster). */
const PICKER_TIERS = [1, 2, 3] as const;

/** Why a locked character can't be bought yet (its Floor), or undefined. */
function characterGate(meta: MetaSave, id: CharacterId): string | undefined {
  return canBuyCharacter(meta, id) ? undefined : t('vault.unlocksAfter', { floor: characterFloor(CHARACTERS[id]) });
}

/** The Vault's Characters tab (RULES.md §4, Characters; Chroma & Cosmetics): unlock with Essence, dress with Chroma. */
export function VaultCharactersTab({ meta, selected, onSelect, onAsk, onUnlock, onBuySkin, onEquipSkin }: VaultCharactersTabProps) {
  return (
    <VaultLayout
      picker={
        <VaultPicker title={t('vault.characters')}>
          {PICKER_TIERS.flatMap((tier) => [
            <VaultTileGroup key={`tier-${tier}`} title={t('vault.tierGroup', { tier })} />,
            ...CHARACTER_ORDER.filter((id) => Math.max(1, CHARACTERS[id].tier) === tier).map((id) => {
              const unlocked = isUnlocked(meta, id);
              const gate = unlocked ? undefined : characterGate(meta, id);
              const name = characterName(id);
              return (
                <VaultTile
                  key={id}
                  selected={id === selected}
                  locked={!unlocked}
                  label={t(unlocked ? 'vault.cardUnlocked' : 'vault.cardLocked', { name })}
                  art={<PixelSprite sprite={heroSkinSprite(id, equippedSkin(meta, id))} frame="idle" size={44} label="" />}
                  name={name}
                  status={
                    unlocked
                      ? t('vault.unlocked')
                      : gate !== undefined
                        ? t('vault.tileFloor', { floor: characterFloor(CHARACTERS[id]) })
                        : t('vault.tileCost', { cost: formatEssence(CHARACTERS[id].unlockCost) })
                  }
                  onSelect={() => onSelect(id)}
                />
              );
            }),
          ])}
        </VaultPicker>
      }
      // Keyed, so the previewed look starts as the worn one for each character.
      inspector={
        <CharacterInspector
          key={selected}
          meta={meta}
          id={selected}
          onAsk={onAsk}
          onUnlock={onUnlock}
          onBuySkin={onBuySkin}
          onEquipSkin={onEquipSkin}
        />
      }
    />
  );
}

function CharacterInspector({
  meta,
  id,
  onAsk,
  onUnlock,
  onBuySkin,
  onEquipSkin,
}: Omit<VaultCharactersTabProps, 'selected' | 'onSelect'> & { id: CharacterId }) {
  const [preview, setPreview] = useState<SkinId | null>(() => equippedSkin(meta, id));
  const size = stageSize(useDesktop(), useWindowSize().height);
  const character = CHARACTERS[id];
  const name = characterName(id);
  const unlocked = isUnlocked(meta, id);
  const gate = characterGate(meta, id);
  const unlock = (
    <EssenceUnlock
      unlocked={unlocked}
      cost={character.unlockCost}
      affordable={meta.essence >= character.unlockCost}
      gate={gate}
      onUnlock={() =>
        onAsk({
          title: t('vault.unlockCharacter', { name }),
          body: t('vault.unlockBody', { essence: formatEssence(meta.essence - character.unlockCost) }),
          confirmLabel: t('vault.unlockButton', { essence: formatEssence(character.unlockCost) }),
          confirm: () => onUnlock(id),
        })
      }
    />
  );
  // A character with no skins has no Wardrobe, and nothing to equip: just its unlock.
  const skinned = hasSkins(id) ? id : null;
  return (
    <VaultInspector
      title={name}
      subtitle={<CharacterFloorMedals clearedFloors={meta.characterFloorClears[id] ?? []} characterName={name} />}
      stage={
        <VaultStage size={size}>
          <SkinSprite sprite={heroSkinSprite(id, preview)} vfx={skinVfx(id, preview)} size={size} />
        </VaultStage>
      }
      details={
        <>
          <p className="vault-stat">
            <span aria-hidden="true">❤</span> {t('newRun.maxHp', { hp: character.maxHp })}
          </p>
          <p className="muted small vault-desc">{characterDescription(id)}</p>
          <ul className="character-dice vault-dice-list" aria-label={t('newRun.startingDice')}>
            {character.dice.map((die, i) => (
              <li key={i} className="character-die">
                <span className="die-name">{dieName(die)}</span>
                <DieFaces die={die} />
              </li>
            ))}
          </ul>
        </>
      }
      options={
        skinned && (
          <SkinOptions
            meta={meta}
            owner={skinned}
            preview={preview}
            onPreview={setPreview}
            art={(skin) => <SkinSprite sprite={heroSkinSprite(id, skin)} vfx={skinVfx(id, skin)} size={44} />}
          />
        )
      }
      action={
        skinned ? (
          <SkinAction
            meta={meta}
            owner={skinned}
            ownerName={name}
            ownerUnlocked={unlocked}
            ownerUnlock={unlock}
            preview={preview}
            onBuy={(skin) => askSkin(meta, skin, onAsk, () => onBuySkin(skin))}
            onEquip={(skin) => onEquipSkin(skinned, skin)}
          />
        ) : (
          unlock
        )
      }
    />
  );
}
