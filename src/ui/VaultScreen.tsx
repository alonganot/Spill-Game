import { useState } from 'react';
import type { CharacterId } from '../data/characters';
import { CHROMA, STARTER_DIE_ORDER, type FinishDieId, type FinishId, type SkinId, type SkinOwner } from '../data/cosmetics';
import type { ArenaId } from '../data/floors';
import { PET_ORDER, type PetId } from '../data/pets';
import type { VaultDieId } from '../data/vault';
import type { DayKey } from '../engine';
import { formatNumber, t } from '../i18n';
import { AdButton } from './AdButton';
import { ChromaAmount, formatChroma } from './ChromaIcon';
import { ConfirmDialog } from './ConfirmDialog';
import { ConvertDialog } from './ConvertDialog';
import { formatEssence } from './format';
import { chromaAdsLeft, type MetaSave } from './metaSave';
import { tRich } from './rich';
import { Tabs, type TabItem } from './Tabs';
import { VaultCharactersTab } from './VaultCharactersTab';
import { VaultDiceTab } from './VaultDiceTab';
import type { VaultQuestion } from './VaultLayout';
import { VaultPetsTab } from './VaultPetsTab';
import './vault.css';

interface VaultScreenProps {
  meta: MetaSave;
  /** The player's local day: a few ads a day pay Chroma. */
  today: DayKey;
  /** The Arena of the run in progress (1 when there is none): during an Arena 2 run the screen takes its warm look (DESIGN.md §2.6). */
  arena?: ArenaId;
  /** Spends the character's cost. */
  onUnlockCharacter: (id: CharacterId) => void;
  /** Spends the die's cost; it joins the shop's dice in later runs. */
  onUnlockDie: (id: VaultDieId) => void;
  /** Spends the pet's cost; it can then be picked on the New run screen. */
  onUnlockPet: (id: PetId) => void;
  /** Spends Chroma on a skin. */
  onBuySkin: (id: SkinId) => void;
  /** Puts an owned skin on (or the default look back, with null). */
  onEquipSkin: (owner: SkinOwner, id: SkinId | null) => void;
  /** Spends Chroma on a finish for one die. */
  onBuyFinish: (die: FinishDieId, id: FinishId) => void;
  /** Puts an owned finish on one die (Arcane Crystal takes it off). */
  onEquipFinish: (die: FinishDieId, id: FinishId) => void;
  /** Turns this much Essence into Chroma. */
  onConvert: (essence: number) => void;
  /** An ad was watched to its reward: pays its Chroma, right then. */
  onAdEarned: () => void;
  /** The ad closed; `earned` says whether it paid. */
  onAdClosed: (earned: boolean) => void;
  onBack: () => void;
}

export type VaultTab = 'characters' | 'pets' | 'dice';

/**
 * The Vault (RULES.md §4, Characters, Pets, Vault, and Chroma & Cosmetics; DESIGN.md §7): every Essence unlock and
 * every Chroma cosmetic, in three tabs on one shared layout, under the two balances and ⇄ Convert. Unlocking and
 * dressing only; the character and pet for a run are picked on the New run screen.
 */
export function VaultScreen(props: VaultScreenProps) {
  const { meta, today, arena = 1, onBack } = props;
  const adsLeft = chromaAdsLeft(meta, today);
  const [tab, setTab] = useState<VaultTab>('characters');
  // Picks survive a trip to another tab. They open on what the next run would use.
  const [character, setCharacter] = useState<CharacterId>(meta.selected);
  const [pet, setPet] = useState<PetId>(meta.selectedPet ?? PET_ORDER[0]!);
  // The Dice tab opens on the first starter die, the Standard Die every character can roll.
  const [die, setDie] = useState<FinishDieId>(STARTER_DIE_ORDER[0]!);
  const [question, setQuestion] = useState<VaultQuestion | null>(null);
  const [converting, setConverting] = useState(false);

  const tabs: TabItem<VaultTab>[] = [
    { id: 'characters', label: t('vault.characters') },
    { id: 'pets', label: t('vault.pets') },
    { id: 'dice', label: t('vault.dice') },
  ];

  return (
    <main className={`screen vault${arena === 2 ? ' arena-2' : ''}`} aria-labelledby="vault-title">
      <header className="vault-head">
        <button type="button" className="icon-btn" aria-label={t('ui.back')} onClick={onBack}>
          ←
        </button>
        <h2 id="vault-title">{t('vault.title')}</h2>
        <div className="vault-balances">
          <span className="vault-balance essence-balance" title={formatEssence(meta.essence)} aria-label={t('ui.essence', { amount: formatNumber(meta.essence) })}>
            {formatEssence(meta.essence)}
          </span>
          <span className="vault-balance chroma-balance" title={formatChroma(meta.chroma)}>
            <ChromaAmount amount={meta.chroma} />
          </span>
          <button
            type="button"
            className="btn btn-secondary vault-convert"
            disabled={meta.essence < 1}
            title={meta.essence < 1 ? t('convert.none') : undefined}
            onClick={() => setConverting(true)}
          >
            <span aria-hidden="true">⇄</span> {t('vault.convert')}
          </button>
          <AdButton
            placement="chroma"
            className="btn btn-secondary vault-ad"
            note={t('vault.adsLeft', { count: adsLeft })}
            disabled={adsLeft === 0}
            onEarned={props.onAdEarned}
            onClosed={props.onAdClosed}
          >
            {tRich('vault.adChroma', { chroma: <ChromaAmount amount={CHROMA.perAd} /> })}
          </AdButton>
        </div>
      </header>

      <div className="vault-tabs">
        <Tabs label={t('vault.tabsLabel')} tabs={tabs} selected={tab} onSelect={setTab}>
          {tab === 'characters' && (
            <VaultCharactersTab
              meta={meta}
              selected={character}
              onSelect={setCharacter}
              onAsk={setQuestion}
              onUnlock={props.onUnlockCharacter}
              onBuySkin={props.onBuySkin}
              onEquipSkin={props.onEquipSkin}
            />
          )}
          {tab === 'pets' && (
            <VaultPetsTab
              meta={meta}
              selected={pet}
              onSelect={setPet}
              onAsk={setQuestion}
              onUnlock={props.onUnlockPet}
              onBuySkin={props.onBuySkin}
              onEquipSkin={props.onEquipSkin}
            />
          )}
          {tab === 'dice' && (
            <VaultDiceTab
              meta={meta}
              selected={die}
              onSelect={setDie}
              onAsk={setQuestion}
              onUnlock={props.onUnlockDie}
              onBuyFinish={props.onBuyFinish}
              onEquipFinish={props.onEquipFinish}
            />
          )}
        </Tabs>
      </div>

      {question && (
        <ConfirmDialog
          title={question.title}
          body={question.body}
          confirmLabel={question.confirmLabel}
          onConfirm={() => {
            question.confirm();
            setQuestion(null);
          }}
          onCancel={() => setQuestion(null)}
        />
      )}
      {converting && (
        <ConvertDialog
          essence={meta.essence}
          chroma={meta.chroma}
          onConvert={(amount) => {
            props.onConvert(amount);
            setConverting(false);
          }}
          onCancel={() => setConverting(false)}
        />
      )}
    </main>
  );
}
