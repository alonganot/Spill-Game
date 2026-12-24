import { EVENT_FIGURE_SPRITES } from '../data/sprites';
import type { EventFigureId, EventMood } from '../data/eventFigures';
import { tId } from '../i18n';
import { useBlink } from './Fighters';
import { PixelSprite } from './PixelSprite';
import { useDesktop } from './useMediaQuery';
import './speech.css';

interface EventFigureProps {
  figure: EventFigureId;
  /** Its reaction to the choice taken; null while it waits for one, and as it says goodbye. */
  mood: EventMood | null;
  line: string;
}

/** Who you meet at a Mystery Event, beside a speech bubble with their name and line (DESIGN.md §7, Mystery Event). */
export function EventFigure({ figure, mood, line }: EventFigureProps) {
  const desktop = useDesktop();
  const blinking = useBlink();
  return (
    <div className="event-talk">
      <div className="event-figure bob" aria-hidden="true">
        <PixelSprite sprite={EVENT_FIGURE_SPRITES[figure]} frame={mood ?? (blinking ? 'blink' : 'idle')} size={desktop ? 176 : 110} label="" />
      </div>
      {/* One bubble for the whole visit, so each new line is announced, with who says it. */}
      <div className="speech-bubble" role="status">
        <p className="speech-speaker event-speaker">{tId(`eventFigure.${figure}`)}</p>
        <p className="speech-line">{line}</p>
      </div>
    </div>
  );
}
