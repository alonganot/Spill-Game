import { describe, expect, it } from 'vitest';
import { ESSENCE } from '../data/economy';
import { defaultRunConfig, runConfigFor } from '../data/run';
import { calculateProgressionSummary, petAvailable, recordCharacterFloorClear, runEndlessEssence, runEssence } from './meta';
import { createSeededRng } from './rng';
import { applyRunAction, createRun } from './run';
import { botAction } from './testBot';
import type { RunConfig, RunPhase, RunState } from './types';

const config = defaultRunConfig();

const route = createRun(config, createSeededRng(1), 1).state.route!;

/** A map run in `phase` with `steps` cleared and `gold` held. */
function ended(phase: RunPhase, steps: number, gold: number) {
  return { phase, stageIndex: 0, gold, endless: null, route: { ...route, steps } };
}

/** Plays a whole run with the test bot. */
function playOut(seed: number, cfg: RunConfig): RunState {
  const rng = createSeededRng(seed);
  let { state: run } = createRun(cfg, rng);
  for (let guard = 0; guard < 20000 && run.phase !== 'victory' && run.phase !== 'defeat'; guard++) {
    const result = applyRunAction(run, botAction(run, cfg), cfg, rng);
    if (!result.ok) throw new Error(result.error);
    run = result.state;
  }
  return run;
}

describe('runEndlessEssence', () => {
  const floor3 = runConfigFor('apprentice', 3);
  const over = (phase: RunPhase, won: number) => ({ phase, endless: { won } });

  it('pays the RULES.md example: Endless steps 28-30 cleared on Floor 3, lost or ended', () => {
    const reward = { steps: 3, goldHeld: 0, gold: 0, fromSteps: 9, victory: 0, multiplier: 1.5, total: 13 };
    expect(runEndlessEssence(over('defeat', 3), floor3, ESSENCE, false)).toEqual(reward);
    expect(runEndlessEssence(over('victory', 3), floor3, ESSENCE, false)).toEqual(reward);
  });

  it('pays nothing while Endless goes on, for a run that never entered it, or for a seeded run', () => {
    for (const phase of ['battle', 'reward', 'shop'] as const) expect(runEndlessEssence(over(phase, 3), floor3, ESSENCE, false)).toBeNull();
    expect(runEndlessEssence({ phase: 'victory', endless: null }, floor3, ESSENCE, false)).toBeNull();
    expect(runEndlessEssence(over('defeat', 3), floor3, ESSENCE, true)).toBeNull();
  });
});

describe('runEssence', () => {
  it('pays a run going on to Endless exactly what finishing it would', () => {
    const on = { ...ended('reward', 27, 60), endless: { won: 0 } };
    expect(runEssence(on, config, ESSENCE, false)).toEqual(runEssence(ended('victory', 27, 60), config, ESSENCE, false));
  });

  it('never pays the win again when Endless ends', () => {
    for (const phase of ['victory', 'defeat'] as const) {
      expect(runEssence({ ...ended(phase, 30, 60), endless: { won: 3 } }, config, ESSENCE, false)).toBeNull();
    }
  });

  it('pays the RULES.md example for a win: 60 gold left', () => {
    expect(runEssence(ended('victory', 27, 60), config, ESSENCE, false)).toEqual({
      steps: 27,
      goldHeld: 60,
      gold: 12,
      fromSteps: 81,
      victory: 30,
      multiplier: 1,
      total: 123,
    });
  });

  it('pays the RULES.md example for a loss on step 8 with 20 gold left', () => {
    expect(runEssence(ended('defeat', 7, 20), config, ESSENCE, false)).toEqual({
      steps: 7,
      goldHeld: 20,
      gold: 4,
      fromSteps: 21,
      victory: 0,
      multiplier: 1,
      total: 25,
    });
  });

  it('rounds the gold share down, and a loss in fight 1 with no gold pays nothing', () => {
    expect(runEssence(ended('defeat', 2, 14), config, ESSENCE, false)?.gold).toBe(2);
    expect(runEssence(ended('defeat', 0, 0), config, ESSENCE, false)).toMatchObject({ steps: 0, total: 0 });
  });

  it('pays per fight won on a run without a map (the tutorial has none, but the rule stands)', () => {
    const fixed = { ...config, map: null };
    expect(runEssence({ phase: 'defeat', stageIndex: 4, gold: 0, endless: null, route: null }, fixed, ESSENCE, false)).toMatchObject({ steps: 4, fromSteps: 12 });
    expect(runEssence({ phase: 'victory', stageIndex: 14, gold: 0, endless: null, route: null }, fixed, ESSENCE, false)).toMatchObject({ steps: 15 });
  });

  it("multiplies the total by the Floor's multiplier, rounded down", () => {
    const floor3 = runConfigFor('apprentice', 3);
    expect(floor3.essenceMultiplier).toBe(1.5);
    // 123 × 1.5 = 184.5
    expect(runEssence(ended('victory', 27, 60), floor3, ESSENCE, false)).toMatchObject({ multiplier: 1.5, total: 184 });
    // 25 × 2 = 50
    expect(runEssence(ended('defeat', 7, 20), runConfigFor('apprentice', 5), ESSENCE, false)?.total).toBe(50);
  });

  it('pays nothing for a seeded run', () => {
    expect(runEssence(ended('victory', 27, 60), config, ESSENCE, true)).toBeNull();
    expect(runEssence(ended('defeat', 7, 20), config, ESSENCE, true)).toBeNull();
  });

  it('pays nothing while the run is still going', () => {
    for (const phase of ['battle', 'reward', 'shop'] as const) {
      expect(runEssence(ended(phase, 3, 50), config, ESSENCE, false), phase).toBeNull();
    }
  });

  it('counts fights from the real run, for every character', () => {
    for (const id of ['apprentice', 'tank', 'healer'] as const) {
      const cfg = runConfigFor(id);
      const run = playOut(3, cfg);
      const reward = runEssence(run, cfg, ESSENCE, false)!;
      expect(reward, id).not.toBeNull();
      const steps = run.phase === 'victory' ? 27 : run.route!.steps;
      expect(reward.fromSteps, id).toBe(steps * ESSENCE.perStep);
      expect(reward.total, id).toBe(reward.gold + reward.fromSteps + reward.victory);
    }
  }, 30_000); // Whole bot runs, a shop after every fight.
});

