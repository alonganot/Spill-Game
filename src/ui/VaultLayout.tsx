import { Fragment, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { t } from '../i18n';
import { useReducedMotion } from './anim';
import { FrameGems } from './components';
import { formatEssence } from './format';
import { choiceKeyStep } from './shortcuts';
import { useDesktop, useMediaQuery } from './useMediaQuery';

/**
 * The Vault's one layout, shared by its three tabs (DESIGN.md §7, Vault): a picker of tiles on the left and an
 * inspector on the right, the inspector showing the picked item big on a lit stage, its details, a row of option
 * cards, and one action bar. On phones the inspector is on top and the picker is one row under it.
 */
export function VaultLayout({ picker, inspector }: { picker: ReactNode; inspector: ReactNode }) {
  // In reading order for the keyboard and screen readers too. Keyed, so turning a tablet keeps both as they are.
  const parts = [<Fragment key="picker">{picker}</Fragment>, <Fragment key="inspector">{inspector}</Fragment>];
  return <div className="vault-layout">{useDesktop() ? parts : parts.reverse()}</div>;
}

/** Moves focus to the next or previous button of a group with ← → ↑ ↓ (wrapping), pressing it as it goes. */
function useArrowGroup() {
  const ref = useRef<HTMLUListElement>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    const step = choiceKeyStep(e);
    if (step === null || !ref.current) return;
    const buttons = [...ref.current.querySelectorAll<HTMLButtonElement>(':scope > li > button')];
    const at = buttons.findIndex((b) => b === document.activeElement);
    if (at < 0) return;
    e.preventDefault();
    const next = buttons[(at + step + buttons.length) % buttons.length]!;
    next.focus();
    next.click();
  };
  return { ref, onKeyDown };
}

interface VaultPickerProps {
  title: string;
  /** The picked item, which the phones' row keeps in its middle. */
  selected: string;
  children: ReactNode;
}

/**
 * The left panel: a framed list of tiles. ← → ↑ ↓ move between them, picking as they go. On phones it's one row that
 * slides sideways, between two arrows that pick the item before or after (wrapping).
 */
export function VaultPicker({ title, selected, children }: VaultPickerProps) {
  const { ref, onKeyDown } = useArrowGroup();
  const desktop = useDesktop();
  const reducedMotion = useReducedMotion();
  const placed = useRef(false);

  useLayoutEffect(() => {
    const row = ref.current;
    const tile = row?.querySelector('[aria-pressed="true"]');
    if (desktop || !row || !tile) {
      placed.current = false;
      return;
    }
    const [around, at] = [row.getBoundingClientRect(), tile.getBoundingClientRect()];
    const left = row.scrollLeft + at.left + at.width / 2 - (around.left + around.width / 2);
    // It opens in place, then slides from pick to pick.
    row.scrollTo({ left, behavior: placed.current && !reducedMotion ? 'smooth' : 'instant' });
    placed.current = true;
  }, [ref, selected, desktop, reducedMotion]);

  const step = (by: 1 | -1) => {
    const tiles = [...(ref.current?.querySelectorAll<HTMLButtonElement>(':scope > li > button') ?? [])];
    const at = tiles.findIndex((tile) => tile.getAttribute('aria-pressed') === 'true');
    tiles[(at + by + tiles.length) % tiles.length]?.click();
  };
  const arrow = (by: 1 | -1) => (
    <button
      type="button"
      className={`carousel-arrow vault-arrow${by === 1 ? ' carousel-arrow-next' : ''}`}
      aria-label={t(by === 1 ? 'vault.next' : 'vault.prev')}
      // The tile it presses clicks for both.
      data-sfx="none"
      onClick={() => step(by)}
    >
      <span className="carousel-arrow-icon" aria-hidden="true" />
    </button>
  );
  return (
    <section className="vault-panel vault-picker ornate-frame" aria-label={title}>
      <FrameGems />
      <header className="vault-panel-head">
        <h3>{title}</h3>
      </header>
      <div className="vault-picker-scroll">
        {!desktop && arrow(-1)}
        <ul className="vault-tiles" ref={ref} onKeyDown={onKeyDown}>
          {children}
        </ul>
        {!desktop && arrow(1)}
      </div>
    </section>
  );
}

