import type { PetId } from '../data/pets';
import { t } from '../i18n';
import { coinText } from './CoinIcon';
import { petCost, petDescription } from './names';

/**
 * A pet's effect and drawback (the Vault's pet details and the New run pet step), each a recessed
 * strip in its color with a square gem: a green `+` for the effect, a red `-` for the drawback.
 * No "Effect:" / "Drawback:" label shows; screen readers still hear one, since the color and
 * mark alone can't say it to them. Either line may hold `{coin}` (Gilt's effect, Suds's fee).
 */
export function PetText({ id }: { id: PetId }) {
  const effect = petDescription(id);
  const drawback = petCost(id);
  return (
    <div className="pet-text">
      <p className="pet-line pet-effect">
        <span className="pet-mark" aria-hidden="true">
          +
        </span>
        <span className="pet-line-text" aria-hidden="true">
          {coinText(effect)}
        </span>
        <span className="sr-only">{coinText(t('pet.effect', { text: effect }))}</span>
      </p>
      <p className="pet-line pet-drawback">
        <span className="pet-mark" aria-hidden="true">
          -
        </span>
        <span className="pet-line-text" aria-hidden="true">
          {coinText(drawback)}
        </span>
        <span className="sr-only">{coinText(t('pet.drawback', { text: drawback }))}</span>
      </p>
    </div>
  );
}
