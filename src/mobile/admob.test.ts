import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Consent = { status: string; isConsentFormAvailable?: boolean; canRequestAds: boolean; privacyOptionsRequirementStatus: string };

const ALLOWED: Consent = { status: 'NOT_REQUIRED', isConsentFormAvailable: false, canRequestAds: true, privacyOptionsRequirementStatus: 'NOT_REQUIRED' };
const MUST_ASK: Consent = { status: 'REQUIRED', isConsentFormAvailable: true, canRequestAds: false, privacyOptionsRequirementStatus: 'REQUIRED' };
const ANSWERED: Consent = { status: 'OBTAINED', canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' };

const mobile = vi.hoisted(() => ({ app: true }));
const listeners = vi.hoisted(() => new Map<string, Set<() => void>>());
const admob = vi.hoisted(() => ({
  requestConsentInfo: vi.fn(),
  showConsentForm: vi.fn(),
  showPrivacyOptionsForm: vi.fn(),
  requestTrackingAuthorization: vi.fn(),
  initialize: vi.fn(),
  prepareRewardVideoAd: vi.fn(),
  showRewardVideoAd: vi.fn(),
  addListener: vi.fn(),
}));
vi.mock('./platform', () => ({ isMobileApp: () => mobile.app }));
vi.mock('@capacitor-community/admob', () => ({
  AdMob: admob,
  AdmobConsentDebugGeography: { EEA: 1 },
  AdmobConsentStatus: { REQUIRED: 'REQUIRED' },
  RewardAdPluginEvents: { Dismissed: 'dismissed', FailedToShow: 'failedToShow' },
}));

const emit = (event: string) => listeners.get(event)?.forEach((listener) => listener());
const settle = () => vi.advanceTimersByTimeAsync(0);
const codedError = (code: string) => Object.assign(new Error(code), { code });

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  mobile.app = true;
  listeners.clear();
  for (const mock of Object.values(admob)) mock.mockReset();
  admob.requestConsentInfo.mockResolvedValue(ALLOWED);
  admob.showConsentForm.mockResolvedValue(ANSWERED);
  admob.showPrivacyOptionsForm.mockResolvedValue(undefined);
  admob.initialize.mockResolvedValue(undefined);
  admob.prepareRewardVideoAd.mockResolvedValue({});
  admob.addListener.mockImplementation(async (event: string, listener: () => void) => {
    const set = listeners.get(event) ?? new Set();
    listeners.set(event, set.add(listener));
    return { remove: async () => void set.delete(listener) };
  });
  vi.stubGlobal('navigator', { onLine: true });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** The app's ads, switched on, with the launch's consent check done. */
async function launch() {
  const ads = await import('./ads');
  const { installAds, ...rest } = await import('./admob');
  installAds();
  await settle();
  return { ...ads, ...rest };
}

/** An ad that's ready, pressed, and open. */
async function openAd() {
  const ads = await launch();
  ads.loadAd('revive');
  await settle();
  let earn = () => {};
  let fail: (error: Error) => void = () => {};
  admob.showRewardVideoAd.mockImplementation(() => new Promise<void>((resolve, reject) => ([earn, fail] = [resolve, reject])));
  const onEarned = vi.fn();
  const onClosed = vi.fn();
  expect(ads.showAd('revive', { onEarned, onClosed })).toBe(true);
  await settle();
  return { ads, onEarned, onClosed, earn: () => earn(), fail: (error: Error) => fail(error) };
}

describe('installAds', () => {
  it('does nothing outside the app', async () => {
    mobile.app = false;
    const { adStatus } = await launch();
    expect(adStatus('revive')).toBe('off');
    expect(admob.requestConsentInfo).not.toHaveBeenCalled();
  });

  it('only asks for the consent status at launch: nothing shows and no ad loads', async () => {
    admob.requestConsentInfo.mockResolvedValue(MUST_ASK);
    const { adStatus } = await launch();
    expect(admob.requestConsentInfo).toHaveBeenCalledTimes(1);
    expect(adStatus('revive')).toBe('idle');
    for (const call of [admob.showConsentForm, admob.initialize, admob.prepareRewardVideoAd]) expect(call).not.toHaveBeenCalled();
  });

  it("asks for Google's test ads unless the build says otherwise", async () => {
    const { loadAd, TEST_AD_UNIT } = await launch();
    loadAd('chroma');
    await settle();
    expect(admob.prepareRewardVideoAd).toHaveBeenCalledExactlyOnceWith({ adId: TEST_AD_UNIT });
  });

  it("asks for each offer's own ads, of the app in Info.plist, in a real-ads build", async () => {
    vi.stubEnv('VITE_REAL_ADS', '1');
    const { loadAd } = await launch();
    loadAd('revive');
    loadAd('chroma');
    await settle();
    const units = admob.prepareRewardVideoAd.mock.calls.map(([options]) => (options as { adId: string }).adId);
    expect(new Set(units).size).toBe(2);
    const plist = readFileSync('ios/App/App/Info.plist', 'utf8');
    const account = /<key>GADApplicationIdentifier<\/key>\s*<string>(ca-app-pub-\d+)~\d+<\/string>/.exec(plist)?.[1];
    for (const unit of units) expect(unit.split('/')[0]).toBe(account);
  });
});

describe('loading', () => {
  it('starts Google ads once', async () => {
    const { loadAd, adStatus } = await launch();
    loadAd('revive');
    loadAd('chroma');
    await settle();
    expect([adStatus('revive'), adStatus('chroma')]).toEqual(['ready', 'ready']);
    expect(admob.initialize).toHaveBeenCalledTimes(1);
  });

  it('tells no connection from no ad, and can try again', async () => {
    const { loadAd, adStatus } = await launch();
    const load = async () => {
      loadAd('revive');
      await settle();
      return adStatus('revive');
    };
    admob.prepareRewardVideoAd.mockRejectedValueOnce(codedError('1'));
    expect(await load()).toBe('noAd');
    admob.prepareRewardVideoAd.mockRejectedValueOnce(codedError('2'));
    expect(await load()).toBe('offline');
    vi.stubGlobal('navigator', { onLine: false });
    expect(await load()).toBe('offline');
    vi.stubGlobal('navigator', { onLine: true });
    expect(await load()).toBe('ready');
  });

  it('gives up on a slow load, and uses the ad if it still comes', async () => {
    const { loadAd, adStatus, LOAD_TIMEOUT_MS } = await launch();
    let arrive = () => {};
    admob.prepareRewardVideoAd.mockImplementationOnce(() => new Promise<void>((resolve) => (arrive = resolve)));
    loadAd('revive');
    await vi.advanceTimersByTimeAsync(LOAD_TIMEOUT_MS);
    expect(adStatus('revive')).toBe('noAd');
    arrive();
    await settle();
    loadAd('revive');
    await settle();
    expect(adStatus('revive')).toBe('ready');
    expect(admob.prepareRewardVideoAd).toHaveBeenCalledTimes(1);
  });

  it('asks for consent again when the launch had no connection', async () => {
    admob.requestConsentInfo.mockRejectedValueOnce(new Error('offline'));
    const { loadAd, adStatus } = await launch();
    loadAd('revive');
    await settle();
    expect(admob.requestConsentInfo).toHaveBeenCalledTimes(2);
    expect(adStatus('revive')).toBe('ready');
  });
});

describe('consent', () => {
  it('shows the form at the first press, then loads and shows the ad, and never asks for tracking itself', async () => {
    admob.requestConsentInfo.mockResolvedValue(MUST_ASK);
    admob.showRewardVideoAd.mockReturnValue(new Promise(() => {}));
    const { loadAd, showAd, adStatus } = await launch();
    loadAd('revive');
    await settle();
    expect(adStatus('revive')).toBe('ready');
    expect(admob.showConsentForm).not.toHaveBeenCalled();
    expect(admob.prepareRewardVideoAd).not.toHaveBeenCalled();
    showAd('revive', { onEarned: vi.fn() });
    await settle();
    expect(admob.showConsentForm).toHaveBeenCalledTimes(1);
    expect(adStatus('revive')).toBe('showing');
    expect(admob.requestTrackingAuthorization).not.toHaveBeenCalled();
  });

  it('shows no ad while consent forbids them', async () => {
    admob.requestConsentInfo.mockResolvedValue(MUST_ASK);
    admob.showConsentForm.mockResolvedValue({ ...MUST_ASK });
    const { loadAd, showAd, adStatus } = await launch();
    loadAd('revive');
    await settle();
    showAd('revive', { onEarned: vi.fn() });
    await settle();
    expect(adStatus('revive')).toBe('noAd');
    expect(admob.initialize).not.toHaveBeenCalled();
  });

  it('offers Ad privacy only where required, and drops ads loaded under the old choice', async () => {
    expect((await launch()).adPrivacy()).toBeNull();
    vi.resetModules();
    admob.requestConsentInfo.mockResolvedValue(ANSWERED);
    const { adPrivacy, loadAd, showAd } = await launch();
    loadAd('revive');
    await settle();
    await adPrivacy()!();
    expect(admob.showPrivacyOptionsForm).toHaveBeenCalledTimes(1);
    admob.prepareRewardVideoAd.mockClear();
    admob.showRewardVideoAd.mockReturnValue(new Promise(() => {}));
    showAd('revive', { onEarned: vi.fn() });
    await settle();
    expect(admob.prepareRewardVideoAd).toHaveBeenCalledTimes(1);
  });
});

describe('changes of mind', () => {
  it('asks Google again after an answer that allows no ads and has no form', async () => {
    admob.requestConsentInfo.mockResolvedValueOnce({ ...MUST_ASK, isConsentFormAvailable: false });
    const { loadAd, adStatus } = await launch();
    loadAd('revive');
    await settle();
    expect(admob.requestConsentInfo).toHaveBeenCalledTimes(2);
    expect(adStatus('revive')).toBe('ready');
  });

  it('never uses an ad that was still loading when the privacy choice changed', async () => {
    admob.requestConsentInfo.mockResolvedValue(ANSWERED);
    const { adPrivacy, adStatus, loadAd } = await launch();
    let arrive = () => {};
    admob.prepareRewardVideoAd.mockImplementationOnce(() => new Promise<void>((resolve) => (arrive = resolve)));
    loadAd('revive');
    await settle();
    await adPrivacy()!();
    arrive();
    await settle();
    expect(adStatus('revive')).toBe('noAd');
    loadAd('revive');
    await settle();
    expect(admob.prepareRewardVideoAd).toHaveBeenCalledTimes(2);
    expect(adStatus('revive')).toBe('ready');
  });
});

describe('showing', () => {
  it('pays at the reward, closes when the ad does, and loads the next', async () => {
    const { ads, onEarned, onClosed, earn } = await openAd();
    earn();
    await settle();
    expect(onEarned).toHaveBeenCalledTimes(1);
    expect(onClosed).not.toHaveBeenCalled();
    admob.prepareRewardVideoAd.mockClear();
    emit('dismissed');
    await settle();
    expect(onClosed).toHaveBeenCalledExactlyOnceWith(true);
    expect(ads.adStatus('revive')).toBe('ready');
    expect(admob.prepareRewardVideoAd).toHaveBeenCalledTimes(1);
    expect([...listeners.values()].every((set) => set.size === 0)).toBe(true);
  });

  it('pays nothing for an ad closed early, and the offer is ready again', async () => {
    const { ads, onEarned, onClosed, fail } = await openAd();
    fail(codedError('REWARDED_AD_CANCELLED'));
    await settle();
    expect(onEarned).not.toHaveBeenCalled();
    expect(onClosed).toHaveBeenCalledExactlyOnceWith(false);
    expect(ads.adStatus('revive')).toBe('ready');
  });

  it('pays nothing for an ad that fails to show', async () => {
    const { ads, onEarned, onClosed, fail } = await openAd();
    fail(codedError('REWARDED_AD_SHOW_FAILED'));
    await settle();
    expect(onEarned).not.toHaveBeenCalled();
    expect(onClosed).toHaveBeenCalledExactlyOnceWith(false);
    expect(ads.adStatus('revive')).toBe('noAd');
  });

  it('swaps an ad that has expired for a new one', async () => {
    const { loadAd, showAd, AD_LIFETIME_MS } = await launch();
    admob.showRewardVideoAd.mockReturnValue(new Promise(() => {}));
    loadAd('revive');
    await settle();
    await vi.advanceTimersByTimeAsync(AD_LIFETIME_MS);
    showAd('revive', { onEarned: vi.fn() });
    await settle();
    expect(admob.prepareRewardVideoAd).toHaveBeenCalledTimes(2);
    expect(admob.showRewardVideoAd).toHaveBeenCalledTimes(1);
  });
});
