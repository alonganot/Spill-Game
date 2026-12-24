import type { ReactNode } from 'react';
import { CHARACTER_ORDER } from '../data/characters';
import { HERO_SPRITES } from '../data/sprites';
import { t } from '../i18n';
import type { BookBlock, BookEntry } from './bookPages';
import { overallEndlessBest, type BestEndless } from './metaSave';
import { characterName, floorName } from './names';
import { PixelSprite } from './PixelSprite';

/** The narrowest a character's best can be: three fit across a phone's page. */
const ITEM_MIN_WIDTH = 84;
const MAX_COLUMNS = 5;

/**
 * The best Endless fight reached with each character (RULES.md §4, Endless Mode), under the overall
 * one: the last blocks of the Journal's Career tab. A grid, so its rows can run on to the next page.
 */
export function endlessBlocks(bestEndless: BestEndless): BookBlock<ReactNode>[] {
  const top = overallEndlessBest({ bestEndless });
  const title = (
    <div className="journal-panel-title">
      <h3 className="book-heading">{t('career.endless')}</h3>
      {top && <span className="achievements-count">{t('career.endlessStep', { step: top.step })}</span>}
    </div>
  );
  if (!top) {
    return [
      {
        kind: 'item',
        key: 'endless',
        node: (
          <>
            {title}
            <p className="muted small endless-none">{t('career.endlessNone')}</p>
          </>
        ),
      },
    ];
  }
  const items = CHARACTER_ORDER.flatMap((id): BookEntry<ReactNode>[] => {
    const best = bestEndless[id];
    if (!best) return [];
    return [
      {
        key: id,
        node: (
          <div className={`paint-item endless-item${id === top.characterId ? ' top' : ''}`}>
            <span className="paint-item-drop" aria-hidden="true">
              <PixelSprite sprite={HERO_SPRITES[id]} frame="idle" size={48} label="" />
            </span>
            <span className="paint-item-name">{characterName(id)}</span>
            <span className="endless-item-fight">{t('career.endlessStep', { step: best.step })}</span>
            <span className="paint-item-when">{floorName(best.floor)}</span>
          </div>
        ),
      },
    ];
  });
  return [
    { kind: 'item', key: 'endless', keepWithNext: true, node: title },
    { kind: 'grid', key: 'endless-bests', label: t('career.endless'), minWidth: ITEM_MIN_WIDTH, maxColumns: MAX_COLUMNS, items },
  ];
}
