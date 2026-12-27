import { useId, useState } from 'react';
import { CHROMA } from '../data/cosmetics';
import { t } from '../i18n';
import { ChromaAmount, formatChroma } from './ChromaIcon';
import { ConfirmDialog } from './ConfirmDialog';
import { formatEssence } from './format';

/** Essence the − and + buttons move by. */
const STEP = 10;

/** A typed amount as whole Essence within the balance (0 for nothing usable). */
export function clampConvert(value: number, essence: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(0, Math.floor(value)), Math.max(0, essence));
}

/** The amount picked, always whole and within the balance, even as a conversion lowers it. Starts small, since converting is for good. */
export function useConvertAmount(essence: number): [number, (value: number) => void] {
  const [amount, setAmount] = useState(100);
  return [clampConvert(amount, essence), setAmount];
}

interface ConvertStepperProps {
  essence: number;
  chroma: number;
  amount: number;
  onAmount: (value: number) => void;
}

/** Picks how much Essence to convert (− 10, a field, + 10, All), with what it gives and what the balances become. */
export function ConvertStepper({ essence, chroma, amount, onAmount }: ConvertStepperProps) {
  const inputId = useId();
  const gained = amount * CHROMA.perConvertedEssence;
  const set = (value: number) => onAmount(clampConvert(value, essence));
  if (essence < 1) return <p className="muted convert-none">{t('convert.none')}</p>;
  return (
    <div className="convert">
      <label className="convert-label" htmlFor={inputId}>
        {t('convert.amountLabel')}
      </label>
      <div className="convert-stepper">
        <button type="button" className="btn btn-secondary convert-step" aria-label={t('convert.less', { step: STEP })} disabled={amount <= 1} onClick={() => set(amount - STEP)}>
          −
        </button>
        <input
          id={inputId}
          className="convert-input"
          type="number"
          inputMode="numeric"
          min={1}
          max={essence}
          step={1}
          value={amount === 0 ? '' : amount}
          onChange={(e) => set(Number(e.target.value))}
        />
        <button type="button" className="btn btn-secondary convert-step" aria-label={t('convert.more', { step: STEP })} disabled={amount >= essence} onClick={() => set(amount + STEP)}>
          +
        </button>
        <button type="button" className="btn btn-secondary convert-max" disabled={amount >= essence} onClick={() => set(essence)}>
          {t('convert.max')}
        </button>
      </div>
      <p className="convert-result" aria-live="polite">
        <span className="essence-balance">{formatEssence(amount)}</span>
        <span aria-hidden="true"> → </span>
        <span className="sr-only">{t('convert.becomes')}</span>
        <span className="chroma-balance">
          <ChromaAmount amount={gained} />
        </span>
      </p>
      <p className="muted small convert-after">
        {t('convert.after', { essence: formatEssence(essence - amount), chroma: formatChroma(chroma + gained) })}
      </p>
    </div>
  );
}

interface ConvertDialogProps {
  essence: number;
  chroma: number;
  onConvert: (essence: number) => void;
  onCancel: () => void;
}

/**
 * Convert (RULES.md §4, Chroma & Cosmetics): turns Essence into Chroma, 1 → 10, one way. The dialog is its own
 * confirm: it says what the balances become and that it can't be undone, and Convert does it.
 */
export function ConvertDialog({ essence, chroma, onConvert, onCancel }: ConvertDialogProps) {
  const [amount, setAmount] = useConvertAmount(essence);
  return (
    <ConfirmDialog
      title={t('convert.title')}
      body={t('convert.body', { rate: CHROMA.perConvertedEssence })}
      confirmLabel={t('convert.confirm')}
      confirmDisabled={amount < 1}
      onConfirm={() => onConvert(amount)}
      onCancel={onCancel}
    >
      <ConvertStepper essence={essence} chroma={chroma} amount={amount} onAmount={setAmount} />
    </ConfirmDialog>
  );
}
