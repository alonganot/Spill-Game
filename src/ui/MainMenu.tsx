import { useState } from 'react';
import { desktopBridge } from '../desktop/bridge';
import { enemySprite, TITLE_SPRITE, type HeroFrame, type SpriteSheet } from '../data/sprites';
import type { ProgressionSummary } from '../engine';
import { ConfirmDialog } from './ConfirmDialog';
import { PixelSprite } from './PixelSprite';
import { Tip } from './Tooltip';
import { formatNumber, t } from '../i18n';
import { formatEssence } from './format';
import { tRich } from './rich';
import { UpdateNotice } from './UpdateNotice';
import { APP_VERSION } from './version';
import { useDesktop } from './useMediaQuery';

interface MainMenuProps {
  /** A run is in progress and hasn't ended, so it can be continued. */
  canContinue: boolean;
  /** The Essence balance, kept between runs. */
  essence: number;
  /** Overall completion: Floors cleared, characters and vault dice unlocked, Floor medals earned. */
  progress: ProgressionSummary;
  /** The selected character's hero, on the title scene. */
  heroSprite: SpriteSheet<HeroFrame>;
  /** Opens New run (a new player is first offered the tutorial, by the app). */
  onNewRun: () => void;
  onContinue: () => void;
  /** Opens the Vault: characters and dice to unlock with Essence. */
  onVault: () => void;
  onSettings: () => void;
}

const SLIME = enemySprite('puddleSlime');

/** The title scene: the pixel logo, the hero facing a slime, and the main buttons. */
export function MainMenu({ canContinue, essence, progress, heroSprite, onNewRun, onContinue, onVault, onSettings }: MainMenuProps) {
  const [confirmingNewRun, setConfirmingNewRun] = useState(false);
  // The balance for the Vault button's spoken name and tooltip: the number without the ✦
  // glyph, which some screen readers read as "four pointed star".
  const essenceLabel = formatNumber(essence);
  // Twice as big on desktop, still in whole pixels (27px logo, 16px hero, 22px slime).
  const scale = useDesktop() ? 2 : 1;
  // Only the Windows app can close itself; a browser tab can't, so there's no Quit there.
  const bridge = desktopBridge();
  const quit = bridge && typeof bridge.quit === 'function' ? () => void bridge.quit() : null;

  return (
    <main className="screen main-menu">
      <h1 className="title-logo">
        <PixelSprite sprite={TITLE_SPRITE} frame="logo" size={270 * scale} label="Spill" />
      </h1>
      <p className="title-tagline muted">{t('menu.tagline')}</p>

      <div className="title-scene" aria-hidden="true">
        <div className="bob bob-slow">
          <PixelSprite sprite={heroSprite} frame="idle" size={88 * scale} label="" />
        </div>
        {SLIME && (
          <div className="bob">
            <PixelSprite sprite={SLIME} frame="idle" size={88 * scale} label="" />
          </div>
        )}
      </div>

      <UpdateNotice />

      <nav className="menu-buttons" aria-label={t('menu.nav')}>
        {canContinue && (
          <button type="button" className="btn btn-primary" onClick={onContinue}>
            {t('menu.continue')}
          </button>
        )}
        <button
          type="button"
          className={`btn ${canContinue ? 'btn-menu' : 'btn-primary'}`}
          onClick={() => (canContinue ? setConfirmingNewRun(true) : onNewRun())}
        >
          {t('menu.newRun')}
        </button>
        <button
          type="button"
          className="btn btn-menu menu-btn-vault"
          aria-label={t('menu.vaultLabel', { essence: essenceLabel })}
          title={t('menu.essenceTitle', { essence: essenceLabel })}
          onClick={onVault}
        >
          {t('menu.vault')} <span className="menu-btn-note">{formatEssence(essence)}</span>
        </button>
        <button type="button" className="btn btn-menu" onClick={onSettings}>
          {t('menu.settings')}
        </button>
        {quit && (
          <button type="button" className="btn btn-menu" onClick={quit}>
            {t('menu.quit')}
          </button>
        )}
      </nav>

      {/* Top right of the screen (menu.css); after the buttons so keyboard focus reaches them first. */}
      <div className="menu-progress">
        <ProgressTrack progress={progress} />
      </div>

      <p className="app-version muted">v{APP_VERSION}</p>

      {confirmingNewRun && (
        <ConfirmDialog
          title={t('menu.abandonTitle')}
          body={t('menu.abandonBody')}
          confirmLabel={t('menu.newRun')}
          danger
          onConfirm={() => {
            setConfirmingNewRun(false);
            onNewRun();
          }}
          onCancel={() => setConfirmingNewRun(false)}
        />
      )}
    </main>
  );
}

/** The breakdown under the Completion bar's tooltip. */
function progressBreakdown({ breakdown }: ProgressionSummary): string {
  const { floors, characters, dice, medals } = breakdown;
  return [
    t('menu.progressFloors', { ...floors }),
    t('menu.progressCharacters', { ...characters }),
    t('menu.progressDice', { ...dice }),
    t('menu.progressMedals', { ...medals }),
  ].join(' · ');
}

/**
 * Overall completion (RULES.md §4, Progression): the percent and item count over
 * a recessed bar with a gold-to-prismatic fill; its tooltip breaks it down.
 */
function ProgressTrack({ progress }: { progress: ProgressionSummary }) {
  const { percentage, completedCount, totalCount } = progress;
  return (
    <Tip text={progressBreakdown(progress)} className="progress-track-tip" focusable>
      <span className="progress-track">
        <span className="progress-label">
          {tRich('menu.completionLine', {
            percent: <strong>{percentage}%</strong>,
            count: (
              <span className="progress-count">
                ({completedCount}/{totalCount})
              </span>
            ),
          })}
        </span>
        <span
          className={`progress-bar${percentage === 100 ? ' complete' : ''}`}
          role="progressbar"
          aria-label={t('menu.completion')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentage}
        >
          <span className="progress-fill" style={{ width: `${percentage}%` }} />
        </span>
      </span>
    </Tip>
  );
}
