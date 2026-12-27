import { useState } from 'react';
import { GEMS, gemsConvertTo, type GemTarget } from '../data/gems';
import { formatNumber, t } from '../i18n';
import { ChromaAmount, formatChroma } from './ChromaIcon';
import { FrameGems } from './components';
import { ConvertStepper, useConvertAmount } from './ConvertDialog';
import { formatEssence } from './format';
import { formatGems, GemAmount } from './GemIcon';
import { gemBalance, type MetaSave } from './metaSave';

const TARGETS: readonly GemTarget[] = ['essence', 'chroma'];

interface ConvertGemsProps {
  meta: MetaSave;
  onConvert: (gems: number, to: GemTarget) => void;
}

/** The Store's Convert Gems card (DESIGN.md §7, Store): Gems into Essence or Chroma, one way. Only for a game with a shop. */
export function ConvertGems({ meta, onConvert }: ConvertGemsProps) {
  const gems = gemBalance(meta);
  const [to, setTo] = useState<GemTarget>('essence');
  const [amount, setAmount] = useConvertAmount(gems, 10);
  const gained = gemsConvertTo(amount, to);
  const left = formatGems(gems - amount);
  return (
    <section className="store-card ornate-frame" aria-labelledby="store-convert-gems">
      <FrameGems />
      <h3 id="store-convert-gems">{t('convertGems.title')}</h3>
      <p className="muted">
        {t('convertGems.body', { gems: formatGems(1), essence: formatNumber(GEMS.essencePerGem), chroma: formatNumber(GEMS.chromaPerGem) })}
      </p>
      {gems > 0 && (
        <div className="convert-targets" role="group" aria-label={t('convertGems.target')}>
          {TARGETS.map((target) => (
            <button
              key={target}
              type="button"
              className={`btn ${to === target ? 'btn-primary' : 'btn-menu'}`}
              aria-pressed={to === target}
              onClick={() => setTo(target)}
            >
              {target === 'essence' ? t('convertGems.essence') : t('convertGems.chroma')}
            </button>
          ))}
        </div>
      )}
      <ConvertStepper
        balance={gems}
        amount={amount}
        onAmount={setAmount}
        label={t('convertGems.amountLabel')}
        none={t('convertGems.none')}
        from={<GemAmount amount={amount} />}
        to={to === 'essence' ? <span className="essence-balance">{formatEssence(gained)}</span> : <span className="chroma-balance"><ChromaAmount amount={gained} /></span>}
        after={
          to === 'essence'
            ? t('convertGems.after', { gems: left, other: formatEssence(meta.essence + gained) })
            : t('convertGems.after', { gems: left, other: formatChroma(meta.chroma + gained) })
        }
      />
      <button
        type="button"
        className="btn btn-secondary"
        disabled={amount < 1}
        onClick={() => {
          onConvert(amount, to);
          // It can't be undone, so a second tap never converts again.
          setAmount(0);
        }}
      >
        {t('convert.confirm')}
      </button>
    </section>
  );
}