describe('calculateProgressionSummary', () => {
  // 5 Floors + 2 characters + 3 dice + 2 medal characters × 5 Floors + 2 achievements + 2 pets = 24 items.
  const catalogs = {
    floors: 5,
    characters: ['a', 'b'],
    dice: ['x', 'y', 'z'],
    medalCharacters: ['starter', 'a'],
    medalFloors: 5,
    achievements: ['p', 'q'],
    pets: ['cat', 'dog'],
  };
  const none = { floorsCleared: 0, unlocked: [], unlockedDice: [], characterFloorClears: {}, achievements: [], unlockedPets: [] };

  it('is 0% with nothing done', () => {
    expect(calculateProgressionSummary(none, catalogs)).toEqual({
      completedCount: 0,
      totalCount: 24,
      percentage: 0,
      breakdown: {
        floors: { done: 0, total: 5 },
        characters: { done: 0, total: 2 },
        dice: { done: 0, total: 3 },
        medals: { done: 0, total: 10 },
        flameForged: { done: 0, total: 0 },
        achievements: { done: 0, total: 2 },
        pets: { done: 0, total: 2 },
      },
    });
  });

  it('counts partial progress, medals, achievements, and pets included, and rounds down', () => {
    const summary = calculateProgressionSummary(
      {
        floorsCleared: 2,
        unlocked: ['starter', 'b'],
        unlockedDice: [],
        characterFloorClears: { starter: [1, 2], a: [1] },
        achievements: ['q', 'not-counted'],
        unlockedPets: ['dog', 'gone'],
      },
      catalogs,
    );
    expect(summary.breakdown.characters).toEqual({ done: 1, total: 2 });
    expect(summary.breakdown.medals).toEqual({ done: 3, total: 10 });
    expect(summary.breakdown.achievements).toEqual({ done: 1, total: 2 });
    expect(summary.breakdown.pets).toEqual({ done: 1, total: 2 });
    expect(summary.completedCount).toBe(8);
    // 8 of 24 is 33.3%.
    expect(summary.percentage).toBe(33);
  });

  it('ignores ids outside the catalog (the starter, removed content) and bad medals', () => {
    const summary = calculateProgressionSummary(
      {
        floorsCleared: 0,
        unlocked: ['starter', 'gone'],
        unlockedDice: ['old'],
        characterFloorClears: { gone: [1], a: [0, 6, 1.5, 2, 2] },
        achievements: [],
        unlockedPets: [],
      },
      catalogs,
    );
    expect(summary.completedCount).toBe(1);
    expect(summary.breakdown.medals.done).toBe(1);
  });

  it('only reads 100% once everything is done', () => {
    const allMedals = { starter: [1, 2, 3, 4, 5], a: [1, 2, 3, 4, 5] };
    const all = {
      floorsCleared: 5,
      unlocked: catalogs.characters,
      unlockedDice: catalogs.dice,
      characterFloorClears: allMedals,
      achievements: catalogs.achievements,
      unlockedPets: catalogs.pets,
    };
    expect(calculateProgressionSummary(all, catalogs).percentage).toBe(100);
    // 23 of 24 is 95.8%.
    expect(calculateProgressionSummary({ ...all, characterFloorClears: { ...allMedals, a: [1, 2, 3, 4] } }, catalogs).percentage).toBe(95);
    expect(calculateProgressionSummary({ ...all, achievements: ['p'] }, catalogs).percentage).toBe(95);
    expect(calculateProgressionSummary({ ...all, unlockedPets: ['cat'] }, catalogs).percentage).toBe(95);
    // 994 of 1000 is 99.4%: still not 100.
    const big = {
      floors: 5,
      characters: [],
      dice: Array.from({ length: 995 }, (_, i) => `d${i}`),
      medalCharacters: [],
      medalFloors: 5,
      achievements: [],
      pets: [],
    };
    expect(calculateProgressionSummary({ ...none, floorsCleared: 5, unlockedDice: big.dice.slice(1) }, big).percentage).toBe(99);
  });

  it('clamps the Floor count to the tower', () => {
    expect(calculateProgressionSummary({ ...none, floorsCleared: 9 }, catalogs).breakdown.floors.done).toBe(5);
  });

  describe('with a 10-Floor tower (Milestone 18)', () => {
    const tower = { ...catalogs, floors: 10 };

    it('counts Floors 1-5 as medals and Floors 6-10 as Flame-forged medals, each on its own', () => {
      const summary = calculateProgressionSummary(
        { ...none, floorsCleared: 7, characterFloorClears: { starter: [1, 6, 7], a: [8, 10, 11, 0] } },
        tower,
      );
      expect(summary.breakdown.floors).toEqual({ done: 7, total: 10 });
      expect(summary.breakdown.medals).toEqual({ done: 1, total: 10 });
      // A Flame-forged medal counts even without its Floor 1-5 medal (a: 8 and 10, without 3 and 5).
      expect(summary.breakdown.flameForged).toEqual({ done: 4, total: 10 });
      expect(summary.totalCount).toBe(10 + 2 + 3 + 10 + 10 + 2 + 2);
      expect(summary.completedCount).toBe(7 + 1 + 4);
    });

    it('reads 100% only with every Flame-forged medal too', () => {
      const tenFloors = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
      const all = {
        floorsCleared: 10,
        unlocked: tower.characters,
        unlockedDice: tower.dice,
        characterFloorClears: { starter: tenFloors, a: tenFloors },
        achievements: tower.achievements,
        unlockedPets: tower.pets,
      };
      expect(calculateProgressionSummary(all, tower).percentage).toBe(100);
      const missingOne = { ...all, characterFloorClears: { starter: tenFloors, a: tenFloors.slice(0, -1) } };
      expect(calculateProgressionSummary(missingOne, tower).percentage).toBe(97);
    });
  });

  it('is 0% for an empty catalog', () => {
    expect(
      calculateProgressionSummary(none, {
        floors: 0,
        characters: [],
        dice: [],
        medalCharacters: [],
        medalFloors: 5,
        achievements: [],
        pets: [],
      }).percentage,
    ).toBe(0);
  });
});

