import { CHARACTER_ORDER } from '../data/characters';
import { HERO_SPRITES } from '../data/sprites';
import { formatNumber, t } from '../i18n';
import { EndlessBests } from './EndlessBests';
import { winRate, type BestEndless, type Codex } from './metaSave';
import { characterName } from './names';
import { PixelSprite } from './PixelSprite';

interface CareerTabProps {
  /** The counts to show, the run in progress included. */
  codex: Codex;
  bestEndless: BestEndless;
  /** Every Daily Challenge won so far. */
  dailiesWon: number;
}

/** The Codex's Career tab (RULES.md §4, Codex): totals over every run, each character's record, and the Endless bests. */
export function CareerTab({ codex, bestEndless, dailiesWon }: CareerTabProps) {
  const { gold, damage, poison } = codex.totals;
  const totals = [
    { id: 'gold', label: t('career.gold'), value: gold },
    { id: 'damage', label: t('career.damage'), value: damage },
    { id: 'poison', label: t('career.poison'), value: poison },
    { id: 'dailies', label: t('career.dailies'), value: dailiesWon },
  ];

  return (
    <>
      <dl className="career-totals">
        {totals.map(({ id, label, value }) => (
          <div key={id} className={`career-total career-total-${id}`}>
            <dt>{label}</dt>
            <dd>{formatNumber(value)}</dd>
          </div>
        ))}
      </dl>
      <p className="muted career-note">{t('career.since')}</p>

      <section className="codex-panel">
        <h3 id="career-characters-title">{t('career.characters')}</h3>
        <table className="career-table" aria-labelledby="career-characters-title">
          <thead>
            <tr>
              <th scope="col">{t('career.character')}</th>
              <th scope="col">{t('career.runs')}</th>
              <th scope="col">{t('career.wins')}</th>
              <th scope="col">{t('career.winRate')}</th>
            </tr>
          </thead>
          <tbody>
            {CHARACTER_ORDER.map((id) => {
              const rate = winRate(codex, id);
              return (
                <tr key={id} className={rate === null ? 'unplayed' : undefined}>
                  <th scope="row">
                    <span className="career-hero">
                      <span className="career-hero-sprite" aria-hidden="true">
                        <PixelSprite sprite={HERO_SPRITES[id]} frame="idle" size={44} label="" />
                      </span>
                      {characterName(id)}
                    </span>
                  </th>
                  <td>{formatNumber(codex.runs[id] ?? 0)}</td>
                  <td>{formatNumber(codex.wins[id] ?? 0)}</td>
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
            })}
          </tbody>
        </table>
      </section>

      <EndlessBests bestEndless={bestEndless} />
    </>
  );
}
