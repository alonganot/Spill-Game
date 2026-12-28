import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  canMaster,
  countedDrops,
  masteryAmountAt,
  masteryDropLimit,
  masteryGain,
  masteryLevel,
  masteryLevels,
  masteryRules,
  type CleanColor,
  type Color,
  type MasteryDrops,
  type MasteryGain,
  type MasteryLevel,
  type MasteryRules,
  type RunConfig,
  type RunMasteryConfig,
  type RunState,
} from '../engine';
import { MAGE_HAT_ICON } from '../data/sprites';
import { formatNumber, t } from '../i18n';
import type { BookBlock } from './bookPages';
import { coinText } from './CoinIcon';
import { KeyHint } from './components';
import { glowHex } from './fx';
import { colorName, masteryEffect, masteryName, masteryTitle, roman } from './names';
import { PaintDrop } from './PaintDrop';
import { PixelSprite } from './PixelSprite';
import { ignoreHeldKey } from './shortcuts';
import { Tip, type TipLine } from './Tooltip';
import './mastery.css';

// Paint Mastery on screen (RULES.md §4, Paint Mastery; DESIGN.md §6.4 and §7): the pool's counter and red circles, what a won
// fight added, the levels' summary, and Luck's free reroll.

/** What a fight shows of the run's Mastery. */
export interface MasteryView {
  /** With the run's own colors: only those are shown, and count. */
  rules: MasteryRules;
  /** The run's drops before this fight's count. */
  drops: MasteryDrops;
  levels: readonly MasteryLevel[];
  /** What the won fight adds; null until it's won. */
  gain: MasteryGain | null;
}

/** The run's Mastery for its fight; null for a run without any. */
export function masteryView(run: RunState, config: RunConfig): MasteryView | null {
  const rules = masteryRules(run, config);
  return rules && { rules, drops: run.paintMastery, levels: masteryLevels(run, config), gain: masteryGain(run, config) };
}

/** The next turn the limit falls on, and how: null once it's at its lowest. */
export function masteryNextFall(turn: number, { limit: rules }: Pick<MasteryRules, 'limit'>): { turn: number; from: number; to: number } | null {
  const last = Math.max(turn, rules.fullThroughTurn);
  const from = masteryDropLimit(last, rules);
  const to = masteryDropLimit(last + 1, rules);
  return to < from ? { turn: last + 1, from, to } : null;
}

/** The counter's tooltip in words, for screen readers and once the limit is at its lowest: this turn's limit, and what it does next. */
export function masteryCounterTip(turn: number, { limit: rules }: Pick<MasteryRules, 'limit'>): string[] {
  const limit = masteryDropLimit(turn, rules);
  const next = masteryDropLimit(turn + 1, rules);
  const lines = [t('tip.masteryLimit', { limit })];
  if (next < limit) lines.push(t('tip.masteryFalls', { limit: next }));
  else if (limit > rules.min) lines.push(t('tip.masteryFallsLater', { turn: rules.fullThroughTurn + 1 }));
  return lines;
}

/** Mastery's icon, a mage's hat. Decorative: the text beside it says what it counts. */
function MageHatIcon() {
  return (
    <span className="mastery-icon" aria-hidden="true">
      <PixelSprite sprite={MAGE_HAT_ICON} frame="hat" size={24} label="" />
    </span>
  );
}

/** The neon ring around a drop that counts: its far half behind the drop, its near half in front. */
export function MasteryRing() {
  return (
    <>
      <span className="mastery-ring" aria-hidden="true">
        <span />
      </span>
      <span className="mastery-ring mastery-ring-near" aria-hidden="true">
        <span />
      </span>
    </>
  );
}

/** The mage hat and `6/8` in the pool's title row: the drops a win now would count, then this turn's limit. */
export function MasteryCounter({ counted, turn, rules }: { counted: number; turn: number; rules: MasteryRules }) {
  const limit = masteryDropLimit(turn, rules.limit);
  const fall = masteryNextFall(turn, rules);
  const picture = fall && (
    <span className="mastery-fall">
      {t('battle.turn', { turn: fall.turn })}
      <span className="mastery-fall-arrow">▼</span>
      {formatNumber(fall.from)} → {formatNumber(fall.to)}
    </span>
  );
  return (
    <Tip text={masteryCounterTip(turn, rules)} picture={picture ?? undefined} className={`mastery-counter${counted >= limit ? ' mastery-full' : ''}`} focusable>
      <span className="sr-only">{t('battle.mastery', { count: counted, limit })}</span>
      <MageHatIcon />
      <span aria-hidden="true">
        {formatNumber(counted)}/{formatNumber(limit)}
      </span>
    </Tip>
  );
}

