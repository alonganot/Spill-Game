import { Fragment, type ReactNode } from 'react';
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

/**
 * Where a message shows the coin: catalogs write `{coin}` in place of a gold unit (`+{amount}{coin}`), and
 * `t()` leaves it in, since it is never passed as a param.
 */
export const COIN_MARK = '{coin}';

/**
 * A message with its `{coin}` marks drawn as the pixel coin. Screen readers hear the word for gold
 * (`gold.word`) there instead. Text without a mark comes back unchanged.
 */
export function coinText(text: string): ReactNode {
  if (!text.includes(COIN_MARK)) return text;
  const word = ` ${t('gold.word')}`;
  return text.split(COIN_MARK).map((part, i) => (
    <Fragment key={i}>
      {i > 0 && (
        <>
          <CoinIcon className="coin-inline" />
          <span className="sr-only">{word}</span>
        </>
      )}
      {part}
    </Fragment>
  ));
}

/** A message with its `{coin}` marks as the word for gold, for places that only take text (labels). */
export function spokenCoins(text: string): string {
  return text.split(COIN_MARK).join(` ${t('gold.word')}`);
}
