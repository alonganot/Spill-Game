import { useState, type ReactNode } from 'react';
import type { Color, DieDefinition, PaintTier, RepaintTarget } from '../engine';
import { t } from '../i18n';
import { ConfirmDialog } from './ConfirmDialog';
import { DieFaces } from './DieFaces';
import { colorName, dieName } from './names';
import { PaintDrop } from './PaintDrop';
import { RarityBadge } from './RarityBadge';

interface RepaintDialogProps {
  title: string;
  /** The line under the title, if any. */
  body?: string;
  dice: readonly DieDefinition[];
  /**
   * `{ given }`: the paint is given (a Spotlight Repaint or a reward paint tube), so only a face is picked.
   * `{ choices }`: a Draft Repaint's rolled paints, where the paint is picked from these too.
   */
  paint: { given: Color } | { choices: readonly Color[] };
  /** Each paint's rarity tier, for its badge. */
  tierOf: (color: Color) => PaintTier | null;
  confirmLabel: ReactNode;
  cancelLabel?: string;
  onConfirm: (target: RepaintTarget) => void;
  onCancel: () => void;
  /**
   * Cancel is a lasting choice (a Draft's Discard drops its paints): Escape does nothing, and
   * focus starts on the first face instead of Cancel, so a stray Enter can't discard.
   */
  lastingCancel?: boolean;
}

/** Repaint one face (RULES.md §4): tap a face, pick a paint if it isn't given, then confirm. */
export function RepaintDialog({
  title,
  body,
  dice,
  paint,
  tierOf,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  lastingCancel = false,
}: RepaintDialogProps) {
  const given = 'given' in paint ? paint.given : null;
  const choices = 'choices' in paint ? paint.choices : [];
  const [face, setFace] = useState<{ dieIndex: number; faceIndex: number } | null>(null);
  const [picked, setPicked] = useState<Color | null>(null);
  const color = given ?? picked;

  const current = face ? dice[face.dieIndex]?.faces[face.faceIndex] : undefined;
  const same = face !== null && color !== null && color === current;
  const ready = face !== null && color !== null && !same;

  let hint = '';
  if (same) hint = t('repaint.sameColor');
  else if (face && !color) hint = t('repaint.pickColor');
  else if (!face) hint = t('repaint.tapFace');

  return (
    <ConfirmDialog
      title={title}
      body={body}
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      confirmDisabled={!ready}
      onConfirm={() => {
        if (face && color) onConfirm({ ...face, color });
      }}
      onCancel={onCancel}
      onEscape={lastingCancel ? () => {} : undefined}
      focusContent={lastingCancel}
    >
      <div className="repaint-picker">
        {given && (
          <span className="repaint-paint">
            <PaintDrop color={given} size={26} />
            <span>{t('repaint.colorPaint', { color: colorName(given) })}</span>
            <RarityBadge tier={tierOf(given)} />
          </span>
        )}
        <ul className="dice-list">
          {dice.map((die, dieIndex) => (
            <li key={dieIndex} className="repaint-die">
              <span className="die-name">{dieName(die)}</span>
              <span className="repaint-faces">
                <DieFaces
                  die={die}
                  selectedFace={face?.dieIndex === dieIndex ? face.faceIndex : undefined}
                  onSelectFace={(faceIndex) => setFace({ dieIndex, faceIndex })}
                />
              </span>
            </li>
          ))}
        </ul>
        {!given && (
          <div className="paint-picks" role="group" aria-label={t('repaint.newColor')}>
            {choices.map((c) => (
              <button
                key={c}
                type="button"
                className={`paint-pick${picked === c ? ' selected' : ''}`}
                aria-pressed={picked === c}
                onClick={() => setPicked(c)}
              >
                <PaintDrop color={c} size={26} />
                <span className="paint-pick-name">{colorName(c)}</span>
                <RarityBadge tier={tierOf(c)} />
              </button>
            ))}
          </div>
        )}
        {color === 'rainbow' && <p className="muted small">{t('achievements.rainbowUse')}</p>}
        <p className="muted hint" aria-live="polite">
          {hint}
        </p>
      </div>
    </ConfirmDialog>
  );
}

/** Whether `color` can go on some face of these dice (a face that isn't that color already). */
export function canPaintSomewhere(dice: readonly DieDefinition[], color: Color): boolean {
  return dice.some((die) => die.faces.some((f) => f !== color));
}
