import { formatNumber, t } from '../i18n';
import { ChromaAmount, formatChroma } from './ChromaIcon';
import { formatEssence } from './format';
import { formatGems, GemAmount } from './GemIcon';
import type { MetaSave } from './metaSave';

export interface BalancesProps {
  meta: Pick<MetaSave, 'essence' | 'chroma'>;
  /** The Gem balance; left out in a game that sells none. */
  gems?: number;
  /** The + after the balances, for getting more: what it's called and what it opens. Left out where you already are. */
  more?: { label: string; onPress: () => void };
}

/** What the player holds, a chip each, and a + to get more: on the main menu, the Vault, and the Store (DESIGN.md §7, Vault). */
export function Balances({ meta, gems, more }: BalancesProps) {
  return (
    <div className="vault-balances">
      <span className="vault-balance essence-balance" title={formatEssence(meta.essence)} aria-label={t('ui.essence', { amount: formatNumber(meta.essence) })}>
        {formatEssence(meta.essence)}
      </span>
      <span className="vault-balance chroma-balance" title={formatChroma(meta.chroma)}>
        <ChromaAmount amount={meta.chroma} />
      </span>
      {gems !== undefined && (
        <span className="vault-balance gem-balance" title={formatGems(gems)}>
          <GemAmount amount={gems} />
        </span>
      )}
      {more && (
        <button type="button" className="btn btn-secondary vault-more" aria-label={more.label} title={more.label} onClick={more.onPress}>
          <span aria-hidden="true" className="vault-plus" />
        </button>
      )}
    </div>
  );
}
