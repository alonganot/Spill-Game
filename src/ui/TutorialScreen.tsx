import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyRunAction,
  battleConfigFor,
  createRun,
  createSeededRng,
  victoryGold,
  type BattleAction,
  type BattleEvent,
  type BattleState,
  type Rng,
  type RunAction,
  type RunState,
} from '../engine';
import { HERO_SPRITE } from '../data/sprites';
import { formatNumber, t } from '../i18n';
import { TUTORIAL_SHOP_SEED, tutorialRng, tutorialRunConfig } from '../data/tutorial';
import { BattleScreen, type WorkbenchSnapshot } from './BattleScreen';
import { PlainDiceLook } from './dieFinish';
import { BrandLogo, KeyHint } from './components';
import { interestTip } from './format';
import { MasteryProgress, masteryView } from './MasteryPanel';
import { RewardScreen } from './RewardScreen';
import { errorMessage } from './RunScreen';
import { findRoll, type RolledEvent } from './runSave';
import type { ShortcutMove } from './shortcuts';
import { ShopScreen } from './ShopScreen';
import { EMPTY_STAGING } from './staging';
import { Tip } from './Tooltip';
import {
  finaleLine,
  guideVisible,
  masteryShown,
  NEXT_SHORTCUTS,
  stepAfterAction,
  stepAfterBattle,
  stepAfterNext,
  stepAfterRunAction,
  stepAfterShortcut,
  stepAllows,
  stepAllowsRun,
  stepAllowsShortcut,
  stepHasNext,
  stepLine,
  TUTORIAL_STEPS,
  usedMixShortcut,
  type Bench,
} from './tutorial';
import { TutorialGuide, TutorialSpotlight, useDock } from './TutorialGuide';
import { useKeyHints } from './useMediaQuery';
import { useShortcuts } from './useShortcuts';
import './battle.css';
import './run.css';
import './tutorial.css';
import { CoinIcon } from './CoinIcon';

/** Layers that keep the keyboard to themselves: the Spellbook, and the shop's and the reward's dialogs. */
const DIALOGS = '.spellbook, .confirm-overlay, [role="alertdialog"]';

/** How long the guide's retort to an off-script move stays before its instruction comes back. */
const NUDGE_MS = 2600;

/**
 * The practice run on screen. The fight rolls from the scripted dice rng; everything
 * after it (reward offers, the shop) draws from its own seeded rng, so the reward and
 * shop are the same however many turns the fight took.
 */
interface Practice {
  battleRng: Rng;
  runRng: Rng;
  run: RunState;
  /** The battle before the latest battle action, for playback. */
  prevBattle: BattleState | null;
  events: BattleEvent[];
  lastRoll: RolledEvent | null;
  actionCount: number;
}

/** A fresh practice run. Each call has its own rngs, so StrictMode's double call can't skip a roll. */
function startPractice(): Practice {
  const battleRng = tutorialRng();
  const { state, events } = createRun(tutorialRunConfig(), battleRng);
  return {
    battleRng,
    runRng: createSeededRng(TUTORIAL_SHOP_SEED),
    run: state,
    prevBattle: null,
    events,
    lastRoll: findRoll(events),
    actionCount: 0,
  };
}

interface TutorialScreenProps {
  /** Offered from a new player's first New run: the end leads on to New run. */
  firstTime: boolean;
  /** The practice run is over (the shop left, or the fight somehow lost): the tutorial counts as done. */
  onComplete: () => void;
  /** Skip tutorial (or Escape): the tutorial counts as done. */
  onSkip: () => void;
  /** The tutorial is finished and the player picked Start a run (first time). */
  onStartRun: () => void;
  /** Back to the main menu (first time) or to where it was opened from (a replay). */
  onDone: () => void;
}

/** The top bar's label for where the practice run is. */
function stageLabel(run: RunState): string {
  if (run.phase === 'reward') return t('tutorial.stageReward');
  if (run.phase === 'shop') return t('tutorial.stageShop');
  return t('tutorial.stageFight');
}

/**
 * The tutorial (Issue #23): a scripted practice run, the fight and then a reward and a
 * shop, in the real battle, reward, and shop screens, narrated by The Erasure. It runs on
 * the run engine, but nothing here touches the player's run, its save, or Essence.
 */
