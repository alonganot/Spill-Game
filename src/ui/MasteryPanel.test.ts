import { describe, expect, it } from 'vitest';
import { MASTERY_STATS, runMasteryConfig } from '../data/mastery';
import { defaultRunConfig } from '../data/run';
import { createRun, createSeededRng, masteryAmountAt, type CleanColor, type Color, type MasteryDrops, type RunState } from '../engine';
import { lostPlaces, masteryCounterTip, masteryNextFall, masteryBlocks, masteryGainRows, masteryStandings, masteryTip, masteryView, paintMasteryTip, standingTip } from './MasteryPanel';
import { masteryEffect, masteryTitle, roman } from './names';

const config = defaultRunConfig();
const COLORS = Object.keys(MASTERY_STATS) as CleanColor[];
/** Every color can be mastered, so each test picks its own; `few` is a real run's five. */
const rules = { ...runMasteryConfig(), colors: COLORS };
const few = { ...rules, colors: ['red', 'blue', 'pink', 'grey', 'yellow'] as const };

/** A run whose first fight is just won on `turn` with `pool` left. */
function won(pool: readonly Color[], turn = 1, paintMastery: MasteryDrops = {}, masteryColors: readonly CleanColor[] = COLORS): RunState {
  let { state } = createRun(config, createSeededRng(3), 3);
  if (!state.battle) state = { ...state, battle: { pool: [], turn: 1 } as unknown as RunState['battle'] };
  return { ...state, masteryColors, paintMastery, battle: { ...state.battle!, phase: 'victory', pool: [...pool], turn } };
}

describe('the pool’s Mastery', () => {
  const lost = (pool: Color[], turn: number, places = 10) => [...lostPlaces(pool, turn, places, masteryView(won(pool, turn), config))];

  it('circles the clean drops the Victory popup then leaves out', () => {
    const pool: Color[] = ['red', 'dirty', 'yellow', 'red', 'purple', 'blue', 'red'];
    for (const turn of [4, 8, 10, 11, 30]) {
      const { counted } = masteryView(won(pool, turn), config)!.gain!;
      const clean = pool.flatMap((color, i) => (color === 'dirty' ? [] : [i]));
      expect(lost(pool, turn).filter((i) => i < pool.length)).toEqual(clean.filter((i) => !counted.includes(i)));
    }
    expect(lost(pool, 11)).toEqual([0, 3, 5, 6, 7, 8, 9]);
  });

  it('circles the free places past the limit, and none before it falls', () => {
    expect(lost(['red', 'blue'], 3)).toEqual([]);
    expect(lost(['red', 'blue'], 4)).toEqual([9]);
    expect(lost([], 6)).toEqual([7, 8, 9]);
    // A Dirty drop takes a place but none of the limit.
    expect(lost(['dirty', 'red'], 4)).toEqual([]);
    // A pool bigger than the limit still starts clean.
    expect(lost([], 1, 14)).toEqual([]);
    expect(lost([], 4, 14)).toEqual([9, 10, 11, 12, 13]);
    expect(lostPlaces([], 9, 10, null).size).toBe(0);
  });

  it('leaves the colors the run can’t master alone: they never count', () => {
    const pool: Color[] = ['green', 'red', 'green', 'red', 'red'];
    const view = masteryView(won(pool, 11, {}, ['red', 'pink']), config);
    expect(view!.gain!.counted).toEqual([1, 3]);
    expect([...lostPlaces(pool, 11, 5, view)]).toEqual([4]);
    // They take none of the limit either.
    expect([...lostPlaces(pool, 4, 14, view)]).toEqual([11, 12, 13]);
  });

  it('shows the next turn the limit falls on', () => {
    expect(masteryNextFall(1, few)).toEqual({ turn: 4, from: 10, to: 9 });
    expect(masteryNextFall(3, few)).toEqual({ turn: 4, from: 10, to: 9 });
    expect(masteryNextFall(5, few)).toEqual({ turn: 6, from: 8, to: 7 });
    expect(masteryNextFall(11, few)).toBeNull();
  });

  it('says the limit and what it does next', () => {
    expect(masteryCounterTip(1, few)).toEqual(['Win now: up to 10 Mastery drops.', 'Fewer from turn 4.']);
    expect(masteryCounterTip(3, few)[1]).toBe('Next turn: 9.');
    expect(masteryCounterTip(5, few)).toEqual(['Win now: up to 8 Mastery drops.', 'Next turn: 7.']);
    expect(masteryCounterTip(11, few)).toEqual(['Win now: up to 2 Mastery drops.']);
  });
});

