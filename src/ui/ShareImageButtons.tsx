import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { renderRunCard } from './runCardCanvas';
import type { RunCardData } from './runCard';
import { cardFileName, copyCardImage, saveCardImage, type ShareResult } from './shareImage';

const DONE_MS = 1500;

type Outcome = { button: 'save' | 'copy'; result: ShareResult } | null;

/** Save image / Copy image: the run card (DESIGN.md §7) as a PNG file or on the clipboard. */
export function ShareImageButtons({ card }: { card: RunCardData }) {
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [busy, setBusy] = useState(false);

  // A success is shown for a moment; a failure stays until the next try, since it says what to do.
  useEffect(() => {
    if (outcome?.result !== 'ok') return;
    const timer = setTimeout(() => setOutcome(null), DONE_MS);
    return () => clearTimeout(timer);
  }, [outcome]);

  async function run(button: 'save' | 'copy') {
    if (busy) return;
    setBusy(true);
    setOutcome(null);
    const draw = () => renderRunCard(card);
    // Started in the click itself, so the browser still counts it as the player's action.
    const result =
      button === 'save'
        ? await saveCardImage(draw, cardFileName(card.floor, card.won, card.seed))
        : await copyCardImage(draw);
    setBusy(false);
    setOutcome({ button, result });
  }

  const saved = outcome?.button === 'save' && outcome.result === 'ok';
  const copied = outcome?.button === 'copy' && outcome.result === 'ok';
  const failed = outcome?.result === 'failed' ? outcome.button : null;
  return (
    <div className="share-image">
      {/* aria-disabled, not disabled: a disabled button drops the keyboard focus it was pressed with. */}
      <div className="settings-row">
        <button type="button" className="btn btn-menu" onClick={() => run('save')} aria-disabled={busy}>
          {saved ? t('runEnd.imageSaved') : t('runEnd.saveImage')}
        </button>
        <button type="button" className="btn btn-menu" onClick={() => run('copy')} aria-disabled={busy}>
          {copied ? t('runEnd.imageCopied') : t('runEnd.copyImage')}
        </button>
      </div>
      {failed && (
        <p className="seed-error" role="alert">
          {failed === 'copy' ? t('runEnd.copyFailed') : t('runEnd.saveFailed')}
        </p>
      )}
      <span className="sr-only" aria-live="polite">
        {saved ? t('runEnd.imageSavedSr') : copied ? t('runEnd.imageCopiedSr') : ''}
      </span>
    </div>
  );
}
