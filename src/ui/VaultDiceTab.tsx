import { useEffect, useState, type ReactNode } from 'react';
import {
  FINISH_ORDER,
  FINISHES,
  isPaidFinishId,
  STARTER_DIE_ORDER,
  type FinishDieId,
  type FinishId,
} from '../data/cosmetics';
import { DICE, SHOP_DICE } from '../data/dice';
import { isVaultDieId, VAULT_DICE, VAULT_DIE_ORDER, vaultDieFloor, type VaultDieId } from '../data/vault';
import type { DieDefinition } from '../engine';
import { t, tId } from '../i18n';
import { useReducedMotion } from './anim';
import { ChromaAmount, formatChroma } from './ChromaIcon';
import { coinText } from './CoinIcon';
import { DieFaces } from './DieFaces';
import { finishStyle } from './dieFinish';
import { dieTip, formatEssence } from './format';
import { canBuyDie, equippedFinish, isDieUnlocked, isFinishDieUnlocked, isFinishOwned, type MetaSave } from './metaSave';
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
  VaultTileGroup,
  type VaultQuestion,
} from './VaultLayout';

interface VaultDiceTabProps {
  meta: MetaSave;
  selected: FinishDieId;
  onSelect: (id: FinishDieId) => void;
  onAsk: (question: VaultQuestion) => void;
  onUnlock: (id: VaultDieId) => void;
  onBuyFinish: (die: FinishDieId, id: FinishId) => void;
  onEquipFinish: (die: FinishDieId, id: FinishId) => void;
}

