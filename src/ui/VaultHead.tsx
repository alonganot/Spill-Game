import { t } from '../i18n';
import { Balances, type BalancesProps } from './Balances';

interface VaultHeadProps extends BalancesProps {
  title: string;
  titleId: string;
  onBack: () => void;
}

/** The header of the Vault and the Store (DESIGN.md §7, Vault): ← Back, the title, and the balances. */
export function VaultHead({ title, titleId, onBack, ...balances }: VaultHeadProps) {
  return (
    <header className="vault-head">
      <button type="button" className="icon-btn" aria-label={t('ui.back')} onClick={onBack}>
        ←
      </button>
      <h2 id={titleId}>{title}</h2>
      <Balances {...balances} />
    </header>
  );
}
