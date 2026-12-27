import { useId, useState, type ReactNode } from 'react';
import { CHROMA } from '../data/cosmetics';
import { t } from '../i18n';
import { ChromaAmount, formatChroma } from './ChromaIcon';
import { ConfirmDialog } from './ConfirmDialog';
import { formatEssence } from './format';

/** What the − and + buttons move by. */
const STEP = 10;

/** A typed amount as a whole one within the balance (0 for nothing usable). */
export function clampConvert(value: number, balance: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(Math.max(0, Math.floor(value)), Math.max(0, balance));
}

/** The amount picked, always whole and within the balance, even as a conversion lowers it. Starts small, since converting is for good. */
export function useConvertAmount(balance: number, start = 100): [number, (value: number) => void] {
  const [amount, setAmount] = useState(start);
  return [clampConvert(amount, balance), setAmount];
}

interface ConvertStepperProps {
  /** How much of the currency being converted is held. */
  balance: number;
  amount: number;
  onAmount: (value: number) => void;
  /** Names the field: "Essence to convert". */
  label: string;
  /** Shown instead with nothing to convert. */
  none: string;
  /** The amount, and what it becomes. */
  from: ReactNode;
  to: ReactNode;
  /** What the balances become. */
  after: string;
}

/** Picks how much of a currency to convert (− 10, a field, + 10, All), with what it gives and what the balances become. */
export function ConvertStepper({ balance, amount, onAmount, label, none, from, to, after }: ConvertStepperProps) {
  const inputId = useId();
  const set = (value: number) => onAmount(clampConvert(value, balance));
  if (balance < 1) return <p className="muted convert-none">{none}</p>;
  return (
    <div className="convert">
      <label className="convert-label" htmlFor={inputId}>
        {label}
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
          max={balance}
          step={1}
          value={amount === 0 ? '' : amount}
          onChange={(e) => set(Number(e.target.value))}
        />
        <button type="button" className="btn btn-secondary convert-step" aria-label={t('convert.more', { step: STEP })} disabled={amount >= balance} onClick={() => set(amount + STEP)}>
          +
        </button>
        <button type="button" className="btn btn-secondary convert-max" disabled={amount >= balance} onClick={() => set(balance)}>
          {t('convert.max')}
        </button>
      </div>
      <p className="convert-result" aria-live="polite">
        {from}
        <span aria-hidden="true"> → </span>
        <span className="sr-only">{t('convert.becomes')}</span>
        {to}
      </p>
      <p className="muted small convert-after">{after}</p>
    </div>
  );
}

interface EssenceStepperProps {
  essence: number;
  chroma: number;
  amount: number;
  onAmount: (value: number) => void;
}

/** The stepper for turning Essence into Chroma. */
export function EssenceStepper({ essence, chroma, amount, onAmount }: EssenceStepperProps) {
  const gained = amount * CHROMA.perConvertedEssence;
  return (
    <ConvertStepper
      balance={essence}
      amount={amount}
      onAmount={onAmount}
      label={t('convert.amountLabel')}
      none={t('convert.none')}
      from={<span className="essence-balance">{formatEssence(amount)}</span>}
      to={
        <span className="chroma-balance">
          <ChromaAmount amount={gained} />
        </span>
      }
      after={t('convert.after', { essence: formatEssence(essence - amount), chroma: formatChroma(chroma + gained) })}
    />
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
      <EssenceStepper essence={essence} chroma={chroma} amount={amount} onAmount={setAmount} />
    </ConfirmDialog>
  );
}