/** A die by its id: one of the game's own (Tier 1) or a vault die (Tier 2). */
function finishDie(id: FinishDieId): DieDefinition {
  return isVaultDieId(id) ? VAULT_DICE[id].die : DICE[id];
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

/** One die's tile: its first face in the finish it wears. */
function DieTile({ meta, id, selected, onSelect }: { meta: MetaSave; id: FinishDieId; selected: boolean; onSelect: () => void }) {
  const die = finishDie(id);
  const name = t('vault.dieName', { name: dieName(die) });
  const owned = isFinishDieUnlocked(meta, id);
  let status: string;
  if (!isVaultDieId(id)) status = t('vault.starterDie');
  else if (owned) status = t('vault.unlocked');
  else status = canBuyDie(meta, id) ? t('vault.tileCost', { cost: formatEssence(VAULT_DICE[id].unlockCost) }) : t('vault.tileFloor', { floor: vaultDieFloor(id) });
  return (
    <VaultTile
      selected={selected}
      locked={!owned}
      label={t(owned ? 'vault.cardUnlocked' : 'vault.cardLocked', { name })}
      art={
        <span style={finishStyle(equippedFinish(meta, id))}>
          <PixelDie color={die.faces[0]!} size={32} />
        </span>
      }
      name={name}
      status={status}
      onSelect={onSelect}
    />
  );
}

/** The die's finishes as the option row: Arcane Crystal and the three bought with Chroma. */
function FinishOptions({ meta, id, preview, onPreview }: { meta: MetaSave; id: FinishDieId; preview: FinishId; onPreview: (f: FinishId) => void }) {
  const die = finishDie(id);
  const worn = equippedFinish(meta, id);
  return (
    <VaultOptions title={t('vault.finishes')} note={t('vault.finishesNote')}>
      {FINISH_ORDER.map((finish) => {
        const owned = isFinishOwned(meta, id, finish);
        const { price } = FINISHES[finish];
        const status: { node: ReactNode; text: string } =
          finish === worn
            ? { node: <span className="vault-worn">✓ {t('vault.equipped')}</span>, text: t('vault.equipped') }
            : owned
              ? { node: t('vault.owned'), text: t('vault.owned') }
              : { node: <ChromaAmount amount={price} />, text: formatChroma(price) };
        const name = finishName(finish);
        return (
          <VaultOption
            key={finish}
            selected={finish === preview}
            worn={finish === worn}
            locked={!owned}
            kicker={isPaidFinishId(finish) ? t('vault.finishKicker') : t('vault.defaultKicker')}
            name={name}
            art={
              <span style={finishStyle(finish)}>
                <PixelDie color={die.faces[0]!} size={32} />
              </span>
            }
            status={status.node}
            label={t('vault.optionLabel', { name, status: status.text })}
            onSelect={() => onPreview(finish)}
          />
        );
      })}
    </VaultOptions>
  );
}

interface FinishActionProps {
  meta: MetaSave;
  id: FinishDieId;
  dieUnlock: ReactNode;
  preview: FinishId;
  onAsk: (question: VaultQuestion) => void;
  onBuy: (finish: FinishId) => void;
  onEquip: (finish: FinishId) => void;
}

/**
 * The action bar: a locked vault die's Essence unlock first; then for the previewed finish **✓ Equipped**,
 * **Equip Wood**, or **Unlock Wood · price** in Chroma.
 */
function FinishAction({ meta, id, dieUnlock, preview, onAsk, onBuy, onEquip }: FinishActionProps) {
  const name = finishName(preview);
  if (!isFinishDieUnlocked(meta, id)) {
    return (
      <>
        {dieUnlock}
        {isPaidFinishId(preview) && <p className="muted small vault-action-note">{t('vault.dieFirst', { name: dieName(finishDie(id)) })}</p>}
      </>
    );
  }
  if (preview === equippedFinish(meta, id)) {
    // A button that does nothing, not a tag: the Equip button turns into it, so keyboard focus stays put.
    return (
      <button type="button" className="btn vault-equipped" aria-disabled="true" data-sfx="none">
        ✓ {t('vault.equipped')}
      </button>
    );
  }
  if (isFinishOwned(meta, id, preview)) {
    return (
      <button type="button" className="btn btn-primary vault-equip" onClick={() => onEquip(preview)}>
        {t('vault.equipFinish', { name })}
      </button>
    );
  }
  const { price } = FINISHES[preview];
  const affordable = meta.chroma >= price;
  const amount = <ChromaAmount amount={price} />;
  return (
    <button
      type="button"
      className="btn btn-buy"
      disabled={!affordable}
      onClick={() =>
        onAsk({
          title: t('vault.buyFinishTitle', { name, die: dieName(finishDie(id)) }),
          body: t('vault.buyFinishBody', { chroma: formatChroma(meta.chroma - price) }),
          // Short, so it fits the dialog's half-width button; the title names the finish.
          confirmLabel: tRich('vault.buyButton', { price: amount }),
          confirm: () => onBuy(preview),
        })
      }
    >
      <span className="buy-label-wrap">{tRich('vault.buyFinishButton', { name, price: amount })}</span>
      {!affordable && <span className="buy-reason">{t('vault.notEnoughChroma')}</span>}
    </button>
  );
}

type DieInspectorProps = Omit<VaultDiceTabProps, 'selected' | 'onSelect'> & { id: FinishDieId };

/** The picked die: rolling in the previewed finish, its faces and notes, its finishes, and the action bar. */
function DieInspector({ meta, id, onAsk, onUnlock, onBuyFinish, onEquipFinish }: DieInspectorProps) {
  // Opens on the finish the die wears.
  const [preview, setPreview] = useState<FinishId>(() => equippedFinish(meta, id));
  const size = stageSize(useDesktop(), useWindowSize().height);
  const die = finishDie(id);
  const vault = isVaultDieId(id) ? VAULT_DICE[id] : null;
  const shopPrice = vault?.price ?? SHOP_DICE.find((offer) => offer.die.id === id)?.price;
  const dieUnlock = vault && (
    <EssenceUnlock
      unlocked={isDieUnlocked(meta, vault.die.id)}
      cost={vault.unlockCost}
      affordable={meta.essence >= vault.unlockCost}
      gate={canBuyDie(meta, vault.die.id) ? undefined : t('vault.unlocksAfter', { floor: vaultDieFloor(vault.die.id) })}
      onUnlock={() =>
        onAsk({
          title: t('vault.unlockDie', { name: dieName(die) }),
          body: t('vault.unlockDieBody', { essence: formatEssence(meta.essence - vault.unlockCost) }),
          confirmLabel: t('vault.unlockButton', { essence: formatEssence(vault.unlockCost) }),
          confirm: () => onUnlock(vault.die.id),
        })
      }
    />
  );
  return (
    <VaultInspector
      title={t('vault.dieName', { name: dieName(die) })}
      subtitle={shopPrice === undefined ? t('vault.startingDieOnly') : coinText(t('vault.shopPrice', { price: shopPrice }))}
      stage={
        <VaultStage size={size}>
          <FinishShowcase die={die} finish={preview} size={size} />
        </VaultStage>
      }
      details={
        <>
          <Tip text={dieTip(dieName(die), die.faces)} focusable>
            <span className="vault-die-faces">
              <DieFaces die={die} />
            </span>
          </Tip>
          {vault ? (
            <>
              <p className="muted small vault-desc">{tId(`die.${die.id}.description`)}</p>
              <p className="muted small vault-desc">{t('vault.diceNote')}</p>
            </>
          ) : (
            <p className="muted small vault-desc">{t('vault.starterDieNote')}</p>
          )}
        </>
      }
      options={<FinishOptions meta={meta} id={id} preview={preview} onPreview={setPreview} />}
      action={
        <FinishAction
          meta={meta}
          id={id}
          dieUnlock={dieUnlock}
          preview={preview}
          onAsk={onAsk}
          onBuy={(finish) => onBuyFinish(id, finish)}
          onEquip={(finish) => onEquipFinish(id, finish)}
        />
      }
    />
  );
}

/**
 * The Vault's Dice tab (RULES.md §4, Vault; Chroma & Cosmetics): every die that can wear a finish, in two tiers
 * (the game's own dice, then the vault dice unlocked with Essence), each with its own finish bought with Chroma.
 * The stage rolls the picked die in the previewed finish.
 */
export function VaultDiceTab({ meta, selected, onSelect, ...rest }: VaultDiceTabProps) {
  return (
    <VaultLayout
      picker={
        <VaultPicker title={t('vault.dice')} note={t('vault.diceFinishesNote')}>
          <VaultTileGroup title={t('vault.tierGroup', { tier: 1 })} note={t('vault.starterDice')} />
          {STARTER_DIE_ORDER.map((id) => (
            <DieTile key={id} meta={meta} id={id} selected={id === selected} onSelect={() => onSelect(id)} />
          ))}
          <VaultTileGroup title={t('vault.tierGroup', { tier: 2 })} note={t('vault.vaultDice')} />
          {VAULT_DIE_ORDER.map((id) => (
            <DieTile key={id} meta={meta} id={id} selected={id === selected} onSelect={() => onSelect(id)} />
          ))}
        </VaultPicker>
      }
      // Keyed, so the previewed finish starts as the worn one for each die.
      inspector={<DieInspector key={selected} meta={meta} id={selected} {...rest} />}
    />
  );
}
