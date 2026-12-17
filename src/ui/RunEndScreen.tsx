import { useMemo, useState } from 'react';
import type { EssenceReward, RunState } from '../engine';
import { MIX_RECIPES } from '../data/colors';
import { ESSENCE } from '../data/economy';
import type { FloorId } from '../data/floors';
import { formatNumber, joinAnd, t } from '../i18n';
import { DieFaces } from './DieFaces';
import { formatEssence, formatMultiplier } from './format';
import { colorName, dieName, enemyName, floorName } from './names';
import { tRich } from './rich';
import type { FloorClear } from './metaSave';
import { PaintDrop } from './PaintDrop';
import { FrameGems } from './components';
import { SeedLine } from './SeedLine';
import { ShareDialog } from './ShareDialog';
import { runCardData } from './runCard';
import type { CharacterId } from '../data/characters';

interface RunEndScreenProps {
  run: RunState;
  seed: number;
  seeded: boolean;
  characterId: CharacterId;
  characterName: string;
  floor: FloorId;
  /** What this win opened, the first time its Floor was cleared. */
  floorClear: FloorClear | null;
  /** What the run paid; null for a seeded run (or a run that ended before this version paid Essence). */
  essence: EssenceReward | null;
  /** The Essence balance after this run's payout. */
  essenceTotal: number;
  onNewRun: () => void;
  onReplaySeed: () => void;
  onMainMenu: () => void;
}

export function RunEndScreen({
  run,
  seed,
  seeded,
  characterId,
  characterName,
  floor,
  floorClear,
  essence,
  essenceTotal,
  onNewRun,
  onReplaySeed,
  onMainMenu,
}: RunEndScreenProps) {
  const [sharing, setSharing] = useState(false);
  const card = useMemo(() => runCardData(run, { seed, seeded, characterId, floor }), [run, seed, seeded, characterId, floor]);
  const won = run.phase === 'victory';
  const names = [...new Set(run.stages[run.stageIndex]?.enemies.map(enemyName) ?? [])];
  const foes = names.length === 0 ? t('runEnd.anEnemy') : joinAnd(names);
  const where = floorName(floor);
  return (
    <section className="panel run-end ornate-frame">
      <FrameGems />
      {/* A seeded run never counts as a Floor clear, so it doesn't say so. */}
      <h2 className={won ? 'victory' : 'defeat'}>{won ? (seeded ? t('runEnd.complete') : t('runEnd.floorCleared', { floor: where })) : t('runEnd.over')}</h2>
      <p className="muted">
        {won
          ? t('runEnd.won', { character: characterName, fights: run.stages.length, floor: where, hp: run.hp })
          : t('runEnd.lost', { character: characterName, foes, fight: run.stageIndex + 1, fights: run.stages.length, floor: where })}
      </p>
      {floorClear && <FloorClearBanner clear={floorClear} />}
      {won && seeded && <p className="muted small">{t('runEnd.seededNoProgress')}</p>}
      <EssenceEarned essence={essence} seeded={seeded} gold={run.gold} total={essenceTotal} floor={floor} />
      <div>
        <h3 className="subhead">{t('ui.yourDice')}</h3>
        <ul className="dice-list">
          {run.dice.map((die, i) => (
            <li key={i} className="die-row">
              <span className="die-name">{dieName(die)}</span>
              <DieFaces die={die} />
            </li>
          ))}
        </ul>
      </div>
      <button type="button" className="btn btn-menu" onClick={() => setSharing(true)}>
        {t('runEnd.share')}
      </button>
      {sharing && <ShareDialog card={card} onClose={() => setSharing(false)} />}
      <SeedLine seed={seed} seeded={seeded} />
      <div className="run-end-actions">
        <button type="button" className="btn btn-primary" onClick={onNewRun}>
          {t('runEnd.newRun')}
        </button>
        <div className="settings-row">
          <button type="button" className="btn btn-menu" onClick={onReplaySeed}>
            {t('runEnd.replaySeed')}
          </button>
          <button type="button" className="btn btn-menu" onClick={onMainMenu}>
            {t('runEnd.mainMenu')}
          </button>
        </div>
      </div>
    </section>
  );
}

/**
 * The first clear of a Floor: the next Floor opens, Floors 2-4 unlock a paint, and Floors 5-9 a
 * Tertiary color to mix, shown with its recipe (RULES.md §4, Floors).
 */
function FloorClearBanner({ clear }: { clear: FloorClear }) {
  const recipe = clear.tertiary && MIX_RECIPES.find((r) => r.output === clear.tertiary);
  return (
    <div className="floor-clear-banner" role="status">
      <p className="floor-clear-title">{clear.openedFloor ? t('runEnd.newFloor') : t('runEnd.towerDone')}</p>
      <ul className="floor-clear-list">
        {clear.openedFloor && <li>{t('runEnd.floorOpen', { floor: floorName(clear.openedFloor) })}</li>}
        {clear.color && (
          <li>
            <PaintDrop color={clear.color} size={20} />
            {t('runEnd.paintUnlocked', { color: colorName(clear.color) })}
          </li>
        )}
        {clear.tertiary && recipe && (
          <li>
            <PaintDrop color={clear.tertiary} size={20} />
            {t('runEnd.mixUnlocked', { color: colorName(clear.tertiary), a: colorName(recipe.inputs[0]), b: colorName(recipe.inputs[1]) })}
          </li>
        )}
      </ul>
    </div>
  );
}

/** The run's Essence by source (like the Victory popup's gold list), then the new balance. */
function EssenceEarned({
  essence,
  seeded,
  gold,
  total,
  floor,
}: {
  essence: EssenceReward | null;
  seeded: boolean;
  gold: number;
  total: number;
  floor: FloorId;
}) {
  if (essence === null) {
    return <p className="muted essence-earned">{seeded ? t('runEnd.seededNoEssence') : t('runEnd.noEssence')}</p>;
  }
  return (
    <div className="essence-earned">
      <h3 className="subhead">{t('runEnd.essenceEarned')}</h3>
      <dl className="gold-breakdown" aria-label={t('runEnd.essenceEarned')}>
        <div className="gold-line">
          <dt>{t('runEnd.goldLeft', { gold, divisor: ESSENCE.goldDivisor })}</dt>
          <dd>+{formatNumber(essence.gold)}</dd>
        </div>
        <div className="gold-line">
          <dt>{t('runEnd.fightsWon', { count: essence.fightsWon, per: ESSENCE.perFightWon })}</dt>
          <dd>+{formatNumber(essence.fights)}</dd>
        </div>
        {essence.victory > 0 && (
          <div className="gold-line">
            <dt>{t('runEnd.runWon')}</dt>
            <dd>+{formatNumber(essence.victory)}</dd>
          </div>
        )}
        {essence.multiplier !== 1 && (
          <div className="gold-line">
            <dt>{t('runEnd.floorBonus', { floor: floorName(floor), multiplier: formatMultiplier(essence.multiplier) })}</dt>
            <dd>+{formatNumber(essence.total - (essence.gold + essence.fights + essence.victory))}</dd>
          </div>
        )}
        <div className="gold-line gold-total">
          <dt>{t('battle.total')}</dt>
          <dd>+{formatEssence(essence.total)}</dd>
        </div>
      </dl>
      <p className="muted small">
        {tRich('runEnd.balance', { amount: <strong>{formatEssence(total)}</strong> })}
      </p>
    </div>
  );
}
