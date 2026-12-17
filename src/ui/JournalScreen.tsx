import { useState } from 'react';
import type { ArenaId } from '../data/floors';
import { t } from '../i18n';
import { AchievementsTab } from './AchievementsTab';
import { BestiaryTab } from './BestiaryTab';
import { CareerTab } from './CareerTab';
import type { Journal, MetaSave } from './metaSave';
import { SpellbookTab } from './SpellbookTab';
import { Tabs, type TabItem } from './Tabs';

interface JournalScreenProps {
  meta: MetaSave;
  /** The counts to show, the run in progress included (`journalWithRun`). */
  journal: Journal;
  /** The Arena of the run in progress (1 when there is none): during an Arena 2 run the screen takes its warm look (DESIGN.md §2.6). */
  arena?: ArenaId;
  onBack: () => void;
}

export type JournalTab = 'achievements' | 'bestiary' | 'spellbook' | 'career';

/** The Alchemist's Journal (RULES.md §4, Journal; DESIGN.md §7): the player's history, one tab per kind. */
export function JournalScreen({ meta, journal, arena = 1, onBack }: JournalScreenProps) {
  const [tab, setTab] = useState<JournalTab>('achievements');
  const tabs: TabItem<JournalTab>[] = [
    { id: 'achievements', label: t('achievements.title') },
    { id: 'bestiary', label: t('bestiary.title') },
    { id: 'spellbook', label: t('book.title') },
    { id: 'career', label: t('career.title') },
  ];

  return (
    <main className={`screen character-select journal${arena === 2 ? ' arena-2' : ''}`} aria-labelledby="journal-title">
      <header className="character-head">
        <button type="button" className="icon-btn" aria-label={t('ui.back')} onClick={onBack}>
          ←
        </button>
        <h2 id="journal-title">{t('journal.title')}</h2>
      </header>
      <Tabs label={t('journal.title')} tabs={tabs} selected={tab} onSelect={setTab}>
        {tab === 'achievements' && <AchievementsTab meta={meta} />}
        {tab === 'bestiary' && <BestiaryTab met={journal.totals.met} defeated={journal.totals.defeated} />}
        {tab === 'spellbook' && (
          <SpellbookTab casts={journal.totals.casts} mixes={journal.totals.mixes} highestFloorCleared={meta.highestFloorCleared} />
        )}
        {tab === 'career' && <CareerTab journal={journal} bestEndless={meta.bestEndless} unlocked={meta.unlocked} />}
      </Tabs>
    </main>
  );
}
