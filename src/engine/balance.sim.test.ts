import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_GOALS, ACHIEVEMENT_ORDER } from '../data/achievements';
import { DAILY_MODIFIERS, dailyConfig, type DailyModifierId } from '../data/daily';
import { CHARACTER_ORDER as EVERY_CHARACTER, characterFloor, CHARACTERS, type CharacterId } from '../data/characters';
import { arenaFor, FLOOR_ORDER, floorUnlocking, paintUnlockFloor, rainbowUnlockedFor, unlockedColorsFor, unlockedTertiariesFor, type FloorId } from '../data/floors';
import { BRUSH_ORDER, type BrushId } from '../data/brushes';
import { PET_ORDER, PETS, type PetId } from '../data/pets';
import { runConfigFor } from '../data/run';
import { VAULT_DIE_ORDER, vaultDieFloor } from '../data/vault';
import { createSeededRng } from './rng';
import { runAchievements, type RunStep } from './achievements';
import { gainBrush } from './brushes';
import { MASTERY_STATS } from '../data/mastery';
import { addMasteryGain, masteryGain, masteryLevel } from './mastery';
import { applyRunAction, createRun, runLength, runStep, runWon } from './run';
import { toughened } from './toughened';
import { botAction } from './testBot';
import type { AchievementId, CleanColor, RunConfig, RunState } from './types';

/** The characters the sim plays and averages: every one but the Spillmaster (Milestone 32), who is unbalanced by design. */
const CHARACTER_ORDER = EVERY_CHARACTER.filter((id) => id !== 'spillmaster');

/**
 * Seeded runs per check: 200 by default. `SPILL_BALANCE_SEEDS=50 npm run test:balance` gives a
 * quicker, noisier read; confirm a borderline result at 200 before tuning on it.
 */
const SEEDS = balanceSeeds(import.meta.env.SPILL_BALANCE_SEEDS);
/** Steps a won map run clears (Milestone 22: 3 Acts of 9). */
const RUN_STEPS = runLength(runConfigFor('apprentice'));
/** The last step of Act 2: a run past it reached Act 3. */
const ACT_3_FROM = (RUN_STEPS / 3) * 2;

function balanceSeeds(raw: unknown): number {
  if (raw === undefined || raw === '') return 200;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new Error(`SPILL_BALANCE_SEEDS must be a positive integer, got "${String(raw)}"`);
  return n;
}

interface Outcome {
  won: boolean;
  /** The step (1-based) the run ended on: a map run is 27 steps (Milestone 22), and a lost run ends on a fight node's step. */
  step: number;
}

/**
 * Plays one run with the bot; `onStep` sees every action that went through. `begin` changes the run before its first
 * step (a Brush or Mastery levels to start with).
 */
function playRun(seed: number, cfg: RunConfig, onStep?: (step: RunStep) => void, begin?: (run: RunState) => RunState): Outcome {
  const rng = createSeededRng(seed);
  let { state: run } = createRun(cfg, rng, seed);
  if (begin) run = begin(run);
  for (let guard = 0; guard < 20000 && run.phase !== 'victory' && run.phase !== 'defeat'; guard++) {
    const action = botAction(run, cfg);
    const result = applyRunAction(run, action, cfg, rng);
    if (!result.ok) throw new Error(`seed ${seed}: ${JSON.stringify(action)} failed with ${result.error}`);
    onStep?.({ before: run, after: result.state, action, events: result.events });
    run = result.state;
  }
  if (run.phase !== 'victory' && run.phase !== 'defeat') throw new Error(`seed ${seed}: run never ended`);
  return { won: run.phase === 'victory', step: runStep(run) };
}

/**
 * The config a player really gets on `floor`: the paints (and Tertiary colors) unlocked by reaching
 * it (Floors below cleared), and at least the ones the character needed to be
 * bought (the Healer needs White, so Floor 2 cleared; the Demon Black, Floor 3).
 * With `vault`, every vault die that progress allows is unlocked too (they all
 * need Floor 1 cleared, so a Floor 1 run with them is a replay of Floor 1).
 */
function realConfig(id: CharacterId, floor: FloorId, vault = false): RunConfig {
  const cleared = Math.max(floor - 1, characterFloor(CHARACTERS[id]));
  const dice = vault ? VAULT_DIE_ORDER.filter((d) => vaultDieFloor(d) <= Math.max(cleared, 1)) : [];
  return runConfigFor(id, floor, unlockedColorsFor(cleared), dice, null, unlockedTertiariesFor(cleared), rainbowUnlockedFor(cleared));
}

function winRate(cfg: RunConfig): number {
  let wins = 0;
  for (let seed = 1; seed <= SEEDS; seed++) if (playRun(seed, cfg).won) wins++;
  return wins / SEEDS;
}

