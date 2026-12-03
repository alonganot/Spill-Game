import type { EssenceReward, RunState } from '../engine';
import { ESSENCE } from '../data/economy';
import { FLOORS, type FloorId } from '../data/floors';
import { DieFaces } from './DiceEditor';
import { COLOR_LABEL, formatEssence, formatMultiplier } from './format';
import type { FloorClear } from './metaSave';
import { PaintDrop } from './PaintDrop';
import { FrameGems } from './components';
import { SeedLine } from './SeedLine';

interface RunEndScreenProps {
  run: RunState;
  seed: number;
  seeded: boolean;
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
  characterName,
  floor,
  floorClear,
  essence,
  essenceTotal,
  onNewRun,
  onReplaySeed,
  onMainMenu,
}: RunEndScreenProps) {
  const won = run.phase === 'victory';
  const names = [...new Set(run.stages[run.stageIndex]?.enemies.map((e) => e.name) ?? [])];
  const foes = names.length === 0 ? 'an enemy' : names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  return (
    <section className="panel run-end ornate-frame">
      <FrameGems />
      {/* A seeded run never counts as a Floor clear, so it doesn't say so. */}
      <h2 className={won ? 'victory' : 'defeat'}>{won ? (seeded ? 'Run complete!' : `${FLOORS[floor].name} cleared!`) : 'Run over'}</h2>
      <p className="muted">
        {won
          ? `As the ${characterName}, you beat all ${run.stages.length} fights of ${FLOORS[floor].name} with ${run.hp} HP left.`
          : `As the ${characterName}, defeated by ${foes} in fight ${run.stageIndex + 1} of ${run.stages.length} on ${FLOORS[floor].name}.`}
      </p>
      {floorClear && <FloorClearBanner clear={floorClear} />}
      {won && seeded && <p className="muted small">Seeded run: no Floor progress.</p>}
      <EssenceEarned essence={essence} seeded={seeded} gold={run.gold} total={essenceTotal} floor={floor} />
      <div>
        <h3 className="subhead">Your dice</h3>
        <ul className="dice-list">
          {run.dice.map((die, i) => (
            <li key={i} className="die-row">
              <span className="die-name">{die.name}</span>
              <DieFaces die={die} />
            </li>
          ))}
        </ul>
      </div>
      <SeedLine seed={seed} seeded={seeded} />
      <div className="run-end-actions">
        <button type="button" className="btn btn-primary" onClick={onNewRun}>
          New run
        </button>
        <div className="settings-row">
          <button type="button" className="btn btn-menu" onClick={onReplaySeed}>
            Replay seed
          </button>
          <button type="button" className="btn btn-menu" onClick={onMainMenu}>
            Main menu
          </button>
        </div>
      </div>
    </section>
  );
}

/** The first clear of a Floor: the next Floor opens, and Floors 2-4 unlock a paint (RULES.md §4, Floors). */
function FloorClearBanner({ clear }: { clear: FloorClear }) {
  return (
    <div className="floor-clear-banner" role="status">
      <p className="floor-clear-title">{clear.openedFloor ? 'New Floor unlocked!' : 'You climbed the whole tower!'}</p>
      <ul className="floor-clear-list">
        {clear.openedFloor && <li>{FLOORS[clear.openedFloor].name} is open</li>}
        {clear.color && (
          <li>
            <PaintDrop color={clear.color} size={20} />
            {COLOR_LABEL[clear.color]} paint unlocked: in Repaint, the shop's dice, and its spells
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
    return <p className="muted essence-earned">{seeded ? 'Seeded run: no Essence.' : 'No Essence for this run.'}</p>;
  }
  return (
    <div className="essence-earned">
      <h3 className="subhead">Essence earned</h3>
      <dl className="gold-breakdown" aria-label="Essence earned">
        <div className="gold-line">
          <dt>
            Gold left ({gold} ÷ {ESSENCE.goldDivisor})
          </dt>
          <dd>+{essence.gold}</dd>
        </div>
        <div className="gold-line">
          <dt>
            Fights won ({essence.fightsWon} × {ESSENCE.perFightWon})
          </dt>
          <dd>+{essence.fights}</dd>
        </div>
        {essence.victory > 0 && (
          <div className="gold-line">
            <dt>Run won</dt>
            <dd>+{essence.victory}</dd>
          </div>
        )}
        {essence.multiplier !== 1 && (
          <div className="gold-line">
            <dt>
              {FLOORS[floor].name} bonus ({formatMultiplier(essence.multiplier)})
            </dt>
            <dd>+{essence.total - (essence.gold + essence.fights + essence.victory)}</dd>
          </div>
        )}
        <div className="gold-line gold-total">
          <dt>Total</dt>
          <dd>+{formatEssence(essence.total)}</dd>
        </div>
      </dl>
      <p className="muted small">
        Essence: <strong>{formatEssence(total)}</strong>
      </p>
    </div>
  );
}
