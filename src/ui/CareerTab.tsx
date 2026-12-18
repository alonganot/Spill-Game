import type { ReactNode } from 'react';
import { CHARACTER_ORDER, type CharacterId } from '../data/characters';
import { HERO_SPRITES } from '../data/sprites';
import { silhouette } from './journalGroups';
import { formatNumber, t } from '../i18n';
import type { BookBlock } from './bookPages';
import { EndlessBests } from './EndlessBests';
import { winRate, type BestEndless, type Journal } from './metaSave';
import { characterName } from './names';
import { PixelSprite } from './PixelSprite';

interface CareerTabProps {
  /** The counts to show, the run in progress included. */
  journal: Journal;
  bestEndless: BestEndless;
  /** The characters unlocked with Essence (the starter included). */
  unlocked: readonly CharacterId[];
}

/** Each hero's shape in one flat color, for a character still locked. */
const HERO_SILHOUETTES = new Map(CHARACTER_ORDER.map((id) => [id, silhouette(HERO_SPRITES[id])] as const));

/**
 * The Journal's Career tab (RULES.md §4, Journal): each character's record (first, so every character fits the
 * first page), totals over every run, and the Endless bests.
 * A character still locked and never played (a daily can bring a locked one) is a nameless silhouette, like an
 * unmet enemy in the Bestiary. Book blocks: the table's rows can run on to the next page, under its head again.
 */
export function careerBlocks({ journal, bestEndless, unlocked }: CareerTabProps): BookBlock<ReactNode>[] {
  const { gold, damage, poison, defeated } = journal.totals;
  const enemies = Object.values(defeated).reduce((sum, n) => sum + n, 0);
  const totals = [
    { id: 'gold', label: t('career.gold'), value: gold },
    { id: 'damage', label: t('career.damage'), value: damage },
    { id: 'poison', label: t('career.poison'), value: poison },
    { id: 'defeated', label: t('career.defeated'), value: enemies },
  ];

  const head = (
    <tr>
      <th scope="col">{t('career.character')}</th>
      <th scope="col">{t('career.runs')}</th>
      <th scope="col">{t('career.wins')}</th>
      <th scope="col">{t('career.winRate')}</th>
    </tr>
  );

  const rows = CHARACTER_ORDER.map((id) => {
    const rate = winRate(journal, id);
    const hidden = rate === null && !unlocked.includes(id);
    const row = (
      <tr className={hidden ? 'unplayed locked' : rate === null ? 'unplayed' : undefined}>
        <th scope="row">
          <span className="career-hero">
            <span className="career-hero-sprite" aria-hidden="true">
              <PixelSprite sprite={hidden ? HERO_SILHOUETTES.get(id)! : HERO_SPRITES[id]} frame="idle" size={44} label="" />
            </span>
            {hidden ? (
              <>
                <span aria-hidden="true">???</span>
                <span className="sr-only">{t('career.locked')}</span>
              </>
            ) : (
              characterName(id)
            )}
          </span>
        </th>
        <td>{formatNumber(journal.runs[id] ?? 0)}</td>
        <td>{formatNumber(journal.wins[id] ?? 0)}</td>
        <td className="career-rate">
          {rate === null ? (
            <>
              <span aria-hidden="true">—</span>
              <span className="sr-only">{t('career.noRuns')}</span>
            </>
          ) : (
            `${rate}%`
          )}
        </td>
      </tr>
    );
    return { key: id, node: row };
  });

  return [
    { kind: 'item', key: 'characters', keepWithNext: true, node: <h3 className="book-heading">{t('career.characters')}</h3> },
    { kind: 'table', key: 'table', className: 'career-table', label: t('career.characters'), head, rows },
    {
      kind: 'item',
      key: 'totals',
      node: (
        <dl className="career-totals">
          {totals.map(({ id, label, value }) => (
            <div key={id} className={`career-total career-total-${id}`}>
              <dt>{label}</dt>
              <dd>{formatNumber(value)}</dd>
            </div>
          ))}
        </dl>
      ),
    },
    { kind: 'item', key: 'note', node: <p className="muted career-note">{t('career.since')}</p> },
    { kind: 'item', key: 'endless', node: <EndlessBests bestEndless={bestEndless} /> },
  ];
}
