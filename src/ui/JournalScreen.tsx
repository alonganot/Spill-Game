import { useState, type ReactNode } from 'react';
import type { ArenaId } from '../data/floors';
import { t } from '../i18n';
import { useAchievementsBlocks } from './AchievementsTab';
import { bestiaryBlocks, bestiaryCount } from './BestiaryTab';
import { Book } from './Book';
import type { BookBlock } from './bookPages';
import { careerBlocks } from './CareerTab';
import type { Journal, MetaSave } from './metaSave';
import { spellbookBlocks } from './SpellbookTab';
import type { TabItem } from './Tabs';

interface JournalScreenProps {
  meta: MetaSave;
  /** The counts to show, the run in progress included (`journalWithRun`). */
  journal: Journal;
  /** The Arena of the run in progress (1 when there is none): during an Arena 2 run the screen takes its warm look (DESIGN.md §2.6). */
  arena?: ArenaId;
  onBack: () => void;
}

export type JournalTab = 'achievements' | 'bestiary' | 'spellbook' | 'career';

/**
 * The Alchemist's Journal (RULES.md §4, Journal; DESIGN.md §7): the player's history as an open book,
 * one bookmark per kind.
 */
export function JournalScreen({ meta, journal, arena = 1, onBack }: JournalScreenProps) {
  const [tab, setTab] = useState<JournalTab>('achievements');
  // Always called (it's a hook): its filter outlives a trip to another tab.
  const achievements = useAchievementsBlocks(meta);
  const earned = { done: achievements.done, total: achievements.total };
  const bestiary = bestiaryCount(journal.totals.met);
  const tabs: TabItem<JournalTab>[] = [
    {
      id: 'achievements',
      label: t('achievements.title'),
      note: { text: t('achievements.count', earned), label: t('achievements.countLabel', earned) },
    },
    {
      id: 'bestiary',
      label: t('bestiary.title'),
      // The bare count, like the Achievements one: the bookmark already says what it counts.
      note: { text: t('achievements.count', bestiary), label: t('bestiary.countLabel', bestiary) },
    },
    { id: 'spellbook', label: t('book.title') },
    { id: 'career', label: t('career.title') },
  ];

  let blocks: BookBlock<ReactNode>[];
  switch (tab) {
    case 'achievements':
      blocks = achievements.blocks;
      break;
    case 'bestiary':
      blocks = bestiaryBlocks({ met: journal.totals.met, defeated: journal.totals.defeated });
      break;
    case 'spellbook':
      blocks = spellbookBlocks({ casts: journal.totals.casts, mixes: journal.totals.mixes, highestFloorCleared: meta.highestFloorCleared });
      break;
    case 'career':
      blocks = careerBlocks({ journal, bestEndless: meta.bestEndless, unlocked: meta.unlocked, clears: meta.characterFloorClears });
      break;
  }

  return (
    <main className={`screen character-select journal${arena === 2 ? ' arena-2' : ''}`} aria-labelledby="journal-title">
      <header className="character-head">
        <button type="button" className="icon-btn" aria-label={t('ui.back')} onClick={onBack}>
          ←
        </button>
        <h2 id="journal-title">{t('journal.title')}</h2>
      </header>
      <Book
        blocks={blocks}
        tabs={{ label: t('journal.title'), items: tabs, selected: tab, onSelect: setTab }}
        resetKey={tab === 'achievements' ? achievements.resetKey : undefined}
      />
    </main>
  );
}
