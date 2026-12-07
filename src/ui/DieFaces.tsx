import type { DieDefinition } from '../engine';
import { t } from '../i18n';
import { colorName, dieName } from './names';
import { PaintDrop } from './PaintDrop';

/**
 * A die drawn as a row of paint drops, one per face. Faces are tappable when `onSelectFace` is given.
 * Dirty faces (Issue #36) sit on a dashed mud tile, so the faces a repaint would clean stand out.
 */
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
            className={`face face-drop${color === 'dirty' ? ' face-dirty' : ''}${selectedFace === i ? ' selected' : ''}`}
            aria-label={
              color === 'dirty'
                ? t('repaint.faceDirty', { name: dieName(die), face: i + 1 })
                : t('repaint.face', { name: dieName(die), face: i + 1, color: colorName(color) })
            }
            aria-pressed={selectedFace === i}
            onClick={() => onSelectFace(i)}
          >
            <PaintDrop color={color} size={26} />
          </button>
        ) : (
          <span
            key={i}
            className={`face face-static face-drop${color === 'dirty' ? ' face-dirty' : ''}`}
            role="img"
            aria-label={colorName(color)}
          >
            <PaintDrop color={color} size={26} />
          </span>
        ),
      )}
    </span>
  );
}
