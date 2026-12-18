import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CHARACTER_ORDER, type CharacterId } from '../data/characters';
import { type FloorId } from '../data/floors';
import { HERO_SPRITES } from '../data/sprites';
import { silhouette } from './journalGroups';
import { formatNumber, t } from '../i18n';
import type { BookBlock } from './bookPages';
import { ConfirmDialog } from './ConfirmDialog';
import { CharacterFloorMedals } from './FloorMedals';
import { EndlessBests } from './EndlessBests';
import { winRate, type BestEndless, type Journal, type MetaSave } from './metaSave';
import { characterName } from './names';
import { PixelSprite } from './PixelSprite';
import { useMediaQuery } from './useMediaQuery';

interface CareerTabProps {
  /** The counts to show, the run in progress included. */
  journal: Journal;
  bestEndless: BestEndless;
  /** The characters unlocked with Essence (the starter included). */
  unlocked: readonly CharacterId[];
  /** The Floors won with each character, for its medals. */
  clears: MetaSave['characterFloorClears'];
}

/** Phones (the same width as the Career table's phone rules in journal.css): no medals column; a tap on a name opens them. */
const PHONE_QUERY = '(max-width: 599px)';

/** Each hero's shape in one flat color, for a character still locked. */
const HERO_SILHOUETTES = new Map(CHARACTER_ORDER.map((id) => [id, silhouette(HERO_SPRITES[id])] as const));

/**
 * The Journal's Career tab (RULES.md §4, Journal): each character's record and medals (first, so every character fits the
 * first page), totals over every run, and the Endless bests.
 * A character still locked and never played (a daily can bring a locked one) is a nameless silhouette, like an
 * unmet enemy in the Bestiary. Book blocks: the table's rows can run on to the next page, under its head again.
 */
export function careerBlocks({ journal, bestEndless, unlocked, clears }: CareerTabProps): BookBlock<ReactNode>[] {
  const { gold, damage, poison, defeated } = journal.totals;
  const enemies = Object.values(defeated).reduce((sum, n) => sum + n, 0);
  const totals = [
    { id: 'gold', label: t('career.gold'), value: gold },
    { id: 'damage', label: t('career.damage'), value: damage },
    { id: 'poison', label: t('career.poison'), value: poison },
    { id: 'defeated', label: t('career.defeated'), value: enemies },
  ];

  const head = <CareerHead />;
  const rows = CHARACTER_ORDER.map((id) => ({
    key: id,
    node: (
      <CareerRow
        id={id}
        rate={winRate(journal, id)}
        runs={journal.runs[id] ?? 0}
        wins={journal.wins[id] ?? 0}
        unlocked={unlocked.includes(id)}
        clearedFloors={clears[id] ?? []}
      />
    ),
  }));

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

/** The table's head: the medals column is left out on phones (its label is only for screen readers). */
function CareerHead() {
  const phone = useMediaQuery(PHONE_QUERY);
  return (
    <tr>
      <th scope="col">{t('career.character')}</th>
      {!phone && (
        <th scope="col">
          <span className="sr-only">{t('career.medals')}</span>
        </th>
      )}
      <th scope="col">{t('career.runs')}</th>
      <th scope="col">{t('career.wins')}</th>
      <th scope="col">{t('career.winRate')}</th>
    </tr>
  );
}

interface CareerRowProps {
  id: CharacterId;
  /** The win rate in percent, or null with no runs yet. */
  rate: number | null;
  runs: number;
  wins: number;
  unlocked: boolean;
  clearedFloors: readonly FloorId[];
}

/** One character's row. On phones its medals open in a popup from the name instead of a column. */
function CareerRow({ id, rate, runs, wins, unlocked, clearedFloors }: CareerRowProps) {
  const phone = useMediaQuery(PHONE_QUERY);
  const hidden = rate === null && !unlocked;
  const name = characterName(id);
  const medals = hidden ? null : <CharacterFloorMedals clearedFloors={clearedFloors} characterName={name} size={20} />;
  return (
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
          ) : phone ? (
            <CareerNameButton name={name} clearedFloors={clearedFloors} />
          ) : (
            name
          )}
        </span>
      </th>
      {!phone && <td className="career-medals">{medals}</td>}
      <td>{formatNumber(runs)}</td>
      <td>{formatNumber(wins)}</td>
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
}

/** A character's name on phones: a button that opens its medals in a popup. */
function CareerNameButton({ name, clearedFloors }: { name: string; clearedFloors: readonly FloorId[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="career-name-btn" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {name}
      </button>
      {open &&
        createPortal(
          <ConfirmDialog
            title={name}
            actions={
              <button type="button" className="btn btn-primary" onClick={() => setOpen(false)}>
                {t('dialog.close')}
              </button>
            }
            onCancel={() => setOpen(false)}
          >
            <div className="career-medals-dialog">
              <CharacterFloorMedals clearedFloors={clearedFloors} characterName={name} size={30} />
            </div>
          </ConfirmDialog>,
          document.body,
        )}
    </>
  );
}
