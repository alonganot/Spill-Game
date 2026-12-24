import type { CSSProperties, ReactNode } from 'react';
import {
  countedDrops,
  masteryAmountAt,
  masteryDropLimit,
  masteryGain,
  masteryLevel,
  masteryLevels,
  type CleanColor,
  type Color,
  type MasteryDrops,
  type MasteryGain,
  type MasteryLevel,
  type RunConfig,
  type RunMasteryConfig,
  type RunState,
} from '../engine';
import { PALETTE_ICON } from '../data/sprites';
import { formatNumber, t } from '../i18n';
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
  rules: RunMasteryConfig;
  /** The run's drops before this fight's count. */
  drops: MasteryDrops;
  levels: readonly MasteryLevel[];
  /** What the won fight adds; null until it's won. */
  gain: MasteryGain | null;
}

/** The run's Mastery for its fight; null for a run without any (the tutorial). */
export function masteryView(run: RunState, config: RunConfig): MasteryView | null {
  if (!config.mastery) return null;
  return { rules: config.mastery, drops: run.paintMastery, levels: masteryLevels(run, config), gain: masteryGain(run, config) };
}

/** The counter's tooltip: this turn's limit, what it does next, and what the red circles mean once there are any. */
export function masteryCounterTip(turn: number, { limit: rules }: Pick<RunMasteryConfig, 'limit'>): string[] {
  const limit = masteryDropLimit(turn, rules);
  const next = masteryDropLimit(turn + 1, rules);
  const lines = [t('tip.masteryLimit', { limit })];
  if (next < limit) lines.push(t('tip.masteryFalls', { limit: next }));
  else if (limit > rules.min) lines.push(t('tip.masteryFallsLater', { turn: rules.fullThroughTurn + 1 }));
  if (turn > rules.fullThroughTurn) lines.push(t('tip.masteryLost'));
  return lines;
}

/** Mastery's icon, a painter's palette. Decorative: the text beside it says what it counts. */
function PaletteIcon() {
  return (
    <span className="mastery-icon" aria-hidden="true">
      <PixelSprite sprite={PALETTE_ICON} frame="palette" size={20} label="" />
    </span>
  );
}

/** The palette icon and `6/8` in the pool's title row: the drops a win now would count, then this turn's limit. */
export function MasteryCounter({ counted, turn, rules }: { counted: number; turn: number; rules: RunMasteryConfig }) {
  const limit = masteryDropLimit(turn, rules.limit);
  return (
    <Tip text={masteryCounterTip(turn, rules)} className={`mastery-counter${counted >= limit ? ' mastery-full' : ''}`} focusable>
      <span className="sr-only">{t('battle.mastery', { count: counted, limit })}</span>
      <PaletteIcon />
      <span aria-hidden="true">
        {formatNumber(counted)}/{formatNumber(limit)}
      </span>
    </Tip>
  );
}

/**
 * The pool's places whose paint a win on `turn` wouldn't count, by index: the clean drops over the limit, and the free places
 * past it. None before the limit starts to fall. Dirty drops never count, and look it.
 */
export function lostPlaces(pool: readonly Color[], turn: number, places: number, mastery: MasteryView | null): ReadonlySet<number> {
  if (!mastery || turn <= mastery.rules.limit.fullThroughTurn) return new Set();
  const counted = new Set(countedDrops(pool, turn, mastery.rules));
  const lost = new Set<number>();
  pool.forEach((color, i) => {
    if (color !== 'dirty' && !counted.has(i)) lost.add(i);
  });
  const room = masteryDropLimit(turn, mastery.rules.limit) - counted.size;
  for (let i = pool.length + room; i < places; i++) lost.add(i);
  return lost;
}

/** The summary's tooltip: each stat with a level, base colors first. */
export function masteryTip(levels: readonly MasteryLevel[]): TipLine[] {
  return [
    t('mastery.title'),
    ...levels.map(({ color, stat, level, amount }) => {
      const effect = masteryEffect(stat, amount);
      return {
        title: masteryTitle(stat, level),
        text: effect,
        spoken: t('mastery.spoken', { stat: masteryName(stat), level, effect }),
        icon: <PaintDrop color={color} size={12} />,
      };
    }),
  ];
}

/** The levels in one chip: a painter's palette and their total. Hidden until the first level. */
export function MasteryChip({ levels }: { levels: readonly MasteryLevel[] }) {
  if (levels.length === 0) return null;
  const total = levels.reduce((sum, { level }) => sum + level, 0);
  return (
    <Tip text={masteryTip(levels)} className="mastery-chip" bubbleClass={levels.length > 11 ? 'tip-mastery tip-mastery-wide' : 'tip-mastery'} focusable>
      <span className="sr-only">{t('mastery.total', { count: total })}</span>
      <PaletteIcon />
      <span aria-hidden="true">{formatNumber(total)}</span>
    </Tip>
  );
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
  return (Object.keys(rules.stats) as CleanColor[]).flatMap((color) => {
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
  const clean = pool.filter((c) => c !== 'dirty').length;
  return (
    <section className={`mastery-gain${rows.length > 4 ? ' mastery-gain-many' : ''}`} aria-label={t('mastery.title')}>
      <h3>{t('mastery.heading')}</h3>
      <ul>
        {rows.map(({ color, drops, level, gained, have, need }) => {
          const { stat } = mastery.rules.stats[color];
          return (
            <li key={color} className={gained === null ? undefined : 'mastery-up'} style={{ '--paint': glowHex(color) } as CSSProperties}>
              <span className="mastery-gain-line">
                {/* 12px art, so it's drawn at 1x beside the text. */}
                <PaintDrop color={color} size={16} label={colorName(color)} />
                <span className="mastery-gain-count">+{formatNumber(drops)}</span>
                <span className="mastery-gain-name">{level > 0 ? masteryTitle(stat, level) : masteryName(stat)}</span>
                <span className="mastery-pips" role="img" aria-label={t('mastery.progress', { have, need })}>
                  {Array.from({ length: need }, (_, i) => (
                    <span key={i} className={i < have ? 'filled' : undefined} />
                  ))}
                </span>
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
