import { formatNumber, t } from '../i18n';
import { ChromaAmount, formatChroma } from './ChromaIcon';
import { formatEssence } from './format';
import { formatGems, GemAmount } from './GemIcon';
import type { MetaSave } from './metaSave';

interface VaultHeadProps {
  title: string;
  titleId: string;
  meta: Pick<MetaSave, 'essence' | 'chroma'>;
  /** The Gem balance, in the mobile app's Store; left out in a game that sells none. */
  gems?: number;
  onBack: () => void;
  /** The + after the balances: ways to get more Chroma. Left out where you already are. */
  onMore?: () => void;
}

/** The header of the Vault and the Store (DESIGN.md §7, Vault): ← Back, the title, and the balances. */
export function VaultHead({ title, titleId, meta, gems, onBack, onMore }: VaultHeadProps) {
  return (
    <header className="vault-head">
      <button type="button" className="icon-btn" aria-label={t('ui.back')} onClick={onBack}>
        ←
      </button>
      <h2 id={titleId}>{title}</h2>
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
        {onMore && (
          <button type="button" className="btn btn-secondary vault-more" aria-label={t('vault.getChroma')} title={t('vault.getChroma')} onClick={onMore}>
            <span aria-hidden="true" className="vault-plus" />
          </button>
        )}
      </div>
    </header>
  );
}
