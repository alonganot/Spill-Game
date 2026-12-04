import { useState } from 'react';
import type { BaseColor, DieDefinition, RepaintTarget } from '../engine';
import { t } from '../i18n';
import { colorName, dieName } from './names';
import { PaintDrop } from './PaintDrop';

/** A die drawn as a row of paint drops, one per face. Faces are tappable when `onSelectFace` is given. */
export function DieFaces({
  die,
  selectedFace,
  onSelectFace,
}: {
  die: DieDefinition;
  selectedFace?: number;
  onSelectFace?: (faceIndex: number) => void;
}) {
  return (
    <span className="faces">
      {die.faces.map((color, i) =>
        onSelectFace ? (
          <button
            key={i}
            type="button"
            className={`face face-drop${selectedFace === i ? ' selected' : ''}`}
            aria-label={t('repaint.face', { name: dieName(die), face: i + 1, color: colorName(color) })}
            aria-pressed={selectedFace === i}
            onClick={() => onSelectFace(i)}
          >
            <PaintDrop color={color} size={26} />
          </button>
        ) : (
          <span key={i} className="face face-static face-drop" role="img" aria-label={colorName(color)}>
            <PaintDrop color={color} size={26} />
          </span>
        ),
      )}
    </span>
  );
}

interface DiceEditorProps {
  dice: readonly DieDefinition[];
  /** The colors on offer: the run's unlocked paints (`RunConfig.repaintColors`). */
  colors: readonly BaseColor[];
  /** Label for the confirm button, e.g. "Repaint · 15g". */
  confirmLabel: string;
  /** Why repainting isn't possible right now (shown instead of enabling the button). */
  blockedReason?: string;
  onRepaint: (target: RepaintTarget) => void;
}

/** Pick a face on one of your dice, pick a color, then confirm. */
export function DiceEditor({ dice, colors, confirmLabel, blockedReason, onRepaint }: DiceEditorProps) {
  const [face, setFace] = useState<{ dieIndex: number; faceIndex: number } | null>(null);
  const [color, setColor] = useState<BaseColor | null>(null);

  const current = face ? dice[face.dieIndex]?.faces[face.faceIndex] : undefined;
  const ready = face !== null && color !== null && color !== current && !blockedReason;

  function confirm() {
    if (!face || !color) return;
    onRepaint({ ...face, color });
    setFace(null);
    setColor(null);
  }

  let hint = t('repaint.tapFace');
  if (blockedReason) hint = blockedReason;
  else if (face && !color) hint = t('repaint.pickColor');
  else if (face && color === current) hint = t('repaint.sameColor');

  return (
    <div className="editor">
      <ul className="dice-list">
        {dice.map((die, dieIndex) => (
          <li key={dieIndex} className="die-row">
            <span className="die-name">{dieName(die)}</span>
            <DieFaces
              die={die}
              selectedFace={face?.dieIndex === dieIndex ? face.faceIndex : undefined}
              onSelectFace={(faceIndex) => setFace({ dieIndex, faceIndex })}
            />
          </li>
        ))}
      </ul>
      <div className="editor-controls">
        <div className="color-picks" role="group" aria-label={t('repaint.newColor')}>
          {colors.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip chip-drop${color === c ? ' selected' : ''}`}
              aria-pressed={color === c}
              aria-label={colorName(c)}
              disabled={!face}
              onClick={() => setColor(c)}
            >
              <PaintDrop color={c} size={26} />
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-secondary" disabled={!ready} onClick={confirm}>
          {confirmLabel}
        </button>
        <p className="muted hint">{hint}</p>
      </div>
    </div>
  );
}
