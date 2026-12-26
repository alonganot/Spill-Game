import type { ReactNode } from 'react';
import { BASE_COLORS, SECONDARY_COLORS, TERTIARY_COLORS } from '../data/colors';
import { paintUnlockFloor, type CollectablePaint } from '../data/floors';
import { runMasteryConfig } from '../data/mastery';
import { t, tId } from '../i18n';
import type { BookBlock } from './bookPages';
import { paintMasteryTip } from './MasteryPanel';
import { colorName } from './names';
import { PaintDrop } from './PaintDrop';
import { Tip } from './Tooltip';

const GROUPS: readonly { id: 'base' | 'secondary' | 'tertiary'; colors: readonly CollectablePaint[] }[] = [
  { id: 'base', colors: [...BASE_COLORS, 'rainbow'] },
  { id: 'secondary', colors: SECONDARY_COLORS },
  { id: 'tertiary', colors: TERTIARY_COLORS },
];

const MASTERY = runMasteryConfig();

const ALL: readonly CollectablePaint[] = GROUPS.flatMap((g) => g.colors);

/** What a paint does: its Mastery stat, or, for Rainbow, which has none, how it works and where it comes from. */
const paintTip = (color: CollectablePaint) =>
  color === 'rainbow'
    ? [t('achievements.rainbowUse'), t('achievements.rainbowSource'), t('achievements.rainbowMastery')]
    : paintMasteryTip(color, MASTERY);

/**
 * Every paint as its drop, grouped Base, Secondary, and Tertiary (DESIGN.md §7, Journal): an
 * unlocked one in full color with the Floor that opened it, a locked one dimmed with a lock and the
 * Floor to clear. Rainbow sits last among the base paints. A paint's tooltip says what its Mastery stat does, locked or not (Rainbow's, how it works). Screen readers get one sentence per paint, then the tooltip. Book blocks: the heading and count, then
 * each group (its label and its row of drops) kept whole.
 */
export function paintCollectionBlocks(highestFloorCleared: number): BookBlock<ReactNode>[] {
  const done = ALL.filter((c) => paintUnlockFloor(c) <= highestFloorCleared).length;
  const total = ALL.length;
  return [
    {
      kind: 'item',
      key: 'paints',
      keepWithNext: true,
      node: (
        <div className="journal-panel-title">
          <h3 className="book-heading">{t('achievements.paints')}</h3>
          <span className="achievements-count">
            <span aria-hidden="true">{t('achievements.count', { done, total })}</span>
            <span className="sr-only">{t('achievements.countLabel', { done, total })}</span>
          </span>
        </div>
      ),
    },
    ...GROUPS.map(
      (group): BookBlock<ReactNode> => ({
        kind: 'item',
        key: `paints-${group.id}`,
        node: (
          <div className="paint-group">
            <p className="paint-group-label small" aria-hidden="true">
              {tId(`achievements.paintGroup.${group.id}`)}
            </p>
            <ul className="paint-row" aria-label={tId(`achievements.paintGroup.${group.id}`)}>
              {group.colors.map((color) => (
                <PaintItem key={color} color={color} highestFloorCleared={highestFloorCleared} />
              ))}
            </ul>
          </div>
        ),
      }),
    ),
  ];
}

function PaintItem({ color, highestFloorCleared }: { color: CollectablePaint; highestFloorCleared: number }) {
  const floor = paintUnlockFloor(color);
  const unlocked = floor <= highestFloorCleared;
  const name = colorName(color);
  const label = !unlocked
    ? t('achievements.paintLocked', { color: name, floor })
    : floor === 0
      ? t('achievements.paintUnlockedStart', { color: name })
      : t('achievements.paintUnlockedFloor', { color: name, floor });
  return (
    <li className={`paint-item ${unlocked ? 'unlocked' : 'locked'}`}>
      <Tip text={paintTip(color)} className="paint-item-tip" focusable>
        <span className="sr-only">{label}</span>
        <span className="paint-item-drop" aria-hidden="true">
          <PaintDrop color={color} size={36} />
        </span>
        <span className="paint-item-name" aria-hidden="true">
          {name}
        </span>
        <span className="paint-item-when" aria-hidden="true">
          {!unlocked && '🔒 '}
          {floor === 0 ? t('achievements.paintStart') : t('achievements.paintFloor', { floor })}
        </span>
      </Tip>
    </li>
  );
}
