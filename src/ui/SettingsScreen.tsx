import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { playSfx } from '../audio/audioEngine';
import { MUSIC_CREDITS, creditLines } from '../audio/credits';
import { LOCALES, isLocale, t } from '../i18n';
import { ConfirmDialog } from './ConfirmDialog';
import { applyLocale, systemLocale, useLocaleFailure } from './useLocale';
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
          <button type="button" className="icon-btn" aria-label={t('ui.back')} onClick={onBack}>
            ←
          </button>
          <h2 id={titleId}>{inRun ? t('settings.paused') : t('settings.title')}</h2>
          <LanguagePick />
        </header>
        <LanguageFailure />

        <div className="settings-grid">
          {inRun && (
            <div className="settings-group">
              <button type="button" className="btn btn-primary" onClick={onBack}>
                {t('settings.resume')}
              </button>
              <button type="button" className="btn btn-menu" onClick={onMainMenu}>
                {t('settings.mainMenu')}
              </button>
            </div>
          )}

          {run && (
            <div className="settings-group">
              <h3 className="subhead">{t('settings.currentRun')}</h3>
              <SeedLine seed={run.seed} seeded={run.seeded} />
              <div className="settings-row">
                <button type="button" className="btn btn-menu" onClick={() => setPending({ kind: 'restart' })}>
                  {t('settings.restartRun')}
                </button>
                <button type="button" className="btn btn-menu btn-menu-danger" onClick={() => setPending({ kind: 'abandon' })}>
                  {t('settings.abandonRun')}
                </button>
              </div>
            </div>
          )}

          <div className="settings-group">
            <h3 className="subhead">{t('settings.howToPlay')}</h3>
            <button type="button" className="btn btn-menu" onClick={onTutorial}>
              {t('settings.replayTutorial')}
            </button>
            <p className="muted settings-hint">{t('settings.tutorialHint')}</p>
          </div>

          <div className="settings-group">
            <h3 className="subhead">{t('settings.spells')}</h3>
            <div className="settings-row" role="group" aria-label={t('settings.casting')}>
              {([false, true] as const).map((auto) => (
                <button
                  key={String(auto)}
                  type="button"
                  className={`btn ${autoCast === auto ? 'btn-primary' : 'btn-menu'}`}
                  aria-pressed={autoCast === auto}
                  onClick={() => updateSettings({ autoCast: auto })}
                >
                  {auto ? t('settings.autoCast') : t('settings.castButton')}
                </button>
              ))}
            </div>
            <p className="muted settings-hint">{t('settings.autoCastHint')}</p>
          </div>

          <div className="settings-group">
            <h3 className="subhead">{t('settings.sound')}</h3>
            <div className="settings-row" role="group" aria-label={t('settings.sound')}>
              {([false, true] as const).map((muted) => (
                <button
                  key={String(muted)}
                  type="button"
                  className={`btn ${settings.muted === muted ? 'btn-primary' : 'btn-menu'}`}
                  aria-pressed={settings.muted === muted}
                  onClick={() => updateSettings({ muted })}
                >
                  {muted ? t('settings.soundOff') : t('settings.soundOn')}
                </button>
              ))}
            </div>
            <VolumeSlider label={t('settings.master')} field="masterVolume" value={settings.masterVolume} disabled={settings.muted} />
            <VolumeSlider label={t('settings.music')} field="musicVolume" value={settings.musicVolume} disabled={settings.muted} />
            <VolumeSlider label={t('settings.effects')} field="sfxVolume" value={settings.sfxVolume} disabled={settings.muted} />
            <p className="muted settings-hint">
              {t('settings.sfxCredit')}
              {creditLines(MUSIC_CREDITS).map((line) => ` ${line}`)}
            </p>
          </div>

          {display && (
            <div className="settings-group">
              <h3 className="subhead">{t('settings.display')}</h3>
              <div className="settings-row" role="group" aria-label={t('settings.displayMode')}>
                {([false, true] as const).map((full) => (
                  <button
                    key={String(full)}
                    type="button"
                    className={`btn ${display.fullscreen === full ? 'btn-primary' : 'btn-menu'}`}
                    aria-pressed={display.fullscreen === full}
                    onClick={() => display.setFullScreen(full)}
                  >
                    {full ? t('settings.fullscreen') : t('settings.windowed')}
                  </button>
                ))}
              </div>
              <p className="muted settings-hint">{t('settings.f11')}</p>
            </div>
          )}

          {/* A seeded run is started from the menus, not in the middle of a run. */}
          {!inRun && (
            <form
              className="settings-group"
              onSubmit={(e) => {
                e.preventDefault();
                startSeeded();
              }}
            >
              <label className="subhead" htmlFor={seedInputId}>
                {t('settings.seededRun')}
              </label>
              <p className="muted settings-hint">{t('settings.seedHint')}</p>
              <div className="seed-entry">
                <input
                  id={seedInputId}
                  className="seed-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={9}
                  placeholder={t('settings.seedPlaceholder')}
                  value={seedText}
                  onChange={(e) => setSeedText(e.target.value)}
                  aria-invalid={seedText.trim() !== '' && typedSeed === null}
                />
                <button type="submit" className="btn btn-primary seed-start" disabled={typedSeed === null}>
                  {t('settings.start')}
                </button>
              </div>
              {seedText.trim() !== '' && typedSeed === null && (
                <p className="seed-error" role="alert">
                  {t('settings.seedError')}
                </p>
              )}
            </form>
          )}
        </div>

        {import.meta.env.DEV && <DevTools />}
      </section>

      {pending && (
        <ConfirmDialog
          title={pending.kind === 'restart' ? t('settings.restartTitle') : t('settings.abandonTitle')}
          body={
            pending.kind === 'restart'
              ? t('settings.restartBody', { seed: run?.seed ?? '' })
              : pending.kind === 'abandon'
                ? t('settings.abandonBody')
                : t('settings.seededBody', { seed: pending.seed })
          }
          confirmLabel={
            pending.kind === 'restart' ? t('settings.restart') : pending.kind === 'abandon' ? t('settings.abandon') : t('settings.start')
          }
          danger
          onConfirm={confirmPending}
          onCancel={() => setPending(null)}
        />
      )}
    </div>
  );
}

/**
 * The language dropdown in the Settings header: "System" (the computer's language, when the game
 * has it) or one language, each named in its own script. It applies at once, mid-run included.
 */
function LanguagePick() {
  const { language } = useSettings();
  const system = LOCALES.find((l) => l.id === systemLocale())?.name ?? '';
  return (
    <label className="language-pick" title={t('settings.languageHint')}>
      <span aria-hidden="true">🌐</span>
      <select
        className="language-select"
        aria-label={t('settings.language')}
        value={language ?? 'system'}
        onChange={(e) => updateSettings({ language: isLocale(e.target.value) ? e.target.value : null })}
      >
        <option value="system">{t('settings.system', { language: system })}</option>
        {LOCALES.map(({ id, name }) => (
          <option key={id} value={id} lang={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Shown only when a language's text failed to load: the game stays in the language it was in. */
function LanguageFailure() {
  const { language } = useSettings();
  const failed = useLocaleFailure();
  if (failed === null) return null;
  return (
    <p className="seed-error language-failure" role="alert">
      {t('settings.languageFailed', { language: LOCALES.find((l) => l.id === failed)?.name ?? failed })}{' '}
      <button type="button" className="link-btn" onClick={() => applyLocale(language)}>
        {t('update.retry')}
      </button>
    </p>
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
