import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mobile = vi.hoisted(() => ({ app: true, listener: null as ((active: boolean) => void) | null }));
vi.mock('../mobile/platform', () => ({ isMobileApp: () => mobile.app }));
vi.mock('../mobile/sound', () => ({
  setAmbientSound: () => undefined,
  onAppActive: (listener: (active: boolean) => void) => {
    mobile.listener = listener;
    return () => (mobile.listener = null);
  },
}));

let focused: boolean;
let page: EventTarget & { visibilityState: string; hasFocus: () => boolean };

beforeEach(() => {
  vi.resetModules();
  mobile.listener = null;
  focused = true;
  page = Object.assign(new EventTarget(), { visibilityState: 'visible', hasFocus: () => focused });
  vi.stubGlobal('document', page);
  vi.stubGlobal('window', new EventTarget());
});
afterEach(() => vi.unstubAllGlobals());

describe('installAudioLifecycle', () => {
  it('in the app, follows the app state and never the focus its web view may not have', async () => {
    mobile.app = true;
    focused = false;
    const { installAudioLifecycle, isHeld } = await import('./audioEngine');
    const cleanup = installAudioLifecycle();
    window.dispatchEvent(new Event('blur'));
    expect(isHeld()).toBe(false);
    mobile.listener!(false);
    expect(isHeld()).toBe(true);
    mobile.listener!(true);
    expect(isHeld()).toBe(false);
    cleanup();
    expect(mobile.listener).toBeNull();
  });

  it('starts again when the hold ends before the context has suspended', async () => {
    let finish = () => {};
    const node = () => ({ connect: () => undefined, gain: { setTargetAtTime: () => undefined } });
    const ctx = {
      state: 'running',
      currentTime: 0,
      createGain: node,
      suspend: () => new Promise<void>((resolve) => (finish = () => ((ctx.state = 'suspended'), resolve()))),
      resume: vi.fn(async () => void (ctx.state = 'running')),
    };
    vi.stubGlobal('AudioContext', function () {
      return ctx;
    });
    const { setHeld } = await import('./audioEngine');
    setHeld(true);
    setHeld(false);
    expect(ctx.resume).not.toHaveBeenCalled();
    finish();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(ctx.state).toBe('running');
  });

  it('elsewhere, holds audio while the window has no focus', async () => {
    mobile.app = false;
    const { installAudioLifecycle, isHeld } = await import('./audioEngine');
    const cleanup = installAudioLifecycle();
    expect(mobile.listener).toBeNull();
    focused = false;
    window.dispatchEvent(new Event('blur'));
    expect(isHeld()).toBe(true);
    focused = true;
    window.dispatchEvent(new Event('focus'));
    expect(isHeld()).toBe(false);
    cleanup();
  });

  it('holds audio behind an ad, whichever of the two reasons ends first', async () => {
    mobile.app = true;
    const { installAudioLifecycle, isHeld } = await import('./audioEngine');
    const { loadAd, setAdSource, showAd } = await import('../mobile/ads');
    let close = () => {};
    setAdSource({ load: async () => 'ready', show: () => new Promise((resolve) => (close = resolve)) });
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
    const cleanup = installAudioLifecycle();
    const watch = async () => {
      loadAd('chroma');
      await settle();
      showAd('chroma', { onEarned: () => undefined });
    };
    await watch();
    expect(isHeld()).toBe(true);
    mobile.listener!(false);
    mobile.listener!(true);
    expect(isHeld()).toBe(true);
    close();
    await settle();
    expect(isHeld()).toBe(false);
    await watch();
    mobile.listener!(false);
    close();
    await settle();
    expect(isHeld()).toBe(true);
    mobile.listener!(true);
    expect(isHeld()).toBe(false);
    cleanup();
  });

  it('plays a sound asked for as an ad closes, once audio is back, but not one long past', async () => {
    const started = vi.fn();
    const param = { setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 };
    const node = (): object => new Proxy({ start: started, connect: node0 }, { get: (o, k) => (k in o ? o[k as keyof typeof o] : k === 'gain' || k === 'frequency' || k === 'Q' || k === 'detune' ? param : () => undefined), set: () => true });
    function node0() {
      return node();
    }
    let wake = () => {};
    const ctx = {
      state: 'running',
      currentTime: 0,
      sampleRate: 8000,
      destination: {},
      createGain: node,
      createOscillator: node,
      createBiquadFilter: node,
      createBufferSource: node,
      createWaveShaper: node,
      createBuffer: () => ({ getChannelData: () => new Float32Array(8) }),
      suspend: async () => void (ctx.state = 'suspended'),
      resume: () => new Promise<void>((resolve) => (wake = () => ((ctx.state = 'running'), resolve()))),
    };
    vi.stubGlobal('AudioContext', function () {
      return ctx;
    });
    const { setHeld, playSfx } = await import('./audioEngine');
    const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
    const now = vi.spyOn(Date, 'now');
    for (const [wait, heard] of [
      [100, true],
      [5000, false],
    ] as const) {
      started.mockClear();
      now.mockReturnValue(0);
      setHeld(true, 'ad');
      await settle();
      setHeld(false, 'ad');
      await settle();
      playSfx('buy');
      expect(started).not.toHaveBeenCalled();
      now.mockReturnValue(wait);
      wake();
      await settle();
      expect(started.mock.calls.length > 0).toBe(heard);
    }
    now.mockRestore();
  });
});
