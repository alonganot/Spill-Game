import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { coinText } from './CoinIcon';

/** A line that already ends a sentence (the pet tooltip's effect and drawback) needs no added period. */
const SENTENCE_END = /[.!?。！？]$/;

/** Gap between the anchor and the bubble, and the bubble and the window edge. */
const GAP_PX = 8;

/**
 * One line of a list tip: plain text, or text with a tone (`good` green, `bad` red) and what screen
 * readers hear instead (`spoken`, e.g. with the label the color stands for), or with a picture at its
 * left (`icon`, decorative: the text says the same, e.g. Hum's meter as drops).
 */
export type TipLine = string | { text: string; tone?: 'good' | 'bad'; spoken?: string; icon?: ReactNode };

const lineText = (line: TipLine) => (typeof line === 'string' ? line : line.text);
const lineSpoken = (line: TipLine) => (typeof line === 'string' ? line : (line.spoken ?? line.text));

interface TipProps {
  /** One message, or several shown as a list (one line each); null for none now, and the anchor is then plain content. */
  text: string | readonly TipLine[] | null;
  /**
   * The anchor's content. A function gets the description's id: for one button inside (Scrape) that
   * takes `aria-describedby` itself; the bubble then also opens when that button gets focus.
   */
  children: ReactNode | ((describedBy: string) => ReactNode);
  className?: string;
  /** Drawn in the bubble instead of `text`, which screen readers then hear (Mastery's drops). */
  picture?: ReactNode;
  /**
   * Makes the anchor itself focusable, for content with nothing focusable
   * inside (badges, intents). Leave off when the content has its own buttons.
   */
  focusable?: boolean;
}

/**
 * Shows `text` in a bubble: on mouse hover, on keyboard focus, or on a tap
 * (touch screens; tap again or anywhere else to close). The bubble is fixed
 * to the window, so scrolling or clipped panels never cut it off. Above the
 * anchor when there's room, otherwise below; always inside the window.
 */
export function Tip({ text, children, className, picture, focusable = false }: TipProps) {
  const [open, setOpen] = useState(false);
  const inner = typeof children === 'function' ? children : null;
  const lines = typeof text === 'string' ? null : text;
  const empty = text === null;
  // A stable key for the placement effect: a list is a new array on every render.
  const content = lines ? lines.map(lineText).join('\n') : ((text ?? '') as string);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const id = useId();

  // Place the bubble once it has a size.
  useLayoutEffect(() => {
    const anchor = anchorRef.current?.getBoundingClientRect();
    const bubble = bubbleRef.current;
    if (!open || !anchor || !bubble) return;
    const { width, height } = bubble.getBoundingClientRect();
    const left = Math.min(
      Math.max(GAP_PX, anchor.left + anchor.width / 2 - width / 2),
      window.innerWidth - width - GAP_PX,
    );
    // The bubble stays out from under a phone's notch.
    const highest = Math.max(GAP_PX, parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-top')) || 0);
    const above = anchor.top - height - GAP_PX;
    const top = above >= highest ? above : Math.max(GAP_PX, Math.min(anchor.bottom + GAP_PX, window.innerHeight - height - GAP_PX));
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
    bubble.dataset.side = above >= highest ? 'above' : 'below';
  }, [open, content]);

  // A tap opened it: close on the next tap anywhere else, on scroll, or when the window turns or resizes under it.
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e.type === 'pointerdown' && anchorRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
    };
  }, [open]);

  return (
    <span
      ref={anchorRef}
      className={`tip-anchor${className ? ` ${className}` : ''}`}
      tabIndex={focusable && !empty ? 0 : undefined}
      aria-describedby={inner || empty ? undefined : id}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
      onPointerUp={(e) => {
        // Touch has no hover, so a tap toggles the bubble.
        if (e.pointerType !== 'mouse') setOpen((o) => !o);
      }}
      onFocus={(e) => (inner || e.target === e.currentTarget) && setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {inner ? inner(id) : (children as ReactNode)}
      {/* Always in the page for screen readers; the visible bubble is a copy. */}
      <span id={id} className="sr-only">
        {lines
          ? lines.map((line, i) => {
              const spoken = lineSpoken(line);
              return <span key={i}>{coinText(spoken)}{SENTENCE_END.test(spoken) ? ' ' : '. '}</span>;
            })
          : coinText(content)}
      </span>
      {open &&
        !empty &&
        createPortal(
          <span ref={bubbleRef} className="tip" aria-hidden="true">
            {picture ?? (lines ? (
              <ul className="tip-list">
                {lines.map((line, i) => {
                  const rich = typeof line === 'string' ? null : line;
                  const className = rich?.tone ? `tip-${rich.tone}` : rich?.icon ? 'tip-icon-line' : undefined;
                  return (
                    <li key={i} className={className}>
                      {rich?.icon && !rich.tone && <span className="tip-icon">{rich.icon}</span>}
                      {/* A toned or pictured line lays out its mark beside the text, so the text (and its coins) stays one block. */}
                      {className ? <span>{coinText(lineText(line))}</span> : coinText(lineText(line))}
                    </li>
                  );
                })}
              </ul>
            ) : (
              coinText(content)
            ))}
          </span>,
          document.body,
        )}
    </span>
  );
}