describe('recordCharacterFloorClear', () => {
  it('adds a Floor, sorted', () => {
    const clears = recordCharacterFloorClear<string, number>({ warrior: [3] }, 'warrior', 1);
    expect(clears).toEqual({ warrior: [1, 3] });
    expect(recordCharacterFloorClear<string, number>(clears, 'tank', 2)).toEqual({ warrior: [1, 3], tank: [2] });
  });

  it('keeps a repeat win as the same object', () => {
    const clears = { warrior: [1, 2] };
    expect(recordCharacterFloorClear<string, number>(clears, 'warrior', 2)).toBe(clears);
  });
});

describe('petAvailable (RULES.md §4, Pets)', () => {
  it('needs the achievement, and the paint when the pet names one', () => {
    const quill = { unlockAchievement: 'tower_climber' };
    const cinder = { unlockAchievement: 'trial_by_fire', requiredColor: 'gold' };
    expect(petAvailable(quill, [], ['red'])).toBe(false);
    expect(petAvailable(quill, ['tower_climber'], ['red'])).toBe(true);
    expect(petAvailable(cinder, ['trial_by_fire'], ['red', 'white', 'black'])).toBe(false);
    expect(petAvailable(cinder, [], ['gold'])).toBe(false);
    expect(petAvailable(cinder, ['trial_by_fire'], ['red', 'gold'])).toBe(true);
  });
});
