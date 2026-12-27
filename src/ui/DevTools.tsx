import { useSyncExternalStore } from 'react';
import { FLOOR_ORDER } from '../data/floors';
import { setLocale } from '../i18n';
import { DEV_AD_MODES, devAdMode, setDevAdMode, subscribeDevAds } from '../mobile/devAds';
import {
  addUnknownDevPurchase,
  approveDevPurchase,
  DEV_SHOP_MODES,
  devRefundable,
  devShop,
  devWaiting,
  refundDevPurchase,
  setDevShopMode,
  subscribeDevShop,
} from '../mobile/devShop';
import { formatEssence } from './format';
import { useSettings } from './settings';
import { resolveLocale, useLocale } from './useLocale';
import { clearFloor, DEFAULT_META, unlockEverything } from './metaSave';
import { changeMeta, useMeta } from './useMeta';

/** Essence added per click. */
const DEV_ESSENCE_STEP = 1000;

/**
 * Testing shortcuts for local development (`npm run dev`, `npm run electron:dev`).
 * Only rendered behind `import.meta.env.DEV`, which is false in every
 * production build, so released games never show it.
 */
export function DevTools() {
  const meta = useMeta();
  const { language } = useSettings();
  const ads = useSyncExternalStore(subscribeDevAds, devAdMode, devAdMode);
  const shop = useSyncExternalStore(subscribeDevShop, devShop, devShop).mode;
  const pseudo = useLocale() === 'en-XA';
  return (
    <div className="settings-group dev-tools">
      <h3 className="subhead">Developer</h3>
      <p className="muted settings-hint">
        Local builds only. Essence: <strong>{formatEssence(meta.essence)}</strong> · Floors cleared:{' '}
        <strong>{meta.highestFloorCleared}</strong>
      </p>
      <div className="settings-row">
        <button
          type="button"
          className="btn btn-menu"
          onClick={() => changeMeta((m) => ({ ...m, essence: m.essence + DEV_ESSENCE_STEP }))}
        >
          +{formatEssence(DEV_ESSENCE_STEP)}
        </button>
        <button
          type="button"
          className="btn btn-menu"
          disabled={meta.highestFloorCleared >= FLOOR_ORDER.length}
          onClick={() => changeMeta((m) => clearFloor(m, FLOOR_ORDER[m.highestFloorCleared]!).meta)}
        >
          Clear next Floor
        </button>
        {/* Every Floor, paint, character, vault die, and pet, to test the game fully unlocked. */}
        <button
          type="button"
          className="btn btn-menu"
          disabled={unlockEverything(meta) === meta}
          onClick={() => changeMeta(unlockEverything)}
        >
          Unlock everything
        </button>
        <button type="button" className="btn btn-menu btn-menu-danger" onClick={() => changeMeta(() => DEFAULT_META)}>
          Reset progress
        </button>
        {/* Stretched, accented English: text that overflows here will overflow in Russian or Portuguese. */}
        <button
          type="button"
          className={`btn ${pseudo ? 'btn-primary' : 'btn-menu'}`}
          aria-pressed={pseudo}
          onClick={() => void setLocale(pseudo ? resolveLocale(language) : 'en-XA')}
        >
          Pseudo-locale (en-XA)
        </button>
        {/* A stand-in for the mobile app's ads; each press goes to the next mode. */}
        <button
          type="button"
          className={`btn ${ads === 'off' ? 'btn-menu' : 'btn-primary'}`}
          onClick={() => setDevAdMode(DEV_AD_MODES[(DEV_AD_MODES.indexOf(ads) + 1) % DEV_AD_MODES.length]!)}
        >
          Ads: {ads}
        </button>
        {/* A stand-in for the App Store: buying asks how it ends. Its purchases outlive Reset progress, as Apple's would. */}
        <button
          type="button"
          className={`btn ${shop === 'off' ? 'btn-menu' : 'btn-primary'}`}
          onClick={() => setDevShopMode(DEV_SHOP_MODES[(DEV_SHOP_MODES.indexOf(shop) + 1) % DEV_SHOP_MODES.length]!)}
        >
          Shop: {shop}
        </button>
        {shop !== 'off' && (
          <>
            <button type="button" className="btn btn-menu" disabled={!devWaiting()} onClick={approveDevPurchase}>
              Approve: {devWaiting()?.product ?? 'none waiting'}
            </button>
            <button type="button" className="btn btn-menu" disabled={!devRefundable()} onClick={refundDevPurchase}>
              Refund: {devRefundable()?.product ?? 'none bought'}
            </button>
            <button type="button" className="btn btn-menu" onClick={addUnknownDevPurchase}>
              Buy an unknown product
            </button>
          </>
        )}
      </div>
    </div>
  );
}