/** Every seed's outcome on one config; `begin` as in `playRun`. */
function outcomesOf(cfg: RunConfig, begin?: (run: RunState) => RunState): Outcome[] {
  return Array.from({ length: SEEDS }, (_, i) => playRun(i + 1, cfg, undefined, begin));
}

function winShare(outcomes: readonly Outcome[]): number {
  return outcomes.filter((o) => o.won).length / outcomes.length;
}

/** The average number of steps cleared per run (27 for a win): how far the bot gets, even when it rarely wins. */
function depth(outcomes: readonly Outcome[]): number {
  return outcomes.reduce((sum, o) => sum + (o.won ? RUN_STEPS : o.step - 1), 0) / outcomes.length;
}

/** The largest share of runs lost on one step. */
function worstWall(outcomes: readonly Outcome[]): number {
  const losses = new Map<number, number>();
  for (const o of outcomes) if (!o.won) losses.set(o.step, (losses.get(o.step) ?? 0) + 1);
  return Math.max(0, ...losses.values()) / outcomes.length;
}

function lossHistogram(outcomes: readonly Outcome[]): string {
  const losses = new Map<number, number>();
  for (const o of outcomes) if (!o.won) losses.set(o.step, (losses.get(o.step) ?? 0) + 1);
  return [...losses.entries()].sort(([a], [b]) => a - b).map(([f, n]) => `${f}:${n}`).join(' ');
}

const pct = (r: number) => `${(r * 100).toFixed(1)}%`;

/** Arena 2's Floors (Milestone 18): 6-10. */
const ARENA_2_FLOORS = FLOOR_ORDER.filter((f) => arenaFor(f) === 2);

/**
 * Tier 2 characters that start with a vault die (Issue #17) are meant to be strong:
 * on Floors 1-2 they may win far more than the band allows (Support ~93%, Plaguemancer
 * ~62% on Floor 1 at 35 HP), and are only held to the floor of the band there. They
 * can't be bought before Floor 2 (Support) or Floor 3 (Plaguemancer) is cleared anyway;
 * their HP was tuned by their Floor 3-5 win rates instead (docs/history/PLAN-v1.md, Milestone 10.9).
 */
const STRONG_ON_EARLY_FLOORS: ReadonlySet<CharacterId> = new Set(['support', 'plaguemancer']);

// Every character is held to the same band on Floor 1, so none is a trap or a free win,
// with no vault dice and with every vault die its progress allows (Issue #15).
describe.each(CHARACTER_ORDER.flatMap((id) => [[id, false] as const, [id, true] as const]))('balance as the %s, vault dice %s (greedy bot over many seeded runs)', (id, vault) => {
  it('is hard: the bot wins only some runs, and losses spread over the later acts', () => {
    const outcomes = outcomesOf(realConfig(id, 1, vault));
    const wins = outcomes.filter((o) => o.won).length;
    const pastStep3 = outcomes.filter((o) => o.won || o.step > 3).length;
    const reachedAct3 = outcomes.filter((o) => o.won || o.step > ACT_3_FROM).length;

    console.log(
      `Balance (${id}${vault ? ', vault dice' : ''}): bot won ${wins}/${SEEDS} (${pct(wins / SEEDS)}); ` +
        `past step 3: ${pastStep3}; reached act 3: ${reachedAct3}; losses by step ${lossHistogram(outcomes)}`,
    );

    // Target 10-30% wins; the band is wider so small data tweaks don't break the test.
    // The ceiling went 35% -> 40% with the bigger reward Heal, then 55% with Paint Mastery's 5 colors a run
    // (Milestone 27, by the user's call: the Healer won 50% with 50 seeds).
    // The floor went 5% -> 3% in Issue #47, by the user's call: Stain second in its cycles hits the
    // weakest characters hardest (Warrior, Tank, Venom ~4% with 50 seeds), and the game is meant to be hard.
    expect(wins / SEEDS).toBeGreaterThanOrEqual(0.03);
    if (!STRONG_ON_EARLY_FLOORS.has(id)) expect(wins / SEEDS).toBeLessThanOrEqual(0.55);
    // The opening stays fair, and the run isn't decided by a single wall.
    expect(pastStep3 / SEEDS).toBeGreaterThanOrEqual(0.8);
    expect(worstWall(outcomes)).toBeLessThanOrEqual(0.4);
  }, 14_400_000);
});

