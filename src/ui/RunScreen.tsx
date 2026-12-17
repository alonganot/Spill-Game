import { useEffect } from 'react';
import { battleConfigFor, currentStage, currentStreak, onFinalFight, victoryGold, type DayKey, type RunAction, type RunError, type RunState } from '../engine';
import { arenaFor, type FloorId } from '../data/floors';
import { formatNumber, t, tId } from '../i18n';
import { characterName, floorName, modifierDescription, modifierName } from './names';
import { HERO_SPRITES } from '../data/sprites';
import { BattleScreen } from './BattleScreen';
import { RewardScreen } from './RewardScreen';
import { RunEndScreen } from './RunEndScreen';
import { ShopScreen } from './ShopScreen';
import { interestTip } from './format';
import { BrandLogo } from './components';
import { Tip } from './Tooltip';
import { useMeta } from './useMeta';
import { canRestart } from './runSave';
import { isNewEndlessBest, pendingMedal, type RunView } from './useRun';
import './battle.css';
import './run.css';
import { CoinIcon } from './CoinIcon';

/** Errors with their own message (`error.<id>` in the catalog); the rest get `error.fallback`. */
const ERRORS_WITH_TEXT: readonly RunError[] = [
  'not_enough_gold',
  'dice_cap_reached',
  'cap_max_reached',
  'already_full_hp',
  'sold_out',
  'invalid_target',
  'silence_immune',
  'silence_stain',
  'slow_immune',
  'slow_stain',
  'scare_immune',
  'scare_stain',
  'untouchable',
  'scapegoat_alone',
  'echo_nothing',
  'pet_unavailable',
  'not_guardable',
];
const ERROR_TOAST_MS = 2500;

/** Text for an error toast, or null for errors that need no message. */
export function errorMessage(error: RunError | null): string | null {
  // `wrong_phase` only comes from stale double taps (e.g. tapping Leave shop twice); ignore it.
  if (error === null || error === 'wrong_phase') return null;
  return ERRORS_WITH_TEXT.includes(error) ? tId(`error.${error}`) : t('error.fallback');
}

function stageLabel(run: RunState, floor: FloorId): string {
  const total = run.stages.length;
  // Run End is about the whole run; until then, Endless takes the Floor's place.
  const over = run.phase === 'victory' || run.phase === 'defeat';
  const where = run.endless && !over ? t('run.endless') : floorName(floor);
  if (run.phase === 'shop') return t('run.stageShop', { floor: where });
  if (run.phase === 'reward') return t('run.stageReward', { floor: where });
  if (over) return t('run.stageEnd', { floor: where });
  const stage = currentStage(run);
  if (run.endless) {
    // No total and no act: it goes on until a fight is lost.
    const fight = { fight: run.stageIndex + 1 };
    return t(stage?.kind === 'boss' ? 'run.stageEndlessBoss' : stage?.kind === 'elite' ? 'run.stageEndlessElite' : 'run.stageEndless', fight);
  }
  const params = { floor: where, fight: run.stageIndex + 1, total, act: stage?.act ?? 0 };
  if (!stage) return t('run.stageFight', params);
  return t(stage.kind === 'boss' ? 'run.stageFightBoss' : stage.kind === 'elite' ? 'run.stageFightElite' : 'run.stageFightAct', params);
}

interface RunScreenProps {
  view: RunView;
  /** The player's local day: a past day's daily can't be tried again. */
  today: DayKey;
  /** The Essence balance now, shown on the Run End screen. */
  essenceTotal: number;
  dispatch: (action: RunAction) => void;
  clearError: () => void;
  onNewRun: () => void;
  /** Starts the finished run's seed (or today's daily) again. */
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
  today,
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
  const meta = useMeta();
  // The Floor medal the won final fight earns, for its Victory popup.
  const medal = pendingMedal(view, meta.characterFloorClears);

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
          <button type="button" className="icon-btn menu-btn" aria-label={t('run.menu')} onClick={onMenu}>
            ☰
          </button>
          <BrandLogo />
        </span>
        <span className="stage">
          {view.daily && (
            <Tip text={modifierDescription(view.daily.modifier)} className="stage-daily" focusable>
              {t('daily.label', { modifier: modifierName(view.daily.modifier) })}
            </Tip>
          )}
          {stageLabel(run, view.floor)}
        </span>
        <span className="stats">
          {outsideBattle && run.phase !== 'defeat' && (
            <span aria-label={t('ui.hp')}>
              ❤ {run.hp}/{run.maxHp}
            </span>
          )}
          {/* In a fight, gold sits beside the player's HP instead. */}
          {outsideBattle && (
            <Tip text={interestTip(run.gold, config.economy.interest)} focusable>
              <span aria-label={t('battle.runGold', { gold: run.gold })}><CoinIcon /> {formatNumber(run.gold)}</span>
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
          isFinalFight={onFinalFight(run)}
          gold={run.gold}
          interest={config.economy.interest}
          paused={paused}
          reward={run.battle.phase === 'victory' ? victoryGold(run, config) : null}
          heroSprite={HERO_SPRITES[view.characterId]}
          arena={arenaFor(view.floor)}
          medal={medal && { floor: medal.floor, characterName: characterName(medal.characterId), isNew: medal.isNew }}
          onAction={(action) => dispatch({ type: 'battle', action })}
          onContinue={() => dispatch({ type: 'continue' })}
          onEndless={config.endless ? () => dispatch({ type: 'enterEndless' }) : undefined}
        />
      )}
      {run.phase === 'reward' && (
        <RewardScreen
          run={run}
          config={config}
          pet={view.pet}
          petUpgrades={view.petUpgrades}
          // Going on to Endless: this first Reward says what the win opened, since Run End may be far away.
          floorClear={run.endless?.won === 0 ? view.floorClear : null}
          onChoose={(index, repaint) => dispatch({ type: 'chooseReward', index, repaint })}
        />
      )}
      {run.phase === 'shop' && <ShopScreen run={run} config={config} onAction={dispatch} />}
      {(run.phase === 'victory' || run.phase === 'defeat') && (
        <RunEndScreen
          run={run}
          seed={view.seed}
          seeded={view.seeded}
          characterId={view.characterId}
          characterName={characterName(view.characterId)}
          floor={view.floor}
          fights={config.encounters.length}
          // After Endless, the Reward screen has already shown it.
          floorClear={run.endless ? null : view.floorClear}
          essence={view.essence}
          endlessEssence={view.endlessEssence}
          newBest={isNewEndlessBest(view)}
          best={meta.bestEndless[view.characterId] ?? null}
          essenceTotal={essenceTotal}
          daily={
            view.daily
              ? { modifier: view.daily.modifier, streak: currentStreak(meta.daily, today), bestStreak: meta.daily.bestStreak }
              : null
          }
          canReplay={canRestart(view, today)}
          onNewRun={onNewRun}
          onReplaySeed={onReplaySeed}
          onMainMenu={onMainMenu}
        />
      )}
    </div>
  );
}
