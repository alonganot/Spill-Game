/**
 * The mobile app's real ads: Google AdMob's rewarded videos, and Google's consent tool (UMP) in front of them. Loaded
 * only in the app (`main.tsx`). Setting up the AdMob account, and the IDs below: `docs/mobile/ads.md`.
 */
import {
  AdMob,
  AdmobConsentDebugGeography,
  AdmobConsentStatus,
  RewardAdPluginEvents,
  type AdmobConsentInfo,
} from '@capacitor-community/admob';
import { setAdPrivacy, setAdSource, type AdLoad, type AdPlacement, type AdSource } from './ads';
import { isMobileApp } from './platform';

/** Google's own rewarded test ad for iPhone and iPad: always there, pays nobody, and is safe to tap. */
export const TEST_AD_UNIT = 'ca-app-pub-3940256099942544/1712485313';

/** Our ad units, one per offer, empty until the AdMob account has them. Not secret. The app ID in `Info.plist` must be ours too. */
const REAL_AD_UNITS: Record<AdPlacement, string> = { revive: '', chroma: '' };

/** A load slower than this counts as no ad. If it still comes, the next press finds it. */
export const LOAD_TIMEOUT_MS = 20_000;
/** Google's ads expire an hour after loading. */
export const AD_LIFETIME_MS = 55 * 60_000;

/** The plugin's error codes: an ad closed before its reward, and Google's and the system's for no network. */
const CLOSED_EARLY = 'REWARDED_AD_CANCELLED';
const NETWORK_ERRORS: readonly unknown[] = ['2', '-1009'];

let consent: AdmobConsentInfo | null = null;
let starting: Promise<void> | null = null;
/** When each unit's waiting ad was loaded. */
const loadedAt = new Map<string, number>();
/** How many times the player has reopened their ad privacy choices. */
let choices = 0;

/** Test ads, unless the build was made with `VITE_REAL_ADS=1`: tapping our own real ads can close the AdMob account. */
function adUnit(placement: AdPlacement): string {
  return import.meta.env.VITE_REAL_ADS === '1' ? REAL_AD_UNITS[placement] : TEST_AD_UNIT;
}

function errorCode(error: unknown): unknown {
  return typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined;
}

function inTime<T>(work: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The ad took too long')), LOAD_TIMEOUT_MS);
    work.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

function setConsent(next: AdmobConsentInfo): void {
  consent = next;
  // The plugin doesn't export this status's names.
  setAdPrivacy(String(next.privacyOptionsRequirementStatus) === 'REQUIRED' ? openPrivacy : null);
}

/** Asks Google what this player must be asked. Shows nothing. */
async function checkConsent(): Promise<void> {
  // For trying the EU form anywhere, on the one test device whose ID the build was given (docs/mobile/ads.md).
  const device = import.meta.env.VITE_ADS_EU_DEVICE;
  setConsent(
    await AdMob.requestConsentInfo(device ? { debugGeography: AdmobConsentDebugGeography.EEA, testDeviceIdentifiers: [device] } : {}),
  );
}

async function openPrivacy(): Promise<void> {
  await AdMob.showPrivacyOptionsForm();
  // Ads loaded under the old choice aren't shown.
  choices += 1;
  loadedAt.clear();
  await checkConsent().catch((error: unknown) => console.error('Could not check ad consent', error));
}

/** Whether a form must be answered before any ad: the EU one, or the one that leads to Apple's tracking prompt. */
function mustAsk(): boolean {
  return consent?.status === AdmobConsentStatus.REQUIRED && consent.isConsentFormAvailable === true;
}

function isLoaded(unit: string): boolean {
  const at = loadedAt.get(unit);
  if (at === undefined) return false;
  const age = Date.now() - at;
  return age >= 0 && age < AD_LIFETIME_MS;
}

/** Starts Google's ads, once a launch, and only when consent allows them. */
function startAds(): Promise<void> {
  starting ??= AdMob.initialize().catch((error: unknown) => {
    starting = null;
    throw error;
  });
  return starting;
}

async function loadUnit(unit: string): Promise<AdLoad> {
  if (isLoaded(unit)) return 'ready';
  if (!consent?.canRequestAds) return 'noAd';
  const asked = choices;
  await startAds();
  await AdMob.prepareRewardVideoAd({ adId: unit });
  if (asked !== choices) return 'noAd';
  loadedAt.set(unit, Date.now());
  return 'ready';
}

/** Runs a load to its result, with a time limit and the reason when there's no ad. */
async function tryLoad(work: () => Promise<AdLoad>): Promise<AdLoad> {
  if (!navigator.onLine) return 'offline';
  try {
    return await inTime(work());
  } catch (error) {
    if (!navigator.onLine || NETWORK_ERRORS.includes(errorCode(error))) return 'offline';
    console.error('Could not load an ad', error);
    return 'noAd';
  }
}

const admobSource: AdSource = {
  load: (placement) =>
    tryLoad(async () => {
      // Also when the last answer led nowhere: no ads allowed, and no form to change that.
      if (!consent?.canRequestAds && !mustAsk()) await checkConsent();
      // No ad may load before the forms are answered, and they wait for the player to press an offer.
      return mustAsk() ? 'ready' : loadUnit(adUnit(placement));
    }),

  prepare: (placement) => {
    const unit = adUnit(placement);
    if (!mustAsk() && isLoaded(unit)) return null;
    return (async () => {
      // No time limit here: the player is reading. Google's tool shows Apple's tracking prompt itself.
      if (mustAsk()) setConsent({ ...consent, ...(await AdMob.showConsentForm()) });
      return tryLoad(() => loadUnit(unit));
    })();
  },

  show: async (placement, onEarned) => {
    const unit = adUnit(placement);
    loadedAt.delete(unit);
    let close = () => {};
    const closed = new Promise<void>((resolve) => (close = resolve));
    const handles = await Promise.all([
      AdMob.addListener(RewardAdPluginEvents.Dismissed, () => close()),
      AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => close()),
    ]);
    try {
      // Resolves at the reward, while the ad is still open.
      await AdMob.showRewardVideoAd({ adId: unit });
      onEarned();
      await closed;
    } catch (error) {
      if (errorCode(error) !== CLOSED_EARLY) throw error;
    } finally {
      for (const handle of handles) void handle.remove();
    }
  },
};

/** Turns on the app's ads. Does nothing anywhere else. */
export function installAds(): void {
  if (!isMobileApp()) return;
  if (!adUnit('revive') || !adUnit('chroma')) {
    console.error('This build asks for real ads (VITE_REAL_ADS), but src/mobile/admob.ts has no ad units');
    return;
  }
  setAdSource(admobSource);
  // At each launch, as Google asks. Without a connection, the first offer asks again.
  checkConsent().catch(() => undefined);
}
