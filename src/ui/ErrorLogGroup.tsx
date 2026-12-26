import { useState } from 'react';
import { t } from '../i18n';
import { errorCount, errorLogText } from '../mobile/errorLog';
import { APP_VERSION } from './version';

/** Settings → Error log, in the mobile app's test builds only (`errorLogOn`): how many errors it holds, and a Copy button. */
export function ErrorLogGroup() {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(errorLogText(APP_VERSION));
      setResult('copied');
    } catch {
      setResult('failed');
    }
  }

  return (
    <div className="settings-group">
      <h3 className="subhead">{t('settings.errorLog')}</h3>
      <div className="settings-row">
        <button type="button" className="btn btn-menu" onClick={copy}>
          {result === 'copied' ? t('settings.errorCopied') : t('settings.errorCopy')}
        </button>
      </div>
      <p className="muted settings-hint">{t('settings.errorCount', { count: errorCount() })}</p>
      {result === 'failed' && (
        <p className="seed-error" role="alert">
          {t('settings.errorCopyFailed')}
        </p>
      )}
    </div>
  );
}
