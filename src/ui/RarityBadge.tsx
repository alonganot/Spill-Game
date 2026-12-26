import type { PaintTier } from '../engine';
import { t } from '../i18n';

/** A paint's rarity tier (RULES.md §4) as a small tag: Primary, Cosmic, Secondary, or Mythic (Rainbow). */
export function RarityBadge({ tier }: { tier: PaintTier | null }) {
  if (!tier) return null;
  return <span className={`rarity-badge rarity-${tier}`}>{t(`rarity.${tier}`)}</span>;
}