describe('masteryGainRows', () => {
  it('gives each color its drops, level, and progress, base colors first', () => {
    const view = masteryView(won(['yellow', 'pink', 'red', 'red', 'pink'], 1, { pink: 7, red: 1 }), config)!;
    expect(masteryGainRows(view)).toEqual([
      { color: 'red', drops: 2, level: 0, gained: null, have: 3, need: 5 },
      { color: 'pink', drops: 2, level: 2, gained: 6, have: 1, need: 4 },
      { color: 'yellow', drops: 1, level: 0, gained: null, have: 1, need: 3 },
    ]);
  });

  it('has none before the win, and no view without Mastery', () => {
    const run = won(['red']);
    const view = masteryView({ ...run, battle: { ...run.battle!, phase: 'player' } }, config)!;
    expect(masteryGainRows(view)).toEqual([]);
    expect(masteryView(run, { ...config, mastery: null })).toBeNull();
  });
});

describe('the stats’ text', () => {
  it('writes levels as Roman numerals', () => {
    expect([1, 2, 4, 5, 9, 14, 40, 99, 1999].map(roman)).toEqual(['I', 'II', 'IV', 'V', 'IX', 'XIV', 'XL', 'XCIX', 'MCMXCIX']);
    expect(masteryTitle('health', 2)).toBe('Health II');
  });

  it('says what every level adds up to, chances as percents and never past their cap', () => {
    const at = (color: CleanColor, level: number) => masteryEffect(MASTERY_STATS[color].stat, masteryAmountAt(color, level, rules));
    expect(at('pink', 2)).toBe('+6 max HP');
    expect(at('grey', 2)).toBe('8% chance to dodge each attack hit');
    expect(at('grey', 20)).toContain('30%');
    expect(at('frost', 1)).toContain('45%');
    expect(at('frost', 20)).toContain('10%');
    expect(at('yellow', 1)).toBe('Amped multiplies by ×3');
    expect(at('navy', 30)).toContain('100%');
    for (const color of Object.keys(MASTERY_STATS) as CleanColor[]) expect(at(color, 3).replace('{coin}', ''), color).not.toMatch(/[{}]|NaN|undefined/);
  });

  it('lists each of the run’s stats in the summary, spoken with its level as a number', () => {
    const drops = { pink: 8, red: 5, blue: 4 };
    expect(masteryTip(masteryStandings({ rules: { ...few, colors: ['red', 'blue', 'pink'] }, drops }))).toEqual([
      'Paint Mastery',
      'Power, level 1: Each spell hit deals +1 damage',
      'Armor 0',
      'Health, level 2: +6 max HP',
    ]);
  });
});

describe('every color’s standing', () => {
  const drops: MasteryDrops = { pink: 9, red: 3 };

  it('gives the run’s colors in the config’s order, with the level and the drops toward the next', () => {
    const standings = masteryStandings({ rules, drops });
    expect(standings.map((s) => s.color)).toEqual(Object.keys(MASTERY_STATS));
    expect(standings.find((s) => s.color === 'pink')).toEqual({ color: 'pink', stat: 'health', level: 2, amount: 6, have: 1, need: 4 });
    expect(standings.find((s) => s.color === 'red')).toMatchObject({ level: 0, amount: 0, have: 3, need: 5 });
    expect(standings.find((s) => s.color === 'yellow')).toMatchObject({ level: 0, have: 0, need: 3 });
  });

  it('gives only the colors the run can master', () => {
    expect(masteryStandings({ rules: few, drops }).map((s) => s.color)).toEqual(few.colors);
  });

  it('says what each does in its tooltip, at level I before it has one', () => {
    const tip = (color: CleanColor) => standingTip(masteryStandings({ rules, drops }).find((s) => s.color === color)!, rules);
    expect(tip('red')).toEqual(['Power', 'At level I: Each spell hit deals +1 damage']);
    expect(tip('pink')).toMatchObject([{ text: 'Health II', spoken: 'Health' }, { text: '+6 max HP', spoken: 'Health, level 2: +6 max HP' }]);
  });

  it('says in the Journal what level I does and the drops a level takes, by tier', () => {
    expect(paintMasteryTip('red', rules)).toEqual(['Power', 'At level I: Each spell hit deals +1 damage', 'In runs with this Mastery, every 5 drops left after wins: +1 level']);
    expect(paintMasteryTip('pink', rules).at(-1)).toBe('In runs with this Mastery, every 4 drops left after wins: +1 level');
    expect(paintMasteryTip('violet', rules).at(-1)).toBe('In runs with this Mastery, every 3 drops left after wins: +1 level');
  });

  it('fills the Spellbook’s Mastery pages, on a page of their own', () => {
    const [heading, stats] = masteryBlocks({ rules: few, drops });
    expect(heading).toMatchObject({ kind: 'item', startPage: true, keepWithNext: true });
    expect(stats!.kind === 'grid' && stats!.items).toHaveLength(5);
  });
});
