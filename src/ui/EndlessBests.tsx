import { useId } from 'react';
import { CHARACTER_ORDER } from '../data/characters';
import { HERO_SPRITES } from '../data/sprites';
import { t } from '../i18n';
import { overallEndlessBest, type BestEndless } from './metaSave';
import { characterName, floorName } from './names';
import { PixelSprite } from './PixelSprite';

/**
 * The best Endless fight reached with each character (RULES.md §4, Endless Mode), under the overall
 * one. Part of the Journal's Career tab.
 */
export function EndlessBests({ bestEndless }: { bestEndless: BestEndless }) {
  const top = overallEndlessBest({ bestEndless });
  // A book measures a copy of its pages out of sight, so the id must differ between the two.
  const titleId = useId();
  return (
    <section className="journal-panel" aria-labelledby={titleId}>
      <div className="journal-panel-title">
        <h3 id={titleId}>{t('career.endless')}</h3>
        {top && <span className="achievements-count">{t('career.endlessFight', { fight: top.fight })}</span>}
      </div>
      {top ? (
        <ul className="paint-row endless-row" aria-labelledby={titleId}>
          {CHARACTER_ORDER.map((id) => {
            const best = bestEndless[id];
            return (
              best && (
                <li key={id} className={`paint-item endless-item${id === top.characterId ? ' top' : ''}`}>
                  <span className="paint-item-drop" aria-hidden="true">
                    <PixelSprite sprite={HERO_SPRITES[id]} frame="idle" size={48} label="" />
                  </span>
                  <span className="paint-item-name">{characterName(id)}</span>
                  <span className="endless-item-fight">{t('career.endlessFight', { fight: best.fight })}</span>
                  <span className="paint-item-when">{floorName(best.floor)}</span>
                </li>
              )
            );
          })}
        </ul>
      ) : (
        <p className="muted small endless-none">{t('career.endlessNone')}</p>
      )}
    </section>
  );
}
