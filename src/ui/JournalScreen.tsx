import { useState, type ReactNode } from 'react';
import type { ArenaId } from '../data/floors';
import { t } from '../i18n';
import { useAchievementsBlocks } from './AchievementsTab';
import { BestiaryTab } from './BestiaryTab';
import { Book } from './Book';
import type { BookBlock } from './bookPages';
import { careerBlocks } from './CareerTab';
import type { Journal, MetaSave } from './metaSave';
import { SpellbookTab } from './SpellbookTab';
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

/** Until Milestone 21.5's Stage 2 pages them, a tab's old content on one page that scrolls. */
function scrollingPage(key: string, content: ReactNode): BookBlock<ReactNode>[] {
  return [{ kind: 'item', key, node: <div className="book-stopgap">{content}</div> }];
}

/**
 * The Alchemist's Journal (RULES.md §4, Journal; DESIGN.md §7): the player's history as an open book,
 * one bookmark per kind.
 */
export function JournalScreen({ meta, journal, arena = 1, onBack }: JournalScreenProps) {
  const [tab, setTab] = useState<JournalTab>('achievements');
  const tabs: TabItem<JournalTab>[] = [
    { id: 'achievements', label: t('achievements.title') },
    { id: 'bestiary', label: t('bestiary.title') },
    { id: 'spellbook', label: t('book.title') },
    { id: 'career', label: t('career.title') },
  ];
  // Always called (it's a hook): its filter outlives a trip to another tab.
  const achievements = useAchievementsBlocks(meta);

  let blocks: BookBlock<ReactNode>[];
  switch (tab) {
    case 'achievements':
      blocks = achievements.blocks;
      break;
    case 'bestiary':
      blocks = scrollingPage('bestiary', <BestiaryTab met={journal.totals.met} defeated={journal.totals.defeated} />);
      break;
    case 'spellbook':
      blocks = scrollingPage(
        'spellbook',
        <SpellbookTab casts={journal.totals.casts} mixes={journal.totals.mixes} highestFloorCleared={meta.highestFloorCleared} />,
      );
      break;
    case 'career':
      blocks = careerBlocks({ journal, bestEndless: meta.bestEndless, unlocked: meta.unlocked });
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
