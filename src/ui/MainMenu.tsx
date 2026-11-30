import { useState } from 'react';
import { desktopBridge } from '../desktop/bridge';
import { FLOOR_ORDER } from '../data/floors';
import { enemySprite, TITLE_SPRITE, type HeroFrame, type SpriteSheet } from '../data/sprites';
import { ConfirmDialog } from './ConfirmDialog';
import { PixelSprite } from './PixelSprite';
import { formatEssence } from './format';
import { UpdateNotice } from './UpdateNotice';
import { APP_VERSION } from './version';
import { useDesktop } from './useMediaQuery';

interface MainMenuProps {
  /** A run is in progress and hasn't ended, so it can be continued. */
  canContinue: boolean;
  /** The Essence balance, kept between runs. */
  essence: number;
  /** The highest Floor cleared (0: none). */
  floorsCleared: number;
  /** The selected character's hero, on the title scene. */
  heroSprite: SpriteSheet<HeroFrame>;
  onNewRun: () => void;
  onContinue: () => void;
  /** Opens the Vault: characters and dice to unlock with Essence. */
  onVault: () => void;
  onSettings: () => void;
}

const SLIME = enemySprite('puddleSlime');

/** The title scene: the pixel logo, the hero facing a slime, and the main buttons. */
export function MainMenu({ canContinue, essence, floorsCleared, heroSprite, onNewRun, onContinue, onVault, onSettings }: MainMenuProps) {
  const [confirmingNewRun, setConfirmingNewRun] = useState(false);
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
      <p className="title-tagline muted">Roll paint. Mix colors. Spill it on monsters.</p>

      <div className="title-scene" aria-hidden="true">
        <div className="bob bob-slow">
          <PixelSprite sprite={heroSprite} frame="idle" size={64 * scale} label="" />
        </div>
        {SLIME && (
          <div className="bob">
            <PixelSprite sprite={SLIME} frame="idle" size={88 * scale} label="" />
          </div>
        )}
      </div>

      <UpdateNotice />

      <nav className="menu-buttons" aria-label="Main menu">
        {canContinue && (
          <button type="button" className="btn btn-primary" onClick={onContinue}>
            Continue
          </button>
        )}
        <button
          type="button"
          className={`btn ${canContinue ? 'btn-menu' : 'btn-primary'}`}
          onClick={() => (canContinue ? setConfirmingNewRun(true) : onNewRun())}
        >
          New run
        </button>
        <button type="button" className="btn btn-menu" onClick={onVault}>
          Vault <span className="menu-btn-note">{formatEssence(essence)}</span>
        </button>
        <button type="button" className="btn btn-menu" onClick={onSettings}>
          Settings
        </button>
        {quit && (
          <button type="button" className="btn btn-menu" onClick={quit}>
            Quit
          </button>
        )}
      </nav>

      <p className="menu-essence muted">
        Essence <strong>{formatEssence(essence)}</strong>
        <span className="menu-floors">
          {' · '}Floors cleared <strong>{floorsCleared}/{FLOOR_ORDER.length}</strong>
        </span>
      </p>

      <p className="app-version muted">v{APP_VERSION}</p>

      {confirmingNewRun && (
        <ConfirmDialog
          title="Abandon this run?"
          body="Starting a new run ends the one in progress once you pick a character. It can't be continued afterwards."
          confirmLabel="New run"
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
