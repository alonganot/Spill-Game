import { VAULT_DICE, VAULT_DIE_ORDER, vaultDieFloor, type VaultDieId } from '../data/vault';
import { t, tId } from '../i18n';
import { coinText } from './CoinIcon';
import { DieFaces } from './DieFaces';
import { dieTip, formatEssence } from './format';
import { canBuyDie, isDieUnlocked, type MetaSave } from './metaSave';
import { dieName } from './names';
import { PixelDie } from './PixelDie';
import { Tip } from './Tooltip';
import { useDesktop, useWindowSize } from './useMediaQuery';
import { EssenceUnlock, stageSize, VaultInspector, VaultLayout, VaultPicker, VaultStage, VaultTile, type VaultQuestion } from './VaultLayout';

interface VaultDiceTabProps {
  meta: MetaSave;
  selected: VaultDieId;
  onSelect: (id: VaultDieId) => void;
  onAsk: (question: VaultQuestion) => void;
  onUnlock: (id: VaultDieId) => void;
}

/**
 * The Vault's Dice tab (RULES.md §4, Vault): the vault dice, unlocked with Essence into later runs' shops, on the
 * shared layout. Dice finishes join it as the option row in Milestone 24 Stage 5.
 */
export function VaultDiceTab({ meta, selected, onSelect, onAsk, onUnlock }: VaultDiceTabProps) {
  const size = stageSize(useDesktop(), useWindowSize().height);
  const def = VAULT_DICE[selected];
  const { die } = def;
  const fullName = t('vault.dieName', { name: dieName(die) });
  const unlocked = isDieUnlocked(meta, selected);
  return (
    <VaultLayout
      picker={
        <VaultPicker title={t('vault.vaultDice')} note={t('vault.unlockWithEssence')}>
          {VAULT_DIE_ORDER.map((id) => {
            const { die: tileDie, unlockCost } = VAULT_DICE[id];
            const name = t('vault.dieName', { name: dieName(tileDie) });
            const owned = isDieUnlocked(meta, id);
            return (
              <VaultTile
                key={id}
                selected={id === selected}
                locked={!owned}
                label={t(owned ? 'vault.cardUnlocked' : 'vault.cardLocked', { name })}
                art={<PixelDie color={tileDie.faces[0]!} size={32} />}
                name={name}
                status={
                  owned
                    ? t('vault.unlocked')
                    : canBuyDie(meta, id)
                      ? t('vault.tileCost', { cost: formatEssence(unlockCost) })
                      : t('vault.tileFloor', { floor: vaultDieFloor(id) })
                }
                onSelect={() => onSelect(id)}
              />
            );
          })}
        </VaultPicker>
      }
      inspector={
        <VaultInspector
          title={fullName}
          subtitle={coinText(t('vault.shopPrice', { price: def.price }))}
          stage={
            <VaultStage size={size}>
              {/* Its first face, as it would land in a fight: about half the hero's height. */}
              <PixelDie color={die.faces[0]!} size={Math.round(size / 2)} />
            </VaultStage>
          }
          details={
            <>
              <Tip text={dieTip(dieName(die), die.faces)} focusable>
                <span className="vault-die-faces">
                  <DieFaces die={die} />
                </span>
              </Tip>
              <p className="muted small vault-desc">{tId(`die.${die.id}.description`)}</p>
              <p className="muted small vault-desc">{t('vault.diceNote')}</p>
            </>
          }
          action={
            <EssenceUnlock
              unlocked={unlocked}
              cost={def.unlockCost}
              affordable={meta.essence >= def.unlockCost}
              gate={canBuyDie(meta, selected) ? undefined : t('vault.unlocksAfter', { floor: vaultDieFloor(die.id) })}
              onUnlock={() =>
                onAsk({
                  title: t('vault.unlockDie', { name: dieName(die) }),
                  body: t('vault.unlockDieBody', { essence: formatEssence(meta.essence - def.unlockCost) }),
                  confirmLabel: t('vault.unlockButton', { essence: formatEssence(def.unlockCost) }),
                  confirm: () => onUnlock(selected),
                })
              }
            />
          }
        />
      }
    />
  );
}
