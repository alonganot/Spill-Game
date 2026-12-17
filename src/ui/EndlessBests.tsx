import { CHARACTER_ORDER } from '../data/characters';
import { HERO_SPRITES } from '../data/sprites';
import { t } from '../i18n';
import { overallEndlessBest, type BestEndless } from './metaSave';
import { characterName, floorName } from './names';
import { PixelSprite } from './PixelSprite';

/**
 * The best Endless fight reached with each character (RULES.md §4, Endless Mode), under the overall
 * one. On the Achievements screen until the Codex takes it over (Milestone 21.2).
 */
export function EndlessBests({ bestEndless }: { bestEndless: BestEndless }) {
  const top = overallEndlessBest({ bestEndless });
  return (
    <section className="paint-collection" aria-labelledby="endless-bests-title">
      <div className="paint-collection-title">
        <h3 id="endless-bests-title">{t('achievements.endless')}</h3>
        {top && <span className="achievements-count">{t('achievements.endlessFight', { fight: top.fight })}</span>}
      </div>
      {top ? (
        <ul className="paint-row endless-row" aria-labelledby="endless-bests-title">
          {CHARACTER_ORDER.map((id) => {
            const best = bestEndless[id];
            return (
              best && (
                <li key={id} className={`paint-item endless-item${id === top.characterId ? ' top' : ''}`}>
                  <span className="paint-item-drop" aria-hidden="true">
                    <PixelSprite sprite={HERO_SPRITES[id]} frame="idle" size={48} label="" />
                  </span>
                  <span className="paint-item-name">{characterName(id)}</span>
                  <span className="endless-item-fight">{t('achievements.endlessFight', { fight: best.fight })}</span>
                  <span className="paint-item-when">{floorName(best.floor)}</span>
                </li>
              )
            );
          })}
        </ul>
      ) : (
        <p className="muted small endless-none">{t('achievements.endlessNone')}</p>
      )}
    </section>
  );
}