// Each Floor is harder than the one below it, across both Arenas.
describe('Floors (greedy bot as the Apprentice)', () => {
  it.each([false, true])('win rates fall Floor by Floor (vault dice %s)', (vault) => {
    const byFloor = FLOOR_ORDER.map((floor) => outcomesOf(realConfig('apprentice', floor, vault)));
    const rates = byFloor.map(winShare);
    const depths = byFloor.map(depth);
    const depthOf = (f: FloorId) => depths[FLOOR_ORDER.indexOf(f)]!;
    console.log(
      `Floors (Apprentice${vault ? ', vault dice' : ''}): ${rates.map((r, i) => `F${i + 1} ${pct(r)}`).join(', ')}\n` +
        `  steps cleared per run: ${depths.map((d, i) => `F${i + 1} ${d.toFixed(2)}`).join(', ')}\n` +
        ARENA_2_FLOORS.map((f) => `  F${f} losses by step ${lossHistogram(byFloor[FLOOR_ORDER.indexOf(f)]!)}`).join('\n'),
    );
    // Seeded runs are noisy (fewer than 200 even more so), so a Floor may beat the one below by a few points.
    // 3 -> 5 points in Issue #36: Dirty paint hurt Floor 2 more than Floor 3 with vault dice (12.5% -> 16%), and
    // playtesters win far more than the bot, so the sweep only catches a Floor that is clearly easier.
    for (let i = 1; i < rates.length; i++) expect(rates[i]!, `Floor ${i + 1}`).toBeLessThanOrEqual(rates[i - 1]! + 0.05);
    // 8 -> 3 points in Issue #47: earlier Stains pulled Floor 1 down (vault dice 12% -> 6% with 50 seeds).
    expect(rates[0]! - rates[FLOOR_ORDER.indexOf(5)]!, 'Floor 5 is much harder than Floor 1').toBeGreaterThanOrEqual(0.03);
    // Arena 2 (Milestone 18): the bot barely wins Floor 5, so Arena 2 is held to how far the bot gets (steps cleared
    // per run, 27 for a win; fights won per run before Milestone 22) instead of its win rate. Each Floor
    // may beat the one below only by noise, and Floor 6 opens the Arena without a cliff after Floor 5.
    for (const f of ARENA_2_FLOORS) {
      expect(depthOf(f), `Floor ${f} gets further than Floor ${f - 1}`).toBeLessThanOrEqual(depthOf((f - 1) as FloorId) + ARENA_2_DEPTH_NOISE);
    }
    expect(depthOf(5) - depthOf(6), 'Floor 6 is a cliff after Floor 5').toBeLessThanOrEqual(ARENA_2_OPENING_DROP);
  }, 14_400_000);
});

// Milestone 22.4 Stage 3: the Arena 2 bands count steps cleared (27 a won run) instead of fights won (15), so each
// was scaled by about 27/15 from its 15-fight value (0.3, 1.5, 0.25, 1). The first went from 0.55 to 0.7 with Paint
// Mastery (Milestone 27).
/** Steps cleared per run an Arena 2 Floor may beat the one below by (seed noise; the Apprentice alone is noisier). */
const ARENA_2_DEPTH_NOISE = 0.7;
/** At most this many fewer steps cleared per run on Floor 6 than on Floor 5 (the Apprentice). */
const ARENA_2_OPENING_DROP = 2.7;
/** Averaged over the characters, at most this much further on an Arena 2 Floor than on the one below (seed noise). */
const ARENA_2_AVERAGE_NOISE = 0.45;
/** Averaged over the characters, at least this many fewer steps cleared per run on Floor 10 than on Floor 6. */
const ARENA_2_SUMMIT_DROP = 1.8;
/** No single Arena 2 step takes more than this share of a character's runs (Floor 1's band is 40%). */
const ARENA_2_MAX_WALL = 0.5;

/**
 * Arena 2 (Milestone 18.3): what a player who got there really plays, every character with every vault die
 * and every paint its Floor allows. Averaged over the characters (Support and Plaguemancer left out, as on
 * Floor 1), each Floor gets the bot less far than the one below, the summit clearly so, and no fight is a
 * wall that ends most of a character's runs. Win rates are reported, not held to a band (see the Floors sweep).
 */