export function TutorialScreen({ firstTime, onComplete, onSkip, onStartRun, onDone }: TutorialScreenProps) {
  const config = useMemo(tutorialRunConfig, []);
  const [practice, setPractice] = useState(startPractice);
  // Only the handlers below change it, together with the state (StrictMode runs updaters twice).
  const practiceRef = useRef(practice);
  const [stepIndex, setStepIndex] = useState(0);
  const [nudge, setNudge] = useState<{ n: number; text: string } | null>(null);
  const [finished, setFinished] = useState(false);
  const [bench, setBench] = useState<Bench>({
    pool: practice.run.battle?.pool ?? [],
    staging: EMPTY_STAGING,
    selectedChip: null,
    autoCast: false,
    // The opening roll plays first.
    playing: true,
    bookOpen: false,
    target: 0,
  });
  // The player filled the bowl with the ⚗ tag instead of by hand.
  const [shortcut, setShortcut] = useState(false);
  // Bumped by Try again, so the battle screen starts over with no leftover log or playback.
  const [attempt, setAttempt] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const { run } = practice;
  const battle = run.phase === 'battle' ? run.battle : null;
  const battleConfig = useMemo(() => (battle ? battleConfigFor(run, config) : null), [battle, run, config]);
  const lost = battle?.phase === 'defeat';
  // Outside the fight nothing plays back and there's no Spellbook.
  const live: Bench = battle ? bench : { ...bench, playing: false, bookOpen: false };
  const step = TUTORIAL_STEPS[stepIndex]!;
  const targets = useMemo(() => step.targets(live), [step, live]);
  // The practice run's Paint Mastery, once the scripted steps are over.
  const mastery = useMemo(() => (masteryShown(stepIndex) ? masteryView(run, config) : null), [stepIndex, run, config]);
  const line = stepLine(step, { bookOpen: live.bookOpen, shortcut, counted: (mastery?.gain?.counted.length ?? 0) > 0 });
  const showGuide = !lost && guideVisible(step, live);
  // Placed again for each new line, and once the bubble appears after an action's beats.
  // Over the Victory popup it also keeps off its button.
  const spotlit = targets.click ? [targets.click, ...targets.lit] : targets.lit;
  const dock = useDock(rootRef, battle?.phase === 'victory' ? [...spotlit, 'continue'] : spotlit, `${showGuide}:${run.phase}:${line}`);

  const poke = useCallback(() => {
    if (step.nudge) setNudge((n) => ({ n: (n?.n ?? 0) + 1, text: step.nudge }));
  }, [step]);

  // A new step starts with its own instruction, not the last step's retort.
  useEffect(() => setNudge(null), [stepIndex]);

  // Tapping ⚗ fills the bowl in one go. That's fine: skip ahead to the mix if
  // needed, and say that dragging (or tapping) paint in works too.
  const prevBench = useRef(bench);
  useEffect(() => {
    const prev = prevBench.current;
    prevBench.current = bench;
    const id = TUTORIAL_STEPS[stepIndex]?.id;
    if ((id === 'mix-hints' || id === 'mix') && usedMixShortcut(prev, bench)) {
      setShortcut(true);
      setStepIndex(stepAfterShortcut(stepIndex));
    }
  }, [bench, stepIndex]);

  /** Starts the practice run over from the first step (after a loss). */
  const restart = () => {
    const fresh = startPractice();
    practiceRef.current = fresh;
    setPractice(fresh);
    setStepIndex(0);
    setFinished(false);
    setShortcut(false);
    setNudge(null);
    setAttempt((n) => n + 1);
  };

  /** The practice run is over: the closing words show, and the tutorial counts as done. */
  const finish = useCallback(() => {
    setFinished(true);
    onComplete();
  }, [onComplete]);

  // The reward and the shop replace the button that led to them, and focus goes with it. It starts over
  // at the top, so Tab reaches the cards and the wares, not Skip tutorial.
  useEffect(() => {
    if (run.phase !== 'battle' && document.activeElement === document.body) rootRef.current?.focus({ preventScroll: true });
  }, [run.phase]);

  // The retort fades back into the step's instruction.
  useEffect(() => {
    if (!nudge) return;
    const timer = setTimeout(() => setNudge(null), NUDGE_MS);
    return () => clearTimeout(timer);
  }, [nudge]);

  // Escape skips, before the screen flow's own back action (which would leave the tutorial unfinished).
  // It always leaves through Skip, so the tutorial counts as done and a first-time player goes on to
  // New run, also from the result popup and the closing words. An open Spellbook or dialog (the shop's
  // Swap a die, Targeted Upgrade, Draft Upgrade, and Draft Repaint pickers) keeps Escape: it closes (or ignores it) first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (rootRef.current?.querySelector(DIALOGS)) return;
      e.preventDefault();
      onSkip();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onSkip]);

  /** Plays a run action, if the step allows it. Leaving the shop ends the tutorial instead of starting the next fight. */
  const dispatch = useCallback(
    (action: RunAction) => {
      const current = practiceRef.current;
      const currentStep = TUTORIAL_STEPS[stepIndex]!;
      const allowed = action.type === 'battle' ? stepAllows(currentStep, action.action) : stepAllowsRun(currentStep, action);
      if (!allowed) {
        poke();
        return;
      }
      if (action.type === 'leaveShop') {
        finish();
        return;
      }
      const isBattle = action.type === 'battle';
      const result = applyRunAction(current.run, action, config, isBattle ? current.battleRng : current.runRng);
      if (!result.ok) {
        // The same words a run's error toast uses, from the guide's mouth.
        const message = errorMessage(result.error);
        if (message) setNudge((n) => ({ n: (n?.n ?? 0) + 1, text: t('tutorial.nudge', { message }) }));
        return;
      }
      const next: Practice = {
        ...current,
        run: result.state,
        prevBattle: isBattle ? current.run.battle : null,
        events: result.events,
        lastRoll: findRoll(result.events) ?? current.lastRoll,
        actionCount: current.actionCount + 1,
      };
      practiceRef.current = next;
      setPractice(next);
      setNudge(null);
      if (isBattle) {
        const after = stepAfterAction(stepIndex, action.action);
        setStepIndex(stepAfterBattle(after, result.state.battle?.phase ?? 'player'));
      } else {
        setStepIndex(stepAfterRunAction(stepIndex, action));
      }
    },
    [config, stepIndex, poke, finish],
  );

  const onBattleAction = useCallback((action: BattleAction) => dispatch({ type: 'battle', action }), [dispatch]);
  const onBench = useCallback((snapshot: WorkbenchSnapshot) => setBench(snapshot), []);
  const guided = !lost && !finished && step.kind !== 'free';
  const outsideBattle = run.phase !== 'battle';

  const hasNext = showGuide && !finished && stepHasNext(step, live);
  const goNext = () => setStepIndex(stepAfterNext(stepIndex));
  /** Next by its button. Over the Victory popup, focus goes to the popup's own button, as that's what goes on from there. */
  const pressNext = () => {
    goNext();
    if (battle) rootRef.current?.querySelector<HTMLElement>('[data-tutorial="continue"]')?.focus();
  };
  /** A key in the fight: Enter and Space press Next, the step's own moves play, and anything else earns a retort. */
  const allowShortcut = (move: ShortcutMove): boolean => {
    if (hasNext && NEXT_SHORTCUTS.has(move.shortcut)) {
      goNext();
      return false;
    }
    if (stepAllowsShortcut(step, move, live)) {
      setNudge(null);
      return true;
    }
    poke();
    return false;
  };
  // Next by Enter or Space in the shop too, where there's no fight to listen for them. The other keys
  // (Tab, the arrows) stay the browser's there. With no Next, only held keys are stopped, so one
  // long press can't also press a button that just took focus.
  useShortcuts(
    {
      paused: false,
      // Read when a key is pressed: the shop's dialogs open without this screen rendering again.
      get dialogOpen() {
        return !hasNext || rootRef.current?.querySelector(DIALOGS) != null;
      },
      locked: false,
      only: NEXT_SHORTCUTS,
      run: goNext,
      onPointer: () => {},
    },
    outsideBattle || finished,
  );
  const keyHints = useKeyHints();

  return (
    <>
      {/* The spotlight and the guide sit outside this root, so measuring it never watches them. */}
      <div ref={rootRef} tabIndex={-1} className={`screen run-screen${battle ? ' in-battle' : ''} tutorial-screen`}>
        <header className="topbar">
          <span className="topbar-left">
            <BrandLogo />
          </span>
          <span className="stage">
            {stageLabel(run)}
            {run.battle && run.phase === 'battle' && <span className="stage-turn">{t('battle.turn', { turn: run.battle.turn })}</span>}
          </span>
          <span className="topbar-right">
            {outsideBattle && mastery && (
              <span className="run-kit">
                <MasteryProgress rules={mastery.rules} drops={mastery.drops} held={step.id === 'mastery-progress'} />
              </span>
            )}
            <span className="stats">
              {outsideBattle && (
                <span aria-label={t('ui.hp')}>
                  ❤ {run.hp}/{run.maxHp}
                </span>
              )}
              {outsideBattle && (
                <Tip text={interestTip(run.gold, config.economy.interest)} focusable>
                  <span aria-label={t('battle.runGold', { gold: run.gold })}><CoinIcon /> {formatNumber(run.gold)}</span>
                </Tip>
              )}
            </span>
          </span>
        </header>

        {/* The tutorial's dice keep the default look, like its hero (no finishes, Milestone 24). */}
        {battle && battleConfig && (
          <PlainDiceLook>
            <BattleScreen
              key={attempt}
              battle={battle}
              prevBattle={practice.prevBattle}
              config={battleConfig}
              events={practice.events}
              lastRoll={practice.lastRoll}
              actionCount={practice.actionCount}
              isFinalFight={false}
              gold={run.gold}
              interest={config.economy.interest}
              paused={finished}
              allowShortcut={allowShortcut}
              reward={battle.phase === 'victory' ? victoryGold(run, config) : null}
              mastery={mastery}
              heroSprite={HERO_SPRITE}
              continueLabel={lost ? t('tutorial.finish') : t('battle.continue')}
              onWorkbench={onBench}
              onAction={onBattleAction}
              onContinue={() => (lost ? finish() : step.continueIsNext ? goNext() : dispatch({ type: 'continue' }))}
            />
          </PlainDiceLook>
        )}
        {run.phase === 'reward' && (
          <RewardScreen run={run} config={config} onChoose={(index, repaint) => dispatch({ type: 'chooseReward', index, repaint })} />
        )}
        {run.phase === 'shop' && <ShopScreen run={run} config={config} onAction={dispatch} />}
      </div>

      {guided && <TutorialSpotlight root={rootRef} targets={targets} soft={step.kind === 'info'} onBlocked={poke} />}

      {finished ? (
        <>
          {/* Its main button takes focus, like the result popup's, so Enter goes on. */}
          <div className="tutorial-finale-scrim" aria-hidden="true" />
          <TutorialGuide line={finaleLine(lost ? 'defeat' : 'victory')} nudge={null} nudgeKey={0} dock={dock} finale>
            {lost ? (
              <>
                <button type="button" className="btn btn-menu" onClick={onDone}>
                  {firstTime ? t('tutorial.mainMenu') : t('tutorial.back')}
                </button>
                <button type="button" className="btn btn-primary" autoFocus onClick={restart}>
                  {t('tutorial.tryAgain')}
                </button>
              </>
            ) : firstTime ? (
              <>
                <button type="button" className="btn btn-menu" onClick={onDone}>
                  {t('tutorial.mainMenu')}
                </button>
                <button type="button" className="btn btn-primary" autoFocus onClick={onStartRun}>
                  {t('tutorial.startRun')}
                </button>
              </>
            ) : (
              <button type="button" className="btn btn-primary" autoFocus onClick={onDone}>
                {t('tutorial.back')}
              </button>
            )}
          </TutorialGuide>
        </>
      ) : (
        showGuide && (
          <TutorialGuide
            line={line}
            nudge={nudge?.text ?? null}
            nudgeKey={nudge?.n ?? 0}
            dock={dock}
            compact={step.kind === 'free'}
            progress={`${stepIndex + 1} / ${TUTORIAL_STEPS.length}`}
          >
            <button type="button" className="link-btn tutorial-skip" onClick={onSkip}>
              {t('tutorial.skip')}
            </button>
            {/* With the Spellbook open, the guide explains it; Next waits until it's closed. */}
            {hasNext && (
              <button type="button" className="btn btn-primary tutorial-next" onClick={pressNext}>
                {t('tutorial.next')}
                {keyHints && <KeyHint label={t('key.enter')} />}
              </button>
            )}
          </TutorialGuide>
        )
      )}
    </>
  );
}
