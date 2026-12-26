import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { isMobileApp } from '../mobile/platform';
import { ConfirmDialog } from './ConfirmDialog';
import type { RunCardData } from './runCard';
import { renderRunCard } from './runCardCanvas';
import { cardFileName, copyCardImage, saveCardImage, shareCardImage, type ShareResult } from './shareImage';

const DONE_MS = 1500;

type Outcome = { button: 'save' | 'copy'; result: ShareResult } | null;

/**
 * Share run (DESIGN.md §7): the run card drawn as a preview, with Save image (in the mobile
 * app Share image, which opens the device's share sheet) and Copy image under it.
 * The card is drawn once when the dialog opens; both buttons use that same canvas.
 */
export function ShareDialog({ card, onClose }: { card: RunCardData; onClose: () => void }) {
  const inApp = isMobileApp();
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [drawFailed, setDrawFailed] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  /** A share or copy is under way: a second tap would only fail. */
  const busy = useRef(false);

  useEffect(() => {
    let open = true;
    renderRunCard(card).then(
      (drawn) => open && setCanvas(drawn),
      () => open && setDrawFailed(true),
    );
    return () => {
      open = false;
    };
  }, [card]);

  // A success is shown for a moment; a failure stays until the next try, since it says what to do.
  useEffect(() => {
    if (outcome?.result !== 'ok') return;
    const timer = setTimeout(() => setOutcome(null), DONE_MS);
    return () => clearTimeout(timer);
  }, [outcome]);

  async function share(button: 'save' | 'copy') {
    if (!canvas || busy.current) return;
    busy.current = true;
    setOutcome(null);
    const draw = () => Promise.resolve(canvas);
    // Started in the click itself, so the browser still counts it as the player's action.
    const save = inApp ? shareCardImage : saveCardImage;
    const result = button === 'save' ? await save(draw, cardFileName(card.floor, card.won, card.seed)) : await copyCardImage(draw);
    busy.current = false;
    setOutcome({ button, result });
  }

  // The share sheet says for itself what it did.
  const saved = !inApp && outcome?.button === 'save' && outcome.result === 'ok';
  const copied = outcome?.button === 'copy' && outcome.result === 'ok';
  const failed = outcome?.result === 'failed' ? outcome.button : null;
  // aria-disabled, not disabled: a disabled button can't take the keyboard focus the dialog opens on.
  const waiting = canvas === null;
  return (
    <ConfirmDialog
      title={t('share.title')}
      onEscape={onClose}
      actions={
        <div className="share-actions">
          <div className="settings-row">
            <button type="button" className="btn btn-primary" onClick={() => share('save')} aria-disabled={waiting}>
              {inApp ? t('share.send') : saved ? t('share.saved') : t('share.save')}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => share('copy')} aria-disabled={waiting}>
              {copied ? t('share.copied') : t('share.copy')}
            </button>
          </div>
          <button type="button" className="btn btn-menu" onClick={onClose}>
            {t('dialog.close')}
          </button>
        </div>
      }
    >
      <div className="share-preview">
        {canvas ? (
          <img src={canvas.toDataURL('image/png')} alt={t('share.alt')} width={canvas.width} height={canvas.height} />
        ) : (
          <span className="muted" role="status">
            {drawFailed ? t('share.drawFailed') : t('share.drawing')}
          </span>
        )}
      </div>
      {failed && (
        <p className="seed-error" role="alert">
          {inApp
            ? t(failed === 'copy' ? 'share.copyFailedSend' : 'share.sendFailed')
            : t(failed === 'copy' ? 'share.copyFailed' : 'share.saveFailed')}
        </p>
      )}
      <span className="sr-only" aria-live="polite">
        {saved ? t('share.savedSr') : copied ? t('share.copiedSr') : ''}
      </span>
    </ConfirmDialog>
  );
}
