import type { ArenaId } from '../data/floors';
import type { GemTarget, ProductId } from '../data/gems';
import { CHROMA } from '../data/cosmetics';
import type { DayKey } from '../engine';
import { formatNumber, t } from '../i18n';
import { AdButton, useAdStatus } from './AdButton';
import { ChromaIcon, formatChroma } from './ChromaIcon';
import { FrameGems } from './components';
import { EssenceStepper, useConvertAmount } from './ConvertDialog';
import { ConvertGems } from './ConvertGems';
import { chromaAdsLeft, gemBalance, type MetaSave } from './metaSave';
import { StoreNotice, StoreOffers, useShop } from './StoreOffers';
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
  /** Turns this many Gems into Essence or Chroma. */
  onConvertGems: (gems: number, to: GemTarget) => void;
  /** An ad was watched to its reward: pays its Chroma, right then. */
  onAdEarned: () => void;
  /** The ad closed; `earned` says whether it paid. */
  onAdClosed: (earned: boolean) => void;
  /** Buys a pack or bundle with real money. */
  onBuy: (product: ProductId) => void;
  onBack: () => void;
}

/**
 * The mobile app's Store (DESIGN.md §7, Store), behind the Vault's +: every way to get Chroma, and the Gems and bundles
 * sold for real money and what they convert to, one card each. The PC game has only one, converting, so its + opens the
 * Convert dialog instead.
 */
export function StoreScreen({ meta, today, arena = 1, onConvert, onConvertGems, onAdEarned, onAdClosed, onBuy, onBack }: StoreScreenProps) {
  const adsLeft = chromaAdsLeft(meta, today);
  const hasAds = useAdStatus('chroma') !== 'off';
  const shop = useShop();
  const hasShop = shop.status !== 'off';
  const [amount, setAmount] = useConvertAmount(meta.essence);
  return (
    <main className={`screen store${arena === 2 ? ' arena-2' : ''}`} aria-labelledby="store-title">
      <VaultHead title={t('store.title')} titleId="store-title" meta={meta} gems={hasShop ? gemBalance(meta) : undefined} onBack={onBack} />
      {hasShop && <StoreNotice shop={shop} />}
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
        {hasShop && <StoreOffers shop={shop} onBuy={onBuy} />}
        {hasShop && <ConvertGems meta={meta} onConvert={onConvertGems} />}
        <section className="store-card ornate-frame" aria-labelledby="store-convert">
          <FrameGems />
          <h3 id="store-convert">{t('convert.title')}</h3>
          <p className="muted">{t('convert.body', { rate: CHROMA.perConvertedEssence })}</p>
          <EssenceStepper essence={meta.essence} chroma={meta.chroma} amount={amount} onAmount={setAmount} />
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
