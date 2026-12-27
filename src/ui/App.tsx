import { useState } from 'react';
import { playSfx } from '../audio/audioEngine';
import { musicFor } from '../audio/musicFor';
import { currentStage, runFoe, trustedDaily } from '../engine';
import { ACHIEVEMENT_ORDER } from '../data/achievements';
import { enemySprite } from '../data/sprites';
import { heroSkin, petSkin } from './useSkins';
import { arenaFor } from '../data/floors';
import { CharacterSelect, type NewRunStep } from './CharacterSelect';
import { t } from '../i18n';
import type { BalancesProps } from './Balances';
import { ConfirmDialog } from './ConfirmDialog';
import { ConvertDialog } from './ConvertDialog';
import { isMobileApp } from '../mobile/platform';
import { buyProduct, redeemCode } from '../mobile/purchases';
import { useAdStatus } from './AdButton';
import { DevAd } from './DevAd';
import { DevShop } from './DevShop';
import { MainMenu } from './MainMenu';
import { NewRunDialog } from './NewRunDialog';
import {
  buyFinish,
  buySkin,
  completeTutorial,
  convertEssence,
  convertGems,
  earnedAchievements,
  equipFinish,
  equipSkin,
  gemBalance,
  grantAdChroma,
  progressionSummary,
  selectCharacter,
  selectFloor,
  selectPet,
  unlockCharacter,
  unlockDie,
  unlockedColors,
  rainbowUnlocked,
  unlockedTertiaries,
  unlockPet,
} from './metaSave';
import { RunScreen } from './RunScreen';
import { useScreenFlow } from './screenFlow';
import { useAudio } from './useAudio';
import { useLocaleSync } from './useLocale';
import { SettingsScreen } from './SettingsScreen';
import { TutorialScreen } from './TutorialScreen';
import { changeMeta, useMeta } from './useMeta';
import { canRestart, dailySetup, seededSetup, type RunSetup } from './runSave';
import { journalWithRun, useRun, viewSetup } from './useRun';
import { useToday } from './useToday';
import { StoreScreen } from './StoreScreen';
import { useShop } from './StoreOffers';
import { VaultScreen } from './VaultScreen';
import { JournalScreen } from './JournalScreen';
import { AchievementToast } from './AchievementToast';
import './battle.css';
import './run.css';
import './menu.css';
import './achievements.css';
import './journal.css';
import './book.css';

/** What a player was starting when the tutorial was offered: New run, or a run on a typed seed. */
type NewRunIntent = { kind: 'newRun' } | { kind: 'seeded'; seed: number };

/**
 * Owns the run, the meta progress, and the screen stack. The run lives here,
 * not in RunScreen, so it outlives trips to the menu; RunScreen stays mounted
 * (just hidden) while another screen shows, so a battle keeps its playback and log.
 */
