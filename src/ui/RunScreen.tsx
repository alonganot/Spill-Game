import { useEffect } from 'react';
import { battleConfigFor, currentStage, victoryGold, type RunAction, type RunError, type RunState } from '../engine';
import { CHARACTERS } from '../data/characters';
import { FLOORS, type FloorId } from '../data/floors';
import { HERO_SPRITES } from '../data/sprites';
import { BattleScreen } from './BattleScreen';
import { RewardScreen } from './RewardScreen';
import { RunEndScreen } from './RunEndScreen';
import { ShopScreen } from './ShopScreen';
import { interestTip } from './format';
import { BrandLogo } from './components';
import { Tip } from './Tooltip';
import { useMeta } from './useMeta';
import { pendingMedal, type RunView } from './useRun';
import './battle.css';
import './run.css';

const ERROR_TEXT: Partial<Record<RunError, string>> = {
  not_enough_gold: 'Not enough gold.',
  dice_cap_reached: 'No free dice slot. Buy +1 dice slot first.',
  cap_max_reached: 'Dice slots are already at the max.',
  already_full_hp: 'You are already at full HP.',
  sold_out: 'That die is sold.',
  invalid_target: "That can't be done.",
  silence_immune: 'That enemy is immune to Silence until it acts.',
};

const ERROR_FALLBACK = "That action isn't available right now.";
const ERROR_TOAST_MS = 2500;

/** Text for an error toast, or null for errors that need no message. */
export function errorMessage(error: RunError | null): string | null {
  // `wrong_phase` only comes from stale double taps (e.g. tapping Leave shop twice); ignore it.
  if (error === null || error === 'wrong_phase') return null;
  return ERROR_TEXT[error] ?? ERROR_FALLBACK;
}

function stageLabel(run: RunState, floor: FloorId): string {
  const total = run.stages.length;
  const where = FLOORS[floor].name;
  if (run.phase === 'shop') return `${where} · Shop`;
  if (run.phase === 'reward') return `${where} · Reward`;
  if (run.phase === 'victory' || run.phase === 'defeat') return `${where} · Run end`;
  const stage = currentStage(run);
  const kind = stage?.kind === 'boss' ? ' · Boss' : stage?.kind === 'elite' ? ' · Elite' : '';
  const act = stage ? ` · Act ${stage.act}` : '';
  return `${where} · Fight ${run.stageIndex + 1}/${total}${act}${kind}`;
}

interface RunScreenProps {
  view: RunView;
  /** The Essence balance now, shown on the Run End screen. */
  essenceTotal: number;
  dispatch: (action: RunAction) => void;
  clearError: () => void;
  onNewRun: () => void;
  /** Starts the finished run's seed again. */
  onReplaySeed: () => void;
  onMainMenu: () => void;
  /** Opens the in-run menu (Settings). */
  onMenu: () => void;
  /** Hidden, but kept mounted, while another screen shows. */
  hidden: boolean;
  /** Another screen (Settings, the menu) is on top, so nothing should act on its own. */
  paused: boolean;
}

/**
 * The run in progress. It stays mounted while the menu or Settings shows, so
 * battle playback, the log, and the dice tray keep their state.
 */
export function RunScreen({
  view,
  essenceTotal,
  dispatch,
  clearError,
  onNewRun,
  onReplaySeed,
  onMainMenu,
  onMenu,
  hidden,
  paused,
}: RunScreenProps) {
  const { run, config } = view;
  const outsideBattle = run.phase !== 'battle';
  const error = errorMessage(view.error);
  // The Floor medal the won final fight earns, for its Victory popup.
  const medal = pendingMedal(view, useMeta().characterFloorClears);

  // Auto-hide the error toast; any newer action restarts the timer.
  useEffect(() => {
    if (view.error === null) return;
    const timer = setTimeout(clearError, ERROR_TOAST_MS);
    return () => clearTimeout(timer);
  }, [view, clearError]);

  return (
    <div className={`screen run-screen${run.phase === 'battle' ? ' in-battle' : ''}`} hidden={hidden}>
      <header className="topbar">
        <span className="topbar-left">
          <button type="button" className="icon-btn menu-btn" aria-label="Menu" onClick={onMenu}>
            ☰
          </button>
          <BrandLogo />
        </span>
        <span className="stage">{stageLabel(run, view.floor)}</span>
        <span className="stats">
          {outsideBattle && run.phase !== 'defeat' && (
            <span aria-label="HP">
              ❤ {run.hp}/{run.maxHp}
            </span>
          )}
          {/* In a fight, gold sits beside the player's HP instead. */}
          {outsideBattle && (
            <Tip text={interestTip(run.gold, config.economy.interest)} focusable>
              <span aria-label={`Run gold: ${run.gold}`}>🪙 {run.gold}</span>
            </Tip>
          )}
        </span>
      </header>

      {error && (
        <p className="error-toast" role="alert">
          {error}
        </p>
      )}

      {run.phase === 'battle' && run.battle && (
        <BattleScreen
          key={run.stageIndex}
          battle={run.battle}
          prevBattle={view.prevBattle}
          config={battleConfigFor(run, config)}
          events={view.events}
          lastRoll={view.lastRoll}
          actionCount={view.actionCount}
          isFinalFight={run.stageIndex === run.stages.length - 1}
          gold={run.gold}
          interest={config.economy.interest}
          paused={paused}
          reward={run.battle.phase === 'victory' ? victoryGold(run, config) : null}
          heroSprite={HERO_SPRITES[view.characterId]}
          medal={medal && { floor: medal.floor, characterName: CHARACTERS[medal.characterId].name, isNew: medal.isNew }}
          onAction={(action) => dispatch({ type: 'battle', action })}
          onContinue={() => dispatch({ type: 'continue' })}
        />
      )}
      {run.phase === 'reward' && (
        <RewardScreen run={run} config={config} onChoose={(index, repaint) => dispatch({ type: 'chooseReward', index, repaint })} />
      )}
      {run.phase === 'shop' && <ShopScreen run={run} config={config} onAction={dispatch} />}
      {(run.phase === 'victory' || run.phase === 'defeat') && (
        <RunEndScreen
          run={run}
          seed={view.seed}
          seeded={view.seeded}
          characterName={CHARACTERS[view.characterId].name}
          floor={view.floor}
          floorClear={view.floorClear}
          essence={view.essence}
          essenceTotal={essenceTotal}
          onNewRun={onNewRun}
          onReplaySeed={onReplaySeed}
          onMainMenu={onMainMenu}
        />
      )}
    </div>
  );
}
