import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface TabItem<Id extends string> {
  id: Id;
  label: string;
  /** A count beside the label while the tab is open (`3 / 29`), and what screen readers hear for it. */
  note?: { text: string; label: string };
}

/** The tab a key moves to from tab `index` of `count`: arrows wrap around, Home and End jump. Null leaves the key alone. */
export function tabForKey(key: string, index: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight':
      return (index + 1) % count;
    case 'ArrowLeft':
      return (index + count - 1) % count;
    case 'Home':
      return 0;
    case 'End':
      return count - 1;
    default:
      return null;
  }
}

interface TabsProps<Id extends string> {
  /** What the tabs are of, for screen readers. */
  label: string;
  tabs: readonly TabItem<Id>[];
  selected: Id;
  onSelect: (id: Id) => void;
  /** The selected tab's content. */
  children: ReactNode;
  /** `book`: bookmarks standing on a book's top edge, two over each page (DESIGN.md §7, Book). */
  variant?: 'line' | 'book';
}

/**
 * A row of tabs over the selected one's panel (DESIGN.md §7, Journal). Only the selected tab takes the
 * Tab key; the arrows, Home, and End move between them, selecting as they go.
 */
export function Tabs<Id extends string>({ label, tabs, selected, onSelect, children, variant = 'line' }: TabsProps<Id>) {
  const base = useId();
  const buttons = useRef(new Map<Id, HTMLButtonElement>());
  const tabId = (id: Id) => `${base}-tab-${id}`;
  const panelId = `${base}-panel`;

  const onKeyDown = (e: KeyboardEvent) => {
    // Alt+Left is the browser's Back, and so on.
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const next = tabForKey(e.key, tabs.findIndex((tab) => tab.id === selected), tabs.length);
    if (next === null) return;
    e.preventDefault();
    const { id } = tabs[next]!;
    onSelect(id);
    buttons.current.get(id)?.focus();
  };

  return (
    <>
      <div className={variant === 'book' ? 'tabs tabs-book' : 'tabs'} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
        {tabs.map(({ id, label: text, note }) => (
          <button
            key={id}
            ref={(el) => {
              if (el) buttons.current.set(id, el);
              else buttons.current.delete(id);
            }}
            type="button"
            role="tab"
            id={tabId(id)}
            className={`tab${id === selected ? ' selected' : ''}`}
            aria-selected={id === selected}
            // Only the selected tab's panel is on the page.
            aria-controls={id === selected ? panelId : undefined}
            tabIndex={id === selected ? 0 : -1}
            onClick={() => onSelect(id)}
          >
            {text}
            {note && id === selected && (
              <>
                {' '}
                <span className="tab-note" aria-hidden="true">
                  {note.text}
                </span>
                <span className="sr-only">{note.label}</span>
              </>
            )}
          </button>
        ))}
      </div>
      {/* Focusable, so the keyboard can scroll (or, in a book, turn) a panel with nothing to press in it.
          Not keyed by tab: a book keeps its state across tabs, to flip from one to the next. */}
      <div className={variant === 'book' ? 'tab-panel tab-panel-book' : 'tab-panel'} role="tabpanel" id={panelId} aria-labelledby={tabId(selected)} tabIndex={0}>
        {children}
      </div>
    </>
  );
}