describe('Arena 2 (greedy bot, every character, vault dice)', () => {
  it('each Floor is harder than the one below, and no fight is a wall', () => {
    const rows: string[] = [];
    const depths = new Map<FloorId, number[]>();
    const wins = new Map<FloorId, number[]>();
    const walls: string[] = [];
    for (const floor of ARENA_2_FLOORS) {
      for (const id of CHARACTER_ORDER) {
        const outcomes = outcomesOf(realConfig(id, floor, true));
        const wall = worstWall(outcomes);
        rows.push(`  F${floor} ${id}: won ${pct(winShare(outcomes))}, steps cleared ${depth(outcomes).toFixed(2)}, worst step ${pct(wall)}; losses by step ${lossHistogram(outcomes)}`);
        if (STRONG_ON_EARLY_FLOORS.has(id)) continue;
        depths.set(floor, [...(depths.get(floor) ?? []), depth(outcomes)]);
        wins.set(floor, [...(wins.get(floor) ?? []), winShare(outcomes)]);
        if (wall > ARENA_2_MAX_WALL) walls.push(`${id} F${floor} ${pct(wall)}`);
      }
    }
    const average = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const avgDepth = (f: FloorId) => average(depths.get(f)!);
    console.log(
      `Arena 2 (vault dice, ${SEEDS} seeds):\n${rows.join('\n')}\n  average (without ${[...STRONG_ON_EARLY_FLOORS].join(', ')}): ` +
        ARENA_2_FLOORS.map((f) => `F${f} won ${pct(average(wins.get(f)!))}, steps cleared ${avgDepth(f).toFixed(2)}`).join('; '),
    );
    for (const f of ARENA_2_FLOORS.slice(1)) {
      expect(avgDepth(f), `Floor ${f} gets further than Floor ${f - 1}`).toBeLessThanOrEqual(avgDepth((f - 1) as FloorId) + ARENA_2_AVERAGE_NOISE);
    }
    expect(avgDepth(6) - avgDepth(10), 'Floor 10 is much harder than Floor 6').toBeGreaterThanOrEqual(ARENA_2_SUMMIT_DROP);
    expect(walls, 'a single fight ends most runs').toEqual([]);
  }, 14_400_000);
});

/**
 * A pet's Floor 1 config for a character (Milestone 17): like `realConfig` with no vault dice, but
 * with the paint the pet needs unlocked too (Cinder needs Gold, so Floor 4 cleared; Snare the Tertiary Yellow,
 * so Floor 5). The baseline
 * it's compared against is the same config with no pet, so only the pet differs.
 */
function petConfig(id: CharacterId, pet: PetId | null, gateOf: PetId | null = pet): RunConfig {
  const gate = gateOf === null ? undefined : PETS[gateOf].requiredColor;
  const cleared = Math.max(characterFloor(CHARACTERS[id]), gate ? floorUnlocking(gate) : 0);
  return runConfigFor(id, 1, unlockedColorsFor(cleared), [], pet, unlockedTertiariesFor(cleared), rainbowUnlockedFor(cleared));
}

/**
 * Pets are side-grades (RULES.md §4, Pets): averaged over the characters, each pet must raise the
 * bot's Floor 1 win rate (none is useless) but not by so much that it's a must-pick. Support and
 * Plaguemancer win most Floor 1 runs with or without a pet, so they're reported but not averaged.
 * The bot uses every pet (it arms Scrape and fires Hum), though less cleverly than a player.
 */
const PET_GAIN_MIN = 0;
// Loose on purpose (Milestone 17): Cinder's Bounty gold and Prism Beetle's extra drop sit near +30,
// kept as they are because later Floors will make the game harder.
const PET_GAIN_MAX = 0.35;
// Pets held only to the cap on Floor 1. Snare (Milestone 21) pays off on skips, and the Floor 1 bot casts
// few Silence, Slow, or Scare spells, so it sits below no pet there (-4.0 points at 5 damage, 200 seeds).
// Later Floors bring many more skips; it's reported like the others. Scrape and Hum (Milestone 22.4) stayed
// near 0 even after their buffs (-0.2 and -1.3 points): the greedy bot plays them less well than a player
// would, so their numbers wait on player feedback after launch.
const PETS_FOR_LATER_FLOORS: ReadonlySet<PetId> = new Set(['snare', 'scrape', 'hum']);

describe('pets (greedy bot, Floor 1, no vault dice)', () => {
  it('each pet helps a little, and none is a must-pick', () => {
    const rows: string[] = [];
    const gains = new Map<PetId, number[]>();
    for (const id of CHARACTER_ORDER) {
      const baselines = new Map<string, number>();
      const cells: string[] = [];
      for (const pet of PET_ORDER) {
        const gateKey = PETS[pet].requiredColor ?? '';
        if (!baselines.has(gateKey)) baselines.set(gateKey, winRate(petConfig(id, null, pet)));
        const base = baselines.get(gateKey)!;
        const gain = winRate(petConfig(id, pet)) - base;
        if (!STRONG_ON_EARLY_FLOORS.has(id)) gains.set(pet, [...(gains.get(pet) ?? []), gain]);
        cells.push(`${pet} ${gain >= 0 ? '+' : ''}${(gain * 100).toFixed(1)}`);
      }
      rows.push(`  ${id} (no pet ${(baselines.get('')! * 100).toFixed(1)}%): ${cells.join(', ')}`);
    }
    const average = (pet: PetId) => {
      const g = gains.get(pet)!;
      return g.reduce((a, b) => a + b, 0) / g.length;
    };
    console.log(
      `Pets (win-rate change in points vs no pet, ${SEEDS} seeds):\n${rows.join('\n')}\n` +
        `  average (without ${[...STRONG_ON_EARLY_FLOORS].join(', ')}): ` +
        PET_ORDER.map((p) => `${p} ${(average(p) * 100).toFixed(1)}`).join(', '),
    );
    for (const pet of PET_ORDER) {
      if (!PETS_FOR_LATER_FLOORS.has(pet)) expect(average(pet), `${pet} is useless`).toBeGreaterThan(PET_GAIN_MIN);
      expect(average(pet), `${pet} is a must-pick`).toBeLessThanOrEqual(PET_GAIN_MAX);
    }
  }, 14_400_000);
});

