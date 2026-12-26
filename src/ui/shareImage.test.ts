import { afterEach, describe, expect, it, vi } from 'vitest';
import { cardFileName, copyCardImage, saveCardImage, shareCardImage } from './shareImage';

/** A canvas whose PNG is `blob`, or that can't encode (null). */
function fakeCanvas(blob: Blob | null): HTMLCanvasElement {
  return { toBlob: (done: (b: Blob | null) => void) => done(blob) } as unknown as HTMLCanvasElement;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('cardFileName', () => {
  it('names the Floor, the result, and the seed', () => {
    expect(cardFileName(3, true, 48213)).toBe('spill-floor-3-victory-48213.png');
    expect(cardFileName(10, false, 0)).toBe('spill-floor-10-defeat-0.png');
  });
});

describe('copyCardImage', () => {
  it('hands the clipboard the PNG as a promise, before the card is drawn', async () => {
    const png = new Blob(['png'], { type: 'image/png' });
    const items: unknown[] = [];
    class FakeItem {
      constructor(public data: Record<string, Promise<Blob>>) {}
    }
    const write = vi.fn(async (list: FakeItem[]) => {
      items.push(...list);
      await list[0]!.data['image/png'];
    });
    vi.stubGlobal('ClipboardItem', FakeItem);
    vi.stubGlobal('navigator', { clipboard: { write } });

    let release!: (canvas: HTMLCanvasElement) => void;
    const draw = () => new Promise<HTMLCanvasElement>((resolve) => (release = resolve));
    const result = copyCardImage(draw);
    // The write has already started, with the picture still being drawn.
    expect(write).toHaveBeenCalledTimes(1);
    expect((items[0] as FakeItem).data['image/png']).toBeInstanceOf(Promise);
    release(fakeCanvas(png));
    expect(await result).toBe('ok');
  });

  it('fails, without throwing, when the clipboard refuses', async () => {
    vi.stubGlobal('ClipboardItem', class {});
    vi.stubGlobal('navigator', { clipboard: { write: async () => Promise.reject(new Error('denied')) } });
    expect(await copyCardImage(async () => fakeCanvas(new Blob()))).toBe('failed');
  });

  it('fails when there is no clipboard', async () => {
    vi.stubGlobal('navigator', {});
    expect(await copyCardImage(async () => fakeCanvas(new Blob()))).toBe('failed');
  });

  it('fails when the card cannot be drawn or encoded', async () => {
    // A draw that rejects, and a canvas with no PNG, both end as 'failed'.
    vi.stubGlobal('ClipboardItem', class {
      constructor(public data: Record<string, Promise<Blob>>) {}
    });
    vi.stubGlobal('navigator', {
      clipboard: { write: async (list: { data: Record<string, Promise<Blob>> }[]) => void (await list[0]!.data['image/png']) },
    });
    expect(await copyCardImage(() => Promise.reject(new Error('No 2D canvas')))).toBe('failed');
    expect(await copyCardImage(async () => fakeCanvas(null))).toBe('failed');
  });
});

describe('shareCardImage', () => {
  const png = async () => fakeCanvas(new Blob(['png'], { type: 'image/png' }));

  it('opens the share sheet with the named PNG', async () => {
    const share = vi.fn(async (_data: { files: File[] }) => undefined);
    vi.stubGlobal('navigator', { share });
    expect(await shareCardImage(png, 'a.png')).toBe('ok');
    const file = share.mock.calls[0]![0].files[0]!;
    expect([file.name, file.type]).toEqual(['a.png', 'image/png']);
  });

  it('tells closing the sheet from a failure', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal('navigator', { share: () => Promise.reject(new DOMException('closed', 'AbortError')) });
    expect(await shareCardImage(png, 'a.png')).toBe('cancelled');
    vi.stubGlobal('navigator', { share: () => Promise.reject(new DOMException('no', 'NotAllowedError')) });
    expect(await shareCardImage(png, 'a.png')).toBe('failed');
    vi.stubGlobal('navigator', {});
    expect(await shareCardImage(png, 'a.png')).toBe('failed');
  });
});

describe('saveCardImage', () => {
  function stubPage() {
    const link = { href: '', download: '', click: vi.fn(), remove: vi.fn() };
    const append = vi.fn();
    vi.stubGlobal('document', { createElement: () => link, body: { append } });
    const create = vi.fn(() => 'blob:card');
    const revoke = vi.fn();
    vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: revoke });
    return { link, append, create, revoke };
  }

  it('clicks a download link with the file name, then frees the blob', async () => {
    vi.useFakeTimers();
    const page = stubPage();
    const png = new Blob(['png'], { type: 'image/png' });
    expect(await saveCardImage(async () => fakeCanvas(png), 'a.png')).toBe('ok');
    expect(page.create).toHaveBeenCalledWith(png);
    expect(page.link.href).toBe('blob:card');
    expect(page.link.download).toBe('a.png');
    expect(page.link.click).toHaveBeenCalledTimes(1);
    expect(page.link.remove).toHaveBeenCalledTimes(1);
    expect(page.revoke).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(page.revoke).toHaveBeenCalledWith('blob:card');
  });

  it('fails, without throwing, when the card cannot be drawn or encoded', async () => {
    const page = stubPage();
    expect(await saveCardImage(() => Promise.reject(new Error('No 2D canvas')), 'a.png')).toBe('failed');
    expect(await saveCardImage(async () => fakeCanvas(null), 'a.png')).toBe('failed');
    expect(page.link.click).not.toHaveBeenCalled();
  });
});
