import type { PaintTier } from '../engine';
import { t } from '../i18n';

/** A paint's rarity tier (RULES.md §4) as a small tag: Primary, Cosmic, Secondary, or Mythic (Rainbow), whose frame flows like its paint. */
export function RarityBadge({ tier }: { tier: PaintTier | null }) {
  if (!tier) return null;
  return <span className={`rarity-badge rarity-${tier}${tier === 'mythic' ? ' rainbow-paint' : ''}`}>{t(`rarity.${tier}`)}</span>;
}
