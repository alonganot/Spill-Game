import { useMemo, useState } from 'react';
import { runStep, runWon, type EssenceReward, type MasteryLevel, type RunState } from '../engine';
import { ESSENCE } from '../data/economy';
import type { FloorId } from '../data/floors';
import { formatNumber, joinAnd, t } from '../i18n';
import { ChromaAmount } from './ChromaIcon';
import { coinText } from './CoinIcon';
import { DieFaces } from './DieFaces';
import { BrushRow } from './BrushRow';
import { MasteryLevelList } from './MasteryPanel';
import { formatEssence, formatMultiplier } from './format';
import { dieName, enemyName, floorName, modifierDescription, modifierName } from './names';
import { tRich } from './rich';
import { FloorClearBanner } from './FloorClearBanner';
import { chromaPaid, type EndlessBest, type FloorClear } from './metaSave';
import { FrameGems } from './components';
import { SeedLine } from './SeedLine';
import { ShareDialog } from './ShareDialog';
import { runCardData, type RunCardSkins } from './runCard';
import type { CharacterId } from '../data/characters';
import type { DailyModifierId } from '../data/daily';

/** The Daily Challenge a finished run was, and how many the player has won. */
interface DailyResult {
  modifier: DailyModifierId;
  wins: number;
}

interface RunEndScreenProps {
  run: RunState;
  seed: number;
  seeded: boolean;
  characterId: CharacterId;
  characterName: string;
  /** The skins the character and pet wear, drawn on the run card. */
  skins?: RunCardSkins;
  /** The run's Paint Mastery levels (RULES.md §4). */
  mastery: readonly MasteryLevel[];
  floor: FloorId;
  /** The steps (fights without a map) a won run clears before any Endless one (`runLength`). */
  fights: number;
  /** What this win opened, the first time its Floor was cleared. */
  floorClear: FloorClear | null;
  /** The Daily Challenge this run was; null for any other run. */
  daily: DailyResult | null;
  /** The run can be started again (a past day's daily can't). */
  canReplay: boolean;
  /** What the run paid; null for a seeded run, and for a daily whose day already paid (or a run that ended before this version paid Essence). */
  essence: EssenceReward | null;
  /** What Endless paid on top; null without it, and for a seeded run. */
  endlessEssence: EssenceReward | null;
  /** This run set the character's best Endless fight. */
  newBest: boolean;
  /** The character's best Endless fight; null before any. */
  best: EndlessBest | null;
  /** The Essence balance after this run's payout. */
  essenceTotal: number;
  /** The Chroma balance after this run's payout. */
  chromaTotal: number;
  /** All the Chroma ever gained: the run can't have paid more. */
  lifetimeChroma: number;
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
  skins,
  mastery,
  floor,
  fights,
  floorClear,
  essence,
  endlessEssence,
  newBest,
  best,
  essenceTotal,
  chromaTotal,
  lifetimeChroma,
  daily,
  canReplay,
  onNewRun,
  onReplaySeed,
  onMainMenu,
}: RunEndScreenProps) {
  const [sharing, setSharing] = useState(false);
  const modifier = daily?.modifier ?? null;
  const card = useMemo(
    () => runCardData(run, { seed, seeded, daily: modifier, characterId, floor, skins, mastery }),
    [run, seed, seeded, modifier, characterId, floor, skins, mastery],
  );
  // Losing in Endless never takes the win back.
  const won = runWon(run);
  // The step reached on a map run (Endless starts after `fights` steps), the fight without one.
  const fight = runStep(run);
  // Ended before its first Endless step, it reads as a plain win.
  const endless = run.endless !== null && fight > fights;
  const names = [...new Set(run.stages[run.stageIndex]?.enemies.map(enemyName) ?? [])];
  const foes = names.length === 0 ? t('runEnd.anEnemy') : joinAnd(names);
  const where = floorName(floor);
  return (
    <section className="panel run-end ornate-frame">
      <FrameGems />
      {/* A seeded run or a daily never counts as a Floor clear, so it doesn't say so. */}
      <h2 className={won ? 'victory' : 'defeat'}>
        {!won ? t('runEnd.over') : daily ? t('runEnd.dailyCleared') : seeded ? t('runEnd.complete') : t('runEnd.floorCleared', { floor: where })}
      </h2>
      <p className="muted">
        {endless
          ? run.phase === 'defeat'
            ? t('runEnd.endlessLost', { character: characterName, steps: fights, floor: where, foes, step: fight })
            : t('runEnd.endlessLeft', { character: characterName, steps: fights, floor: where, step: fight })
          : won
            ? t('runEnd.won', { character: characterName, steps: fights, floor: where, hp: run.hp })
            : t('runEnd.lost', { character: characterName, foes, step: fight, steps: fights, floor: where })}
      </p>
      {daily && <DailyLines {...daily} />}
      {endless && <EndlessResult fight={fight} newBest={newBest} best={seeded ? null : best} characterName={characterName} />}
      {floorClear && <FloorClearBanner clear={floorClear} />}
      {won && seeded && <p className="muted small">{t('runEnd.seededNoProgress')}</p>}
      {won && daily && <p className="muted small">{t('runEnd.dailyNoProgress')}</p>}
      <EssenceEarned
        essence={essence}
        endlessEssence={endless ? endlessEssence : null}
        none={seeded ? t('runEnd.seededNoEssence') : daily ? t('runEnd.dailyNoEssence') : t('runEnd.noEssence')}
        total={essenceTotal}
        chroma={chromaPaid({ lifetimeChroma }, (essence?.total ?? 0) + (endless ? (endlessEssence?.total ?? 0) : 0))}
        chromaTotal={chromaTotal}
        floor={floor}
      />
      {/* The run's Brushes, between the Essence and the dice (DESIGN.md §7, Run end). */}
      {run.brushes.length > 0 && (
        <div>
          <h3 className="subhead">{t('brush.row')}</h3>
          <BrushRow brushes={run.brushes} className="run-end-brushes" />
        </div>
      )}
      {mastery.length > 0 && (
        <div>
          <h3 className="subhead">{t('mastery.heading')}</h3>
          <MasteryLevelList levels={mastery} />
        </div>
      )}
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
      <SeedLine seed={seed} seeded={seeded} daily={daily !== null} />
      <div className="run-end-actions">
        <button type="button" className="btn btn-primary" onClick={onNewRun}>
          {t('runEnd.newRun')}
        </button>
        <div className="settings-row">
          {canReplay && (
            <button type="button" className="btn btn-menu" onClick={onReplaySeed}>
              {daily ? t('runEnd.retryDaily') : t('runEnd.replaySeed')}
            </button>
          )}
          <button type="button" className="btn btn-menu" onClick={onMainMenu}>
            {t('runEnd.mainMenu')}
          </button>
        </div>
      </div>
    </section>
  );
}

