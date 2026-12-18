import type { ReactNode } from 'react';
import { enemySprite } from '../data/sprites';
import type { EnemyDefinition, RunTally } from '../engine';
import { formatNumber, t } from '../i18n';
import type { BookBlock } from './bookPages';
import { enemiesByFloor, silhouette } from './journalGroups';
import { describeIntent } from './format';
import { INTENT_ICON } from './intentIcon';
import { enemyName, floorName } from './names';
import { PixelSprite } from './PixelSprite';

const GROUPS = enemiesByFloor();
const ALL = GROUPS.flatMap((g) => g.enemies);

const SILHOUETTES = new Map(
  ALL.flatMap(({ id }) => {
    const sprite = enemySprite(id);
    return sprite ? [[id, silhouette(sprite)] as const] : [];
  }),
);

const SPRITE_SIZE = 44;
/** An enemy card's narrowest width on a page: two a page row on desktop. */
const CARD_MIN_WIDTH = 250;

/**
 * The Journal's Bestiary tab (RULES.md §4, Journal; DESIGN.md §7): every enemy under the first Floor it
 * appears on, with its base numbers and how often it was met and defeated. One not met yet is a
 * nameless silhouette. Book blocks: each Floor's heading and its cards, kept on one page when they fit
 * (two Floors a page on desktop). The whole count goes on the tab's bookmark (`bestiaryCount`).
 */
export function bestiaryBlocks({ met, defeated }: Pick<RunTally, 'met' | 'defeated'>): BookBlock<ReactNode>[] {
  const metIn = (enemies: readonly EnemyDefinition[]) => enemies.filter((e) => (met[e.id] ?? 0) > 0).length;
  return [
    ...GROUPS.flatMap(({ floor, enemies }): BookBlock<ReactNode>[] => [
      {
        kind: 'item',
        key: `floor-${floor}`,
        keepWithNext: true,
        node: (
          <div className="journal-panel-title">
            <h3 className="book-heading">{floorName(floor)}</h3>
            <MetCount done={metIn(enemies)} total={enemies.length} />
          </div>
        ),
      },
      {
        kind: 'grid',
        key: `enemies-${floor}`,
        className: 'bestiary-grid',
        label: floorName(floor),
        minWidth: CARD_MIN_WIDTH,
        maxColumns: 2,
        keepTogether: true,
        items: enemies.map((enemy) => ({
          key: enemy.id,
          node:
            (met[enemy.id] ?? 0) > 0 ? (
              <EnemyCard enemy={enemy} met={met[enemy.id]!} defeated={defeated[enemy.id] ?? 0} />
            ) : (
              <UnmetCard id={enemy.id} />
            ),
        })),
      },
    ]),
  ];
}

/** How many enemies were met, of all of them. */
export function bestiaryCount(met: RunTally['met']): { done: number; total: number } {
  return { done: ALL.filter((e) => (met[e.id] ?? 0) > 0).length, total: ALL.length };
}

function MetCount({ done, total }: { done: number; total: number }) {
  return (
    <span className="achievements-count">
      <span aria-hidden="true">{t('bestiary.count', { done, total })}</span>
      <span className="sr-only">{t('bestiary.countLabel', { done, total })}</span>
    </span>
  );
}

function EnemyCard({ enemy, met, defeated }: { enemy: EnemyDefinition; met: number; defeated: number }) {
  const sprite = enemySprite(enemy.id);
  return (
    <article className="journal-card bestiary-card" aria-label={enemyName(enemy)}>
      {/* The HP under the sprite, so the name has the card's width. */}
      <span className="bestiary-side">
        <span className="bestiary-sprite" aria-hidden="true">
          {sprite && <PixelSprite sprite={sprite} frame="idle" size={SPRITE_SIZE} label="" />}
        </span>
        <span className="bestiary-hp">{t('bestiary.hp', { hp: enemy.maxHp })}</span>
      </span>
      <div className="bestiary-info">
        <h4>{enemyName(enemy)}</h4>
        <ol className="bestiary-intents" aria-label={t('bestiary.intents')}>
          {enemy.intents.map((intent, i) => (
            <li key={i} className={`intent intent-${intent.type}`}>
              <span aria-hidden="true">{INTENT_ICON[intent.type]}</span> {describeIntent(intent)}
            </li>
          ))}
        </ol>
        <p className="journal-card-foot">
          <span>{t('bestiary.met', { amount: formatNumber(met) })}</span>
          <span>{t('bestiary.defeated', { amount: formatNumber(defeated) })}</span>
        </p>
      </div>
    </article>
  );
}

/** Everything but the shape is kept back, from screen readers too. */
function UnmetCard({ id }: { id: string }) {
  const sprite = SILHOUETTES.get(id);
  return (
    <article className="journal-card bestiary-card unmet" aria-label={t('bestiary.unknown')}>
      <span className="bestiary-sprite" aria-hidden="true">
        {sprite && <PixelSprite sprite={sprite} frame="idle" size={SPRITE_SIZE} label="" />}
      </span>
      <div className="bestiary-info">
        <h4 aria-hidden="true">???</h4>
        <p className="journal-card-foot">{t('bestiary.unmet')}</p>
      </div>
    </article>
  );
}
