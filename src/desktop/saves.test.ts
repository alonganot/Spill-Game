import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  adoptDesktopSaves,
  backupKey,
  MIRROR_MARKER_KEY,
  mirrorSave,
  parseMirroredSave,
  syncSave,
  type SaveSlot,
} from './saves';

const KEYS: Record<SaveSlot, string> = { meta: 'spill.meta.v1', run: 'spill.run.v12' };

function memoryStorage(entries: Record<string, string> = {}): Storage {
  const map = new Map(Object.entries(entries));
  return {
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

const file = (key: string, value: string | null) => JSON.stringify({ key, value });

/** A desktop bridge whose save files are `files`; returns the writes it receives. */
function stubBridge(files: Partial<Record<SaveSlot, string>>) {
  const writeSave = vi.fn(async () => true);
  vi.stubGlobal('window', {
    spillDesktop: { readSaves: () => ({ meta: files.meta ?? null, run: files.run ?? null }), writeSave },
  });
  return writeSave;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('parseMirroredSave', () => {
  it('reads a save file', () => {
    expect(parseMirroredSave(file('spill.meta.v1', '{"essence":3}'))).toEqual({ key: 'spill.meta.v1', value: '{"essence":3}' });
    expect(parseMirroredSave(file('spill.run.v12', null))).toEqual({ key: 'spill.run.v12', value: null });
  });

  it('rejects anything else', () => {
    for (const text of [null, '', 'not json', '42', 'null', '{"key":1,"value":"x"}', '{"key":"k","value":3}', '{"key":"k"}']) {
      expect(parseMirroredSave(text)).toBeNull();
    }
  });
});

describe('syncSave', () => {
  it('keeps matching saves', () => {
    expect(syncSave({ key: 'k', value: 'a' }, 'k', 'a')).toEqual({ kind: 'keep' });
    expect(syncSave({ key: 'k', value: null }, 'k', null)).toEqual({ kind: 'keep' });
    expect(syncSave(null, 'k', null)).toEqual({ kind: 'keep' });
  });

  it('adopts the file when it differs: Steam already chose it', () => {
    expect(syncSave({ key: 'k', value: 'cloud' }, 'k', 'local')).toEqual({ kind: 'adopt', value: 'cloud' });
    expect(syncSave({ key: 'k', value: 'cloud' }, 'k', null)).toEqual({ kind: 'adopt', value: 'cloud' });
  });

  it('adopts a cleared run, so a finished run is not brought back', () => {
    expect(syncSave({ key: 'k', value: null }, 'k', 'old run')).toEqual({ kind: 'adopt', value: null });
  });

  it('exports localStorage when there is no file yet', () => {
    expect(syncSave(null, 'k', 'local')).toEqual({ kind: 'export', value: 'local' });
  });

  it('ignores a file from another save version', () => {
    expect(syncSave({ key: 'spill.run.v10', value: 'old' }, 'spill.run.v12', 'local')).toEqual({ kind: 'export', value: 'local' });
    expect(syncSave({ key: 'spill.run.v10', value: 'old' }, 'spill.run.v12', null)).toEqual({ kind: 'keep' });
  });
});

describe('adoptDesktopSaves', () => {
  it('does nothing in a browser', () => {
    const storage = memoryStorage({ 'spill.meta.v1': 'm' });
    adoptDesktopSaves(KEYS, storage);
    expect(storage.getItem(MIRROR_MARKER_KEY)).toBeNull();
    expect(storage.getItem('spill.meta.v1')).toBe('m');
  });

  it('writes existing saves out on the first launch with save files (GitHub players carry over)', () => {
    const writeSave = stubBridge({});
    const storage = memoryStorage({ 'spill.meta.v1': 'm', 'spill.run.v12': 'r' });
    adoptDesktopSaves(KEYS, storage);
    expect(writeSave).toHaveBeenCalledWith('meta', file('spill.meta.v1', 'm'));
    expect(writeSave).toHaveBeenCalledWith('run', file('spill.run.v12', 'r'));
    expect(storage.getItem(MIRROR_MARKER_KEY)).toBe('1');
  });

  it("loads another PC's saves into localStorage", () => {
    const writeSave = stubBridge({ meta: file('spill.meta.v1', 'cloud meta'), run: file('spill.run.v12', 'cloud run') });
    const storage = memoryStorage({ [MIRROR_MARKER_KEY]: '1', 'spill.meta.v1': 'old meta' });
    adoptDesktopSaves(KEYS, storage);
    expect(storage.getItem('spill.meta.v1')).toBe('cloud meta');
    expect(storage.getItem('spill.run.v12')).toBe('cloud run');
    expect(storage.getItem(backupKey('spill.meta.v1'))).toBeNull();
    expect(writeSave).not.toHaveBeenCalled();
  });

  it('drops a run that was finished on another PC', () => {
    stubBridge({ run: file('spill.run.v12', null) });
    const storage = memoryStorage({ [MIRROR_MARKER_KEY]: '1', 'spill.run.v12': 'stale run' });
    adoptDesktopSaves(KEYS, storage);
    expect(storage.getItem('spill.run.v12')).toBeNull();
  });

  it('backs up what a file replaces on the first sync, in case two PCs each had progress', () => {
    stubBridge({ meta: file('spill.meta.v1', 'cloud meta') });
    const storage = memoryStorage({ 'spill.meta.v1': 'this PC meta' });
    adoptDesktopSaves(KEYS, storage);
    expect(storage.getItem('spill.meta.v1')).toBe('cloud meta');
    expect(storage.getItem(backupKey('spill.meta.v1'))).toBe('this PC meta');
  });

  it("keeps this PC's save on the first sync when it's preferred, and backs up the file's", () => {
    const writeSave = stubBridge({ meta: file('spill.meta.v1', 'cloud meta') });
    const storage = memoryStorage({ 'spill.meta.v1': 'this PC meta' });
    const keepLocal = vi.fn(() => true);
    adoptDesktopSaves(KEYS, storage, keepLocal);
    expect(keepLocal).toHaveBeenCalledWith('meta', 'this PC meta', 'cloud meta');
    expect(storage.getItem('spill.meta.v1')).toBe('this PC meta');
    expect(storage.getItem(backupKey('spill.meta.v1'))).toBe('cloud meta');
    expect(writeSave).toHaveBeenCalledWith('meta', file('spill.meta.v1', 'this PC meta'));
  });

  it('asks which save to keep only on the first sync', () => {
    stubBridge({ meta: file('spill.meta.v1', 'cloud meta') });
    const storage = memoryStorage({ [MIRROR_MARKER_KEY]: '1', 'spill.meta.v1': 'this PC meta' });
    const keepLocal = vi.fn(() => true);
    adoptDesktopSaves(KEYS, storage, keepLocal);
    expect(keepLocal).not.toHaveBeenCalled();
    expect(storage.getItem('spill.meta.v1')).toBe('cloud meta');
  });

  it('plays on with localStorage as it is when the bridge fails', () => {
    vi.stubGlobal('window', {
      spillDesktop: {
        readSaves: () => {
          throw new Error('ipc failed');
        },
        writeSave: vi.fn(),
      },
    });
    const storage = memoryStorage({ 'spill.meta.v1': 'm' });
    expect(() => adoptDesktopSaves(KEYS, storage)).not.toThrow();
    expect(storage.getItem('spill.meta.v1')).toBe('m');
  });
});

describe('mirrorSave', () => {
  it('does nothing in a browser', () => {
    expect(() => mirrorSave('meta', 'spill.meta.v1', 'm')).not.toThrow();
  });

  it('writes the key and value to the slot, and a cleared run as null', () => {
    const writeSave = stubBridge({});
    mirrorSave('meta', 'spill.meta.v1', 'm');
    mirrorSave('run', 'spill.run.v12', null);
    expect(writeSave).toHaveBeenCalledWith('meta', file('spill.meta.v1', 'm'));
    expect(writeSave).toHaveBeenCalledWith('run', file('spill.run.v12', null));
  });

  it('swallows a failed write', async () => {
    vi.stubGlobal('window', { spillDesktop: { writeSave: vi.fn(async () => Promise.reject(new Error('disk full'))) } });
    expect(() => mirrorSave('meta', 'spill.meta.v1', 'm')).not.toThrow();
    await Promise.resolve();
  });
});
