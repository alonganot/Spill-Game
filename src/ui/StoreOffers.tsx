import { useEffect, useRef, useSyncExternalStore } from 'react';
import { BUNDLES, GEM_PACKS, PRODUCTS, type Amounts, type BundleId, type ProductId } from '../data/gems';
import { joinAnd, t, type MessageKey } from '../i18n';
import { clearShopNotice, getShop, openShop, subscribeShop, type Shop } from '../mobile/purchases';
import { ChromaAmount, formatChroma } from './ChromaIcon';
import { FrameGems } from './components';
import { formatEssence } from './format';
import { formatGems, GemAmount } from './GemIcon';
import { bestValue, savedPercent } from './storeSavings';
import { TreasurePile } from './TreasurePile';

/** The shop now; re-renders when it changes. */
export function useShop(): Shop {
  return useSyncExternalStore(subscribeShop, getShop, getShop);
}

const BUNDLE_NAMES: Record<BundleId, MessageKey> = {
  bundleSmall: 'store.bundleSmall',
  bundleMedium: 'store.bundleMedium',
  bundleLarge: 'store.bundleLarge',
  bundleGiant: 'store.bundleGiant',
};

/** "1,000 ✦, 2,000 Chroma, and 50 Gems": only the currencies there are. */
export function formatAmounts({ essence, chroma, gems }: Amounts): string {
  return joinAnd([...(essence > 0 ? [formatEssence(essence)] : []), ...(chroma > 0 ? [formatChroma(chroma)] : []), ...(gems > 0 ? [formatGems(gems)] : [])]);
}

function noticeText({ notice }: Shop): string {
  switch (notice?.kind) {
    case 'paid':
      return t('store.paid', { items: formatAmounts(notice.gave) });
    case 'waiting':
      return t('store.waiting');
    case 'failed':
      return t('store.failed');
    case 'unsaved':
      return t('store.unsaved');
    case 'noCodes':
      return t('store.noCodes');
    case undefined:
      return '';
  }
}

/** How the last purchase went, kept in sight while the page scrolls. Always there, so screen readers hear it change. */
export function StoreNotice({ shop }: { shop: Shop }) {
  const kind = shop.notice?.kind;
  return (
    <p role="status" className={`store-notice${kind === 'paid' ? ' store-notice-paid' : ''}`}>
      {noticeText(shop)}
    </p>
  );
}

interface OfferProps {
  id: ProductId;
  /** 1 (the cheapest of its card) to 4: how rich the tile looks. */
  tier: number;
  /** It saves the most of its card. */
  best: boolean;
  shop: Shop;
  onBuy: (product: ProductId) => void;
}

function Offer({ id, tier, best, shop, onBuy }: OfferProps) {
  const { essence, chroma, gems } = PRODUCTS[id];
  const name = id in BUNDLE_NAMES ? t(BUNDLE_NAMES[id as BundleId]) : null;
  const price = shop.prices[id]?.text;
  const saved = savedPercent(id, shop.prices);
  const items = formatAmounts(PRODUCTS[id]);
  return (
    <li className={`store-offer store-tier-${tier}`}>
      <div className="store-tags">
        {best && <span className="store-tag store-tag-best">{t('store.bestValue')}</span>}
        {saved !== null && <span className="store-tag">{t('store.save', { percent: saved })}</span>}
      </div>
      {name && <h4>{name}</h4>}
      <TreasurePile tier={tier} bundle={name !== null} />
      <div className={`store-gives${name ? '' : ' store-gives-pack'}`}>
        <GemAmount amount={gems} />
        {essence > 0 && <span className="essence-balance">{formatEssence(essence)}</span>}
        {chroma > 0 && <ChromaAmount amount={chroma} />}
      </div>
      <button
        type="button"
        className="btn btn-secondary"
        disabled={price === undefined}
        // Not `disabled` during a purchase, so keyboard focus stays on it.
        aria-disabled={shop.buying !== null || undefined}
        aria-label={price === undefined ? (name ?? items) : name ? t('store.buyBundle', { name, items, price }) : t('store.buyPack', { items, price })}
        onClick={() => onBuy(id)}
      >
        {shop.buying === id ? t('store.buying') : (price ?? '…')}
      </button>
    </li>
  );
}

/** The Store's cards sold for real money (DESIGN.md §7, Store): Bundles and Gems. Only for a game with a shop. */
export function StoreOffers({ shop, onBuy }: { shop: Shop; onBuy: (product: ProductId) => void }) {
  const { status } = shop;
  const open = useRef(false);
  useEffect(() => {
    open.current = true;
    openShop();
    return () => {
      open.current = false;
      // Said once: gone the next time the Store opens. (Strict mode closes and opens it in one go.)
      setTimeout(() => open.current || clearShopNotice());
    };
  }, []);
  // The shop was switched under the page.
  useEffect(() => {
    if (status === 'idle') openShop();
  }, [status]);
  // The biggest first.
  const offers = (ids: readonly ProductId[]) => {
    const best = bestValue(ids, shop.prices);
    return (
      <ul className="store-offers">
        {/* A product the store doesn't list can't be bought. */}
        {ids
          .filter((id) => status !== 'ready' || shop.prices[id] !== undefined)
          .map((id) => <Offer key={id} id={id} tier={ids.indexOf(id) + 1} best={id === best} shop={shop} onBuy={onBuy} />)
          .reverse()}
      </ul>
    );
  };
  // What the savings are measured against, wherever one shows.
  const note = (ids: readonly ProductId[], text: string) =>
    ids.some((id) => savedPercent(id, shop.prices) !== null) && <p className="muted small">{text}</p>;
  return (
    <>
      {status === 'offline' && (
        <section className="store-card ornate-frame" role="alert">
          <FrameGems />
          <p>{t('store.offline')}</p>
          <button type="button" className="btn btn-secondary" onClick={openShop}>
            {t('store.retry')}
          </button>
        </section>
      )}
      <section className="store-card ornate-frame" aria-labelledby="store-bundles">
        <FrameGems />
        <h3 id="store-bundles">{t('store.bundles')}</h3>
        {offers(BUNDLES)}
        {note(BUNDLES, t('store.bundlesNote'))}
      </section>
      <section className="store-card ornate-frame" aria-labelledby="store-gems">
        <FrameGems />
        <h3 id="store-gems">{t('store.gems')}</h3>
        {offers(GEM_PACKS)}
        {note(GEM_PACKS, t('store.gemsNote', { gems: formatGems(PRODUCTS[GEM_PACKS[0]!].gems) }))}
      </section>
    </>
  );
}
