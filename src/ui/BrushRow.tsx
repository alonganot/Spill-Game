import type { BrushId } from '../data/brushes';
import { BRUSH_SPRITE } from '../data/sprites';
import { t } from '../i18n';
import { brushEffect, brushName } from './names';
import { PixelSprite } from './PixelSprite';
import { Tip, type TipLine } from './Tooltip';

/** The Brush acting on the fight's current beat, keyed by the beat so the same Brush pulses again on its next one. */
export interface BrushPulse {
  brush: BrushId;
  key: string;
}

/**
 * A Brush's icon (DESIGN.md §8): its 12×12 sprite at a whole pixel scale, or `any` for one not drawn yet. Decorative:
 * the text beside it names it.
 */
export function BrushIcon({ brush, size = 24 }: { brush: BrushId | 'any'; size?: number }) {
  return <PixelSprite sprite={BRUSH_SPRITE} frame={brush} size={size} label="" />;
}

/** A Brush's tooltip: its name, then what it does as a green effect line, like a pet's. */
export function brushTip(brush: BrushId): TipLine[] {
  const effect = brushEffect(brush);
  return [brushName(brush), { text: effect, tone: 'good', spoken: effect }];
}

interface BrushRowProps {
  brushes: readonly BrushId[];
  /** The Brush acting on this beat of the fight; it pulses (DESIGN.md §7, Top bar). */
  pulse?: BrushPulse | null;
  /** Extra classes for where it sits (the run end screen's centered list). */
  className?: string;
}

/**
 * The run's Brushes in the top bar (RULES.md §4, Brushes; DESIGN.md §7), in the order the run got them: each icon is a
 * focusable tooltip with its name and effect. Nothing when the run has none.
 */
export function BrushRow({ brushes, pulse = null, className }: BrushRowProps) {
  if (brushes.length === 0) return null;
  return (
    <ul className={`brush-row${className ? ` ${className}` : ''}`} aria-label={t('brush.row')}>
      {brushes.map((brush) => {
        const acting = pulse?.brush === brush;
        return (
          <li key={brush}>
            <Tip text={brushTip(brush)} focusable className="brush-tip">
              {/* A new key on each beat it acts restarts the pulse. */}
              <span key={acting ? pulse.key : 'rest'} className={`brush-icon${acting ? ' brush-pulse' : ''}`} aria-hidden="true">
                <BrushIcon brush={brush} />
              </span>
              <span className="sr-only">{brushName(brush)}</span>
            </Tip>
          </li>
        );
      })}
    </ul>
  );
}
