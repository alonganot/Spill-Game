import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { adStatus, loadAd, setAdSource, showAd, subscribeAds, type AdSource } from './ads';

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
  loadAd();
  fake.loads[0]!.done('ready');
  await settle();
  expect(adStatus()).toBe('ready');
  return fake;
}

beforeEach(() => void vi.spyOn(console, 'error').mockImplementation(() => undefined));
afterEach(() => {
  setAdSource(null);
  vi.restoreAllMocks();
});

describe('ads', () => {
  it('has none without a source: nothing loads or shows', () => {
    loadAd();
    expect(adStatus()).toBe('off');
    expect(showAd('revive', { onEarned: () => expect.unreachable() })).toBe(false);
  });

  it('loads one ad at a time, and says why there is none', async () => {
    const { source, loads } = fakeSource();
    setAdSource(source);
    const seen: string[] = [];
    const stop = subscribeAds(() => seen.push(adStatus()));
    loadAd();
    loadAd();
    expect(loads).toHaveLength(1);
    loads[0]!.done('offline');
    await settle();
    loadAd();
    loads[1]!.fail(new Error('no fill'));
    await settle();
    expect(seen).toEqual(['loading', 'offline', 'loading', 'noAd']);
    stop();
  });

  it('pays once, the moment the reward is earned, then closes and loads the next', async () => {
    const { ads, loads } = await ready();
    const onEarned = vi.fn();
    const onClosed = vi.fn();
    expect(showAd('chroma', { onEarned, onClosed })).toBe(true);
    expect(adStatus()).toBe('showing');
    // A second press while it's open does nothing.
    expect(showAd('chroma', { onEarned, onClosed })).toBe(false);
    loadAd();
    expect(ads).toHaveLength(1);
    ads[0]!.earn();
    ads[0]!.earn();
    expect(onEarned).toHaveBeenCalledTimes(1);
    expect(onClosed).not.toHaveBeenCalled();
    ads[0]!.close();
    await settle();
    expect(onClosed).toHaveBeenCalledExactlyOnceWith(true);
    expect(adStatus()).toBe('loading');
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
      expect(adStatus()).toBe(end === 'close' ? 'loading' : 'noAd');
    }
  });

  it('ignores a load from a source since replaced', async () => {
    const { source, loads } = fakeSource();
    setAdSource(source);
    loadAd();
    setAdSource(null);
    loads[0]!.done('ready');
    await settle();
    expect(adStatus()).toBe('off');
  });
});
