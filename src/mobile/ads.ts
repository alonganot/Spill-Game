/**
 * Rewarded ads, the only kind the game has: always the player's choice, always for a reward (RULES.md §4, Reviving and
 * Chroma). The rest of the game knows ads only through this file. Without a source there are none, and no offer shows:
 * that's every browser and Windows build.
 */

/** What an ad is watched for. */
export type AdPlacement = 'revive' | 'chroma';

/**
 * Whether an ad can be watched now. `off`: this game has no ads. `idle`: none asked for yet. `offline` and `noAd`: the
 * last try got none, and `loadAd` tries again.
 */
export type AdStatus = 'off' | 'idle' | 'loading' | 'ready' | 'showing' | 'offline' | 'noAd';

/** Where ads come from. */
export interface AdSource {
  /** Gets the next ad ready, or says why there is none. */
  load(): Promise<'ready' | 'offline' | 'noAd'>;
  /** Shows the loaded ad. Calls `onEarned` once it was watched to its reward; resolves when it closes, and rejects if it couldn't be shown. */
  show(placement: AdPlacement, onEarned: () => void): Promise<void>;
}

export interface AdListener {
  /** The reward is earned, while the ad may still be open: pay and save it now. Called at most once an ad. */
  onEarned: () => void;
  /** The ad is gone, whether it was watched to its reward (`earned`), closed early, or never showed. */
  onClosed?: (earned: boolean) => void;
}

let source: AdSource | null = null;
let status: AdStatus = 'off';
const listeners = new Set<() => void>();

function setStatus(next: AdStatus): void {
  status = next;
  for (const listener of listeners) listener();
}

export function adStatus(): AdStatus {
  return status;
}

/** Calls `listener` whenever `adStatus` changes. Returns an unsubscribe. */
export function subscribeAds(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Sets where ads come from, or null for a game without any. */
export function setAdSource(next: AdSource | null): void {
  source = next;
  setStatus(next ? 'idle' : 'off');
}

/** Gets an ad ready, unless one is ready, loading, or showing already. */
export function loadAd(): void {
  const from = source;
  if (!from || status === 'loading' || status === 'ready' || status === 'showing') return;
  setStatus('loading');
  const loaded = (result: AdStatus) => {
    if (source === from) setStatus(result);
  };
  from.load().then(loaded, (error: unknown) => {
    console.error('Could not load an ad', error);
    loaded('noAd');
  });
}

/** Shows the ad that is ready. Returns false, doing nothing, when none is, so a second press never opens or pays twice. */
export function showAd(placement: AdPlacement, { onEarned, onClosed }: AdListener): boolean {
  const from = source;
  if (!from || status !== 'ready') return false;
  let earned = false;
  setStatus('showing');
  const closed = (next: AdStatus) => {
    if (source === from) {
      setStatus(next);
      if (next === 'idle') loadAd();
    }
    onClosed?.(earned);
  };
  from
    .show(placement, () => {
      if (earned) return;
      earned = true;
      onEarned();
    })
    .then(
      () => closed('idle'),
      (error: unknown) => {
        console.error('Could not show an ad', error);
        closed('noAd');
      },
    );
  return true;
}
