import { COIN_ICON } from '../data/sprites';
import { formatNumber, t } from '../i18n';
import { PixelSprite } from './PixelSprite';

/** The coin's grid side, in sprite pixels. */
const COIN_SIDE = COIN_ICON.frames.coin.length;

/** Text-sized coin: 2 CSS px per sprite pixel, so it sits beside body text at every breakpoint. */
export const COIN_TEXT_SIZE = COIN_SIDE * 2;

/**
 * The gold coin, drawn as a pixel sprite (DESIGN.md §8) so it looks the same on every machine: the 🪙 emoji is
 * missing from some Windows emoji fonts. Decorative: the amount next to it, or its parent's label, says "gold".
 */
export function CoinIcon({ size = COIN_TEXT_SIZE, className }: { size?: number; className?: string }) {
  return (
    <span className={className ? `coin-icon ${className}` : 'coin-icon'} aria-hidden="true">
      <PixelSprite sprite={COIN_ICON} frame="coin" size={size} label="" />
    </span>
  );
}

/**
 * A price in gold: the coin, then the amount. Screen readers hear "{amount} gold" (`gold.price`) instead,
 * since the coin itself is decorative.
 */
export function GoldPrice({ amount }: { amount: number }) {
  const shown = formatNumber(amount);
  return (
    <span className="gold-price">
      <CoinIcon />
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{t('gold.price', { amount: shown })}</span>
    </span>
  );
}
