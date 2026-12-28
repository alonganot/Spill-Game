import { useEffect, useId, useRef, type ReactNode } from 'react';
import { t } from '../i18n';
import { FrameGems } from './components';

interface ConfirmDialogProps {
  /** Extra classes on the panel. */
  className?: string;
  title: string;
  /** The line under the title; left out when the content explains itself. */
  body?: string;
  /** Text, or rich content such as a price with the coin (`tRich`). */
  confirmLabel?: ReactNode;
  /** The Cancel button's label (default "Cancel"). */
  cancelLabel?: string;
  /** Styles the confirm button as destructive. */
  danger?: boolean;
  /** Extra content between the body and the buttons (a picker, for example). */
  children?: ReactNode;
  /** Disables the confirm button, e.g. until something is picked. */
  confirmDisabled?: boolean;
  onConfirm?: () => void;
  /** Left out for a choice that must be made: no Cancel button, and Escape does nothing. */
  onCancel?: () => void;
  /** What Escape does, when it shouldn't be the same as Cancel (e.g. Cancel is a lasting choice); default onCancel. */
  onEscape?: () => void;
  /** Focus the confirm button first instead of Cancel (when Cancel is the choice not to make by accident). */
  focusConfirm?: boolean;
  /** Focus the first button of the content (a picker) first, when Cancel is a lasting choice and confirm starts disabled. */
  focusContent?: boolean;
  /** Replaces the Cancel and confirm buttons with the dialog's own buttons (the first one gets focus). */
  actions?: ReactNode;
}

/** A yes/no question over the screen. Cancel (or the first button) has focus first; Escape cancels. */
export function ConfirmDialog({
  className,
  title,
  body,
  confirmLabel,
  cancelLabel = t('dialog.cancel'),
  danger = false,
  children,
  confirmDisabled = false,
  onConfirm,
  onCancel,
  onEscape,
  focusConfirm = false,
  focusContent = false,
  actions,
}: ConfirmDialogProps) {
  const titleId = useId();
  const bodyId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  // The latest callbacks, so a new callback each render doesn't re-run the focus effect (and steal focus).
  const onEscapeRef = useRef(onEscape ?? onCancel);
  onEscapeRef.current = onEscape ?? onCancel;
  const focusConfirmRef = useRef(focusConfirm);
  const focusContentRef = useRef(focusContent);

  // Runs once while the dialog is open: focus moves in, and back to the opener when it closes.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = focusContentRef.current
      ? boxRef.current?.querySelector<HTMLElement>('button')
      : focusConfirmRef.current
        ? confirmRef.current
        : cancelRef.current;
    (first ?? boxRef.current?.querySelector<HTMLElement>('button'))?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Handled here, so the global back action doesn't also fire.
        e.preventDefault();
        onEscapeRef.current?.();
        return;
      }
      if (e.key !== 'Tab' || !boxRef.current) return;
      // What Tab can reach: buttons, and a field between them (the Convert amount).
      const buttons = [...boxRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')];
      const first = buttons[0];
      const last = buttons.at(-1);
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  return (
    <div className="overlay confirm-overlay">
      <div
        className={`result confirm ornate-frame${className ? ` ${className}` : ''}`}
        ref={boxRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={body ? bodyId : undefined}
      >
        <FrameGems />
        <h2 id={titleId}>{title}</h2>
        {body && (
          <p id={bodyId} className="muted">
            {body}
          </p>
        )}
        {children}
        {actions ?? (
          <div className="confirm-actions">
            {onCancel && (
              <button type="button" className="btn" ref={cancelRef} onClick={onCancel}>
                {cancelLabel}
              </button>
            )}
            <button
              type="button"
              className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
              ref={confirmRef}
              disabled={confirmDisabled}
              onClick={onConfirm}
            >
              {/* One flex item, so a label with a price in it wraps as a line of text. */}
              <span>{confirmLabel}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
