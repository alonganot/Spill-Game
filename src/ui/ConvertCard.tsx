import { useState } from 'react';
import { CHROMA } from '../data/cosmetics';
import { GEMS, gemsConvertTo, type GemTarget } from '../data/gems';
import { formatNumber, t } from '../i18n';
import { ChromaAmount, ChromaIcon, formatChroma } from './ChromaIcon';
import { FrameGems } from './components';
import { ConvertStepper, EssenceStepper, useConvertAmount } from './ConvertDialog';
import { formatEssence } from './format';
import { formatGems, GemAmount, GemIcon } from './GemIcon';
import { gemBalance, type MetaSave } from './metaSave';

/** What turns into what. */
type Conversion = 'gems-essence' | 'gems-chroma' | 'essence-chroma';

const CONVERSIONS: readonly Conversion[] = ['gems-essence', 'gems-chroma', 'essence-chroma'];

/** What the amount starts on. */
const startAmount = (conversion: Conversion): number => (conversion === 'essence-chroma' ? 100 : 10);

function conversionName(conversion: Conversion): string {
  if (conversion === 'gems-essence') return t('convertGems.pickEssence');
  if (conversion === 'gems-chroma') return t('convertGems.pickChroma');
  return t('convert.title');
}

function conversionRate(conversion: Conversion): string {
  if (conversion === 'gems-essence') return t('convertGems.essenceBody', { gems: formatGems(1), essence: formatNumber(GEMS.essencePerGem) });
  if (conversion === 'gems-chroma') return t('convertGems.chromaBody', { gems: formatGems(1), chroma: formatNumber(GEMS.chromaPerGem) });
  return t('convert.body', { rate: CHROMA.perConvertedEssence });
}

interface ConvertCardProps {
  meta: MetaSave;
  /** Whether the game has a shop, so Gems too. Without one the card only turns Essence into Chroma. */
  hasGems: boolean;
  onConvert: (essence: number) => void;
  onConvertGems: (gems: number, to: GemTarget) => void;
}

/** The Store's Convert card (DESIGN.md §7, Store): every conversion there is, one way each, picked by its two icons. */
export function ConvertCard({ meta, hasGems, onConvert, onConvertGems }: ConvertCardProps) {
  const gems = gemBalance(meta);
  const [picked, setPicked] = useState<Conversion>(gems > 0 ? 'gems-essence' : 'essence-chroma');
  const conversion = hasGems ? picked : 'essence-chroma';
  const fromGems = conversion !== 'essence-chroma';
  const [amount, setAmount] = useConvertAmount(fromGems ? gems : meta.essence, startAmount(conversion));

  const pick = (next: Conversion) => {
    if (next === conversion) return;
    setPicked(next);
    // Gems and Essence are worth different amounts, so what was typed for one never carries over to the other. An empty
    // amount (just converted) starts over too.
    if ((next === 'essence-chroma') === fromGems || amount < 1) setAmount(startAmount(next));
  };

  const confirm = () => {
    if (conversion === 'essence-chroma') onConvert(amount);
    else onConvertGems(amount, conversion === 'gems-essence' ? 'essence' : 'chroma');
    // It can't be undone, so a second tap never converts again.
    setAmount(0);
  };

  return (
    <section className="store-card ornate-frame" aria-labelledby="store-convert">
      <FrameGems />
      <h3 id="store-convert">{hasGems ? t('store.convertTitle') : t('convert.title')}</h3>
      {hasGems && (
        <div className="convert-picks" role="group" aria-labelledby="store-convert">
          {CONVERSIONS.map((option) => (
            <button
              key={option}
              type="button"
              className={`btn ${option === conversion ? 'btn-primary' : 'btn-menu'}`}
              aria-label={conversionName(option)}
              aria-pressed={option === conversion}
              onClick={() => pick(option)}
            >
              <span className="convert-pick" aria-hidden="true">
                {option === 'essence-chroma' ? <span>✦</span> : <GemIcon />}
                <span>→</span>
                {option === 'gems-essence' ? <span>✦</span> : <ChromaIcon />}
              </span>
            </button>
          ))}
        </div>
      )}
      <p className="muted">{conversionRate(conversion)}</p>
      {conversion === 'essence-chroma' ? (
        <EssenceStepper essence={meta.essence} chroma={meta.chroma} amount={amount} onAmount={setAmount} />
      ) : (
        <GemStepper meta={meta} to={conversion === 'gems-essence' ? 'essence' : 'chroma'} amount={amount} onAmount={setAmount} />
      )}
      <button type="button" className="btn btn-secondary" disabled={amount < 1} onClick={confirm}>
        {t('convert.confirm')}
      </button>
    </section>
  );
}

interface GemStepperProps {
  meta: MetaSave;
  to: GemTarget;
  amount: number;
  onAmount: (value: number) => void;
}

/** The stepper for turning Gems into Essence or Chroma. */
function GemStepper({ meta, to, amount, onAmount }: GemStepperProps) {
  const gems = gemBalance(meta);
  const gained = gemsConvertTo(amount, to);
  return (
    <ConvertStepper
      balance={gems}
      amount={amount}
      onAmount={onAmount}
      label={t('convertGems.amountLabel')}
      none={t('convertGems.none')}
      from={<GemAmount amount={amount} />}
      to={to === 'essence' ? <span className="essence-balance">{formatEssence(gained)}</span> : <span className="chroma-balance"><ChromaAmount amount={gained} /></span>}
      after={t('convertGems.after', {
        gems: formatGems(gems - amount),
        other: to === 'essence' ? formatEssence(meta.essence + gained) : formatChroma(meta.chroma + gained),
      })}
    />
  );
}
