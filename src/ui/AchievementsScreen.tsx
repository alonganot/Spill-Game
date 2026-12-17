import { useState } from 'react';
import type { ArenaId } from '../data/floors';
import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENT_CATEGORY, ACHIEVEMENT_ORDER, type AchievementCategory } from '../data/achievements';
import { PET_ORDER, PETS } from '../data/pets';
import { petSprite } from '../data/sprites';
import type { AchievementId } from '../engine';
import { langTag, t, tId } from '../i18n';
import { AchievementIcon } from './AchievementIcon';
import { coinText } from './CoinIcon';
import { EndlessBests } from './EndlessBests';
import { earnedAchievements, type MetaSave } from './metaSave';
import { achievementDescription, achievementName, petName } from './names';
import { PaintCollection } from './PaintCollection';
import { PixelSprite } from './PixelSprite';

interface AchievementsScreenProps {
  meta: MetaSave;
  /** The Arena of the run in progress (1 when there is none): during an Arena 2 run the screen takes its warm look (DESIGN.md §2.6). */
  arena?: ArenaId;
  onBack: () => void;
}

type Filter = AchievementCategory | 'all';

/** An unlock time as a date in the current language ("Dec 5, 2026"). */
function unlockDate(at: number): string {
  return new Intl.DateTimeFormat(langTag(), { dateStyle: 'medium' }).format(new Date(at));
}

/**
 * The Trophy Room (RULES.md §4, Achievements; DESIGN.md §7): every achievement, locked or not,
 * with its goal always shown, filtered by category. Extreme feats carry their own accent. Above
 * them, the paint collection (every paint and the Floor that unlocks it) and the Endless bests.
 */
export function AchievementsScreen({ meta, arena = 1, onBack }: AchievementsScreenProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const done = earnedAchievements(meta).length;
  const total = ACHIEVEMENT_ORDER.length;
  const shown = ACHIEVEMENT_ORDER.filter((id) => filter === 'all' || ACHIEVEMENT_CATEGORY[id] === filter);
  const filters: Filter[] = ['all', ...ACHIEVEMENT_CATEGORIES];

  return (
    <main className={`screen character-select achievements${arena === 2 ? ' arena-2' : ''}`} aria-labelledby="achievements-title">
      <header className="character-head">
        <button type="button" className="icon-btn" aria-label={t('ui.back')} onClick={onBack}>
          ←
        </button>
        <h2 id="achievements-title">{t('achievements.title')}</h2>
        <span className="achievements-count" aria-label={t('achievements.countLabel', { done, total })}>
          {t('achievements.count', { done, total })}
        </span>
      </header>

      <PaintCollection highestFloorCleared={meta.highestFloorCleared} />
      <EndlessBests bestEndless={meta.bestEndless} />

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

      <ul className="achievements-grid">
        {shown.map((id) => (
          <li key={id}>
            <AchievementCard id={id} unlockedAt={meta.achievements[id]} />
          </li>
        ))}
      </ul>
    </main>
  );
}

function AchievementCard({ id, unlockedAt }: { id: AchievementId; unlockedAt: number | undefined }) {
  const unlocked = unlockedAt !== undefined;
  const extreme = ACHIEVEMENT_CATEGORY[id] === 'extreme';
  // The pet this achievement makes available in the Vault (RULES.md §4, Pets), if any.
  const pet = PET_ORDER.find((p) => PETS[p].unlockAchievement === id);
  const classes = ['achievement-card', unlocked ? 'unlocked' : 'locked', extreme ? 'extreme' : ''].filter(Boolean).join(' ');
  return (
    <article className={classes} aria-label={achievementName(id)}>
      <AchievementIcon id={id} unlocked={unlocked} size={64} />
      <div className="achievement-info">
        <h3 className="achievement-name">{achievementName(id)}</h3>
        <p className="achievement-desc">{coinText(achievementDescription(id))}</p>
        <p className="achievement-status small">
          {extreme && <span className="achievement-tag">{t('achievements.extreme')}</span>}
          {unlocked ? t('achievements.unlockedOn', { date: unlockDate(unlockedAt) }) : t('achievements.locked')}
        </p>
      </div>
      {pet && (
        <p className="achievement-pet small">
          <span>{t('achievements.unlocksPet', { pet: petName(pet) })}</span>
          <PixelSprite sprite={petSprite(pet)} frame="idle" size={44} label="" />
        </p>
      )}
    </article>
  );
}