/**
 * The pool's places whose paint a win on `turn` wouldn't count, by index: the drops of the run's Mastery colors over the limit,
 * and the free places past it. None before the limit starts to fall. Other colors never count, so they get none.
 */
export function lostPlaces(pool: readonly Color[], turn: number, places: number, mastery: MasteryView | null): ReadonlySet<number> {
  if (!mastery || turn <= mastery.rules.limit.fullThroughTurn) return new Set();
  const counted = new Set(countedDrops(pool, turn, mastery.rules));
  const lost = new Set<number>();
  pool.forEach((color, i) => {
    if (canMaster(color) && mastery.rules.colors.includes(color) && !counted.has(i)) lost.add(i);
  });
  const room = masteryDropLimit(turn, mastery.rules.limit) - counted.size;
  for (let i = pool.length + room; i < places; i++) lost.add(i);
  return lost;
}

/** What screen readers hear for the fight's summary: each of the run's stats, its level, and its effect once it has one. */
export function masteryTip(standings: readonly MasteryLevel[]): string[] {
  return [
    t('mastery.title'),
    ...standings.map(({ stat, level, amount }) =>
      level > 0 ? t('mastery.spoken', { stat: masteryName(stat), level, effect: masteryEffect(stat, amount) }) : t('mastery.level', { stat: masteryName(stat), level: formatNumber(0) }),
    ),
  ];
}

/** A stat as its paint: a big drop with the level under it; before level I, faded and with no number. */
function MasteryDrop({ color, level }: { color: CleanColor; level: number }) {
  return (
    <span className={`mastery-drop${level === 0 ? ' mastery-drop-none' : ''}`} aria-hidden="true">
      <PaintDrop color={color} size={36} />
      {level > 0 && <span>{roman(level)}</span>}
    </span>
  );
}

/** Drops toward the next level, one square each. */
function MasteryPips({ color, have, need }: { color: CleanColor; have: number; need: number }) {
  return (
    <span className="mastery-pips" style={{ '--paint': glowHex(color) } as CSSProperties} role="img" aria-label={t('mastery.progress', { have, need })}>
      {Array.from({ length: need }, (_, i) => (
        <span key={i} className={i < have ? 'filled' : undefined} />
      ))}
    </span>
  );
}

const totalLevels = (stats: readonly Pick<MasteryLevel, 'level'>[]) => stats.reduce((sum, { level }) => sum + level, 0);

/** The mage hat and the total of the run's levels. */
function ChipFace({ standings }: { standings: readonly MasteryStanding[] }) {
  const total = totalLevels(standings);
  return (
    <>
      <span className="sr-only">{t('mastery.total', { count: total })}</span>
      <MageHatIcon />
      <span aria-hidden="true">{formatNumber(total)}</span>
    </>
  );
}

/** In a fight: the palette and the total of levels; its tooltip shows each of the run's Mastery colors and its level. */
export function MasteryChip({ mastery }: { mastery: Pick<MasteryView, 'rules' | 'drops'> }) {
  const standings = masteryStandings(mastery);
  if (standings.length === 0) return null;
  const picture = (
    <span className="mastery-drops">
      {standings.map(({ color, level }) => (
        <MasteryDrop key={color} color={color} level={level} />
      ))}
    </span>
  );
  return (
    <Tip text={masteryTip(standings)} picture={picture} className="mastery-chip" focusable>
      <ChipFace standings={standings} />
    </Tip>
  );
}

/** A color's stat with or without levels, and its drops toward the next one. */
export interface MasteryStanding extends MasteryLevel {
  have: number;
  need: number;
}

/** The standing of each color the run can master, in the config's order. */
export function masteryStandings({ rules, drops }: Pick<MasteryView, 'rules' | 'drops'>): MasteryStanding[] {
  return rules.colors.map((color) => {
    const { stat, tier } = rules.stats[color];
    const total = drops[color] ?? 0;
    const level = masteryLevel(color, total, rules);
    const need = rules.thresholds[tier];
    return { color, stat, level, amount: masteryAmountAt(color, level, rules), have: total % need, need };
  });
}

/** A paint's tooltip in the full list: its stat and what it does, at its level (spoken as a number) or at level I before it has one. */
export function standingTip({ color, stat, level, amount }: MasteryLevel, rules: RunMasteryConfig): TipLine[] {
  if (level === 0) return [masteryName(stat), t('mastery.atLevel', { level: roman(1), effect: masteryEffect(stat, masteryAmountAt(color, 1, rules)) })];
  const effect = masteryEffect(stat, amount);
  return [{ text: masteryTitle(stat, level), spoken: masteryName(stat) }, { text: effect, spoken: t('mastery.spoken', { stat: masteryName(stat), level, effect }) }];
}