/** Averaged over the characters, a Brush the run starts with must raise the bot's Floor 1 win rate by more than this (none useless)... */
const BRUSH_GAIN_MIN = 0;
/**
 * ...and by at most this much (none a must-pick): a little over the pets' cap, since a Brush held from step 1 is its
 * best case (a run finds its Brushes as it goes). 37 points since Milestone 22.4, where Fresh Bristles sat at 35.
 */
const BRUSH_GAIN_MAX = 0.37;

/**
 * Brushes (Milestone 22.4, RULES.md §4 Brushes): each Brush given to a run at its start, against the same runs
 * without it (Floor 1, no vault dice, no pet; the run can still find the other Brushes). Averaged over the characters
 * (Support and Plaguemancer reported, not averaged), none is useless and none a must-pick.
 */
describe('Brushes (greedy bot, Floor 1, no vault dice)', () => {
  it('each Brush helps, and none is a must-pick', () => {
    const rows: string[] = [];
    const gains = new Map<BrushId, number[]>();
    for (const id of CHARACTER_ORDER) {
      const cfg = realConfig(id, 1);
      const rate = (brush?: BrushId) => {
        let wins = 0;
        for (let seed = 1; seed <= SEEDS; seed++) if (playRun(seed, cfg, undefined, brush && ((run) => gainBrush(run, cfg, brush))).won) wins++;
        return wins / SEEDS;
      };
      const base = rate();
      const cells = BRUSH_ORDER.map((brush) => {
        const gain = rate(brush) - base;
        if (!STRONG_ON_EARLY_FLOORS.has(id)) gains.set(brush, [...(gains.get(brush) ?? []), gain]);
        return `${brush} ${gain >= 0 ? '+' : ''}${(gain * 100).toFixed(1)}`;
      });
      rows.push(`  ${id} (no Brush to start ${pct(base)}): ${cells.join(', ')}`);
    }
    const average = (brush: BrushId) => {
      const g = gains.get(brush)!;
      return g.reduce((a, b) => a + b, 0) / g.length;
    };
    console.log(
      `Brushes (win-rate change in points vs none to start, ${SEEDS} seeds):\n${rows.join('\n')}\n` +
        `  average (without ${[...STRONG_ON_EARLY_FLOORS].join(', ')}): ` +
        BRUSH_ORDER.map((b) => `${b} ${(average(b) * 100).toFixed(1)}`).join(', '),
    );
    for (const brush of BRUSH_ORDER) {
      expect(average(brush), `${brush} is useless`).toBeGreaterThan(BRUSH_GAIN_MIN);
      expect(average(brush), `${brush} is a must-pick`).toBeLessThanOrEqual(BRUSH_GAIN_MAX);
    }
  }, 14_400_000);
});

/** The levels each Mastery stat is given at the start: a first one, a good run's, and a run built around it. */
const STAT_LEVELS = [1, 3, 6] as const;

/**
 * Each Paint Mastery stat (Milestone 27, RULES.md §4) given to a run at its start, a few levels at a time, against the
 * same runs without it (Floor 1, no vault dice, no pet; the run still levels up its own Mastery colors). Each stat is played with
 * its color's paint unlocked, like Cinder and its Gold. Averaged over the characters (Support and Plaguemancer left out).
 */
