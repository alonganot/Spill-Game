import { useSyncExternalStore } from 'react';
import { openDevAd, subscribeDevAds } from '../mobile/devAds';
import { ConfirmDialog } from './ConfirmDialog';

/** The stand-in ad (Settings → Developer), which ends however whoever is testing says. Local builds only, like `DevTools`. */
export function DevAd() {
  const ad = useSyncExternalStore(subscribeDevAds, openDevAd, openDevAd);
  if (!ad) return null;
  return (
    <ConfirmDialog
      title={`Stand-in ad (${ad.placement})`}
      body={ad.earned ? 'The reward is paid. Closing the ad goes back to the game.' : 'Local builds only. How does this ad end?'}
      onEscape={ad.close}
      actions={
        <>
          {!ad.earned && (
            <button type="button" className="btn btn-primary" onClick={ad.earn}>
              Watch to the end
            </button>
          )}
          <button type="button" className="btn btn-menu" onClick={ad.close}>
            {ad.earned ? 'Close' : 'Close early'}
          </button>
          {!ad.earned && (
            <button type="button" className="btn btn-menu" onClick={ad.fail}>
              Fail to show
            </button>
          )}
        </>
      }
    />
  );
}
