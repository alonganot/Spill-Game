import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { AD_ICON } from '../data/sprites';
import { t, type MessageKey } from '../i18n';
import { adStatus, loadAd, showAd, subscribeAds, type AdListener, type AdPlacement, type AdStatus } from '../mobile/ads';
import { PixelSprite } from './PixelSprite';

/** Whether an ad can be watched for `placement` now; re-renders when that changes. */
export function useAdStatus(placement: AdPlacement): AdStatus {
  const status = () => adStatus(placement);
  return useSyncExternalStore(subscribeAds, status, status);
}

/** What the button says instead of its offer while no ad can be watched. */
const STATUS_TEXT: Partial<Record<AdStatus, MessageKey>> = { idle: 'ad.loading', loading: 'ad.loading', offline: 'ad.offline', noAd: 'ad.none' };

interface AdButtonProps extends Omit<AdListener, 'stillWanted'> {
  placement: AdPlacement;
  className: string;
  /** The offer in words, for screen readers: the icon and `children` say it on screen. */
  label: string;
  /** What watching gives, beside the ad icon. */
  children: ReactNode;
  /** A small line under it. */
  note?: ReactNode;
  /** Nothing left to offer. */
  disabled?: boolean;
  /** Another screen hides or covers the offer, though it's still there under it. */
  away?: boolean;
}

/**
 * An offer to watch an ad for a reward (DESIGN.md §7, Ad offers). Not there at all in a game without ads. With no ad to
 * show it says why, and a press tries again.
 */
export function AdButton({ placement, className, label, children, note, disabled = false, away = false, onEarned, onClosed }: AdButtonProps) {
  const status = useAdStatus(placement);
  const idle = status === 'idle';
  // Asks for an ad as the offer appears, one that failed before included, and when the source changes under it.
  useEffect(() => {
    if (!disabled) loadAd(placement);
  }, [placement, idle, disabled]);
  // An ad that had to be waited for never opens once its offer is gone.
  const shown = useRef(false);
  useEffect(() => {
    shown.current = !away;
    return () => void (shown.current = false);
  }, [away]);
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
        if (status === 'ready') showAd(placement, { onEarned, onClosed, stillWanted: () => shown.current });
        else loadAd(placement);
      }}
    >
      <span className="ad-offer" aria-hidden="true">
        <PixelSprite sprite={AD_ICON} frame="ad" size={26} label="" />
        <span>{children}</span>
      </span>
      <span className="sr-only">{label}</span>
      {(problem || note) && <span className="ad-note">{problem ? t(problem) : note}</span>}
    </button>
  );
}
