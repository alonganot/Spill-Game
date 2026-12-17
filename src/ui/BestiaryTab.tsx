import { enemySprite, TRANSPARENT, type EnemyFrame, type SpriteSheet } from '../data/sprites';
import type { EnemyDefinition, RunTally } from '../engine';
import { formatNumber, t } from '../i18n';
import { enemiesByFloor } from './codexGroups';
import { describeIntent } from './format';
import { INTENT_ICON } from './intentIcon';
import { enemyName, floorName } from './names';
import { PixelSprite } from './PixelSprite';

const GROUPS = enemiesByFloor();
const ALL = GROUPS.flatMap((g) => g.enemies);

/** An enemy's shape in one flat color, so not even the page's markup shows its paints. */
function silhouette({ frames }: SpriteSheet<EnemyFrame>): SpriteSheet<'idle'> {
  const idle = frames.idle.map((row) => [...row].map((c) => (c === TRANSPARENT ? c : '#')).join(''));
  return { palette: { '#': 'var(--border)' }, frames: { idle } };
}

const SILHOUETTES = new Map(
  ALL.flatMap(({ id }) => {
    const sprite = enemySprite(id);
    return sprite ? [[id, silhouette(sprite)] as const] : [];
  }),
);

const SPRITE_SIZE = 66;

/**
 * The Codex's Bestiary tab (RULES.md §4, Codex; DESIGN.md §7): every enemy under the first Floor it
 * appears on, with its base numbers and how often it was met and defeated. One not met yet is a
 * nameless silhouette.
 */
export function BestiaryTab({ met, defeated }: Pick<RunTally, 'met' | 'defeated'>) {
  const metIn = (enemies: readonly EnemyDefinition[]) => enemies.filter((e) => (met[e.id] ?? 0) > 0).length;
  return (
    <>
      <div className="codex-intro">
        <p className="muted">{t('bestiary.note')}</p>
        <MetCount done={metIn(ALL)} total={ALL.length} />
      </div>
      {GROUPS.map(({ floor, enemies }) => (
        <section key={floor} className="codex-panel" aria-labelledby={`bestiary-floor-${floor}`}>
          <div className="codex-panel-title">
            <h3 id={`bestiary-floor-${floor}`}>{floorName(floor)}</h3>
            <MetCount done={metIn(enemies)} total={enemies.length} />
          </div>
          <ul className="codex-grid bestiary-grid">
            {enemies.map((enemy) => (
              <li key={enemy.id}>
                {(met[enemy.id] ?? 0) > 0 ? (
                  <EnemyCard enemy={enemy} met={met[enemy.id]!} defeated={defeated[enemy.id] ?? 0} />
                ) : (
                  <UnmetCard id={enemy.id} />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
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
    <article className="codex-card bestiary-card" aria-label={enemyName(enemy)}>
      <span className="bestiary-sprite" aria-hidden="true">
        {sprite && <PixelSprite sprite={sprite} frame="idle" size={SPRITE_SIZE} label="" />}
      </span>
      <div className="bestiary-info">
        <div className="codex-card-head">
          <h4>{enemyName(enemy)}</h4>
          <span className="bestiary-hp">{t('bestiary.hp', { hp: enemy.maxHp })}</span>
        </div>
        <ol className="bestiary-intents" aria-label={t('bestiary.intents')}>
          {enemy.intents.map((intent, i) => (
            <li key={i} className={`intent intent-${intent.type}`}>
              <span aria-hidden="true">{INTENT_ICON[intent.type]}</span> {describeIntent(intent)}
            </li>
          ))}
        </ol>
        <p className="codex-card-foot">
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
    <article className="codex-card bestiary-card unmet">
      <span className="bestiary-sprite" aria-hidden="true">
        {sprite && <PixelSprite sprite={sprite} frame="idle" size={SPRITE_SIZE} label="" />}
      </span>
      <div className="bestiary-info">
        <h4>
          <span aria-hidden="true">???</span>
          <span className="sr-only">{t('bestiary.unknown')}</span>
        </h4>
        <p className="codex-card-foot">{t('bestiary.unmet')}</p>
      </div>
    </article>
  );
}
