/**
 * Rewarded ads, the only kind the game has: always the player's choice, always for a reward (RULES.md §4, Reviving and
 * Chroma). The rest of the game knows ads only through this file. Without a source there are none, and no offer shows:
 * that's every browser and Windows build.
 */

/** What an ad is watched for. Each has its own ads, so its own status. */
export type AdPlacement = 'revive' | 'chroma';
export const AD_PLACEMENTS: readonly AdPlacement[] = ['revive', 'chroma'];

/** How getting an ad ended. */
export type AdLoad = 'ready' | 'offline' | 'noAd';

/**
 * Whether an ad can be watched now. `off`: this game has no ads. `idle`: none asked for yet. `offline` and `noAd`: the
 * last try got none, and `loadAd` tries again.
 */
export type AdStatus = 'off' | 'idle' | 'loading' | 'showing' | AdLoad;

/** Where ads come from. */
export interface AdSource {
  /** Gets the next ad ready, or says why there is none. Shows nothing: `ready` can also mean `prepare` has something to ask first. */
  load(placement: AdPlacement): Promise<AdLoad>;
  /** What's left to do once the player has pressed the offer, such as asking for consent. Null when the ad can show at once. */
  prepare?(placement: AdPlacement): Promise<AdLoad> | null;
  /** Shows the loaded ad. Calls `onEarned` once it was watched to its reward; resolves when it closes, and rejects if it couldn't be shown. */
  show(placement: AdPlacement, onEarned: () => void): Promise<void>;
}

export interface AdListener {
  /** The reward is earned, while the ad may still be open: pay and save it now. Called at most once an ad. */
  onEarned: () => void;
  /** The ad is gone, whether it was watched to its reward (`earned`), closed early, or never showed. */
  onClosed?: (earned: boolean) => void;
  /** Whether the offer is still there. Asked when the ad had to be waited for after the press: if not, it isn't shown. */
  stillWanted?: () => boolean;
}

let source: AdSource | null = null;
let statuses: Record<AdPlacement, AdStatus> = { revive: 'off', chroma: 'off' };
let privacy: (() => Promise<void>) | null = null;
const listeners = new Set<() => void>();

function changed(): void {
  for (const listener of listeners) listener();
}

function setStatus(placement: AdPlacement, next: AdStatus): void {
  statuses = { ...statuses, [placement]: next };
  changed();
}

export function adStatus(placement: AdPlacement): AdStatus {
  return statuses[placement];
}

/** Whether an ad covers the game. */
export function adOpen(): boolean {
  return AD_PLACEMENTS.some((placement) => statuses[placement] === 'showing');
}

/** Calls `listener` whenever `adStatus` or `adPrivacy` changes. Returns an unsubscribe. */
export function subscribeAds(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Sets where ads come from, or null for a game without any. */
export function setAdSource(next: AdSource | null): void {
  source = next;
  const status = next ? 'idle' : 'off';
  statuses = { revive: status, chroma: status };
  changed();
}

/** Opens the player's choices about ads and their data. Null where the law asks for no such button. */
export function adPrivacy(): (() => Promise<void>) | null {
  return privacy;
}

/** Set by the ad source, once it knows whether this player needs that button. */
export function setAdPrivacy(open: (() => Promise<void>) | null): void {
  if (privacy === open) return;
  privacy = open;
  changed();
}

/** Gets an ad ready, unless one is ready, loading, or showing already. */
export function loadAd(placement: AdPlacement): void {
  const from = source;
  const status = statuses[placement];
  if (!from || status === 'loading' || status === 'ready' || status === 'showing') return;
  setStatus(placement, 'loading');
  const loaded = (result: AdLoad) => {
    if (source === from) setStatus(placement, result);
  };
  from.load(placement).then(loaded, (error: unknown) => {
    console.error('Could not load an ad', error);
    loaded('noAd');
  });
}

/** Shows the ad that is ready. Returns false, doing nothing, when none is, so a second press never opens or pays twice. */
export function showAd(placement: AdPlacement, listener: AdListener): boolean {
  const from = source;
  if (!from || statuses[placement] !== 'ready' || adOpen()) return false;
  const waiting = from.prepare?.(placement) ?? null;
  if (!waiting) {
    open(from, placement, listener);
    return true;
  }
  setStatus(placement, 'loading');
  const prepared = (result: AdLoad) => {
    if (source === from && result === 'ready' && !adOpen() && (listener.stillWanted?.() ?? true)) {
      open(from, placement, listener);
      return;
    }
    if (source === from) setStatus(placement, result);
    listener.onClosed?.(false);
  };
  waiting.then(prepared, (error: unknown) => {
    console.error('Could not get an ad', error);
    prepared('noAd');
  });
  return true;
}

function open(from: AdSource, placement: AdPlacement, { onEarned, onClosed }: AdListener): void {
  let earned = false;
  setStatus(placement, 'showing');
  const closed = (next: 'idle' | 'noAd') => {
    if (source === from) {
      setStatus(placement, next);
      if (next === 'idle') loadAd(placement);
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
}
