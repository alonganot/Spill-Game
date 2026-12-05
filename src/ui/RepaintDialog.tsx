import { useState, type ReactNode } from 'react';
import type { BaseColor, DieDefinition, RepaintTarget } from '../engine';
import { t } from '../i18n';
import { ConfirmDialog } from './ConfirmDialog';
import { DieFaces } from './DieFaces';
import { colorName, dieName } from './names';
import { PaintDrop } from './PaintDrop';

interface RepaintDialogProps {
  title: string;
  dice: readonly DieDefinition[];
  /**
   * `{ given }`: the paint is given (a Spotlight Repaint or a reward paint tube), so only a face is picked.
   * `{ choices }`: a Targeted Repaint, where the color is picked from these too.
   */
  paint: { given: BaseColor } | { choices: readonly BaseColor[] };
  confirmLabel: ReactNode;
  onConfirm: (target: RepaintTarget) => void;
  onCancel: () => void;
}

/** Repaint one face (RULES.md §4): tap a face, pick a color if the paint isn't given, then confirm. */
export function RepaintDialog({ title, dice, paint, confirmLabel, onConfirm, onCancel }: RepaintDialogProps) {
  const given = 'given' in paint ? paint.given : null;
  const choices = 'choices' in paint ? paint.choices : [];
  const [face, setFace] = useState<{ dieIndex: number; faceIndex: number } | null>(null);
  const [picked, setPicked] = useState<BaseColor | null>(null);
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
      confirmLabel={confirmLabel}
      confirmDisabled={!ready}
      onConfirm={() => {
        if (face && color) onConfirm({ ...face, color });
      }}
      onCancel={onCancel}
    >
      <div className="repaint-picker">
        {given && (
          <span className="repaint-paint">
            <PaintDrop color={given} size={26} />
            <span>{t('repaint.colorPaint', { color: colorName(given) })}</span>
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
          <div className="color-picks" role="group" aria-label={t('repaint.newColor')}>
            {choices.map((c) => (
              <button
                key={c}
                type="button"
                className={`chip chip-drop${picked === c ? ' selected' : ''}`}
                aria-pressed={picked === c}
                aria-label={colorName(c)}
                onClick={() => setPicked(c)}
              >
                <PaintDrop color={c} size={26} />
              </button>
            ))}
          </div>
        )}
        <p className="muted hint" aria-live="polite">
          {hint}
        </p>
      </div>
    </ConfirmDialog>
  );
}

/** Whether `color` can go on some face of these dice (a face that isn't that color already). */
export function canPaintSomewhere(dice: readonly DieDefinition[], color: BaseColor): boolean {
  return dice.some((die) => die.faces.some((f) => f !== color));
}
