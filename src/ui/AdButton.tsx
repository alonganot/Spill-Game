import { useEffect, useSyncExternalStore, type ReactNode } from 'react';
import { t, type MessageKey } from '../i18n';
import { adStatus, loadAd, showAd, subscribeAds, type AdListener, type AdPlacement, type AdStatus } from '../mobile/ads';

/** Whether an ad can be watched now; re-renders when that changes. */
export function useAdStatus(): AdStatus {
  return useSyncExternalStore(subscribeAds, adStatus, adStatus);
}

/** What the button says instead of its offer while no ad can be watched. */
const STATUS_TEXT: Partial<Record<AdStatus, MessageKey>> = { idle: 'ad.loading', loading: 'ad.loading', offline: 'ad.offline', noAd: 'ad.none' };

interface AdButtonProps extends AdListener {
  placement: AdPlacement;
  className: string;
  /** The offer: what watching gives. */
  children: ReactNode;
  /** A small line under it. */
  note?: string;
  /** Nothing left to offer. */
  disabled?: boolean;
}

/**
 * An offer to watch an ad for a reward (DESIGN.md §7, Ad offers). Not there at all in a game without ads. With no ad to
 * show it says why, and a press tries again.
 */
export function AdButton({ placement, className, children, note, disabled = false, onEarned, onClosed }: AdButtonProps) {
  const status = useAdStatus();
  const idle = status === 'idle';
  // Asks for an ad as the offer appears, one that failed before included, and when the source changes under it.
  useEffect(() => {
    if (!disabled) loadAd();
  }, [idle, disabled]);
  if (status === 'off') return null;
  const problem = disabled ? undefined : STATUS_TEXT[status];
  const waiting = status === 'idle' || status === 'loading' || status === 'showing';
  return (
    <button
      type="button"
      className={`${className} ad-btn`}
      disabled={disabled}
      // Not `disabled` while it waits, so keyboard focus stays on it.
      aria-disabled={waiting || undefined}
      onClick={() => {
        if (status === 'ready') showAd(placement, { onEarned, onClosed });
        else loadAd();
      }}
    >
      <span className="ad-offer">
        <span aria-hidden="true">▶</span> {children}
      </span>
      {(problem || note) && <span className="ad-note">{problem ? t(problem) : note}</span>}
    </button>
  );
}
