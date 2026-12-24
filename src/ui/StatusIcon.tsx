import { STATUS_ICONS, type StatusIconId } from '../data/sprites';
import { t } from '../i18n';
import { PixelSprite } from './PixelSprite';

/** 2 CSS px per sprite pixel, so it sits beside text like the coin (`CoinIcon`). */
export const STATUS_ICON_SIZE = STATUS_ICONS.frames.armor.length * 2;

/**
 * A Milestone 27 status's pixel icon (DESIGN.md §5.1), where the older statuses have an emoji. Decorative beside text
 * that names the status; `named` says the name for screen readers, where only a number follows.
 */
export function StatusIcon({ id, named = false }: { id: StatusIconId; named?: boolean }) {
  return (
    <>
      <span className="status-icon" aria-hidden="true">
        <PixelSprite sprite={STATUS_ICONS} frame={id} size={STATUS_ICON_SIZE} label="" />
      </span>
      {named && <span className="sr-only">{t(`status.${id}`)}</span>}
    </>
  );
}
