import type { FloorId } from '../data/floors';

// Saving, sharing, and copying the run card (DESIGN.md §7). All take a function that draws the card and
// report how it went; none throws, so the button can always show what happened.

/** `cancelled`: the player closed the share sheet without picking anything. */
export type ShareResult = 'ok' | 'failed' | 'cancelled';

/** Draws the card; `renderRunCard` in production. */
export type DrawCard = () => Promise<HTMLCanvasElement>;

/** How long a download link's blob stays alive: the browser needs a moment to start the save. */
const REVOKE_MS = 10_000;

/** `spill-floor-3-victory-48213.png` */
export function cardFileName(floor: FloorId, won: boolean, seed: number): string {
  return `spill-floor-${floor}-${won ? 'victory' : 'defeat'}-${seed}.png`;
}

/** The canvas as a PNG; rejects if the browser can't encode it. */
function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No PNG'))), 'image/png');
  });
}

/** Downloads the card as a PNG file (the Windows app opens its save dialog). */
export async function saveCardImage(draw: DrawCard, fileName: string): Promise<ShareResult> {
  try {
    const blob = await toPng(await draw());
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS);
    return 'ok';
  } catch {
    return 'failed';
  }
}

/**
 * Opens the device's share sheet with the card as a PNG, to send it or save it to Photos: the
 * mobile app's web view can't use a download link.
 */
export async function shareCardImage(draw: DrawCard, fileName: string): Promise<ShareResult> {
  try {
    const files = [new File([await toPng(await draw())], fileName, { type: 'image/png' })];
    await navigator.share({ files });
    return 'ok';
  } catch (error) {
    if ((error as { name?: unknown } | null)?.name === 'AbortError') return 'cancelled';
    console.error('Could not share the card', error);
    return 'failed';
  }
}

/**
 * Copies the card to the clipboard as a PNG. The clipboard gets the picture as a promise, made
 * before the first `await`, so the click still counts as the player's action while the card is drawn.
 */
export async function copyCardImage(draw: DrawCard): Promise<ShareResult> {
  try {
    const png = draw().then(toPng);
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    return 'ok';
  } catch {
    return 'failed';
  }
}
