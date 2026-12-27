import { describe, expect, it } from 'vitest';
import { dailyConfig, DAILY_MODIFIERS } from '../data/daily';
import { AD_REVIVE, GEM_REVIVE, REVIVES, runConfigFor } from '../data/run';
import { tutorialRunConfig } from '../data/tutorial';
import { applyAction, reviveBattle } from './battle';
import { applyRunAction, createRun, reviveHp } from './run';
import { countingRng, DUMMY, fixedDie, noopRng, patchEnemy, testConfig, testPet } from './testUtils';
import type { BattleState, EnemyDefinition, RunAction, RunConfig, RunState } from './types';

const HIT: EnemyDefinition = { id: 'hitter', maxHp: 30, intents: [{ type: 'attack', amount: 6 }, { type: 'block', amount: 4 }] };

/** A run without a map, straight into a fight against `enemies`, that can revive once with 5 HP. */
function runConfig(enemies: EnemyDefinition[] = [HIT], overrides: Partial<RunConfig> = {}): RunConfig {
  const { dice: _dice, enemies: _enemies, ...battle } = testConfig();
  return {
    ...runConfigFor('apprentice'),
    battle,
    encounters: [{ kind: 'normal', act: 1, groups: [enemies] }, { kind: 'boss', act: 1, groups: [[DUMMY]] }],
    map: null,
    startingDice: [fixedDie('red'), fixedDie('blue')],
    brushes: null,
    mastery: null,
    revives: { ad: { hp: 5, uses: 1 } },
    ...overrides,
  };
}

const END: RunAction = { type: 'battle', action: { type: 'endTurn' } };
const REVIVE: RunAction = { type: 'revive', id: 'ad' };

