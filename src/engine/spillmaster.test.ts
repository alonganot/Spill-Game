import { describe, expect, it } from 'vitest';
import { characterFloor, CHARACTERS } from '../data/characters';
import { BASE_PALETTE, rainbowUnlockedFor, unlockedColorsFor, unlockedTertiariesFor, type FloorId } from '../data/floors';
import { runConfigFor } from '../data/run';
import { mixOptions } from './mixing';
import { createSeededRng } from './rng';
import { applyRunAction, createRun } from './run';
import { botAction } from './testBot';
import type { Color, RunAction, RunConfig, RunState } from './types';

// The Spillmaster as a playable character (Milestone 32, RULES.md §4, Characters): his Monochrome and Gilded Prism dice.

/** His run on `floor` as a player who could buy him (Floor 10 cleared) gets it. */
function realConfig(floor: FloorId): RunConfig {
  const cleared = characterFloor(CHARACTERS.spillmaster);
  return runConfigFor('spillmaster', floor, unlockedColorsFor(cleared), [], null, unlockedTertiariesFor(cleared), rainbowUnlockedFor(cleared));
}

/** Plays a whole bot run; an action the engine refuses fails the test. */
function play(config: RunConfig, seed: number): { run: RunState; actions: RunAction[] } {
  const rng = createSeededRng(seed);
  let run = createRun(config, rng, seed).state;
  const actions: RunAction[] = [];
  while (run.phase !== 'victory' && run.phase !== 'defeat') {
    if (actions.length > 20000) throw new Error(`seed ${seed}: run never ended`);
    const action = botAction(run, config);
    const result = applyRunAction(run, action, config, rng);
    if (!result.ok) throw new Error(`seed ${seed}: ${JSON.stringify(action)} failed with ${result.error}`);
    actions.push(action);
    run = result.state;
  }
  return { run, actions };
}

/** What two drops can make in his run. */
const makes = (config: RunConfig, a: Color, b: Color) => [...mixOptions(config.battle.recipes, a, b)].sort();

describe("the Spillmaster's dice", () => {
  it('roll White, Black, Gold, and Rainbow in fight 1, and nothing else', () => {
    // A run without a map starts in fight 1.
    const config = { ...realConfig(1), map: null };
    const rolled = new Set<Color>();
    for (let seed = 1; seed <= 50; seed++) for (const c of createRun(config, createSeededRng(seed)).state.battle!.pool) rolled.add(c);
    expect([...rolled].sort()).toEqual(['black', 'gold', 'rainbow', 'white']);
  });

  it('mix White and Black with each other and with Rainbow; Gold mixes with neither, nor with Rainbow', () => {
    const config = realConfig(1);
    expect(makes(config, 'white', 'black')).toEqual(['grey']);
    expect(makes(config, 'white', 'rainbow')).toEqual(['frost', 'grey', 'jade', 'pink']);
    expect(makes(config, 'black', 'rainbow')).toEqual(['blight', 'crimson', 'grey', 'navy']);
    for (const other of ['white', 'black', 'rainbow'] as const) expect(makes(config, 'gold', other), other).toEqual([]);
    expect(makes(config, 'rainbow', 'rainbow')).toEqual([]);
  });

  it('bring the Gold spells, and Rainbow pays for the Red, Blue, and Green ones', () => {
    const config = { ...realConfig(1), map: null };
    const { state } = createRun(config, createSeededRng(1));
    const cast = (pool: Color[], attackId: string) =>
      applyRunAction({ ...state, battle: { ...state.battle!, pool } }, { type: 'battle', action: { type: 'trigger', attackId } }, config, () => 0);
    const gold = config.battle.attacks.find((a) => Object.keys(a.cost).join() === 'gold')!;
    expect(cast(Array.from({ length: gold.cost.gold! }, () => 'gold'), gold.id).ok).toBe(true);
    expect(cast(['rainbow'], 'ember').ok).toBe(true);
    expect(cast(['gold'], 'ember').ok).toBe(false);
  });
});

describe("the Spillmaster's runs", () => {
  it.each([1, 10] as const)('the bot finishes them on Floor %s, with no refused action', { timeout: 30000 }, (floor) => {
    const config = realConfig(floor);
    const actions = [1, 2, 3, 4, 5, 6].flatMap((seed) => play(config, seed).actions);
    expect(actions.some((a) => a.type === 'battle' && a.action.type === 'mix' && a.action.colors.includes('rainbow'))).toBe(true);
  });

  it('from a typed seed: his own dice and their mixes, but no Rainbow or Gold to repaint with, and the same run every time', { timeout: 30000 }, () => {
    const config = runConfigFor('spillmaster', 1, BASE_PALETTE, [], null, [], false);
    expect(config).toMatchObject({ floor: 1, startingDice: CHARACTERS.spillmaster.dice, rainbowRepaintChance: 0, map: { rareEvent: null } });
    expect(config.repaintColors).toEqual(['red', 'blue', 'green']);
    expect(makes(config, 'white', 'rainbow')).toEqual(['frost', 'grey', 'jade', 'pink']);
    expect(play(config, 42)).toEqual(play(config, 42));
  });
});
