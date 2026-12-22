import { CHROMA_ICON } from '../data/sprites';
import { formatNumber, t } from '../i18n';
import { PixelSprite } from './PixelSprite';

/** The gem's widest side, in sprite pixels. */
const GEM_SIDE = Math.max(CHROMA_ICON.frames.gem.length, CHROMA_ICON.frames.gem[0]!.length);

/** Text-sized gem: 2 CSS px per sprite pixel, like the coin. */
export const CHROMA_TEXT_SIZE = GEM_SIDE * 2;

/**
 * The Chroma gem (RULES.md §4, Chroma & Cosmetics; DESIGN.md §8), a pixel sprite rather than an emoji.
 * Decorative: the amount beside it, or its parent's label, says "Chroma".
 */
export function ChromaIcon({ size = CHROMA_TEXT_SIZE, className }: { size?: number; className?: string }) {
  return (
    <span className={className ? `chroma-icon ${className}` : 'chroma-icon'} aria-hidden="true">
      <PixelSprite sprite={CHROMA_ICON} frame="gem" size={size} label="" />
    </span>
  );
}

/** An amount of Chroma as words, for labels and titles: "2,000 Chroma". */
export function formatChroma(amount: number): string {
  return t('chroma.amount', { amount: formatNumber(amount) });
}

/** An amount of Chroma as the gem and the number; screen readers hear "2,000 Chroma". */
export function ChromaAmount({ amount }: { amount: number }) {
  return (
    <span className="chroma-amount">
      <ChromaIcon />
      <span aria-hidden="true">{formatNumber(amount)}</span>
      <span className="sr-only">{formatChroma(amount)}</span>
    </span>
  );
}
