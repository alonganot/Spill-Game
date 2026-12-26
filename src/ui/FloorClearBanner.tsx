import { MIX_RECIPES } from '../data/colors';
import { t } from '../i18n';
import type { FloorClear } from './metaSave';
import { colorName, floorName } from './names';
import { PaintDrop } from './PaintDrop';

/**
 * The first clear of a Floor: the next Floor opens, Floors 2-4 unlock a paint, Floors 5-9 a
 * Tertiary color to mix, shown with its recipe, and Floor 10 Rainbow (RULES.md §4, Floors).
 */
export function FloorClearBanner({ clear }: { clear: FloorClear }) {
  const recipe = clear.tertiary && MIX_RECIPES.find((r) => r.output === clear.tertiary);
  return (
    <div className="floor-clear-banner" role="status">
      <p className="floor-clear-title">{clear.openedFloor ? t('runEnd.newFloor') : t('runEnd.towerDone')}</p>
      <ul className="floor-clear-list">
        {clear.openedFloor && <li>{t('runEnd.floorOpen', { floor: floorName(clear.openedFloor) })}</li>}
        {clear.color && (
          <li>
            <PaintDrop color={clear.color} size={20} />
            {t('runEnd.paintUnlocked', { color: colorName(clear.color) })}
          </li>
        )}
        {clear.tertiary && recipe && (
          <li>
            <PaintDrop color={clear.tertiary} size={20} />
            {t('runEnd.mixUnlocked', { color: colorName(clear.tertiary), a: colorName(recipe.inputs[0]), b: colorName(recipe.inputs[1]) })}
          </li>
        )}
      </ul>
    </div>
  );
}
