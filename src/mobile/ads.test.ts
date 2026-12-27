import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adOpen, adPrivacy, adStatus, loadAd, setAdPrivacy, setAdSource, showAd, subscribeAds, type AdLoad, type AdSource } from './ads';

/** A source whose loads and ads end when the test says. */
function fakeSource() {
  const loads: { done: (r: 'ready' | 'offline' | 'noAd') => void; fail: (e: Error) => void }[] = [];
  const ads: { earn: () => void; close: () => void; fail: (e: Error) => void }[] = [];
  const source: AdSource = {
    load: () => new Promise((done, fail) => loads.push({ done, fail })),
    show: (_placement, earn) => new Promise((close, fail) => ads.push({ earn, close, fail })),
  };
  return { source, loads, ads };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

async function ready() {
  const fake = fakeSource();
  setAdSource(fake.source);
  loadAd('revive');
  fake.loads[0]!.done('ready');
  await settle();
  expect(adStatus('revive')).toBe('ready');
  return fake;
}

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => undefined));
afterEach(() => {
  setAdSource(null);
  vi.restoreAllMocks();
});

describe('ads', () => {
  it('has none without a source: nothing loads or shows', () => {
    loadAd('revive');
    expect(adStatus('revive')).toBe('off');
    expect(showAd('revive', { onEarned: () => expect.unreachable() })).toBe(false);
  });

  it('loads one ad at a time, and says why there is none', async () => {
    const { source, loads } = fakeSource();
    setAdSource(source);
    const seen: string[] = [];
    const stop = subscribeAds(() => seen.push(adStatus('revive')));
    loadAd('revive');
    loadAd('revive');
    expect(loads).toHaveLength(1);
    loads[0]!.done('offline');
    await settle();
    loadAd('revive');
    loads[1]!.fail(new Error('no fill'));
    await settle();
    expect(seen).toEqual(['loading', 'offline', 'loading', 'noAd']);
    stop();
  });

  it('pays once, the moment the reward is earned, then closes and loads the next', async () => {
    const { ads, loads } = await ready();
    const onEarned = vi.fn();
    const onClosed = vi.fn();
    expect(showAd('revive', { onEarned, onClosed })).toBe(true);
    expect(adStatus('revive')).toBe('showing');
    // A second press while it's open does nothing.
    expect(showAd('revive', { onEarned, onClosed })).toBe(false);
    loadAd('revive');
    expect(ads).toHaveLength(1);
    ads[0]!.earn();
    ads[0]!.earn();
    expect(onEarned).toHaveBeenCalledTimes(1);
    expect(onClosed).not.toHaveBeenCalled();
    ads[0]!.close();
    await settle();
    expect(onClosed).toHaveBeenCalledExactlyOnceWith(true);
    expect(adStatus('revive')).toBe('loading');
    expect(loads).toHaveLength(2);
  });

  it('pays nothing for an ad closed early or one that fails to show', async () => {
    for (const end of ['close', 'fail'] as const) {
      const { ads } = await ready();
      const onEarned = vi.fn();
      const onClosed = vi.fn();
      showAd('revive', { onEarned, onClosed });
      ads[0]![end](new Error('failed'));
      await settle();
      expect(onEarned).not.toHaveBeenCalled();
      expect(onClosed).toHaveBeenCalledExactlyOnceWith(false);
      expect(adStatus('revive')).toBe(end === 'close' ? 'loading' : 'noAd');
    }
  });

  it('ignores a load from a source since replaced', async () => {
    const { source, loads } = fakeSource();
    setAdSource(source);
    loadAd('revive');
    setAdSource(null);
    loads[0]!.done('ready');
    await settle();
    expect(adStatus('revive')).toBe('off');
  });

  it("keeps each offer's ad apart, and opens only one at a time", async () => {
    const { loads, ads } = await ready();
    expect(adStatus('chroma')).toBe('idle');
    loadAd('chroma');
    loads[1]!.done('ready');
    await settle();
    expect(adOpen()).toBe(false);
    showAd('chroma', { onEarned: vi.fn() });
    expect(adOpen()).toBe(true);
    expect(adStatus('revive')).toBe('ready');
    expect(showAd('revive', { onEarned: vi.fn() })).toBe(false);
    expect(ads).toHaveLength(1);
  });

  it('waits for what the source must do after the press, then shows the ad once', async () => {
    const { source, ads } = await ready();
    let prepared: (r: AdLoad) => void = () => {};
    source.prepare = () => new Promise((resolve) => (prepared = resolve));
    const listener = { onEarned: vi.fn(), onClosed: vi.fn(), stillWanted: () => true };
    expect(showAd('revive', listener)).toBe(true);
    expect(adStatus('revive')).toBe('loading');
    expect(showAd('revive', listener)).toBe(false);
    prepared('ready');
    await settle();
    expect(adStatus('revive')).toBe('showing');
    expect(ads).toHaveLength(1);
  });

  it('says why when that wait ends without an ad, and never opens one whose offer has gone', async () => {
    for (const [result, stillWanted, status] of [
      ['offline', true, 'offline'],
      ['ready', false, 'ready'],
    ] as const) {
      const { source, ads } = await ready();
      source.prepare = () => Promise.resolve(result);
      const onEarned = vi.fn();
      const onClosed = vi.fn();
      showAd('revive', { onEarned, onClosed, stillWanted: () => stillWanted });
      await settle();
      expect(ads).toHaveLength(0);
      expect(onClosed).toHaveBeenCalledExactlyOnceWith(false);
      expect(adStatus('revive')).toBe(status);
    }
  });

  it('tells when the ad privacy button comes and goes', () => {
    const seen = vi.fn();
    const stop = subscribeAds(seen);
    const open = async () => undefined;
    setAdPrivacy(open);
    setAdPrivacy(open);
    expect(adPrivacy()).toBe(open);
    expect(seen).toHaveBeenCalledTimes(1);
    setAdPrivacy(null);
    expect(adPrivacy()).toBeNull();
    stop();
  });
});