/** A paint's tooltip outside any run (the Journal): its stat, what level I does, and the drops each level takes. */
export function paintMasteryTip(color: CleanColor, rules: RunMasteryConfig): TipLine[] {
  const { stat, tier } = rules.stats[color];
  return [...standingTip({ color, stat, level: 0, amount: 0 }, rules), t('mastery.perLevel', { count: rules.thresholds[tier] })];
}

/** How long the list stays after the mouse leaves it, so crossing the gap from the chip doesn't close it. */
const LEAVE_MS = 200;

/**
 * Outside a fight: the same chip, which opens the list: each color the run can master, its level, and its progress. It opens on mouse
 * hover, or stays open after a click, tap, or key press until the next one, Escape, or a press or focus elsewhere. Each paint's own
 * tooltip says what it does. `held` keeps the list on show whatever the player does (the tutorial's guide explaining it).
 */
export function MasteryProgress({ rules, drops, held = false }: Pick<MasteryView, 'rules' | 'drops'> & { held?: boolean }) {
  const [open, setOpen] = useState<'hover' | 'pinned' | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  const id = useId();

  useEffect(() => () => clearTimeout(leaving.current), []);
  useEffect(() => {
    if (!open) return;
    const onPress = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // Handled here, so the global back action doesn't also open the menu.
      e.preventDefault();
      // The list takes a focused paint with it: focus goes back to the chip.
      if (ref.current?.contains(document.activeElement)) ref.current.querySelector('button')?.focus();
      setOpen(null);
    };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  const shown = held || open !== null;
  const standings = masteryStandings({ rules, drops });
  const columns = { '--columns': standings.length } as CSSProperties;
  return (
    <span
      ref={ref}
      className="mastery-progress"
      onBlur={(e) => {
        // Tabbing past the list closes it.
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(null);
      }}
      onPointerEnter={(e) => {
        if (held || e.pointerType !== 'mouse') return;
        clearTimeout(leaving.current);
        setOpen((now) => now ?? 'hover');
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== 'mouse') return;
        leaving.current = setTimeout(() => setOpen((now) => (now === 'hover' ? null : now)), LEAVE_MS);
      }}
    >
      <button
        type="button"
        className="mastery-chip"
        data-tutorial="mastery-progress"
        aria-expanded={shown}
        aria-controls={shown ? id : undefined}
        onClick={() => !held && setOpen((now) => (now === 'pinned' ? null : 'pinned'))}
      >
        <ChipFace standings={standings} />
      </button>
      {shown && (
        <ul id={id} className="mastery-list" data-tutorial="mastery-list" style={columns} aria-label={t('mastery.title')}>
          {standings.map((standing) => {
            const { color, level, have, need } = standing;
            return (
              <li key={color}>
                <Tip text={standingTip(standing, rules)} className="mastery-standing" focusable>
                  <MasteryDrop color={color} level={level} />
                  <MasteryPips color={color} have={have} need={need} />
                </Tip>
              </li>
            );
          })}
        </ul>
      )}
    </span>
  );
}

/** The Spellbook's Mastery pages: what each of the run's stats does, after the spells and mixes, from a new page on. */
export function masteryBlocks({ rules, drops }: Pick<MasteryView, 'rules' | 'drops'>): BookBlock<ReactNode>[] {
  return [
    {
      kind: 'item',
      key: 'mastery',
      keepWithNext: true,
      startPage: true,
      node: (
        <>
          <h4 className="book-heading">{t('mastery.title')}</h4>
          <p className="muted mastery-book-note">{t('book.masteryNote')}</p>
        </>
      ),
    },
    {
      kind: 'grid',
      key: 'mastery-stats',
      className: 'mastery-book',
      label: t('mastery.title'),
      minWidth: 220,
      maxColumns: 2,
      items: masteryStandings({ rules, drops }).map(({ color, stat, level, amount }) => ({
        key: color,
        node: (
          <div className="mastery-entry">
            <PaintDrop color={color} size={24} label={colorName(color)} />
            <div>
              <strong>{level > 0 ? masteryTitle(stat, level) : masteryName(stat)}</strong>
              <p>{coinText(masteryEffect(stat, level > 0 ? amount : masteryAmountAt(color, 1, rules)))}</p>
            </div>
          </div>
        ),
      })),
    },
  ];
}