/** The day's modifier and what it did, then the dailies won, once there are any. */
function DailyLines({ modifier, wins }: DailyResult) {
  return (
    <div className="daily-result">
      <p className="daily-result-title">{t('daily.label', { modifier: modifierName(modifier) })}</p>
      <p className="muted small">{coinText(modifierDescription(modifier))}</p>
      {wins > 0 && <p>{t('daily.wins', { count: formatNumber(wins) })}</p>}
    </div>
  );
}

/** How far Endless went: the fight reached, with a New best badge, or else the character's best to beat. */
function EndlessResult({
  fight,
  newBest,
  best,
  characterName,
}: {
  fight: number;
  newBest: boolean;
  best: EndlessBest | null;
  characterName: string;
}) {
  return (
    <div className="endless-result">
      <p className="endless-fight">
        {t('runEnd.endlessStep', { step: fight })}
        {newBest && <span className="medal-award-new">{t('runEnd.newBest')}</span>}
      </p>
      {!newBest && best && (
        <p className="muted small">
          {t('runEnd.endlessBest', { character: characterName, step: best.step, floor: floorName(best.floor) })}
        </p>
      )}
    </div>
  );
}

/** The run's Essence (the win's and Endless's apart, when there are both), the Chroma paid with it, then the new balances. */
function EssenceEarned({
  essence,
  endlessEssence,
  none,
  total,
  chroma,
  chromaTotal,
  floor,
}: {
  essence: EssenceReward | null;
  endlessEssence: EssenceReward | null;
  /** Said instead when the run paid nothing. */
  none: string;
  total: number;
  /** The Chroma paid with the Essence. */
  chroma: number;
  chromaTotal: number;
  floor: FloorId;
}) {
  if (essence === null) {
    return <p className="muted essence-earned">{none}</p>;
  }
  return (
    <div className={`essence-earned${endlessEssence ? ' essence-two' : ''}`}>
      <EssenceBreakdown
        title={endlessEssence ? t('runEnd.essenceWin') : t('runEnd.essenceEarned')}
        essence={essence}
        floor={floor}
        lines={[
          [t('runEnd.goldLeft', { gold: essence.goldHeld, divisor: ESSENCE.goldDivisor }), essence.gold],
          [t('runEnd.stepsCleared', { count: essence.steps, per: ESSENCE.perStep }), essence.fromSteps],
          ...(essence.victory > 0 ? [[t('runEnd.runWon'), essence.victory] as const] : []),
        ]}
      />
      {endlessEssence && (
        <EssenceBreakdown
          title={t('runEnd.essenceEndless')}
          essence={endlessEssence}
          floor={floor}
          lines={[[t('runEnd.stepsCleared', { count: endlessEssence.steps, per: ESSENCE.perStep }), endlessEssence.fromSteps]]}
        />
      )}
      <dl className="gold-breakdown chroma-earned">
        <div className="gold-line gold-total">
          <dt>{t('runEnd.chromaEarned')}</dt>
          <dd>
            +<ChromaAmount amount={chroma} />
          </dd>
        </div>
      </dl>
      <p className="muted small essence-balance">
        <span>{tRich('runEnd.balance', { amount: <strong>{formatEssence(total)}</strong> })}</span>
        <span>
          {tRich('runEnd.chromaBalance', {
            amount: (
              <strong>
                <ChromaAmount amount={chromaTotal} />
              </strong>
            ),
          })}
        </span>
      </p>
    </div>
  );
}

/** One payout by source (like the Victory popup's gold list): its lines, the Floor's bonus, and the total. */
function EssenceBreakdown({
  title,
  essence,
  floor,
  lines,
}: {
  title: string;
  essence: EssenceReward;
  floor: FloorId;
  lines: readonly (readonly [label: string, amount: number])[];
}) {
  const bonus = essence.total - (essence.gold + essence.fromSteps + essence.victory);
  return (
    <div className="essence-payout">
      <h3 className="subhead">{title}</h3>
      <dl className="gold-breakdown" aria-label={title}>
        {lines.map(([label, amount]) => (
          <div key={label} className="gold-line">
            <dt>{label}</dt>
            <dd>+{formatNumber(amount)}</dd>
          </div>
        ))}
        {essence.multiplier !== 1 && (
          <div className="gold-line">
            <dt>{t('runEnd.floorBonus', { floor: floorName(floor), multiplier: formatMultiplier(essence.multiplier) })}</dt>
            <dd>+{formatNumber(bonus)}</dd>
          </div>
        )}
        <div className="gold-line gold-total">
          <dt>{t('battle.total')}</dt>
          <dd>+{formatEssence(essence.total)}</dd>
        </div>
      </dl>
    </div>
  );
}
