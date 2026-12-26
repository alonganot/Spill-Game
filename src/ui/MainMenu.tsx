import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { desktopBridge } from '../desktop/bridge';
import { DAILY_ICON, TITLE_SPRITE, type EnemyFrame, type HeroFrame, type PetFrame, type SpriteSheet } from '../data/sprites';
import type { ArenaId } from '../data/floors';
import type { ProgressionSummary } from '../engine';
import { PixelSprite } from './PixelSprite';
import { SkinFx } from './SkinFx';
import type { SkinVfx } from '../data/cosmetics';
import { Tip } from './Tooltip';
import { formatNumber, t } from '../i18n';
import { ChromaAmount, formatChroma } from './ChromaIcon';
import { formatEssence } from './format';
import { tRich } from './rich';
import { UpdateNotice } from './UpdateNotice';
import { APP_VERSION } from './version';
import { useDesktop, useWindowSize } from './useMediaQuery';

/** The Daily Challenges won, shown beside the Completion bar. */
export interface DailyWins {
  /** Every daily won so far; it never goes down. */
  wins: number;
  clearedToday: boolean;
}

interface MainMenuProps {
  /** A run is in progress and hasn't ended, so it can be continued. */
  canContinue: boolean;
  /** The Arena of the run in progress (1 when there is none): during an Arena 2 run the menu takes its warm look (DESIGN.md §2.6). */
  arena?: ArenaId;
  /** The Essence balance, kept between runs. */
  essence: number;
  /** The Chroma balance, kept between runs. */
  chroma: number;
  /** Overall completion: Floors cleared, characters, vault dice, and pets unlocked, Floor medals and achievements earned. */
  progress: ProgressionSummary;
  /** The Daily Challenges won; null until the first. */
  daily: DailyWins | null;
  /** The selected character's hero, on the title scene. */
  heroSprite: SpriteSheet<HeroFrame>;
  /** Its worn skin's effect (DESIGN.md §8–9); none by default. */
  heroVfx?: SkinVfx;
  /** The selected pet, flying at the hero's back (in its worn skin), with its skin's effect; none when no pet is picked. */
  pet?: { sprite: SpriteSheet<PetFrame>; vfx: SkinVfx } | null;
  /** The enemy it faces: the run's current fight, or the one the last run ended on (`menuFoe`). */
  foeSprite: SpriteSheet<EnemyFrame> | undefined;
  /** Opens the New run dialog (a new player is first offered the tutorial, by the app). */
  onNewRun: () => void;
  onContinue: () => void;
  /** Opens the Vault: characters and dice to unlock with Essence. */
  onVault: () => void;
  /** Achievements unlocked, of all of them. */
  achievements: { done: number; total: number };
  /** Opens the Journal. */
  onJournal: () => void;
  onSettings: () => void;
}

/** Pixels per sprite pixel for the desktop logo (12 sprite pixels tall): a quarter of the window's height, 8 to 20. */
export function titleLogoPixel(height: number): number {
  return Math.max(8, Math.min(20, Math.floor((height * 0.25) / 12)));
}

/** Who made the game: a name, so it's the same in every language. */
const AUTHOR = 'Alon Ganot';

/** The flame's height: 2px per sprite pixel. */
const DAILY_ICON_SIZE = 22;

/** The smallest the desktop logo shrinks to (pixels per sprite pixel) when the menu wouldn't fit otherwise. */
const MIN_LOGO_PIXEL = 4;

/**
 * How many pixel steps the desktop logo gives up so the whole menu fits the window: starts at
 * 0 for each window size, then grows while the menu is taller than the window. It re-checks
 * when a child comes or goes (the update notice) or the buttons change height (a longer
 * translation wrapping). On phones the menu flows normally, so it stays 0. It stops at
 * `maxShrink` (the smallest logo); past that the menu may scroll rather than cut a button off.
 */
function useLogoShrink(
  menuRef: RefObject<HTMLElement | null>,
  active: boolean,
  width: number,
  height: number,
  maxShrink: number,
): number {
  const [shrink, setShrink] = useState(0);
  // A new window size starts over from the full size (layout effects run before the paint).
  useLayoutEffect(() => setShrink(0), [width, height]);
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!active || !menu) return;
    const fit = () => {
      if (menu.scrollHeight > menu.clientHeight + 1) setShrink((s) => Math.min(maxShrink, s + 1));
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const resized = new ResizeObserver(fit);
    for (const child of menu.children) resized.observe(child);
    const changed = new MutationObserver(() => {
      resized.disconnect();
      for (const child of menu.children) resized.observe(child);
      fit();
    });
    changed.observe(menu, { childList: true });
    return () => {
      resized.disconnect();
      changed.disconnect();
    };
  });
  return active ? Math.min(shrink, maxShrink) : 0;
}

/** Pixels per sprite pixel for the desktop fighters, which stand in the side columns. */
export function titleFighterPixel(width: number, height: number, withPet = false): number {
  // Each side column: half of what the 360px button column and the gaps leave.
  const side = (width - 360 - 96) / 2;
  // A fighter (22 sprite pixels) takes at most 70% of its column and 40% of the window's height; with the
  // pet at its back (32 sprite pixels across), the pair takes up to 85% of the column.
  const across = withPet ? (side * 0.85) / (22 + TITLE_PET_REACH) : (side * 0.7) / 22;
  return Math.max(4, Math.min(12, Math.floor(across), Math.floor((height * 0.4) / 22)));
}

/** How far the pet reaches out behind the hero, in the hero's sprite pixels (menu.css .title-pet). */
const TITLE_PET_REACH = 10;

