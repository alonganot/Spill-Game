import type { PetId } from '../data/pets';
import { t } from '../i18n';
import { coinText } from './CoinIcon';
import { petCost, petDescription } from './names';

/** A pet's effect and drawback, one labelled line each (the Vault's pet cards and the New run picker). */
export function PetText({ id }: { id: PetId }) {
  return (
    <div className="pet-text">
      <p className="pet-effect">{coinText(t('pet.effect', { text: petDescription(id) }))}</p>
      <p className="pet-drawback">{t('pet.drawback', { text: petCost(id) })}</p>
    </div>
  );
}
