import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MobileSlot } from './saves';

const native = vi.hoisted(() => ({
  app: true,
  store: new Map<string, string>(),
  get: vi.fn(),
  set: vi.fn(),
}));
vi.mock('./platform', () => ({ isMobileApp: () => native.app }));
vi.mock('@capacitor/preferences', () => ({ Preferences: { get: native.get, set: native.set } }));

const KEYS: Record<MobileSlot, string> = { meta: 'spill.meta.v1', run: 'spill.run.v17', settings: 'spill.settings.v1' };
const MARKER = 'spill.nativeSaves.v1';

function memoryStorage(entries: Record<string, string> = {}): Storage & { map: Map<string, string> } {
  const map = new Map(Object.entries(entries));
  return {
    map,
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k),
    clear: () => map.clear(),
  };
}

const copy = (key: string, value: string | null) => JSON.stringify({ key, value });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A fresh launch: the module's state (what may be written, the queue) starts over. */
async function launch() {
  vi.resetModules();
  return import('./saves');
}

beforeEach(() => {
  native.app = true;
  native.store.clear();
  native.get.mockReset().mockImplementation(async ({ key }: { key: string }) => ({ value: native.store.get(key) ?? null }));
  native.set.mockReset().mockImplementation(async ({ key, value }: { key: string; value: string }) => void native.store.set(key, value));
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('restoreSaves', () => {
  it('brings every slot back when the system cleared localStorage', async () => {
    native.store.set('spill.save.meta', copy(KEYS.meta, 'progress'));
    native.store.set('spill.save.run', copy(KEYS.run, 'run'));
    native.store.set('spill.save.settings', copy(KEYS.settings, 'settings'));
    const storage = memoryStorage();
    await (await launch()).restoreSaves(KEYS, storage);
    expect(Object.fromEntries(storage.map)).toEqual({
      [KEYS.meta]: 'progress',
      [KEYS.run]: 'run',
      [KEYS.settings]: 'settings',
      [MARKER]: '1',
    });
  });

  it('keeps a finished run finished', async () => {
    native.store.set('spill.save.run', copy(KEYS.run, null));
    const storage = memoryStorage({ [KEYS.run]: 'old run' });
    await (await launch()).restoreSaves(KEYS, storage);
    expect(storage.getItem(KEYS.run)).toBeNull();
    expect(storage.getItem(`${KEYS.run}.beforeSaveFiles`)).toBe('old run');
  });

  it('restores the copy after localStorage refused a newer save', async () => {
    const storage = memoryStorage({ [MARKER]: '1', [KEYS.meta]: 'older' });
    const saves = await launch();
    await saves.restoreSaves(KEYS, storage);
    // The game's own write failed, so localStorage still has the older save.
    saves.copySave('meta', KEYS.meta, 'newer');
    await flush();
    await (await launch()).restoreSaves(KEYS, storage);
    expect(storage.getItem(KEYS.meta)).toBe('newer');
  });

  it('starts clean on a new install, and copies saves that have no copy yet', async () => {
    const storage = memoryStorage({ [KEYS.meta]: 'progress' });
    await (await launch()).restoreSaves(KEYS, storage);
    await flush();
    expect(Object.fromEntries(storage.map)).toEqual({ [KEYS.meta]: 'progress', [MARKER]: '1' });
    expect(Object.fromEntries(native.store)).toEqual({ 'spill.save.meta': copy(KEYS.meta, 'progress') });
  });

  it('ignores a copy from another save version, or one that is damaged', async () => {
    native.store.set('spill.save.run', copy('spill.run.v10', 'old'));
    native.store.set('spill.save.meta', 'not json');
    const storage = memoryStorage();
    await (await launch()).restoreSaves(KEYS, storage);
    expect(Object.fromEntries(storage.map)).toEqual({ [MARKER]: '1' });
  });

  it('lets localStorage win while its marker is there, and refreshes the copy', async () => {
    native.store.set('spill.save.meta', copy(KEYS.meta, 'older'));
    native.store.set('spill.save.run', copy(KEYS.run, 'finished since'));
    native.store.set('spill.save.settings', copy(KEYS.settings, 'settings'));
    const storage = memoryStorage({ [MARKER]: '1', [KEYS.meta]: 'newer' });
    await (await launch()).restoreSaves(KEYS, storage);
    await flush();
    expect(storage.getItem(KEYS.meta)).toBe('newer');
    expect(storage.getItem(KEYS.run)).toBeNull();
    expect(native.store.get('spill.save.meta')).toBe(copy(KEYS.meta, 'newer'));
    expect(native.store.get('spill.save.run')).toBe(copy(KEYS.run, null));
    // Settings are never cleared on purpose, so a missing one doesn't empty the copy.
    expect(native.store.get('spill.save.settings')).toBe(copy(KEYS.settings, 'settings'));
  });

  it('never replaces a copy it could not read, and restores it on the next launch', async () => {
    native.store.set('spill.save.meta', copy(KEYS.meta, 'progress'));
    native.get.mockImplementation(async ({ key }: { key: string }) => {
      if (key === 'spill.save.meta') throw new Error('no');
      return { value: null };
    });
    const storage = memoryStorage();
    const first = await launch();
    await first.restoreSaves(KEYS, storage);
    expect(storage.getItem(MARKER)).toBeNull();
    first.copySave('meta', KEYS.meta, 'started over');
    first.copySave('run', KEYS.run, 'new run');
    await flush();
    expect(native.store.get('spill.save.meta')).toBe(copy(KEYS.meta, 'progress'));
    expect(native.store.get('spill.save.run')).toBe(copy(KEYS.run, 'new run'));

    native.get.mockImplementation(async ({ key }: { key: string }) => ({ value: native.store.get(key) ?? null }));
    await (await launch()).restoreSaves(KEYS, storage);
    expect(storage.getItem(KEYS.meta)).toBe('progress');
    expect(storage.getItem(KEYS.run)).toBe('new run');
    expect(storage.getItem(MARKER)).toBe('1');
  });

  it('tries a failed read again', async () => {
    native.store.set('spill.save.meta', copy(KEYS.meta, 'progress'));
    native.get.mockRejectedValueOnce(new Error('once'));
    const storage = memoryStorage();
    await (await launch()).restoreSaves(KEYS, storage);
    expect(storage.getItem(KEYS.meta)).toBe('progress');
  });

  it('starts the game even if a read never answers', async () => {
    vi.useFakeTimers();
    native.get.mockImplementation(() => new Promise(() => undefined));
    const storage = memoryStorage();
    const restored = (await launch()).restoreSaves(KEYS, storage);
    await vi.advanceTimersByTimeAsync(10_000);
    await restored;
    expect(storage.map.size).toBe(0);
  });

  it('keeps the copies when localStorage fails', async () => {
    native.store.set('spill.save.meta', copy(KEYS.meta, 'progress'));
    const storage = memoryStorage();
    storage.setItem = () => {
      throw new Error('full');
    };
    const saves = await launch();
    await saves.restoreSaves(KEYS, storage);
    saves.copySave('meta', KEYS.meta, 'started over');
    await flush();
    expect(native.store.get('spill.save.meta')).toBe(copy(KEYS.meta, 'progress'));
  });

  it('does nothing outside the app', async () => {
    native.app = false;
    const storage = memoryStorage({ [KEYS.meta]: 'progress' });
    const saves = await launch();
    await saves.restoreSaves(KEYS, storage);
    saves.copySave('meta', KEYS.meta, 'more');
    await flush();
    expect(Object.fromEntries(storage.map)).toEqual({ [KEYS.meta]: 'progress' });
    expect(native.get).not.toHaveBeenCalled();
    expect(native.set).not.toHaveBeenCalled();
  });
});

describe('copySave', () => {
  it('writes in order, each once the one before is done, and goes on after a failure', async () => {
    const saves = await launch();
    await saves.restoreSaves(KEYS, memoryStorage());
    const pending: { value: string; settle: (ok: boolean) => void }[] = [];
    native.set.mockImplementation(
      ({ value }: { value: string }) =>
        new Promise<void>((resolve, reject) => pending.push({ value, settle: (ok) => (ok ? resolve() : reject(new Error('no'))) })),
    );
    for (const value of ['1', '2', '3']) saves.copySave('run', KEYS.run, value);
    await flush();
    expect(pending.map((p) => p.value)).toEqual([copy(KEYS.run, '1')]);
    pending[0]!.settle(false);
    await flush();
    expect(pending.map((p) => p.value)).toEqual([copy(KEYS.run, '1'), copy(KEYS.run, '2')]);
    pending[1]!.settle(true);
    await flush();
    expect(pending.at(-1)!.value).toBe(copy(KEYS.run, '3'));
  });
});