/** The pet's pixel on the title scene: about half the hero's, in whole pixels (as in a fight). */
export function titlePetPixel(heroPixel: number): number {
  return Math.max(2, Math.floor(heroPixel / 2));
}

/**
 * The title scene: the pixel logo, the hero facing an enemy, and the main buttons. On phones
 * the two face off between the tagline and the buttons; on desktop they stand at the sides,
 * so the middle holds only the buttons.
 */
export function MainMenu({
  canContinue,
  arena = 1,
  essence,
  chroma,
  progress,
  daily,
  heroSprite,
  heroVfx = null,
  pet = null,
  foeSprite,
  onNewRun,
  onContinue,
  onVault,
  achievements,
  onJournal,
  onSettings,
}: MainMenuProps) {
  // The balances for the Vault button's spoken name and tooltip: the number without the ✦
  // glyph, which some screen readers read as "four pointed star".
  const balances = { essence: formatNumber(essence), chroma: formatChroma(chroma) };
  // On desktop the logo and the fighters scale with the window, in whole pixels, so the menu
  // always fits without scrolling (on phones: a 270px logo and 88px fighters).
  const desktop = useDesktop();
  const { width, height } = useWindowSize();
  const menuRef = useRef<HTMLElement>(null);
  const fullLogo = titleLogoPixel(height);
  const shrink = useLogoShrink(menuRef, desktop, width, height, Math.max(0, fullLogo - MIN_LOGO_PIXEL));
  const logoSize = desktop ? 27 * (fullLogo - shrink) : 270;
  const fighterPixel = desktop ? titleFighterPixel(width, height, pet !== null) : 4;
  const fighterSize = 22 * fighterPixel;
  const petSize = 22 * titlePetPixel(fighterPixel);
  // Only the Windows app can close itself; a browser tab can't, so there's no Quit there.
  const bridge = desktopBridge();
  const quit = bridge && typeof bridge.quit === 'function' ? () => void bridge.quit() : null;

  return (
    <main ref={menuRef} className={`screen main-menu${arena === 2 ? ' arena-2' : ''}`}>
      <h1 className="title-logo">
        <PixelSprite sprite={TITLE_SPRITE} frame="logo" size={logoSize} label="Spill" />
      </h1>
      <p className="title-tagline muted">{t('menu.tagline')}</p>

      <div className="title-scene" aria-hidden="true">
        <div className="title-fighter title-hero">
          <div className="bob bob-slow">
            {/* The pet flies at the hero's back, up by his shoulder (menu.css .title-party). */}
            <span className="title-party" style={{ '--pet-size': `${petSize}px` } as CSSProperties}>
              {pet && (
                <span className="title-pet skinned">
                  <PixelSprite sprite={pet.sprite} frame="idle" size={petSize} label="" />
                  <SkinFx vfx={pet.vfx} size={petSize} />
                </span>
              )}
              <span className="skinned">
                <PixelSprite sprite={heroSprite} frame="idle" size={fighterSize} label="" />
                <SkinFx vfx={heroVfx} size={fighterSize} />
              </span>
            </span>
          </div>
        </div>
        {foeSprite && (
          <div className="title-fighter title-foe">
            <div className="bob">
              <PixelSprite sprite={foeSprite} frame="idle" size={fighterSize} label="" />
            </div>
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
          onClick={onNewRun}
        >
          {t('menu.newRun')}
        </button>
        <button
          type="button"
          className="btn btn-menu menu-btn-vault"
          aria-label={t('menu.vaultLabel', balances)}
          title={t('menu.vaultTitle', balances)}
          onClick={onVault}
        >
          {t('menu.vault')} <span className="menu-btn-note">{formatEssence(essence)}</span>
          <span className="menu-btn-note">
            <ChromaAmount amount={chroma} />
          </span>
        </button>
        <button
          type="button"
          className="btn btn-menu menu-btn-journal"
          aria-label={t('menu.journalLabel', achievements)}
          onClick={onJournal}
        >
          {t('menu.journal')} <span className="menu-btn-note">{t('achievements.count', achievements)}</span>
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
        {daily && <DailyBadge {...daily} />}
        <ProgressTrack progress={progress} />
      </div>

      <p className="app-version muted">v{APP_VERSION}</p>
      <p className="app-credit muted">{t('menu.credit', { name: AUTHOR })}</p>
    </main>
  );
}

/** The Daily Challenges won (RULES.md §4): a flame and the count. */
function DailyBadge({ wins, clearedToday }: DailyWins) {
  const lines = [
    t('daily.wins', { count: formatNumber(wins) }),
    clearedToday ? t('daily.cleared') : t('daily.notCleared'),
  ];
  return (
    <Tip text={lines} className="menu-daily-tip" focusable>
      <span className="menu-daily" aria-hidden="true">
        <PixelSprite sprite={DAILY_ICON} frame="flame" size={DAILY_ICON_SIZE} label="" />
        {formatNumber(wins)}
      </span>
    </Tip>
  );
}

/** The Completion bar's tooltip: one line per kind of item. */
function progressBreakdown({ breakdown }: ProgressionSummary): string[] {
  const { floors, characters, dice, medals, flameForged, achievements, pets } = breakdown;
  return [
    t('menu.progressFloors', { ...floors }),
    t('menu.progressCharacters', { ...characters }),
    t('menu.progressDice', { ...dice }),
    t('menu.progressMedals', { ...medals }),
    t('menu.progressFlameForged', { ...flameForged }),
    t('menu.progressAchievements', { ...achievements }),
    t('menu.progressPets', { ...pets }),
  ];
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