/** A finished run's stats, each a drop with its numeral; its tooltip names it. */
export function MasteryLevelList({ levels }: { levels: readonly MasteryLevel[] }) {
  return (
    <ul className="mastery-levels" aria-label={t('mastery.title')}>
      {levels.map(({ color, stat, level, amount }) => (
        <li key={color}>
          <Tip text={[masteryTitle(stat, level), { text: masteryEffect(stat, amount), tone: 'good' }]} className="mastery-level" focusable>
            <PaintDrop color={color} size={24} />
            <span aria-hidden="true">{roman(level)}</span>
          </Tip>
        </li>
      ))}
    </ul>
  );
}

/** One color's part of a won fight's Mastery. */
export interface MasteryGainRow {
  color: CleanColor;
  drops: number;
  /** The level after the fight. */
  level: number;
  /** The level's total amount; only when the fight gained it. */
  gained: number | null;
  /** Drops toward the next level, and how many it takes. */
  have: number;
  need: number;
}

/** What a won fight adds, one row per color, in the config's order. */
export function masteryGainRows({ rules, drops, gain }: Pick<MasteryView, 'rules' | 'drops' | 'gain'>): MasteryGainRow[] {
  if (!gain) return [];
  return rules.colors.flatMap((color) => {
    const added = gain.drops[color] ?? 0;
    if (added === 0) return [];
    const total = (drops[color] ?? 0) + added;
    const need = rules.thresholds[rules.stats[color].tier];
    const level = masteryLevel(color, total, rules);
    const up = gain.levelUps.some((l) => l.color === color);
    return [{ color, drops: added, level, gained: up ? masteryAmountAt(color, level, rules) : null, have: total % need, need }];
  });
}

/** The Victory popup's Mastery block: each color's drops, its progress, and the levels gained. Nothing when no drop counted. */
export function MasteryGainList({ mastery, pool }: { mastery: MasteryView; pool: readonly Color[] }) {
  const rows = masteryGainRows(mastery);
  if (rows.length === 0) return null;
  const counted = mastery.gain!.counted.length;
  const clean = pool.filter((c) => canMaster(c) && mastery.rules.colors.includes(c)).length;
  return (
    <section className={`mastery-gain${rows.length > 4 ? ' mastery-gain-many' : ''}`} aria-label={t('mastery.title')} data-tutorial="mastery-gain">
      <h3>{t('mastery.heading')}</h3>
      <ul>
        {rows.map(({ color, drops, level, gained, have, need }) => {
          const { stat } = mastery.rules.stats[color];
          return (
            <li key={color} className={gained === null ? undefined : 'mastery-up'}>
              <span className="mastery-gain-line">
                {/* 12px art, so it's drawn at 1x beside the text. */}
                <PaintDrop color={color} size={16} label={colorName(color)} />
                <span className="mastery-gain-count">+{formatNumber(drops)}</span>
                <span className="mastery-gain-name">{level > 0 ? masteryTitle(stat, level) : masteryName(stat)}</span>
                <MasteryPips color={color} have={have} need={need} />
              </span>
              {gained !== null && <span className="mastery-gain-effect">{coinText(masteryEffect(stat, gained))}</span>}
            </li>
          );
        })}
      </ul>
      {clean > counted && <p className="muted small">{t('mastery.counted', { count: counted, total: clean })}</p>}
    </section>
  );
}

/** Luck's free reroll, by your dice: its uses left, dimmed at 0. */
export function FreeRerollButton({ uses, locked, keyHints, onUse }: { uses: number; locked: boolean; keyHints: boolean; onUse: () => void }) {
  const ready = uses > 0 && !locked;
  const tip = [t('tip.freeReroll'), t('tip.freeRerollLeft', { count: uses })];
  return (
    <Tip text={tip} className="free-reroll-tip">
      {(describedBy) => (
        <button
          type="button"
          className={`free-reroll${uses > 0 ? '' : ' free-reroll-spent'}`}
          onClick={() => ready && onUse()}
          onKeyDown={ignoreHeldKey}
          aria-disabled={!ready || undefined}
          aria-describedby={describedBy}
        >
          {t('battle.freeReroll', { count: uses })}
          {keyHints && <KeyHint label="R" />}
        </button>
      )}
    </Tip>
  );
}

/** Fortune's name in the Victory popup's gold list, with its drop. */
export function FortuneLabel({ levels }: { levels: readonly MasteryLevel[] }): ReactNode {
  const fortune = levels.find(({ stat }) => stat === 'fortune');
  if (!fortune) return masteryName('fortune');
  return (
    <>
      <PaintDrop color={fortune.color} size={12} />
      {masteryTitle('fortune', fortune.level)}
    </>
  );
}
