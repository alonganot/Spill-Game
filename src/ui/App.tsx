import { HERO_SPRITES } from '../data/sprites';
import { CharacterSelect } from './CharacterSelect';
import { MainMenu } from './MainMenu';
import { progressionSummary, selectCharacter, selectFloor, unlockCharacter, unlockDie, unlockedColors } from './metaSave';
import { RunScreen } from './RunScreen';
import { useScreenFlow } from './screenFlow';
import { SettingsScreen } from './SettingsScreen';
import { changeMeta, useMeta } from './useMeta';
import { seededSetup, type RunSetup } from './runSave';
import { useRun, viewSetup } from './useRun';
import { VaultScreen } from './VaultScreen';
import './battle.css';
import './run.css';
import './menu.css';

/**
 * Owns the run, the meta progress, and the screen stack. The run lives here,
 * not in RunScreen, so it outlives trips to the menu; RunScreen stays mounted
 * (just hidden) while another screen shows, so a battle keeps its playback and log.
 */
export function App() {
  const flow = useScreenFlow();
  const meta = useMeta();
  const { view, dispatch, start, abandon, clearError } = useRun();
  const runOver = view !== null && (view.run.phase === 'victory' || view.run.phase === 'defeat');
  // The run shows when it's on top, or under an overlay such as Settings.
  const runVisible = flow.top === 'run' || (flow.top === 'settings' && flow.below === 'run');
  const menuVisible = flow.top === 'menu' || (flow.top === 'settings' && flow.below === 'menu');

  /** Starts a run with `setup` (random seed unless given) and shows it. */
  const newRun = (setup: RunSetup, seed?: number, seeded?: boolean) => {
    start(setup, seed, seeded);
    flow.reset(['menu', 'run']);
  };
  // A new run: the selected character and Floor, with the paints and vault dice unlocked so far.
  const nextSetup: RunSetup = {
    characterId: meta.selected,
    floor: meta.selectedFloor,
    unlockedColors: unlockedColors(meta),
    unlockedDice: meta.unlockedDice,
  };

  return (
    <>
      {menuVisible && (
        <MainMenu
          canContinue={view !== null && !runOver}
          essence={meta.essence}
          progress={progressionSummary(meta)}
          heroSprite={HERO_SPRITES[meta.selected]}
          onNewRun={() => flow.push('characters')}
          onContinue={() => flow.push('run')}
          onVault={() => flow.push('vault')}
          onSettings={() => flow.push('settings')}
        />
      )}
      {view !== null && (
        <RunScreen
          key={view.runId}
          view={view}
          essenceTotal={meta.essence}
          dispatch={dispatch}
          clearError={clearError}
          onNewRun={() => flow.push('characters')}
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
          onStart={() => newRun(nextSetup)}
          onOpenVault={() => flow.push('vault')}
          onBack={flow.back}
        />
      )}
      {flow.top === 'vault' && (
        <VaultScreen
          meta={meta}
          onUnlockCharacter={(id) => changeMeta((m) => unlockCharacter(m, id) ?? m)}
          onUnlockDie={(id) => changeMeta((m) => unlockDie(m, id) ?? m)}
          onBack={flow.back}
        />
      )}
      {flow.top === 'settings' && (
        <SettingsScreen
          inRun={flow.below === 'run'}
          run={view !== null && !runOver ? { seed: view.seed, seeded: view.seeded } : null}
          onBack={flow.back}
          onMainMenu={() => flow.reset(['menu'])}
          onRestart={() => view && newRun(viewSetup(view), view.seed, view.seeded)}
          onAbandon={() => {
            abandon();
            flow.reset(['menu']);
          }}
          // A typed seed is played on Floor 1 with the base paints, whatever is unlocked,
          // so a shared seed gives everyone the same fights and shops (RULES.md §4, Floors).
          onStartSeeded={(seed) => newRun(seededSetup(meta.selected), seed)}
        />
      )}
    </>
  );
}
