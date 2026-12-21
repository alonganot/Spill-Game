import { useEffect, useState, type ReactNode } from 'react';
import { FINISH_ORDER, FINISHES, type FinishId } from '../data/cosmetics';
import { VAULT_DICE, VAULT_DIE_ORDER, vaultDieFloor, type VaultDieId } from '../data/vault';
import type { DieDefinition } from '../engine';
import { t, tId } from '../i18n';
import { useReducedMotion } from './anim';
import { ChromaAmount, formatChroma } from './ChromaIcon';
import { coinText } from './CoinIcon';
import { DieFaces } from './DieFaces';
import { finishStyle } from './dieFinish';
import { dieTip, formatEssence } from './format';
import { buyFinish, canBuyDie, isDieUnlocked, isFinishOwned, type MetaSave } from './metaSave';
import { dieName, finishName } from './names';
import { PixelDie, ShowcaseDie } from './PixelDie';
import { tRich } from './rich';
import { Tip } from './Tooltip';
import { useDesktop, useWindowSize } from './useMediaQuery';
import {
  EssenceUnlock,
  stageSize,
  VaultInspector,
  VaultLayout,
  VaultOption,
  VaultOptions,
  VaultPicker,
  VaultStage,
  VaultTile,
  type VaultQuestion,
} from './VaultLayout';

interface VaultDiceTabProps {
  meta: MetaSave;
  selected: VaultDieId;
  onSelect: (id: VaultDieId) => void;
  /** The finish on the stage. */
  finish: FinishId;
  onPreviewFinish: (id: FinishId) => void;
  onAsk: (question: VaultQuestion) => void;
  onUnlock: (id: VaultDieId) => void;
  onBuyFinish: (id: FinishId) => void;
  onEquipFinish: (id: FinishId) => void;
}

/** How often the stage's die rolls again, in ms. */
const SHOWCASE_ROLL_MS = 3200;

/** The picked die rolling in a finish, its six faces beside it (DESIGN.md §7, Vault: Dice). */
function FinishShowcase({ die, finish, size }: { die: DieDefinition; finish: FinishId; size: number }) {
  const reducedMotion = useReducedMotion();
  const [roll, setRoll] = useState(0);
  useEffect(() => {
    if (reducedMotion) return;
    const timer = setInterval(() => setRoll((n) => n + 1), SHOWCASE_ROLL_MS);
    return () => clearInterval(timer);
  }, [reducedMotion]);
  const faceSize = size >= 176 ? 32 : 24;
  return (
    <span className="vault-finish-show" style={finishStyle(finish)}>
      {/* About half the hero's height, as it would land in a fight; a new pick rolls it again. */}
      <ShowcaseDie key={`${die.id}.${finish}.${roll}`} die={die} size={Math.round(size / 2)} />
      <span className="vault-finish-faces">
        {die.faces.map((face, i) => (
          <PixelDie key={i} color={face} size={faceSize} />
        ))}
      </span>
    </span>
  );
}

/** The finishes as the option row: Arcane Crystal and the three bought with Chroma. */
function FinishOptions({ meta, die, preview, onPreview }: { meta: MetaSave; die: DieDefinition; preview: FinishId; onPreview: (id: FinishId) => void }) {
  return (
    <VaultOptions title={t('vault.finishes')} note={t('vault.finishesNote')}>
      {FINISH_ORDER.map((id) => {
        const worn = id === meta.equippedFinish;
        const owned = isFinishOwned(meta, id);
        const { price } = FINISHES[id];
        const status: { node: ReactNode; text: string } = worn
          ? { node: <span className="vault-worn">✓ {t('vault.equipped')}</span>, text: t('vault.equipped') }
          : owned
            ? { node: t('vault.owned'), text: t('vault.owned') }
            : { node: <ChromaAmount amount={price} />, text: formatChroma(price) };
        const name = finishName(id);
        return (
          <VaultOption
            key={id}
            selected={id === preview}
            worn={worn}
            locked={!owned}
            kicker={FINISHES[id].tokens ? t('vault.finishKicker') : t('vault.defaultKicker')}
            name={name}
            art={
              <span style={finishStyle(id)}>
                <PixelDie color={die.faces[0]!} size={32} />
              </span>
            }
            status={status.node}
            label={t('vault.optionLabel', { name, status: status.text })}
            onSelect={() => onPreview(id)}
          />
        );
      })}
    </VaultOptions>
  );
}

interface FinishActionProps {
  meta: MetaSave;
  preview: FinishId;
  onAsk: (question: VaultQuestion) => void;
  onBuy: (id: FinishId) => void;
  onEquip: (id: FinishId) => void;
}

/** The previewed finish's button: **✓ Equipped**, **Equip Wood**, or **Unlock Wood · price** in Chroma. */
function FinishAction({ meta, preview, onAsk, onBuy, onEquip }: FinishActionProps) {
  const name = finishName(preview);
  if (preview === meta.equippedFinish) {
    // A button that does nothing, not a tag: the Equip button turns into it, so keyboard focus stays put.
    return (
      <button type="button" className="btn vault-equipped" aria-disabled="true" data-sfx="none">
        ✓ {t('vault.equipped')}
      </button>
    );
  }
  if (isFinishOwned(meta, preview)) {
    return (
      <button type="button" className="btn btn-primary vault-equip" onClick={() => onEquip(preview)}>
        {t('vault.equipFinish', { name })}
      </button>
    );
  }
  const { price } = FINISHES[preview];
  const affordable = buyFinish(meta, preview) !== null;
  const label = tRich('vault.buyFinishButton', { name, price: <ChromaAmount amount={price} /> });
  return (
    <button
      type="button"
      className="btn btn-buy"
      disabled={!affordable}
      onClick={() =>
        onAsk({
          title: t('vault.buyFinishTitle', { name }),
          body: t('vault.buyFinishBody', { chroma: formatChroma(meta.chroma - price) }),
          confirmLabel: label,
          confirm: () => onBuy(preview),
        })
      }
    >
      <span>{label}</span>
      {!affordable && <span className="buy-reason">{t('vault.notEnoughChroma')}</span>}
    </button>
  );
}

/**
 * The Vault's Dice tab (RULES.md §4, Vault; Chroma & Cosmetics): the vault dice, unlocked with Essence into later
 * runs' shops, and the dice finishes every die wears, bought with Chroma. The stage rolls the picked die in the
 * previewed finish.
 */
export function VaultDiceTab({ meta, selected, onSelect, finish, onPreviewFinish, onAsk, onUnlock, onBuyFinish, onEquipFinish }: VaultDiceTabProps) {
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
              <FinishShowcase die={die} finish={finish} size={size} />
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
              {/* The die's own unlock, apart from the finish's button in the action bar. */}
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
            </>
          }
          options={<FinishOptions meta={meta} die={die} preview={finish} onPreview={onPreviewFinish} />}
          action={<FinishAction meta={meta} preview={finish} onAsk={onAsk} onBuy={onBuyFinish} onEquip={onEquipFinish} />}
        />
      }
    />
  );
}