describe('Mastery stats (greedy bot, Floor 1, no vault dice)', () => {
  /** The runs without the stat, by character and Floors cleared: most colors share them. */
  const baselines = new Map<string, Outcome[]>();
  it.each(Object.keys(MASTERY_STATS) as CleanColor[])('%s', (color) => {
    const { stat } = MASTERY_STATS[color];
    const wins = STAT_LEVELS.map(() => [] as number[]);
    const depths = STAT_LEVELS.map(() => [] as number[]);
    const bases: number[] = [];
    for (const id of CHARACTER_ORDER) {
      if (STRONG_ON_EARLY_FLOORS.has(id)) continue;
      const cleared = Math.max(characterFloor(CHARACTERS[id]), paintUnlockFloor(color));
      const cfg = runConfigFor(id, 1, unlockedColorsFor(cleared), [], null, unlockedTertiariesFor(cleared), rainbowUnlockedFor(cleared));
      const rules = cfg.mastery!;
      const key = `${id} ${cleared}`;
      const base = baselines.get(key) ?? outcomesOf(cfg);
      baselines.set(key, base);
      bases.push(winShare(base));
      STAT_LEVELS.forEach((level, i) => {
        const drops = { [color]: level * rules.thresholds[rules.stats[color].tier] };
        const outcomes = outcomesOf(cfg, (run) => addMasteryGain(run, { limit: 1, counted: [0], drops, levelUps: [] }, cfg));
        wins[i]!.push(winShare(outcomes) - winShare(base));
        depths[i]!.push(depth(outcomes) - depth(base));
      });
    }
    const average = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const signed = (n: number, digits: number) => `${n >= 0 ? '+' : ''}${n.toFixed(digits)}`;
    console.log(
      `Mastery stat ${stat} (${color}, base ${pct(average(bases))}, ${SEEDS} seeds): ` +
        STAT_LEVELS.map((level, i) => `L${level} ${signed(average(wins[i]!) * 100, 1)} pts, ${signed(average(depths[i]!), 2)} steps`).join('; '),
    );
    // Not useless at level 3, and no must-pick at level 1. Luck may pass the cap: its Violet is the dearest paint there is.
    expect(average(wins[1]!), `${stat} is useless`).toBeGreaterThanOrEqual(0);
    if (stat !== 'luck') expect(average(wins[0]!), `${stat} is a must-pick`).toBeLessThanOrEqual(0.4);
  }, 14_400_000);
});

/** The step each winning run's Endless ended on (Endless starts at step 28), over every character with vault dice (Endless always ends in a loss). */
function endlessEnds(floor: FloorId, ease: number): number[] {
  const ends: number[] = [];
  for (const id of CHARACTER_ORDER) {
    const real = realConfig(id, floor, true);
    const cfg: RunConfig = {
      ...real,
      encounters: real.encounters.map((slot) => ({ ...slot, groups: slot.groups.map((g) => g.map((e) => toughened(e, ease, ease))) })),
    };
    for (let seed = 1; seed <= SEEDS; seed++) {
      const rng = createSeededRng(seed);
      let { state: run } = createRun(cfg, rng, seed);
      for (let guard = 0; guard < 40000 && run.phase !== 'victory' && run.phase !== 'defeat'; guard++) {
        const action = botAction(run, cfg, { endless: true });
        const result = applyRunAction(run, action, cfg, rng);
        if (!result.ok) throw new Error(`${id} F${floor} seed ${seed}: ${JSON.stringify(action)} failed with ${result.error}`);
        run = result.state;
      }
      if (run.phase !== 'defeat') throw new Error(`${id} F${floor} seed ${seed}: run never ended`);
      if (runWon(run)) ends.push(runStep(run));
    }
  }
  return ends.sort((a, b) => a - b);
}

/** Enemies at this share of their strength in steps 1-27 (Endless stays at full strength), so the bot wins often enough on every Floor. */
const ENDLESS_EASE = 0.55;

/**
 * The step a typical winning run's Endless ends on (Endless starts at step 28): 4 to 18 Endless steps, so within
 * its first two maps. Before Milestone 22 it was fights 18-25 (3 to 10 Endless fights); a step is a fight only
 * about two times in three.
 */
const ENDLESS_END_MIN = 31;
const ENDLESS_END_MAX = 45;

/**
 * The Floors Endless's band holds. From Floor 5 up the bot can hardly win a full-strength Act 3 fight, so its
 * Endless ends in its first few steps whatever the climb: those Floors are only reported.
 */
const ENDLESS_BAND_FLOORS: readonly FloorId[] = [1, 2, 3, 4];

/**
 * Endless Mode (Milestone 20): a typical winning run should end around steps 31-45. The bot hardly wins
 * the higher Floors, so besides its real wins ("real") each Floor is also read with steps 1-27 eased
 * ("eased"), which is what the band holds: the median winning run's last step.
 */
