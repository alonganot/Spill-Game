import { describe, expect, it } from 'vitest';
import { CHARACTER_ORDER, characterFloor, CHARACTERS, type CharacterId } from '../data/characters';
import { FLOOR_ORDER, unlockedColorsFor, type FloorId } from '../data/floors';
import { runConfigFor } from '../data/run';
import { VAULT_DIE_ORDER, vaultDieFloor } from '../data/vault';
import { createSeededRng } from './rng';
import { applyRunAction, createRun } from './run';
import { botAction } from './testBot';
import type { RunConfig } from './types';

const SEEDS = 200;

interface Outcome {
  won: boolean;
  /** The fight (1-based) the run ended on. */
  fight: number;
}

function playRun(seed: number, cfg: RunConfig): Outcome {
  const rng = createSeededRng(seed);
  let { state: run } = createRun(cfg, rng);
  for (let guard = 0; guard < 20000 && run.phase !== 'victory' && run.phase !== 'defeat'; guard++) {
    const action = botAction(run, cfg);
    const result = applyRunAction(run, action, cfg, rng);
    if (!result.ok) throw new Error(`seed ${seed}: ${JSON.stringify(action)} failed with ${result.error}`);
    run = result.state;
  }
  if (run.phase !== 'victory' && run.phase !== 'defeat') throw new Error(`seed ${seed}: run never ended`);
  return { won: run.phase === 'victory', fight: run.stageIndex + 1 };
}

/**
 * The config a player really gets on `floor`: the paints unlocked by reaching
 * it (Floors below cleared), and at least the ones the character needed to be
 * bought (the Healer needs White, so Floor 2 cleared; the Demon Black, Floor 3).
 * With `vault`, every vault die that progress allows is unlocked too (they all
 * need Floor 1 cleared, so a Floor 1 run with them is a replay of Floor 1).
 */
function realConfig(id: CharacterId, floor: FloorId, vault = false): RunConfig {
  const cleared = Math.max(floor - 1, characterFloor(CHARACTERS[id]));
  const dice = vault ? VAULT_DIE_ORDER.filter((d) => vaultDieFloor(d) <= Math.max(cleared, 1)) : [];
  return runConfigFor(id, floor, unlockedColorsFor(cleared), dice);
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
      `Balance (${CHARACTERS[id].name}${vault ? ', vault dice' : ''}): bot won ${wins}/${SEEDS} (${((wins / SEEDS) * 100).toFixed(1)}%); ` +
        `past fight 3: ${pastFight3}; reached act 3: ${reachedAct3}; losses by fight ${histogram}`,
    );

    // Target 10-30% wins; the band is wider so small data tweaks don't break the test.
    // The ceiling went 35% -> 40% with the bigger reward Heal (the Healer lands near 38%).
    expect(wins / SEEDS).toBeGreaterThanOrEqual(0.05);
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
    // 200 seeds are noisy, so a Floor may match the one below within a few points.
    for (let i = 1; i < rates.length; i++) expect(rates[i]!, `Floor ${i + 1}`).toBeLessThanOrEqual(rates[i - 1]! + 0.03);
    expect(rates[0]! - rates.at(-1)!, 'Floor 5 is much harder than Floor 1').toBeGreaterThanOrEqual(0.08);
  }, 120_000);
});
