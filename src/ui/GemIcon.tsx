import { GEM_ICON } from '../data/sprites';
import { formatNumber, t } from '../i18n';
import { PixelSprite } from './PixelSprite';

/** Text-sized: 2 CSS px per sprite pixel, like the Chroma gem. */
const GEM_TEXT_SIZE = GEM_ICON.frames.gem.length * 2;

/** An amount of Gems as words, for labels and titles: "110 Gems". */
export function formatGems(amount: number): string {
  return t('gems.amount', { count: amount, amount: formatNumber(amount) });
}

/** The Gem's stone alone. Decorative: the amount beside it, or its parent's label, says "Gems". */
export function GemIcon({ size = GEM_TEXT_SIZE }: { size?: number }) {
  return (
    <span className="gem-icon" aria-hidden="true">
      <PixelSprite sprite={GEM_ICON} frame="gem" size={size} label="" />
    </span>
  );
}

/** An amount of Gems as the stone and the number (DESIGN.md §8); screen readers hear "110 Gems". */
export function GemAmount({ amount, size = GEM_TEXT_SIZE }: { amount: number; size?: number }) {
  return (
    <span className="gem-amount">
      <GemIcon size={size} />
      <span aria-hidden="true">{formatNumber(amount)}</span>
      <span className="sr-only">{formatGems(amount)}</span>
    </span>
  );
}
