import type { PetId } from '../data/pets';
import { t } from '../i18n';
import { coinText } from './CoinIcon';
import { petCost, petDescription } from './names';

/**
 * A pet's effect (in green) and drawback (in red), one line each, with no "Effect:" / "Drawback:"
 * label on screen; screen readers still hear the labels, since the color alone can't say it
 * (the Vault's pet cards and the New run pet step).
 */
export function PetText({ id }: { id: PetId }) {
  const effect = petDescription(id);
  const drawback = petCost(id);
  return (
    <div className="pet-text">
      <p className="pet-effect">
        <span aria-hidden="true">{coinText(effect)}</span>
        <span className="sr-only">{coinText(t('pet.effect', { text: effect }))}</span>
      </p>
      <p className="pet-drawback">
        <span aria-hidden="true">{drawback}</span>
        <span className="sr-only">{t('pet.drawback', { text: drawback })}</span>
      </p>
    </div>
  );
}
