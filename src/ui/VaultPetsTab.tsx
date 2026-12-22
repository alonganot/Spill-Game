import { useState, type ReactNode } from 'react';
import type { SkinId } from '../data/cosmetics';
import { floorUnlocking } from '../data/floors';
import { PET_ORDER, PETS, type PetId } from '../data/pets';
import { petSkinSprite, skinVfx } from '../data/sprites';
import { t } from '../i18n';
import { AchievementIcon } from './AchievementIcon';
import { formatEssence } from './format';
import { canBuyPet, earnedAchievements, equippedSkin, isColorUnlocked, isPetUnlocked, type MetaSave } from './metaSave';
import { achievementName, colorName, petKindName, petName } from './names';
import { PetText } from './PetText';
import { PixelSprite } from './PixelSprite';
import { useDesktop, useWindowSize } from './useMediaQuery';
import { EssenceUnlock, stageSize, VaultInspector, VaultLayout, VaultPicker, VaultStage, VaultTile, type VaultQuestion } from './VaultLayout';
import { askSkin, SkinAction, SkinOptions, SkinSprite } from './VaultSkins';

interface VaultPetsTabProps {
  meta: MetaSave;
  selected: PetId;
  onSelect: (id: PetId) => void;
  onAsk: (question: VaultQuestion) => void;
  onUnlock: (id: PetId) => void;
  onBuySkin: (id: SkinId) => void;
  onEquipSkin: (owner: PetId, id: SkinId | null) => void;
}

/**
 * Why a pet can't be bought yet (RULES.md §4, Pets), or undefined once it can: its achievement first, then the
 * paint it needs (Cinder: Gold).
 */
function petGate(meta: MetaSave, id: PetId): string | undefined {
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

/** The achievement icon while that's what a pet waits on, so it's easy to find in the Trophy Room. */
function petGateIcon(meta: MetaSave, id: PetId): ReactNode {
  const { unlockAchievement } = PETS[id];
  if (earnedAchievements(meta).includes(unlockAchievement)) return null;
  return <AchievementIcon id={unlockAchievement} unlocked size={38} />;
}

/** The Vault's Pets tab (RULES.md §4, Pets; Chroma & Cosmetics): unlock with Essence, dress with Chroma. */
export function VaultPetsTab({ meta, selected, onSelect, onAsk, onUnlock, onBuySkin, onEquipSkin }: VaultPetsTabProps) {
  return (
    <VaultLayout
      picker={
        <VaultPicker title={t('vault.pets')} note={t('vault.unlockWithEssence')}>
          {PET_ORDER.map((id) => {
            const unlocked = isPetUnlocked(meta, id);
            const name = petName(id);
            return (
              <VaultTile
                key={id}
                selected={id === selected}
                locked={!unlocked}
                label={t(unlocked ? 'vault.cardUnlocked' : 'vault.cardLocked', { name })}
                art={<PixelSprite sprite={petSkinSprite(id, equippedSkin(meta, id))} frame="idle" size={44} label="" />}
                name={name}
                status={unlocked ? t('vault.unlocked') : t('vault.tileCost', { cost: formatEssence(PETS[id].unlockCost) })}
                onSelect={() => onSelect(id)}
              />
            );
          })}
        </VaultPicker>
      }
      inspector={
        <PetInspector key={selected} meta={meta} id={selected} onAsk={onAsk} onUnlock={onUnlock} onBuySkin={onBuySkin} onEquipSkin={onEquipSkin} />
      }
    />
  );
}

function PetInspector({ meta, id, onAsk, onUnlock, onBuySkin, onEquipSkin }: Omit<VaultPetsTabProps, 'selected' | 'onSelect'> & { id: PetId }) {
  const [preview, setPreview] = useState<SkinId | null>(() => equippedSkin(meta, id));
  const size = stageSize(useDesktop(), useWindowSize().height);
  const def = PETS[id];
  const name = petName(id);
  const unlocked = isPetUnlocked(meta, id);
  return (
    <VaultInspector
      title={name}
      subtitle={petKindName(def.kind)}
      stage={
        <VaultStage size={size}>
          <SkinSprite sprite={petSkinSprite(id, preview)} vfx={skinVfx(id, preview)} size={size} />
        </VaultStage>
      }
      details={<PetText id={id} />}
      options={
        <SkinOptions
          meta={meta}
          owner={id}
          preview={preview}
          onPreview={setPreview}
          art={(skin) => <SkinSprite sprite={petSkinSprite(id, skin)} vfx={skinVfx(id, skin)} size={44} />}
        />
      }
      action={
        <SkinAction
          meta={meta}
          owner={id}
          ownerName={name}
          ownerUnlocked={unlocked}
          ownerUnlock={
            <EssenceUnlock
              unlocked={unlocked}
              cost={def.unlockCost}
              affordable={meta.essence >= def.unlockCost}
              gate={petGate(meta, id)}
              gateIcon={petGateIcon(meta, id)}
              onUnlock={() =>
                onAsk({
                  title: t('vault.unlockPet', { name }),
                  body: t('vault.unlockPetBody', { essence: formatEssence(meta.essence - def.unlockCost) }),
                  confirmLabel: t('vault.unlockButton', { essence: formatEssence(def.unlockCost) }),
                  confirm: () => onUnlock(id),
                })
              }
            />
          }
          preview={preview}
          onBuy={(skin) => askSkin(meta, skin, onAsk, () => onBuySkin(skin))}
          onEquip={(skin) => onEquipSkin(id, skin)}
        />
      }
    />
  );
}
