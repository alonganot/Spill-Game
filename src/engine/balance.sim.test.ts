import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_GOALS, ACHIEVEMENT_ORDER } from '../data/achievements';
import { CHARACTER_ORDER, characterFloor, CHARACTERS, type CharacterId } from '../data/characters';
import { FLOOR_ORDER, floorUnlocking, unlockedColorsFor, unlockedTertiariesFor, type FloorId } from '../data/floors';
import { PET_ORDER, PETS, type PetId } from '../data/pets';
import { runConfigFor } from '../data/run';
import { VAULT_DIE_ORDER, vaultDieFloor } from '../data/vault';
import { createSeededRng } from './rng';
import { runAchievements, type RunStep } from './achievements';
import { applyRunAction, createRun } from './run';
import { botAction } from './testBot';
import type { AchievementId, RunConfig } from './types';

/**
 * Seeded runs per check: 200 by default. `SPILL_BALANCE_SEEDS=50 npm run test:balance` gives a
 * quicker, noisier read; confirm a borderline result at 200 before tuning on it.
 */
const SEEDS = balanceSeeds(import.meta.env.SPILL_BALANCE_SEEDS);

function balanceSeeds(raw: unknown): number {
  if (raw === undefined || raw === '') return 200;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) throw new Error(`SPILL_BALANCE_SEEDS must be a positive integer, got "${String(raw)}"`);
  return n;
}

interface Outcome {
  won: boolean;
  /** The fight (1-based) the run ended on. */
  fight: number;
}

/** Plays one run with the bot; `onStep` sees every action that went through. */
function playRun(seed: number, cfg: RunConfig, onStep?: (step: RunStep) => void): Outcome {
  const rng = createSeededRng(seed);
  let { state: run } = createRun(cfg, rng);
  for (let guard = 0; guard < 20000 && run.phase !== 'victory' && run.phase !== 'defeat'; guard++) {
    const action = botAction(run, cfg);
    const result = applyRunAction(run, action, cfg, rng);
    if (!result.ok) throw new Error(`seed ${seed}: ${JSON.stringify(action)} failed with ${result.error}`);
    onStep?.({ before: run, after: result.state, action, events: result.events });
    run = result.state;
  }
  if (run.phase !== 'victory' && run.phase !== 'defeat') throw new Error(`seed ${seed}: run never ended`);
  return { won: run.phase === 'victory', fight: run.stageIndex + 1 };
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
  return runConfigFor(id, floor, unlockedColorsFor(cleared), dice, null, unlockedTertiariesFor(cleared));
}

function winRate(cfg: RunConfig): number {
  let wins = 0;
  for (let seed = 1; seed <= SEEDS; seed++) if (playRun(seed, cfg).won) wins++;
  return wins / SEEDS;
}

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
    const cfg = realConfig(id, 1, vault);
    const outcomes = Array.from({ length: SEEDS }, (_, i) => playRun(i + 1, cfg));
    const wins = outcomes.filter((o) => o.won).length;
    const lossesByFight = new Map<number, number>();
    for (const o of outcomes) if (!o.won) lossesByFight.set(o.fight, (lossesByFight.get(o.fight) ?? 0) + 1);
    const pastFight3 = outcomes.filter((o) => o.won || o.fight > 3).length;
    const reachedAct3 = outcomes.filter((o) => o.won || o.fight > 10).length;

    const histogram = [...lossesByFight.entries()].sort(([a], [b]) => a - b).map(([f, n]) => `${f}:${n}`).join(' ');
    console.log(
      `Balance (${id}${vault ? ', vault dice' : ''}): bot won ${wins}/${SEEDS} (${((wins / SEEDS) * 100).toFixed(1)}%); ` +
        `past fight 3: ${pastFight3}; reached act 3: ${reachedAct3}; losses by fight ${histogram}`,
    );

    // Target 10-30% wins; the band is wider so small data tweaks don't break the test.
    // The ceiling went 35% -> 40% with the bigger reward Heal (the Healer lands near 38%).
    // The floor went 5% -> 3% in Issue #47, by the user's call: Stain second in its cycles hits the
    // weakest characters hardest (Warrior, Tank, Venom ~4% with 50 seeds), and the game is meant to be hard.
    expect(wins / SEEDS).toBeGreaterThanOrEqual(0.03);
    if (!STRONG_ON_EARLY_FLOORS.has(id)) expect(wins / SEEDS).toBeLessThanOrEqual(0.4);
    // The opening stays fair, and the run isn't decided by a single wall.
    expect(pastFight3 / SEEDS).toBeGreaterThanOrEqual(0.8);
    expect(Math.max(...lossesByFight.values()) / SEEDS).toBeLessThanOrEqual(0.4);
  }, 60_000);
});

// Each Floor is harder than the one below it, and the top one can still be won.
describe('Floors (greedy bot as the Apprentice)', () => {
  it.each([false, true])('win rates fall Floor by Floor (vault dice %s)', (vault) => {
    const rates = FLOOR_ORDER.map((floor) => winRate(realConfig('apprentice', floor, vault)));
    console.log(`Floors (Apprentice${vault ? ', vault dice' : ''}): ${rates.map((r, i) => `F${i + 1} ${(r * 100).toFixed(1)}%`).join(', ')}`);
    // Seeded runs are noisy (fewer than 200 even more so), so a Floor may beat the one below by a few points.
    // 3 -> 5 points in Issue #36: Dirty paint hurt Floor 2 more than Floor 3 with vault dice (12.5% -> 16%), and
    // playtesters win far more than the bot, so the sweep only catches a Floor that is clearly easier.
    for (let i = 1; i < rates.length; i++) expect(rates[i]!, `Floor ${i + 1}`).toBeLessThanOrEqual(rates[i - 1]! + 0.05);
    // 8 -> 3 points in Issue #47: earlier Stains pulled Floor 1 down (vault dice 12% -> 6% with 50 seeds).
    expect(rates[0]! - rates.at(-1)!, 'Floor 5 is much harder than Floor 1').toBeGreaterThanOrEqual(0.03);
  }, 120_000);
});

/**
 * A pet's Floor 1 config for a character (Milestone 17): like `realConfig` with no vault dice, but
 * with the paint the pet needs unlocked too (Cinder needs Gold, so Floor 4 cleared). The baseline
 * it's compared against is the same config with no pet, so only the pet differs.
 */
function petConfig(id: CharacterId, pet: PetId | null, gateOf: PetId | null = pet): RunConfig {
  const gate = gateOf === null ? undefined : PETS[gateOf].requiredColor;
  const cleared = Math.max(characterFloor(CHARACTERS[id]), gate ? floorUnlocking(gate) : 0);
  return runConfigFor(id, 1, unlockedColorsFor(cleared), [], pet, unlockedTertiariesFor(cleared));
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
      expect(average(pet), `${pet} is useless`).toBeGreaterThan(PET_GAIN_MIN);
      expect(average(pet), `${pet} is a must-pick`).toBeLessThanOrEqual(PET_GAIN_MAX);
    }
  }, 1_800_000);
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
  }, 600_000);
});