describe('Endless Mode (greedy bot, every character, vault dice)', () => {
  it('a typical winning run ends around steps 31-45', () => {
    const at = (ends: readonly number[], q: number) => ends[Math.min(ends.length - 1, Math.floor(ends.length * q))];
    const line = (ends: readonly number[]) =>
      ends.length === 0 ? 'no wins' : `${ends.length} wins, ends at median ${at(ends, 0.5)} (10% ${at(ends, 0.1)}, 25% ${at(ends, 0.25)}, 75% ${at(ends, 0.75)}, 90% ${at(ends, 0.9)}, max ${ends.at(-1)})`;
    const medians = new Map<FloorId, number>();
    const rows: string[] = [];
    for (const floor of FLOOR_ORDER) {
      const eased = endlessEnds(floor, ENDLESS_EASE);
      rows.push(`  F${floor} real: ${line(endlessEnds(floor, 1))}\n  F${floor} eased: ${line(eased)}`);
      const median = at(eased, 0.5);
      if (median !== undefined) medians.set(floor, median);
    }
    console.log(`Endless (${SEEDS} seeds per character):\n${rows.join('\n')}`);
    for (const floor of ENDLESS_BAND_FLOORS) {
      expect(medians.get(floor), `Floor ${floor}`).toBeGreaterThanOrEqual(ENDLESS_END_MIN);
      expect(medians.get(floor), `Floor ${floor}`).toBeLessThanOrEqual(ENDLESS_END_MAX);
    }
  }, 21_600_000);
});

/** Averaged over the characters, each modifier's Floor 1 win rate stays inside this band: never hopeless, never a given. */
const DAILY_WIN_MIN = 0.03;
const DAILY_WIN_MAX = 0.9;

/**
 * The Daily Challenge's modifiers (Milestone 20) against the same runs without one, on Floor 1 with the
 * paints a daily there gives (no vault dice; a daily's pet is left out, so only the modifier differs). Support and Plaguemancer are reported, not averaged.
 */
describe('Daily Challenge modifiers (greedy bot, Floor 1)', () => {
  it('none is hopeless or a sure win', () => {
    const rows: string[] = [];
    const rates = new Map<DailyModifierId | 'none', number[]>();
    const depths = new Map<DailyModifierId | 'none', number[]>();
    for (const id of CHARACTER_ORDER) {
      const base = runConfigFor(id, 1, unlockedColorsFor(0), [], null, unlockedTertiariesFor(0), rainbowUnlockedFor(0));
      const cells = (['none', ...DAILY_MODIFIERS] as const).map((modifier) => {
        const outcomes = outcomesOf(modifier === 'none' ? base : dailyConfig(base, modifier));
        if (!STRONG_ON_EARLY_FLOORS.has(id)) {
          rates.set(modifier, [...(rates.get(modifier) ?? []), winShare(outcomes)]);
          depths.set(modifier, [...(depths.get(modifier) ?? []), depth(outcomes)]);
        }
        return `${modifier} ${pct(winShare(outcomes))} (${depth(outcomes).toFixed(1)})`;
      });
      rows.push(`  ${id}: ${cells.join(', ')}`);
    }
    const average = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    console.log(
      `Daily modifiers (win rate, steps cleared per run, ${SEEDS} seeds):\n${rows.join('\n')}\n  average (without ${[...STRONG_ON_EARLY_FLOORS].join(', ')}): ` +
        [...rates].map(([m, r]) => `${m} ${pct(average(r))} (${average(depths.get(m)!).toFixed(1)})`).join(', '),
    );
    for (const modifier of DAILY_MODIFIERS) {
      expect(average(rates.get(modifier)!), modifier).toBeGreaterThanOrEqual(DAILY_WIN_MIN);
      expect(average(rates.get(modifier)!), modifier).toBeLessThanOrEqual(DAILY_WIN_MAX);
    }
  }, 14_400_000);
});

/**
 * Not a balance band: how many Mastery levels a run makes, how long its fights last, and how often the drop limit holds
 * drops back (Milestone 27, RULES.md §4 Paint Mastery).
 */
