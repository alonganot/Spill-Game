import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { playSfx } from '../audio/audioEngine';
import { MUSIC_CREDITS, creditLines } from '../audio/credits';
import { ConfirmDialog } from './ConfirmDialog';
import { DevTools } from './DevTools';
import { SeedLine } from './SeedLine';
import { parseSeed } from './seed';
import { updateSettings, useSettings, type Settings } from './settings';
import { useFullScreen } from './useFullScreen';

/** The run Settings can act on: one that's in progress (not ended). */
export interface ActiveRun {
  seed: number;
  seeded: boolean;
}

interface SettingsScreenProps {
  /** Opened from inside a run (the ☰ button), rather than from the main menu. */
  inRun: boolean;
  /** The run in progress, if there is one. */
  run: ActiveRun | null;
  onBack: () => void;
  onMainMenu: () => void;
  /** Starts the current run over from fight 1, on the same seed. */
  onRestart: () => void;
  onAbandon: () => void;
  onStartSeeded: (seed: number) => void;
  /** Replays the tutorial's practice fight; a run in progress is left as it is. */
  onTutorial: () => void;
}

type Pending = { kind: 'restart' } | { kind: 'abandon' } | { kind: 'seeded'; seed: number };

/** Settings, shown over the menu or the paused run. Back (or Escape) returns to it. */
export function SettingsScreen({
  inRun,
  run,
  onBack,
  onMainMenu,
  onRestart,
  onAbandon,
  onStartSeeded,
  onTutorial,
}: SettingsScreenProps) {
  const titleId = useId();
  const seedInputId = useId();
  const panelRef = useRef<HTMLElement>(null);
  const [seedText, setSeedText] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const typedSeed = parseSeed(seedText);
  const display = useFullScreen();
  const settings = useSettings();
  const { autoCast } = settings;

  // Move focus into the panel so keyboard users start here.
  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  function startSeeded() {
    if (typedSeed === null) return;
    // Only ask when it would end a run in progress.
    if (run) setPending({ kind: 'seeded', seed: typedSeed });
    else onStartSeeded(typedSeed);
  }

  function confirmPending() {
    if (!pending) return;
    setPending(null);
    if (pending.kind === 'restart') onRestart();
    else if (pending.kind === 'abandon') onAbandon();
    else onStartSeeded(pending.seed);
  }

  return (
    <div className="overlay settings-overlay">
      <section className="settings" ref={panelRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="settings-head">
          <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}>
            ←
          </button>
          <h2 id={titleId}>{inRun ? 'Paused' : 'Settings'}</h2>
        </header>

        <div className="settings-grid">
          {inRun && (
            <div className="settings-group">
              <button type="button" className="btn btn-primary" onClick={onBack}>
                Resume run
              </button>
              <button type="button" className="btn btn-menu" onClick={onMainMenu}>
                Main menu
              </button>
            </div>
          )}

          {run && (
            <div className="settings-group">
              <h3 className="subhead">Current run</h3>
              <SeedLine seed={run.seed} seeded={run.seeded} />
              <div className="settings-row">
                <button type="button" className="btn btn-menu" onClick={() => setPending({ kind: 'restart' })}>
                  Restart run
                </button>
                <button type="button" className="btn btn-menu btn-menu-danger" onClick={() => setPending({ kind: 'abandon' })}>
                  Abandon run
                </button>
              </div>
            </div>
          )}

          <div className="settings-group">
            <h3 className="subhead">How to play</h3>
            <button type="button" className="btn btn-menu" onClick={onTutorial}>
              Replay tutorial
            </button>
            <p className="muted settings-hint">A short practice fight. It never touches your run or your Essence.</p>
          </div>

          <div className="settings-group">
            <h3 className="subhead">Spells</h3>
            <div className="settings-row" role="group" aria-label="Casting">
              {([false, true] as const).map((auto) => (
                <button
                  key={String(auto)}
                  type="button"
                  className={`btn ${autoCast === auto ? 'btn-primary' : 'btn-menu'}`}
                  aria-pressed={autoCast === auto}
                  onClick={() => updateSettings({ autoCast: auto })}
                >
                  {auto ? 'Auto-cast' : 'Cast button'}
                </button>
              ))}
            </div>
            <p className="muted settings-hint">Auto-cast casts a spell on your target as soon as its slots are full.</p>
          </div>

          <div className="settings-group">
            <h3 className="subhead">Sound</h3>
            <div className="settings-row" role="group" aria-label="Sound">
              {([false, true] as const).map((muted) => (
                <button
                  key={String(muted)}
                  type="button"
                  className={`btn ${settings.muted === muted ? 'btn-primary' : 'btn-menu'}`}
                  aria-pressed={settings.muted === muted}
                  onClick={() => updateSettings({ muted })}
                >
                  {muted ? 'Sound off' : 'Sound on'}
                </button>
              ))}
            </div>
            <VolumeSlider label="Master" field="masterVolume" value={settings.masterVolume} disabled={settings.muted} />
            <VolumeSlider label="Music" field="musicVolume" value={settings.musicVolume} disabled={settings.muted} />
            <VolumeSlider label="Effects" field="sfxVolume" value={settings.sfxVolume} disabled={settings.muted} />
            <p className="muted settings-hint">
              Sound effects are made for Spill.
              {creditLines(MUSIC_CREDITS).map((line) => ` ${line}`)}
            </p>
          </div>

          {display && (
            <div className="settings-group">
              <h3 className="subhead">Display</h3>
              <div className="settings-row" role="group" aria-label="Display mode">
                {([false, true] as const).map((full) => (
                  <button
                    key={String(full)}
                    type="button"
                    className={`btn ${display.fullscreen === full ? 'btn-primary' : 'btn-menu'}`}
                    aria-pressed={display.fullscreen === full}
                    onClick={() => display.setFullScreen(full)}
                  >
                    {full ? 'Fullscreen' : 'Windowed'}
                  </button>
                ))}
              </div>
              <p className="muted settings-hint">F11 also switches.</p>
            </div>
          )}

          <form
            className="settings-group"
            onSubmit={(e) => {
              e.preventDefault();
              startSeeded();
            }}
          >
            <label className="subhead" htmlFor={seedInputId}>
              Start a seeded run
            </label>
            <p className="muted settings-hint">
              The same seed gives the same fights, dice, rewards, and shop, so you can replay or share a run. Seeded runs are
              played on Floor 1 with Red, Blue, and Green paint (as your selected character), and earn no Essence or Floor
              progress.
            </p>
            <div className="seed-entry">
              <input
                id={seedInputId}
                className="seed-input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={9}
                placeholder="e.g. 12345"
                value={seedText}
                onChange={(e) => setSeedText(e.target.value)}
                aria-invalid={seedText.trim() !== '' && typedSeed === null}
              />
              <button type="submit" className="btn btn-primary seed-start" disabled={typedSeed === null}>
                Start
              </button>
            </div>
            {seedText.trim() !== '' && typedSeed === null && (
              <p className="seed-error" role="alert">
                Use digits only, up to 9.
              </p>
            )}
          </form>
        </div>

        {import.meta.env.DEV && <DevTools />}
      </section>

      {pending && (
        <ConfirmDialog
          title={pending.kind === 'restart' ? 'Restart this run?' : 'Abandon this run?'}
          body={
            pending.kind === 'restart'
              ? `You go back to fight 1 on seed ${run?.seed ?? ''}, with your starting dice, HP, and gold.`
              : pending.kind === 'abandon'
                ? "The run ends and can't be continued."
                : `The run in progress ends, and a new run starts on seed ${pending.seed}.`
          }
          confirmLabel={pending.kind === 'restart' ? 'Restart' : pending.kind === 'abandon' ? 'Abandon' : 'Start'}
          danger
          onConfirm={confirmPending}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}

type VolumeField = 'masterVolume' | 'musicVolume' | 'sfxVolume';

/** One volume slider, 0–100%. Letting go plays a short sound at the new level (not for music). */
function VolumeSlider({ label, field, value, disabled }: { label: string; field: VolumeField; value: Settings[VolumeField]; disabled: boolean }) {
  const id = useId();
  const percent = Math.round(value * 100);
  const preview = () => {
    if (field !== 'musicVolume') playSfx('click');
  };
  return (
    <div className="settings-slider">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="slider"
        type="range"
        min={0}
        max={100}
        step={5}
        value={percent}
        disabled={disabled}
        aria-valuetext={`${percent}%`}
        style={{ '--fill': `${percent}%` } as CSSProperties}
        onChange={(e) => updateSettings({ [field]: Number(e.target.value) / 100 })}
        onPointerUp={preview}
        onKeyUp={preview}
      />
      <span className="settings-slider-value" aria-hidden="true">
        {percent}%
      </span>
    </div>
  );
}