function act(run: RunState, action: RunAction, config: RunConfig): RunState {
  const result = applyRunAction(run, action, config, noopRng);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

/** The run's fight with `patch` on it (you at 1 HP unless it says otherwise). */
function rig(run: RunState, patch: (battle: BattleState) => BattleState = (b) => b): RunState {
  const battle = run.battle!;
  return { ...run, battle: patch({ ...battle, player: { ...battle.player, hp: 1 } }) };
}

/** A new run lost by ending the turn. */
function lost(config: RunConfig, patch?: (battle: BattleState) => BattleState): RunState {
  const run = act(rig(createRun(config, noopRng).state, patch), END, config);
  expect(run.battle!.phase).toBe('defeat');
  return run;
}

describe('reviving (RULES.md §4)', () => {
  it('after an enemy: the enemies still to act lose that action and keep their intent, Block, and statuses', () => {
    const config = runConfig([HIT, HIT, HIT]);
    const run = lost(config, (b) => patchEnemy(patchEnemy(b, { block: 7, chilled: true, slowed: true }, 1), { hidden: true }, 2));
    const back = act(run, REVIVE, config);
    expect(back.phase).toBe('battle');
    expect(back.battle).toMatchObject({ phase: 'player', turn: 2, player: { hp: 5, block: 0 } });
    const [first, second, third] = back.battle!.enemies;
    // The one that felled you has used its intent.
    expect(first!.intentIndex).toBe(1);
    expect(second).toMatchObject({ intentIndex: 0, block: 7, chilled: true, slowed: true });
    expect(third).toMatchObject({ intentIndex: 0, hidden: true });
  });

  it('after your own Poison or Burn: both are gone, and no enemy has acted', () => {
    const config = runConfig();
    for (const statuses of [{ poison: 4, burn: 2 }, { poison: 0, burn: 1 }]) {
      const run = lost(config, (b) => patchEnemy({ ...b, player: { ...b.player, statuses } }, { cursed: true, scapegoat: true, bounty: 2 }));
      const back = act(run, REVIVE, config);
      expect(back.battle!.player).toMatchObject({ hp: 5, statuses: { poison: 0, burn: 0 } });
      // Curse and Scapegoat end with the turn, as ever; a Bounty stays.
      expect(back.battle!.enemies[0]).toMatchObject({ intentIndex: 0, cursed: false, scapegoat: false, bounty: 2 });
    }
  });

  it('after Thorns, during your turn', () => {
    const config = runConfig();
    const run = rig(createRun(config, noopRng).state, (b) => patchEnemy({ ...b, spikes: true, pool: ['red', 'blue'] }, { thorns: true }));
    const fallen = act(run, { type: 'battle', action: { type: 'trigger', attackId: 'hit' } }, config);
    expect(fallen.battle!.phase).toBe('defeat');
    const back = act(fallen, REVIVE, config);
    expect(back.battle).toMatchObject({ phase: 'player', turn: 2, spikes: false, lastCast: null, player: { hp: 5 } });
    expect(back.battle!.enemies[0]!.intentIndex).toBe(0);
    // The spell's paint stays spent; the rest carries over, and the dice roll.
    expect(back.battle!.pool).toEqual(['blue', 'red', 'blue']);
  });

  it("a charge Hum spent on the spell you fell on doesn't come back", () => {
    const base = createRun(runConfig(), noopRng).state.battle!;
    const config = { ...testConfig({ enemies: [HIT] }), pet: testPet('hum', { meterSize: 1, spellMultiplier: 2, stingHp: 1 }), petColor: 'blue' as const };
    const charged = patchEnemy({ ...base, petMeter: 1, pool: ['red'], player: { ...base.player, hp: 1 } }, { thorns: true });
    const cast = applyAction(charged, { type: 'trigger', attackId: 'hit' }, config, noopRng);
    expect(cast.state).toMatchObject({ phase: 'defeat', petMeter: 0 });
    expect(reviveBattle(cast.state, 5, config, noopRng).state.petMeter).toBe(0);
  });

  it('starts a normal turn: a Drag holds a die back once, and Amped stays', () => {
    const config = runConfig();
    const run = lost(config, (b) => ({ ...b, pool: [], dragged: 1, amped: true }));
    const result = applyRunAction(run, REVIVE, config, noopRng);
    if (!result.ok) throw new Error(result.error);
    expect(result.events[0]).toEqual({ type: 'revived', hp: 5 });
    expect(result.events).toContainEqual(expect.objectContaining({ type: 'rolled', dragged: [0] }));
    expect(result.state.battle).toMatchObject({ dragged: 0, amped: true, pool: ['blue'] });
    expect(result.state.stats.turns).toBe(run.stats.turns + 1);
  });

  it("gives an armed Scrape's guard back", () => {
    const config = { ...testConfig({ enemies: [HIT, HIT] }), pet: testPet('scrape', { usesPerFight: 3, dropsEaten: 1 }) };
    const run = createRun(runConfig([HIT, HIT]), noopRng).state;
    const fallen: BattleState = { ...run.battle!, phase: 'defeat', guarding: 1, petUses: 2, player: { ...run.battle!.player, hp: 0 } };
    const { state, events } = reviveBattle(fallen, 5, config, noopRng);
    expect(state).toMatchObject({ guarding: null, petUses: 3 });
    expect(events[1]).toEqual({ type: 'petGuardBack', enemy: 1 });
  });

  it('never goes above max HP', () => {
    const config = runConfig();
    const run = lost({ ...config, battle: { ...config.battle, playerMaxHp: 3 } });
    expect(reviveHp(run, config, 'ad')).toBe(3);
    expect(act(run, REVIVE, config).battle!.player.hp).toBe(3);
  });

  it('works once a run, even in the same fight, and Endless shares it', () => {
    const config = runConfig();
    const back = act(lost(config), REVIVE, config);
    expect(back.revivesUsed).toEqual(['ad']);
    const again = act(rig(patchedTurn(back)), END, config);
    expect(again.battle!.phase).toBe('defeat');
    expect(reviveHp(again, config, 'ad')).toBeNull();
    const draws = countingRng();
    expect(applyRunAction(again, REVIVE, config, draws)).toEqual({ ok: false, state: again, error: 'no_revive' });
    expect(draws.draws()).toBe(0);
    // In Endless: a use left works, a spent one doesn't.
    const endless = { ...lost(config), endless: { won: 2 } };
    expect(act(endless, REVIVE, config)).toMatchObject({ phase: 'battle', endless: { won: 2 }, battle: { phase: 'player' } });
    expect(reviveHp({ ...endless, revivesUsed: ['ad'] }, config, 'ad')).toBeNull();
  });

  it('counts each way to revive on its own', () => {
    const config = runConfig([HIT], { revives: { ad: { hp: 5, uses: 1 }, other: { hp: 6, uses: 2 } } });
    const run = { ...lost(config), revivesUsed: ['ad', 'other'] };
    expect(reviveHp(run, config, 'ad')).toBeNull();
    expect(reviveHp(run, config, 'other')).toBe(6);
  });

  it('works both ways in one fight, in either order', () => {
    const config = runConfig([HIT], { revives: REVIVES });
    for (const [first, second] of [[AD_REVIVE, GEM_REVIVE], [GEM_REVIVE, AD_REVIVE]] as const) {
      const back = act(lost(config), { type: 'revive', id: first }, config);
      expect(back.battle!.player.hp).toBe(REVIVES[first]!.hp);
      const again = act(rig(patchedTurn(back)), END, config);
      expect([reviveHp(again, config, first), reviveHp(again, config, second)]).toEqual([null, REVIVES[second]!.hp]);
      const last = act(again, { type: 'revive', id: second }, config);
      expect(last).toMatchObject({ revivesUsed: [first, second], battle: { phase: 'player', player: { hp: REVIVES[second]!.hp } } });
      const end = act(rig(patchedTurn(last)), END, config);
      expect([reviveHp(end, config, first), reviveHp(end, config, second)]).toEqual([null, null]);
    }
  });

  it('is refused in a fight not lost, once the run is over, and for a way the run lacks', () => {
    const config = runConfig();
    const fresh = createRun(config, noopRng).state;
    expect(applyRunAction(fresh, REVIVE, config, noopRng)).toMatchObject({ ok: false, error: 'wrong_phase' });
    const run = lost(config);
    const over = act(run, { type: 'continue' }, config);
    expect(over.phase).toBe('defeat');
    expect(applyRunAction(over, REVIVE, config, noopRng)).toMatchObject({ ok: false, error: 'wrong_phase' });
    for (const id of ['gem', 'constructor', '']) expect(applyRunAction(run, { type: 'revive', id }, config, noopRng)).toMatchObject({ ok: false, error: 'no_revive' });
  });

  it('a Campaign run has the ad and the Gem revive; a daily and the tutorial have none', () => {
    const real = runConfigFor('apprentice');
    expect(real.revives).toBe(REVIVES);
    expect(REVIVES).toEqual({ [AD_REVIVE]: { hp: 5, uses: 1 }, [GEM_REVIVE]: { hp: 6, uses: 1 } });
    for (const modifier of DAILY_MODIFIERS) expect(dailyConfig(real, modifier).revives).toEqual({});
    expect(tutorialRunConfig().revives).toEqual({});
    const config = runConfig([HIT], { revives: {} });
    expect(applyRunAction(lost(config), REVIVE, config, noopRng)).toMatchObject({ ok: false, error: 'no_revive' });
  });
});

/** The run with its enemy about to attack again, instead of the Block after it. */
function patchedTurn(run: RunState): RunState {
  return { ...run, battle: patchEnemy(run.battle!, { intentIndex: 0 }) };
}
