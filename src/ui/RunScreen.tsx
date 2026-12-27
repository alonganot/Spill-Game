import { useEffect, useMemo } from 'react';
import { battleConfigFor, currentStage, mapNode, masteryLevels, masteryRules, onFinalFight, reviveHp, runLength, runStep, victoryGold, type DayKey, type RunAction, type RunError, type RunState } from '../engine';
import { AD_REVIVE, GEM_REVIVE } from '../data/run';
import { arenaFor, type FloorId } from '../data/floors';
import { formatNumber, t, tId } from '../i18n';
import { characterName, floorName, mapNodeName, modifierDescription, modifierName } from './names';
import { AdButton, useAdStatus } from './AdButton';
import { GemReviveButton } from './GemReviveButton';
import { useShop } from './StoreOffers';
import { BattleScreen } from './BattleScreen';
import { RewardScreen } from './RewardScreen';
import { RunEndScreen } from './RunEndScreen';
import { ShopScreen } from './ShopScreen';
import { MapScreen } from './MapScreen';
import { RestScreen } from './RestScreen';
import { EventScreen } from './EventScreen';
import { visitedNodes } from './mapLayout';
import { interestTip } from './format';
import { BrandLogo } from './components';
import { Tip } from './Tooltip';
import { useMeta } from './useMeta';
import { useHeroSkin } from './useSkins';
import { equippedSkin, gemBalance, isGemRevivePaid } from './metaSave';
import { canRestart } from './runSave';
import { isNewEndlessBest, pendingMedal, type RunView } from './useRun';
import './battle.css';
import './run.css';
import { CoinIcon } from './CoinIcon';
import { BrushRow } from './BrushRow';
import { MasteryProgress, masteryView } from './MasteryPanel';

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
  'not_enough_hp',
  'not_enough_max_hp',
  'no_upgradable_spell',
  'no_paint',
  'no_dirty_face',
  'not_upgradable',
];
const ERROR_TOAST_MS = 2500;

/** Text for an error toast, or null for errors that need no message. */
export function errorMessage(error: RunError | null): string | null {
  // `wrong_phase` only comes from stale double taps (e.g. tapping Leave shop twice); ignore it.
  if (error === null || error === 'wrong_phase') return null;
  return ERRORS_WITH_TEXT.includes(error) ? tId(`error.${error}`) : t('error.fallback');
}

/**
 * The top bar's line (DESIGN.md §7, Top bar): the Floor, the step of the run's 27 (Endless: the step alone, no total
 * or Act), the Act, and where you are: the map, a Rest, an Event, an Elite or Boss fight, or a fight's Reward or Shop.
 */
export function stageLabel(run: RunState, floor: FloorId): string {
  // Run End is about the whole run; until then, Endless takes the Floor's place.
  const over = run.phase === 'victory' || run.phase === 'defeat';
  const where = run.endless && !over ? t('run.endless') : floorName(floor);
  if (over) return t('run.stageEnd', { floor: where });
  const route = run.route;
  if (!route) return where;
  const node = route.node === null ? undefined : mapNode(route.map, route.node);
  // On the map you're about to take the next step; anywhere else you're on the node's.
  const step = run.phase === 'map' ? runStep(run) + 1 : runStep(run);
  let place: string | null = null;
  if (run.phase === 'map') place = t('run.placeMap');
  else if (run.phase === 'reward') place = t('run.placeReward');
  else if (run.phase === 'shop') place = t('run.placeShop');
  else if (node && node.kind !== 'fight') place = mapNodeName(node.kind);
  if (run.endless) return place ? t('run.stepEndlessAt', { step, place }) : t('run.stepEndless', { step });
  const params = { floor: where, step, total: route.acts * route.map.rows.length, act: route.map.act };
  return place ? t('run.stepAt', { ...params, place }) : t('run.step', params);
}

interface RunScreenProps {
  view: RunView;
  /** The player's local day: a past day's daily can't be tried again. */
  today: DayKey;
  /** The Essence balance now, shown on the Run End screen. */
  essenceTotal: number;
  /** The Chroma balance, after a finished run's payout. */
  chromaTotal: number;
  dispatch: (action: RunAction) => void;
  /** Buys the lost fight's Gem revive and revives. */
  onGemRevive: () => void;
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
  chromaTotal,
  dispatch,
  onGemRevive,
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
  // The run's character and pet wear their equipped skins (RULES.md §4, Chroma & Cosmetics).
  const hero = useHeroSkin(view.characterId);
  const heroSkin = equippedSkin(meta, view.characterId);
  const petSkin = view.pet ? equippedSkin(meta, view.pet) : null;
  // Kept stable, so Run End's card (and its Share preview) is drawn again only when a skin changes.
  const cardSkins = useMemo(() => ({ hero: heroSkin, pet: petSkin }), [heroSkin, petSkin]);
  // The Floor medal the won final fight earns, for its Victory popup.
  const medal = pendingMedal(view, meta.characterFloorClears);
  const act = run.route?.map.act ?? 0;
  const visited = useMemo(() => visitedNodes(view.actions, act), [view.actions, act]);

  // Kept stable, like the skins: Run End's card is drawn from them.
  const levels = useMemo(() => masteryLevels({ paintMastery: run.paintMastery }, config), [run.paintMastery, config]);

  // The run's Mastery colors show from its start, so they can be planned for.
  const mastery = masteryRules(run, config);

