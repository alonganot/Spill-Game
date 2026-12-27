import type { ArenaId } from '../data/floors';
import type { GemTarget, ProductId } from '../data/gems';
import { CHROMA } from '../data/cosmetics';
import type { DayKey } from '../engine';
import { formatNumber, t } from '../i18n';
import { AdButton, useAdStatus } from './AdButton';
import { ChromaIcon, formatChroma } from './ChromaIcon';
import { FrameGems } from './components';
import { ConvertCard } from './ConvertCard';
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
  /** Opens the store's own page for a gift code. */
  onRedeem: () => void;
  onBack: () => void;
}

/**
 * The mobile app's Store (DESIGN.md §7, Store), behind the Vault's +: every way to get Chroma, and the Gems and bundles
 * sold for real money, one card each, then one card for every conversion. The PC game has only one, converting, so its + opens the
 * Convert dialog instead.
 */
export function StoreScreen({ meta, today, arena = 1, onConvert, onConvertGems, onAdEarned, onAdClosed, onBuy, onRedeem, onBack }: StoreScreenProps) {
  const adsLeft = chromaAdsLeft(meta, today);
  const hasAds = useAdStatus('chroma') !== 'off';
  const shop = useShop();
  const hasShop = shop.status !== 'off';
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
        <ConvertCard meta={meta} hasGems={hasShop} onConvert={onConvert} onConvertGems={onConvertGems} />
        {shop.codes && (
          // Not `disabled` during a purchase, so keyboard focus stays on it.
          <button type="button" className="btn btn-menu" aria-disabled={shop.buying !== null || undefined} onClick={onRedeem}>
            {t('store.redeem')}
          </button>
        )}
      </div>
    </main>
  );
}
