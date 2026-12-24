import { describe, expect, it } from 'vitest';
import { MASTERY_STATS, runMasteryConfig } from '../data/mastery';
import { defaultRunConfig } from '../data/run';
import { createRun, createSeededRng, masteryAmountAt, masteryLevels, type CleanColor, type Color, type MasteryDrops, type RunState } from '../engine';
import { markedDrops, masteryCounterTip, masteryGainRows, masteryTip, masteryView } from './MasteryPanel';
import { masteryEffect, masteryTitle, roman } from './names';

const config = defaultRunConfig();
const rules = runMasteryConfig();

/** A run whose first fight is just won on `turn` with `pool` left. */
function won(pool: readonly Color[], turn = 1, paintMastery: MasteryDrops = {}): RunState {
  let { state } = createRun(config, createSeededRng(3), 3);
  if (!state.battle) state = { ...state, battle: { pool: [], turn: 1 } as unknown as RunState['battle'] };
  return { ...state, paintMastery, battle: { ...state.battle!, phase: 'victory', pool: [...pool], turn } };
}

describe('the pool’s Mastery', () => {
  it('marks the drops the Victory popup then counts', () => {
    const pool: Color[] = ['red', 'dirty', 'yellow', 'red', 'purple', 'blue', 'red'];
    for (const turn of [1, 8, 10, 11, 30]) {
      const view = masteryView(won(pool, turn), config)!;
      expect([...markedDrops(pool, turn, view)]).toEqual(view.gain!.counted);
    }
    expect([...markedDrops(pool, 11, masteryView(won(pool, 11), config))]).toEqual([2, 4]);
    expect(markedDrops(pool, 1, null).size).toBe(0);
  });

  it('says what the limit does next', () => {
    expect(masteryCounterTip(1, rules).at(-1)).toBe('From turn 4, the limit falls each turn.');
    expect(masteryCounterTip(3, rules).at(-1)).toBe('Next turn the limit falls to 9.');
    expect(masteryCounterTip(10, rules).at(-1)).toBe('Next turn the limit falls to 2.');
    expect(masteryCounterTip(11, rules).at(-1)).toBe('The limit is at its lowest.');
    expect(masteryCounterTip(5, rules)[1]).toContain('Up to 8 clean drops');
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

  it('lists each leveled stat in the summary, spoken with its level as a number', () => {
    const run = won([], 1, { pink: 8, red: 5, blue: 4 });
    const tip = masteryTip(masteryLevels(run, config));
    expect(tip).toHaveLength(3);
    expect(tip[1]).toMatchObject({ title: 'Power I', text: 'Each spell hit deals +1 damage' });
    expect(tip[2]).toMatchObject({ title: 'Health II', spoken: 'Health, level 2: +6 max HP' });
  });
});