  // Reviving for an ad or Gems (RULES.md §4, Reviving). The engine can't tell a typed seed's run, which never offers it.
  const adOpen = useAdStatus('revive') === 'showing';
  const adRevive = view.seeded ? null : reviveHp(run, config, AD_REVIVE);
  const hasShop = useShop().status !== 'off';
  const gemRevive = view.seeded || !hasShop ? null : reviveHp(run, config, GEM_REVIVE);
  const adOffer = adRevive !== null && (
    <AdButton
      placement="revive"
      className="btn btn-menu"
      label={t('battle.adRevive', { hp: adRevive })}
      // Beside the Gem one, each says what it gives; screen readers hear it in the label.
      note={gemRevive !== null && <span aria-hidden="true">{t('battle.reviveHp', { hp: adRevive })}</span>}
      away={paused}
      onEarned={() => dispatch({ type: 'revive', id: AD_REVIVE })}
    >
      {t('battle.revive')}
    </AdButton>
  );

  // Auto-hide the error toast; any newer action restarts the timer.
  useEffect(() => {
    if (view.error === null) return;
    const timer = setTimeout(clearError, ERROR_TOAST_MS);
    return () => clearTimeout(timer);
  }, [view, clearError]);

  return (
    <div className={`screen run-screen${run.phase === 'battle' ? ' in-battle' : run.phase === 'map' ? ' on-map' : ''}`} hidden={hidden}>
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
          {/* In a fight, the turn sits under the stage line, and the Brushes and Mastery beside your gold (DESIGN.md §7, Top bar). */}
          {run.battle && run.phase === 'battle' && <span className="stage-turn">{t('battle.turn', { turn: run.battle.turn })}</span>}
        </span>
        <span className="topbar-right">
          {/* A finished run lists its Brushes and Mastery on the run end screen instead. */}
          {outsideBattle && run.phase !== 'victory' && run.phase !== 'defeat' && (run.brushes.length > 0 || mastery) && (
            <span className="run-kit">
              <BrushRow brushes={run.brushes} />
              {mastery && <MasteryProgress rules={mastery} drops={run.paintMastery} />}
            </span>
          )}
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
          isBossFight={currentStage(run)?.kind === 'boss'}
          gold={run.gold}
          interest={config.economy.interest}
          paused={paused || adOpen}
          held={adOpen}
          reviveOffer={
            gemRevive === null ? (
              adOffer
            ) : (
              <div className="revive-offers">
                {adOffer}
                <GemReviveButton hp={gemRevive} gems={gemBalance(meta)} paid={isGemRevivePaid(meta, view.reviveCharge)} onRevive={onGemRevive} />
              </div>
            )
          }
          reward={run.battle.phase === 'victory' ? victoryGold(run, config) : null}
          heroSprite={hero.sprite}
          heroVfx={hero.vfx}
          petSkin={petSkin}
          arena={arenaFor(view.floor)}
          medal={medal && { floor: medal.floor, characterName: characterName(medal.characterId), isNew: medal.isNew }}
          brushes={run.brushes}
          mastery={masteryView(run, config)}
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
          petCleans={view.petCleans}
          // Going on to Endless: this first Reward says what the win opened, since Run End may be far away.
          floorClear={run.endless?.won === 0 ? view.floorClear : null}
          onChoose={(index, repaint) => dispatch({ type: 'chooseReward', index, repaint })}
        />
      )}
      {run.phase === 'map' && run.route && (
        <MapScreen
          // A fresh map for each node: after a Mystery node it stays up, and its first stop must take focus again.
          key={`${run.route.map.act}:${run.route.node ?? ''}`}
          run={run}
          config={config}
          characterId={view.characterId}
          visited={visited}
          paused={paused || hidden}
          onChoose={(nodeId) => dispatch({ type: 'chooseNode', nodeId })}
        />
      )}
      {run.phase === 'rest' && (
        <RestScreen
          key={run.route?.node ?? ''}
          run={run}
          config={config}
          onHeal={() => dispatch({ type: 'restHeal' })}
          onPolish={(face) => dispatch({ type: 'restPolish', face })}
        />
      )}
      {run.phase === 'event' && run.route?.event && (
        <EventScreen
          key={`${run.route.map.act}:${run.route.node ?? ''}`}
          run={run}
          config={config}
          paused={paused || hidden}
          error={view.error}
          onChoose={(index, pick) => dispatch({ type: 'chooseEvent', index, ...pick })}
          onLeave={() => dispatch({ type: 'leaveEvent' })}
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
          skins={cardSkins}
          mastery={levels}
          floor={view.floor}
          fights={runLength(config)}
          // After Endless, the Reward screen has already shown it.
          floorClear={run.endless ? null : view.floorClear}
          essence={view.essence}
          endlessEssence={view.endlessEssence}
          newBest={isNewEndlessBest(view)}
          best={meta.bestEndless[view.characterId] ?? null}
          essenceTotal={essenceTotal}
          chromaTotal={chromaTotal}
          lifetimeChroma={meta.lifetimeChroma}
          daily={view.daily ? { modifier: view.daily.modifier, wins: meta.daily.daysWon } : null}
          canReplay={canRestart(view, today)}
          onNewRun={onNewRun}
          onReplaySeed={onReplaySeed}
          onMainMenu={onMainMenu}
        />
      )}
    </div>
  );
}