/**
 * A heading over a run of tiles in the picker (Tier 1, Tier 2): a full-width row of the grid. It holds no button,
 * so ← → ↑ ↓ pass over it from the last tile of one group to the first of the next. On phones only screen readers
 * get it: the tiles' color tells the tiers apart.
 */
export function VaultTileGroup({ title, note, tier = 1 }: { title: string; note?: string; tier?: 1 | 2 }) {
  return (
    <li className={`vault-tile-group tier-${tier}`}>
      <h4 className="vault-tile-group-title">
        {title}
        {note && <span className="muted small vault-tile-group-note">{note}</span>}
      </h4>
    </li>
  );
}

interface VaultTileProps {
  selected: boolean;
  /** Tier 1 is blue, Tier 2 dark pink, in both Arenas; left out where there are no tiers (pets). */
  tier?: 1 | 2;
  locked: boolean;
  /** What a screen reader hears: the name and whether it's unlocked. */
  label: string;
  art: ReactNode;
  name: string;
  /** A small line under the name: "Unlocked", a cost, or a lock with its Floor. */
  status: ReactNode;
  onSelect: () => void;
}

/** One item in the picker: its art, name, and status; the picked one glows `--charged`. */
export function VaultTile({ selected, tier, locked, label, art, name, status, onSelect }: VaultTileProps) {
  return (
    <li>
      <button
        type="button"
        className={`vault-tile${tier ? ` tier-${tier}` : ''}${selected ? ' selected' : ''}${locked ? ' locked' : ''}`}
        aria-pressed={selected}
        aria-label={label}
        onClick={onSelect}
      >
        <span className="vault-tile-art" aria-hidden="true">
          {art}
        </span>
        <span className="vault-tile-name" aria-hidden="true">
          {name}
        </span>
        <span className="vault-tile-status" aria-hidden="true">
          {status}
        </span>
      </button>
    </li>
  );
}

interface VaultInspectorProps {
  title: string;
  /** Small and muted, beside the title: a character's medals, a pet's kind, a die's price. */
  subtitle?: ReactNode;
  /** The item big on its lit stage (`VaultStage`). */
  stage: ReactNode;
  /** Beside the stage on wide screens, under it on narrow ones: stats, text, gates. */
  details: ReactNode;
  /** The option row (`VaultOptions`), when the item has options. */
  options?: ReactNode;
  /** The action bar's content: one Equip / Unlock button or a status tag. */
  action: ReactNode;
}

/** The right panel: the picked item's title, stage, details, options, and action. */
export function VaultInspector({ title, subtitle, stage, details, options, action }: VaultInspectorProps) {
  return (
    <section className="vault-panel vault-inspector ornate-frame" aria-label={title}>
      <FrameGems />
      {/* Scrolls inside the frame (gems and all stay put) only if a window is too short for it. */}
      <div className="vault-panel-body">
        <header className="vault-inspector-head">
          <h3 className="vault-inspector-title">{title}</h3>
          {subtitle && <div className="muted small vault-inspector-sub">{subtitle}</div>}
        </header>
        <div className="vault-showcase">
          {stage}
          <div className="vault-details">{details}</div>
        </div>
        {options}
        <div className="vault-action">{action}</div>
      </div>
    </section>
  );
}

/** Phones and upright tablets tall enough for the Vault to fill the window without scrolling (vault.css). */
const FITTED_QUERY = '(max-width: 899px) and (min-height: 560px)';
/** Sprites are 22 pixels a side, drawn whole. */
const SPRITE_SIDE = 22;
/** The stage's room over the item and under it for the plinth (less on a low stage), and at its sides. */
const STAGE_ROOM = { height: 38, lowHeight: 22, width: 20 };
/** A stage under this height is a low one. */
const LOW_STAGE = 170;

/** The biggest whole-pixel sprite a stage of this size holds, from 2px to 12px a pixel. */
export function fittedSize(width: number, height: number): number {
  const room = height < LOW_STAGE ? STAGE_ROOM.lowHeight : STAGE_ROOM.height;
  const scale = Math.floor(Math.min(width - STAGE_ROOM.width, height - room) / SPRITE_SIDE);
  return SPRITE_SIDE * Math.min(12, Math.max(2, scale));
}

/**
 * The lit stage: a spotlight from above onto a stone plinth, the item standing on it at `size`. On phones the stage
 * takes the height the rest of the screen leaves, and the item is as big as fits it.
 */
