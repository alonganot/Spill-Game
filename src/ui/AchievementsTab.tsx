import { useState, type ReactNode } from 'react';
import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENT_CATEGORY, ACHIEVEMENT_ORDER, type AchievementCategory } from '../data/achievements';
import { PET_ORDER, PETS } from '../data/pets';
import { petSprite } from '../data/sprites';
import type { AchievementId } from '../engine';
import { langTag, t, tId } from '../i18n';
import { AchievementIcon } from './AchievementIcon';
import type { BookBlock } from './bookPages';
import { coinText } from './CoinIcon';
import { earnedAchievements, type MetaSave } from './metaSave';
import { achievementDescription, achievementName, petName } from './names';
import { PixelSprite } from './PixelSprite';

type Filter = AchievementCategory | 'all';

/** An unlock time as a date in the current language ("Dec 5, 2026"). */
function unlockDate(at: number): string {
  return new Intl.DateTimeFormat(langTag(), { dateStyle: 'medium' }).format(new Date(at));
}

/**
 * The Journal's Achievements tab, the Trophy Room (RULES.md §4, Achievements; DESIGN.md §7): every
 * achievement, locked or not, with its goal always shown, filtered by category. Extreme feats carry
 * their own accent. Book blocks: the filters, then the cards two to a page row; the count (`done / total`)
 * goes on the tab's bookmark.
 * `resetKey` changes with the filter, so the book goes back to its first page.
 */
export function useAchievementsBlocks(meta: MetaSave): { blocks: BookBlock<ReactNode>[]; resetKey: string; done: number; total: number } {
  const [filter, setFilter] = useState<Filter>('all');
  const done = earnedAchievements(meta).length;
  const total = ACHIEVEMENT_ORDER.length;
  const shown = ACHIEVEMENT_ORDER.filter((id) => filter === 'all' || ACHIEVEMENT_CATEGORY[id] === filter);
  const filters: Filter[] = ['all', ...ACHIEVEMENT_CATEGORIES];

  const bar = (
    <div className="achievements-bar">
      <div className="achievements-filters" role="group" aria-label={t('achievements.filters')}>
        {filters.map((f) => (
          <button
            key={f}
            type="button"
            className={`btn btn-secondary achievements-filter${filter === f ? ' selected' : ''}`}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f === 'all' ? t('achievements.all') : tId(`achievementCategory.${f}`)}
          </button>
        ))}
      </div>
    </div>
  );

  return {
    resetKey: filter,
    done,
    total,
    blocks: [
      { kind: 'item', key: 'filters', node: bar },
      {
        kind: 'grid',
        key: 'achievements',
        className: 'achievements-grid',
        label: t('achievements.title'),
        minWidth: 250,
        maxColumns: 2,
        // Every card the same height, the tallest one's.
        uniform: true,
        items: shown.map((id) => ({ key: id, node: <AchievementCard id={id} unlockedAt={meta.achievements[id]} /> })),
      },
    ],
  };
}

function AchievementCard({ id, unlockedAt }: { id: AchievementId; unlockedAt: number | undefined }) {
  const unlocked = unlockedAt !== undefined;
  const extreme = ACHIEVEMENT_CATEGORY[id] === 'extreme';
  // The pet this achievement makes available in the Vault (RULES.md §4, Pets), if any.
  const pet = PET_ORDER.find((p) => PETS[p].unlockAchievement === id);
  const classes = ['achievement-card', unlocked ? 'unlocked' : 'locked', extreme ? 'extreme' : ''].filter(Boolean).join(' ');
  return (
    <article className={classes} aria-label={achievementName(id)}>
      {/* The icon, with the pet it unlocks under it, so the card stays short (three rows a page). */}
      <span className="achievement-side">
        <AchievementIcon id={id} unlocked={unlocked} size={64} />
        {pet && (
          <span className="achievement-pet-sprite" aria-hidden="true">
            <PixelSprite sprite={petSprite(pet)} frame="idle" size={44} label="" />
          </span>
        )}
      </span>
      <div className="achievement-info">
        <h3 className="achievement-name">{achievementName(id)}</h3>
        <p className="achievement-desc">{coinText(achievementDescription(id))}</p>
        <p className="achievement-status small">
          {extreme && <span className="achievement-tag">{t('achievements.extreme')}</span>}
          {unlocked ? t('achievements.unlockedOn', { date: unlockDate(unlockedAt) }) : t('achievements.locked')}
        </p>
        {pet && <p className="achievement-pet small">{t('achievements.unlocksPet', { pet: petName(pet) })}</p>}
      </div>
    </article>
  );
}
