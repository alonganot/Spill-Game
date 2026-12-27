import type { ArenaId } from '../data/floors';
import { CHROMA } from '../data/cosmetics';
import type { DayKey } from '../engine';
import { formatNumber, t } from '../i18n';
import { AdButton, useAdStatus } from './AdButton';
import { ChromaIcon, formatChroma } from './ChromaIcon';
import { FrameGems } from './components';
import { ConvertStepper, useConvertAmount } from './ConvertDialog';
import { chromaAdsLeft, type MetaSave } from './metaSave';
import { VaultHead } from './VaultHead';
import './vault.css';

interface StoreScreenProps {
  meta: MetaSave;
  /** The player's local day: a few ads a day pay Chroma. */
  today: DayKey;
  /** The Vault's look under it (DESIGN.md §2.6). */
  arena?: ArenaId;
  /** Turns this much Essence into Chroma. */
  onConvert: (essence: number) => void;
  /** An ad was watched to its reward: pays its Chroma, right then. */
  onAdEarned: () => void;
  /** The ad closed; `earned` says whether it paid. */
  onAdClosed: (earned: boolean) => void;
  onBack: () => void;
}

/**
 * The mobile app's Store (DESIGN.md §7, Store), behind the Vault's +: every way to get Chroma, one card each. The PC game
 * has only one, converting, so its + opens the Convert dialog instead.
 */
export function StoreScreen({ meta, today, arena = 1, onConvert, onAdEarned, onAdClosed, onBack }: StoreScreenProps) {
  const adsLeft = chromaAdsLeft(meta, today);
  const hasAds = useAdStatus('chroma') !== 'off';
  const [amount, setAmount] = useConvertAmount(meta.essence);
  return (
    <main className={`screen store${arena === 2 ? ' arena-2' : ''}`} aria-labelledby="store-title">
      <VaultHead title={t('store.title')} titleId="store-title" meta={meta} onBack={onBack} />
      <div className="store-cards">
        {hasAds && (
          <section className="store-card ornate-frame" aria-labelledby="store-ad">
            <FrameGems />
            <h3 id="store-ad">{t('store.adTitle')}</h3>
            <AdButton
              placement="chroma"
              className="btn btn-secondary"
              label={t('store.adLabel', { chroma: formatChroma(CHROMA.perAd) })}
              note={t('vault.adsLeft', { count: adsLeft })}
              disabled={adsLeft === 0}
              onEarned={onAdEarned}
              onClosed={onAdClosed}
            >
              +{formatNumber(CHROMA.perAd)} <ChromaIcon />
            </AdButton>
          </section>
        )}
        <section className="store-card ornate-frame" aria-labelledby="store-convert">
          <FrameGems />
          <h3 id="store-convert">{t('convert.title')}</h3>
          <p className="muted">{t('convert.body', { rate: CHROMA.perConvertedEssence })}</p>
          <ConvertStepper essence={meta.essence} chroma={meta.chroma} amount={amount} onAmount={setAmount} />
          <button
            type="button"
            className="btn btn-secondary"
            disabled={amount < 1}
            onClick={() => {
              onConvert(amount);
              // It can't be undone, so a second tap never converts again.
              setAmount(0);
            }}
          >
            {t('convert.confirm')}
          </button>
        </section>
      </div>
    </main>
  );
}
