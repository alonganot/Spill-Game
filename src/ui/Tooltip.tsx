import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { coinText } from './CoinIcon';

/** A line that already ends a sentence (the pet tooltip's effect and drawback) needs no added period. */
const SENTENCE_END = /[.!?。！？]$/;

/** Gap between the anchor and the bubble, and the bubble and the window edge. */
const GAP_PX = 8;

/**
 * One line of a list tip: plain text, or text with a tone (`good` green, `bad` red) and what screen
 * readers hear instead (`spoken`, e.g. with the label the color stands for).
 */
export type TipLine = string | { text: string; tone?: 'good' | 'bad'; spoken?: string };

const lineText = (line: TipLine) => (typeof line === 'string' ? line : line.text);
const lineSpoken = (line: TipLine) => (typeof line === 'string' ? line : (line.spoken ?? line.text));

interface TipProps {
  /** One message, or several shown as a list (one line each). */
  text: string | readonly TipLine[];
  children: ReactNode;
  className?: string;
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
export function Tip({ text, children, className, focusable = false }: TipProps) {
  const [open, setOpen] = useState(false);
  const lines = typeof text === 'string' ? null : text;
  // A stable key for the placement effect: a list is a new array on every render.
  const content = lines ? lines.map(lineText).join('\n') : (text as string);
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
    const above = anchor.top - height - GAP_PX;
    const top = above >= GAP_PX ? above : anchor.bottom + GAP_PX;
    bubble.style.left = `${left}px`;
    bubble.style.top = `${top}px`;
    bubble.dataset.side = above >= GAP_PX ? 'above' : 'below';
  }, [open, content]);

  // A tap opened it: close on the next tap anywhere else, or on scroll.
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e.type === 'pointerdown' && anchorRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('pointerdown', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  return (
    <span
      ref={anchorRef}
      className={`tip-anchor${className ? ` ${className}` : ''}`}
      tabIndex={focusable ? 0 : undefined}
      aria-describedby={id}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
      onPointerUp={(e) => {
        // Touch has no hover, so a tap toggles the bubble.
        if (e.pointerType !== 'mouse') setOpen((o) => !o);
      }}
      onFocus={(e) => e.target === e.currentTarget && setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {children}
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
        createPortal(
          <span ref={bubbleRef} className="tip" aria-hidden="true">
            {lines ? (
              <ul className="tip-list">
                {lines.map((line, i) => (
                  <li key={i} className={typeof line !== 'string' && line.tone ? `tip-${line.tone}` : undefined}>
                    {/* A toned line lays out its mark beside the text, so the text (and its coins) stays one block. */}
                    {typeof line !== 'string' && line.tone ? <span>{coinText(line.text)}</span> : coinText(lineText(line))}
                  </li>
                ))}
              </ul>
            ) : (
              coinText(content)
            )}
          </span>,
          document.body,
        )}
    </span>
  );
}
