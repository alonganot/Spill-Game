import { useState } from 'react';
import type { ArenaId } from '../data/floors';
import { t } from '../i18n';
import { AchievementsTab } from './AchievementsTab';
import { BestiaryTab } from './BestiaryTab';
import { CareerTab } from './CareerTab';
import type { Codex, MetaSave } from './metaSave';
import { SpellbookTab } from './SpellbookTab';
import { Tabs, type TabItem } from './Tabs';

interface CodexScreenProps {
  meta: MetaSave;
  /** The counts to show, the run in progress included (`codexWithRun`). */
  codex: Codex;
  /** The Arena of the run in progress (1 when there is none): during an Arena 2 run the screen takes its warm look (DESIGN.md §2.6). */
  arena?: ArenaId;
  onBack: () => void;
}

export type CodexTab = 'achievements' | 'bestiary' | 'spellbook' | 'career';

/** The Alchemist's Codex (RULES.md §4, Codex; DESIGN.md §7): the player's history, one tab per kind. */
export function CodexScreen({ meta, codex, arena = 1, onBack }: CodexScreenProps) {
  const [tab, setTab] = useState<CodexTab>('achievements');
  const tabs: TabItem<CodexTab>[] = [
    { id: 'achievements', label: t('achievements.title') },
    { id: 'bestiary', label: t('bestiary.title') },
    { id: 'spellbook', label: t('book.title') },
    { id: 'career', label: t('career.title') },
  ];

  return (
    <main className={`screen character-select codex${arena === 2 ? ' arena-2' : ''}`} aria-labelledby="codex-title">
      <header className="character-head">
        <button type="button" className="icon-btn" aria-label={t('ui.back')} onClick={onBack}>
          ←
        </button>
        <h2 id="codex-title">{t('codex.title')}</h2>
      </header>
      <Tabs label={t('codex.title')} tabs={tabs} selected={tab} onSelect={setTab}>
        {tab === 'achievements' && <AchievementsTab meta={meta} />}
        {tab === 'bestiary' && <BestiaryTab met={codex.totals.met} defeated={codex.totals.defeated} />}
        {tab === 'spellbook' && (
          <SpellbookTab casts={codex.totals.casts} mixes={codex.totals.mixes} highestFloorCleared={meta.highestFloorCleared} />
        )}
        {tab === 'career' && <CareerTab codex={codex} bestEndless={meta.bestEndless} dailiesWon={meta.daily.daysWon} />}
      </Tabs>
    </main>
  );
}