export function App() {
  // Subscribed here, so a language change re-renders every screen.
  useLocaleSync();
  const flow = useScreenFlow();
  const meta = useMeta();
  const today = useToday();
  const { view, dispatch, reviveWithGems, start, abandon, clearError } = useRun();
  const runOver = view !== null && (view.run.phase === 'victory' || view.run.phase === 'defeat');
  // The run shows when it's on top, or under an overlay such as Settings.
  const runVisible = flow.top === 'run' || (flow.top === 'settings' && flow.below === 'run');
  const menuVisible = flow.top === 'menu' || (flow.top === 'settings' && flow.below === 'menu');
  // The main menu's enemy: the run's current fight, else the one the last run ended on, else a slime.
  const menuFoe = (view !== null && !runOver ? runFoe(view.run) : meta.lastFoe) ?? 'puddleSlime';
  useAudio(
    musicFor({
      screen: flow.top,
      below: flow.below,
      phase: view?.run.phase,
      stageKind: view ? currentStage(view.run)?.kind : undefined,
    }),
  );
  /** Starts a run with `setup` (random seed unless given) and shows it. */
  const newRun = (setup: RunSetup, seed?: number, seeded?: boolean) => {
    start(setup, seed, seeded);
    flow.reset(['menu', 'run']);
  };

  // A new player is offered the tutorial wherever they start a new run (the main menu, Run End's
  // New run, a typed seed in Settings); afterwards, they carry on to what they were starting.
  const [offer, setOffer] = useState<NewRunIntent | null>(null);
  // New run asks Campaign or Daily Challenge, over the screen it was pressed on.
  const [choosingRun, setChoosingRun] = useState(false);
  const [newRunStep, setNewRunStep] = useState<NewRunStep>('character');
  // What the tutorial was offered for, while it plays from the offer; null for a replay from Settings.
  const [afterTutorial, setAfterTutorial] = useState<NewRunIntent | null>(null);
  const finishTutorial = () => changeMeta(completeTutorial);
  // The pet picked on the New run screen (or none); seeded runs use it too, like the character.
  const selectedPet = meta.selectedPet;
  /** Goes on to what the player was starting: the New run dialog (over the menu, after the tutorial), or their seeded run. */
  const goNewRun = (intent: NewRunIntent, afterTutorialPlayed = false) => {
    if (intent.kind === 'seeded') {
      newRun(seededSetup(meta.selected, selectedPet), intent.seed);
      return;
    }
    if (afterTutorialPlayed) flow.reset(['menu']);
    setChoosingRun(true);
  };
  /** Starts a new run, offering the tutorial first to a player who hasn't played or skipped it. */
  const requestNewRun = (intent: NewRunIntent) => (meta.tutorialCompleted ? goNewRun(intent) : setOffer(intent));
  /** Leaves the tutorial: on to what it was offered for (or the menu), or back where a replay was opened. */
  const leaveTutorial = (carryOn: boolean) => {
    finishTutorial();
    const intent = afterTutorial;
    setAfterTutorial(null);
    if (!intent) flow.back();
    else if (carryOn) goNewRun(intent, true);
    else flow.reset(['menu']);
  };
  // A new run: the selected character, Floor, and pet, with the paints and vault dice unlocked so far.
  const nextSetup: RunSetup = {
    characterId: meta.selected,
    floor: meta.selectedFloor,
    unlockedColors: unlockedColors(meta),
    unlockedDice: meta.unlockedDice,
    pet: selectedPet,
    unlockedTertiaries: unlockedTertiaries(meta),
    rainbowUnlocked: rainbowUnlocked(meta),
  };

  // The run in progress's Arena: the menu, Vault, and Journal take Arena 2's warm look during one.
  const runArena = view !== null && !runOver ? arenaFor(view.floor) : 1;

  // Opened from New run, the Vault (and the Store over it) follows the picked Floor, like the screen under it.
  const vaultArena = flow.stack.includes('characters') ? arenaFor(meta.selectedFloor) : runArena;
  // The mobile app has more ways to get Chroma than converting, so they have a page of their own (the stand-in ads and shop show it too).
  const adStatus = useAdStatus('chroma');
  const shop = useShop();
  const hasStore = isMobileApp() || adStatus !== 'off' || shop.status !== 'off';
  const convert = (essence: number) => {
    if (convertEssence(meta, essence)) playSfx('buy');
    changeMeta((m) => convertEssence(m, essence) ?? m);
  };
  // The + beside the balances, on the main menu and in the Vault: the Store, or on PC, where converting is the only way, Convert itself.
  const [converting, setConverting] = useState(false);
  const balances: BalancesProps = {
    meta,
    gems: shop.status !== 'off' ? gemBalance(meta) : undefined,
    more: hasStore
      ? { label: t('store.title'), onPress: () => flow.push('store') }
      : { label: t('vault.getChroma'), onPress: () => setConverting(true) },
  };

  return (
    <>
      {menuVisible && (
        <MainMenu
          canContinue={view !== null && !runOver}
          arena={runArena}
          balances={balances}
          progress={progressionSummary(meta)}
          daily={meta.daily.daysWon > 0 ? { wins: meta.daily.daysWon, clearedToday: meta.daily.lastWon === today } : null}
          heroSprite={heroSkin(meta, meta.selected).sprite}
          heroVfx={heroSkin(meta, meta.selected).vfx}
          pet={meta.selectedPet ? petSkin(meta, meta.selectedPet) : null}
          foeSprite={enemySprite(menuFoe) ?? enemySprite('puddleSlime')}
          onNewRun={() => requestNewRun({ kind: 'newRun' })}
          onContinue={() => flow.push('run')}
          onVault={() => flow.push('vault')}
          achievements={{ done: earnedAchievements(meta).length, total: ACHIEVEMENT_ORDER.length }}
          onJournal={() => flow.push('journal')}
          onSettings={() => flow.push('settings')}
        />
      )}
      {view !== null && (
        <RunScreen
          key={view.runId}
          view={view}
          today={today}
          essenceTotal={meta.essence}
          chromaTotal={meta.chroma}
          dispatch={dispatch}
          onGemRevive={reviveWithGems}
          clearError={clearError}
          onNewRun={() => requestNewRun({ kind: 'newRun' })}
          // Replaying a seed keeps the run's own character, Floor, paints, and Seeded/Random mark.
          onReplaySeed={() => newRun(viewSetup(view), view.seed, view.seeded)}
          onMainMenu={() => flow.reset(['menu'])}
          onMenu={() => flow.push('settings')}
          hidden={!runVisible}
          paused={flow.top !== 'run'}
        />
      )}
      {flow.top === 'characters' && (
        <CharacterSelect
          meta={meta}
          onSelect={(id) => changeMeta((m) => selectCharacter(m, id))}
          onSelectFloor={(floor) => changeMeta((m) => selectFloor(m, floor))}
          onSelectPet={(id) => changeMeta((m) => selectPet(m, id))}
          step={newRunStep}
          onStep={setNewRunStep}
          onStart={() => newRun(nextSetup)}
          onOpenVault={() => flow.push('vault')}
          onBack={flow.back}
        />
      )}
      {/* Under the Store it keeps its tab and picks; the Store can also be opened from the main menu, with no Vault. */}
      {(flow.top === 'vault' || (flow.top === 'store' && flow.below === 'vault')) && (
        <VaultScreen
          meta={meta}
          balances={balances}
          arena={vaultArena}
          onUnlockCharacter={(id) => {
            if (unlockCharacter(meta, id)) playSfx('unlock');
            changeMeta((m) => unlockCharacter(m, id) ?? m);
          }}
          onUnlockDie={(id) => {
            if (unlockDie(meta, id)) playSfx('unlock');
            changeMeta((m) => unlockDie(m, id) ?? m);
          }}
          onUnlockPet={(id) => {
            if (unlockPet(meta, id)) playSfx('unlock');
            changeMeta((m) => unlockPet(m, id) ?? m);
          }}
          onBuySkin={(id) => {
            if (buySkin(meta, id)) playSfx('unlock');
            changeMeta((m) => buySkin(m, id) ?? m);
          }}
          onEquipSkin={(owner, id) => changeMeta((m) => equipSkin(m, owner, id))}
          onBuyFinish={(die, id) => {
            if (buyFinish(meta, die, id)) playSfx('unlock');
            changeMeta((m) => buyFinish(m, die, id) ?? m);
          }}
          onEquipFinish={(die, id) => changeMeta((m) => equipFinish(m, die, id))}
          onBack={flow.back}
          hidden={flow.top !== 'vault'}
        />
      )}
      {flow.top === 'store' && (
        <StoreScreen
          meta={meta}
          today={today}
          arena={vaultArena}
          onConvert={convert}
          onConvertGems={(gems, to) => {
            if (convertGems(meta, gems, to)) playSfx('buy');
            changeMeta((m) => convertGems(m, gems, to) ?? m);
          }}
          onAdEarned={() => changeMeta((m) => grantAdChroma(m, today))}
          onAdClosed={(earned) => {
            if (earned) playSfx('buy');
          }}
          onBuy={(product) =>
            void buyProduct(product).then((paid) => {
              if (paid) playSfx('buy');
            })
          }
          onRedeem={() =>
            void redeemCode().then((paid) => {
              if (paid) playSfx('buy');
            })
          }
          onBack={flow.back}
        />
      )}
      {flow.top === 'journal' && <JournalScreen meta={meta} journal={journalWithRun(meta, view)} arena={runArena} onBack={flow.back} />}
      {flow.top === 'settings' && (
        <SettingsScreen
          inRun={flow.below === 'run'}
          run={
            view !== null && !runOver
              ? {
                  seed: view.seed,
                  seeded: view.seeded,
                  endless: view.run.endless !== null,
                  daily: view.daily !== undefined,
                  canRestart: canRestart(view, today),
                }
              : null
          }
          onBack={flow.back}
          onMainMenu={() => flow.reset(['menu'])}
          onRestart={() => view && newRun(viewSetup(view), view.seed, view.seeded)}
          onAbandon={() => {
            // Endless has results to show, so it ends at Run End instead.
            if (view?.run.endless) {
              dispatch({ type: 'endRun' });
              flow.reset(['menu', 'run']);
              return;
            }
            abandon();
            flow.reset(['menu']);
          }}
          // A typed seed is played on Floor 1 with the base paints, whatever is unlocked,
          // so a shared seed gives everyone the same fights and shops (RULES.md §4, Floors).
          onStartSeeded={(seed) => requestNewRun({ kind: 'seeded', seed })}
          onTutorial={() => {
            setAfterTutorial(null);
            flow.push('tutorial');
          }}
        />
      )}
      {/* A practice fight of its own: the run (if any) stays hidden and paused underneath, untouched. */}
      {flow.top === 'tutorial' && (
        <TutorialScreen
          firstTime={afterTutorial !== null}
          onComplete={finishTutorial}
          onSkip={() => leaveTutorial(true)}
          onStartRun={() => leaveTutorial(true)}
          onDone={() => leaveTutorial(false)}
        />
      )}
      {converting && (
        <ConvertDialog
          essence={meta.essence}
          chroma={meta.chroma}
          onConvert={(amount) => {
            convert(amount);
            setConverting(false);
          }}
          onCancel={() => setConverting(false)}
        />
      )}
      {choosingRun && (
        <NewRunDialog
          today={today}
          progress={trustedDaily(meta.daily, today)}
          run={view !== null && !runOver ? { endless: view.run.endless !== null, daily: view.daily?.day ?? null } : null}
          onCampaign={() => {
            setChoosingRun(false);
            // Every visit starts at the character step; a trip to the Vault and back keeps the step.
            setNewRunStep('character');
            flow.push('characters');
          }}
          onDaily={(day) => {
            setChoosingRun(false);
            newRun(dailySetup(day), day);
          }}
          onClose={() => setChoosingRun(false)}
        />
      )}
      {offer && (
        <ConfirmDialog
          title={t('tutorialOffer.title')}
          body={t('tutorialOffer.body')}
          confirmLabel={t('tutorialOffer.play')}
          cancelLabel={t('tutorialOffer.skip')}
          // Skip is for good, so it isn't the default, and Escape only closes the question.
          focusConfirm
          onConfirm={() => {
            setAfterTutorial(offer);
            setOffer(null);
            flow.push('tutorial');
          }}
          onCancel={() => {
            setOffer(null);
            finishTutorial();
            goNewRun(offer);
          }}
          onEscape={() => setOffer(null)}
        />
      )}
      <AchievementToast />
      {import.meta.env.DEV && <DevAd />}
      {import.meta.env.DEV && <DevShop />}
    </>
  );
}
