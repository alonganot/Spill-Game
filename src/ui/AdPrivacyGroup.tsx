import { useState, useSyncExternalStore } from 'react';
import { t } from '../i18n';
import { adPrivacy, subscribeAds } from '../mobile/ads';

/** Settings → Ads: reopens the player's choices about ads and their data. Only in the mobile app, and only where the law asks for it. */
export function AdPrivacyGroup() {
  const open = useSyncExternalStore(subscribeAds, adPrivacy, adPrivacy);
  const [failed, setFailed] = useState(false);
  if (!open) return null;

  function press(openForm: () => Promise<void>) {
    setFailed(false);
    openForm().catch((error: unknown) => {
      console.error('Could not open the ad privacy form', error);
      setFailed(true);
    });
  }

  return (
    <div className="settings-group">
      <h3 className="subhead">{t('settings.ads')}</h3>
      <div className="settings-row">
        <button type="button" className="btn btn-menu" onClick={() => press(open)}>
          {t('settings.adPrivacy')}
        </button>
      </div>
      <p className="muted settings-hint">{t('settings.adPrivacyHint')}</p>
      {failed && (
        <p className="seed-error" role="alert">
          {t('settings.adPrivacyFailed')}
        </p>
      )}
    </div>
  );
}