describe('Paint Mastery (greedy bot, report only)', () => {
  it('reports levels per run, fight length, and what the drop limit cuts', () => {
    const rows: string[] = [];
    const mean = (xs: readonly number[]) => (xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length);
    const at = (xs: readonly number[], q: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * q))] ?? 0;
    for (const floor of [1, 5] as const) {
      const all = { levels: [] as number[], wonLevels: [] as number[], turns: [] as number[], capped: 0, left: 0, counted: 0 };
      const byStat = new Map<string, number>();
      for (const id of CHARACTER_ORDER) {
        const cfg = realConfig(id, floor, true);
        const rules = cfg.mastery!;
        const levels: number[] = [];
        const turns: number[] = [];
        for (let seed = 1; seed <= SEEDS; seed++) {
          let last: RunState | null = null;
          const { won } = playRun(seed, cfg, ({ before, after }) => {
            last = after;
            const battle = after.battle;
            if (battle?.phase !== 'victory' || before.battle?.phase === 'victory') return;
            turns.push(battle.turn);
            const left = battle.pool.filter((c) => c !== 'dirty').length;
            const counted = masteryGain(after, cfg)!.counted.length;
            all.left += left;
            all.counted += counted;
            if (left > counted) all.capped++;
          });
          let sum = 0;
          for (const [color, drops] of Object.entries((last as RunState | null)?.paintMastery ?? {})) {
            const level = masteryLevel(color as CleanColor, drops, rules);
            const { stat } = rules.stats[color as CleanColor];
            sum += level;
            byStat.set(stat, (byStat.get(stat) ?? 0) + level);
          }
          levels.push(sum);
          if (won) all.wonLevels.push(sum);
        }
        all.levels.push(...levels);
        all.turns.push(...turns);
        rows.push(`  F${floor} ${id}: ${mean(levels).toFixed(1)} levels a run (max ${Math.max(...levels)}), fights won on turn ${mean(turns).toFixed(1)}`);
      }
      const runs = all.levels.length;
      const perTurn = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => `${t}:${pct(all.turns.filter((x) => (t === 10 ? x >= t : x === t)).length / all.turns.length)}`);
      rows.push(
        `  F${floor} all: ${mean(all.levels).toFixed(1)} levels a run, ${mean(all.wonLevels).toFixed(1)} in a won run (${all.wonLevels.length}/${runs}); ` +
          `won on turn ${mean(all.turns).toFixed(1)} (median ${at(all.turns, 0.5)}, 90% ${at(all.turns, 0.9)}, max ${at(all.turns, 1)}); by turn (10 is 10+) ${perTurn.join(' ')}\n` +
          `    clean drops left ${(all.left / all.turns.length).toFixed(2)} a win, ${(all.counted / all.turns.length).toFixed(2)} counted; the limit cut some in ${pct(all.capped / all.turns.length)} of wins\n` +
          `    levels a run by stat: ${[...byStat].sort((a, b) => b[1] - a[1]).map(([s, n]) => `${s} ${(n / runs).toFixed(2)}`).join(', ')}`,
      );
    }
    console.log(`Paint Mastery (vault dice, ${SEEDS} seeds per character):\n${rows.join('\n')}`);
    expect(rows.length).toBeGreaterThan(0);
  }, 14_400_000);
});

// Not a balance band: a report of how often the bot earns each in-run achievement (Milestone 16),
// so one nobody can earn is caught before it ships to Steam. Progress achievements come from the
// meta save, not a run, so they aren't here. The bot plays greedily and never aims for a feat, so
// a rare one here may still be easy on purpose; only one that never fires gets a closer look.
// Milestone 16 (7,200 runs): the bot never earns the run-long "without" goals (it always shops,
// mixes, spends every paint, and gains Block), Penny Pincher (it spends its gold), One-Color Wonder,
// or Fortress (it casts Block a spell at a time; Prism 20 + Aegis+ 20 + Tidal Wall+ 14 is one
// turn's way to 50). All of them need a player who plays for them, which is the point.
describe('achievement reachability (greedy bot, report only)', () => {
  it('counts the runs that earn each run achievement, over every character', () => {
    const runs = new Map<AchievementId, number>();
    let total = 0;
    // Floor 1 for every character, plus Floor 5 (every paint, Gold's Bounty included).
    const floors: FloorId[] = [1, 5];
    for (const id of CHARACTER_ORDER) {
      for (const [vault, floor] of floors.flatMap((f) => [[false, f], [true, f]] as const)) {
        const cfg = realConfig(id, floor, vault);
        for (let seed = 1; seed <= SEEDS; seed++) {
          const earned = new Set<AchievementId>();
          playRun(seed, cfg, (step) => {
            for (const a of runAchievements(step, cfg, ACHIEVEMENT_GOALS)) earned.add(a);
          });
          for (const a of earned) runs.set(a, (runs.get(a) ?? 0) + 1);
          total++;
        }
      }
    }
    const progress = new Set<AchievementId>([
      'tower_climber',
      'pure_light',
      'dark_abyss',
      'golden_touch',
      'master_of_the_spectrum',
      'full_roster',
      'workshop_completionist',
      'chroma_champion',
      'essence_millionaire',
      'chroma_leviathan_slayer',
      'flame_forged_champion',
      'daily_devotee',
      'daily_streak',
      'best_friends',
    ]);
    const inRun = ACHIEVEMENT_ORDER.filter((a) => !progress.has(a));
    const never = inRun.filter((a) => !runs.has(a));
    console.log(
      `Achievements (bot runs out of ${total}): ` + inRun.map((a) => `${a} ${runs.get(a) ?? 0}`).join(', ') +
        (never.length > 0 ? `
Never earned by the bot: ${never.join(', ')}` : ''),
    );
    // A sanity check on the wiring only: the bot wins runs, so some achievements must fire.
    expect(runs.size).toBeGreaterThan(0);
  }, 14_400_000);
});