export function VaultStage({ size, children }: { size: number; children: (size: number) => ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const fitted = useMediaQuery(FITTED_QUERY);
  const [room, setRoom] = useState<number | null>(null);
  useLayoutEffect(() => {
    const stage = ref.current;
    if (!fitted || !stage) return;
    const measure = () => {
      // Nothing to measure while the Vault is hidden behind the Store.
      if (stage.clientHeight > 0) setRoom(fittedSize(stage.clientWidth, stage.clientHeight));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, [fitted]);
  const shown = fitted ? (room ?? size) : size;
  // As tall on every tab (a die is drawn smaller than a hero), so switching tabs moves nothing.
  return (
    <div className="vault-stage" ref={ref} style={{ '--stage': `${shown}px` } as CSSProperties} aria-hidden="true">
      <span className="vault-stage-plinth" />
      <span className="vault-stage-item">{children(shown)}</span>
    </div>
  );
}

/** The option row under the stage: a heading over four option cards (Default + 3 skins, or the finishes). */
export function VaultOptions({ title, children }: { title: string; children: ReactNode }) {
  const { ref, onKeyDown } = useArrowGroup();
  return (
    <section className="vault-options" aria-label={title}>
      <h4 className="vault-options-title">{title}</h4>
      <ul className="vault-option-row" ref={ref} onKeyDown={onKeyDown}>
        {children}
      </ul>
    </section>
  );
}

interface VaultOptionProps {
  /** Being previewed on the stage. */
  selected: boolean;
  /** Worn now. */
  worn: boolean;
  /** Not owned yet. */
  locked: boolean;
  name: string;
  art: ReactNode;
  /** The foot: "Equipped", "Owned", or a price. */
  status: ReactNode;
  label: string;
  onSelect: () => void;
}

/** One option card: pressing it previews the option on the stage. */
export function VaultOption({ selected, worn, locked, name, art, status, label, onSelect }: VaultOptionProps) {
  return (
    <li>
      <button
        type="button"
        className={`vault-option${selected ? ' selected' : ''}${worn ? ' worn' : ''}${locked ? ' locked' : ''}`}
        aria-pressed={selected}
        aria-label={label}
        onClick={onSelect}
      >
        <span className="vault-option-name" aria-hidden="true">
          {name}
        </span>
        <span className="vault-option-art" aria-hidden="true">
          {art}
        </span>
        <span className="vault-option-status" aria-hidden="true">
          {status}
        </span>
      </button>
    </li>
  );
}

/** A purchase waiting for its confirm: what the dialog says, and what confirming does. */
export interface VaultQuestion {
  title: string;
  body: string;
  confirmLabel: ReactNode;
  confirm: () => void;
}

/** How big the stage draws its item: smaller where the window is short, so the Vault never scrolls on PC. Where the stage fits itself to a phone (`VaultStage`), this is only a start. */
export function stageSize(desktop: boolean, height: number): number {
  if (!desktop) return 132;
  return height >= 760 ? 176 : height >= 700 ? 132 : 110;
}

interface EssenceUnlockProps {
  unlocked: boolean;
  cost: number;
  affordable: boolean;
  /** Why it can't be bought yet; undefined when nothing stands in the way. */
  gate?: string;
  /** Art for the gate, at the button's left (a pet's achievement icon). */
  gateIcon?: ReactNode;
  onUnlock: () => void;
}

/** An **Unlock · cost** button in Essence, disabled with its reason while it can't be bought; "Unlocked" once owned. */
export function EssenceUnlock({ unlocked, cost, affordable, gate, gateIcon, onUnlock }: EssenceUnlockProps) {
  if (unlocked) return <span className="character-selected-tag">{t('vault.unlocked')}</span>;
  const reason = gate ?? (affordable ? undefined : t('vault.notEnoughEssence'));
  const icon = gate !== undefined ? gateIcon : undefined;
  const text = (
    <>
      {t('vault.unlockButton', { essence: formatEssence(cost) })}
      {reason !== undefined && <span className="buy-reason">{reason}</span>}
    </>
  );
  return (
    <button type="button" className={`btn btn-buy${icon ? ' btn-buy-icon' : ''}`} disabled={reason !== undefined} onClick={onUnlock}>
      {icon ? (
        <>
          {icon}
          <span className="btn-buy-text">{text}</span>
        </>
      ) : (
        text
      )}
    </button>
  );
}
