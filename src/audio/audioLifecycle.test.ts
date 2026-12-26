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
});
