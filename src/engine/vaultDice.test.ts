import { describe, expect, it } from 'vitest';
import { MIX_HINT_MAX_MIXES } from '../data/balance';
import { CHARACTERS } from '../data/characters';
import { BASE_PALETTE } from '../data/floors';
import { defaultRunConfig, runConfigFor } from '../data/run';
import { VAULT_DICE, VAULT_DIE_ORDER, type VaultDieId } from '../data/vault';
import { applyAction, createBattle } from './battle';
import { findMixPlan } from './mixing';
import { createSeededRng } from './rng';
import { applyRunAction, createRun } from './run';
import { DUMMY, fixedDie, sequenceRng, testConfig, withState } from './testUtils';
import type { BattleConfig, BattleState, Color, Rng, RunAction, RunConfig, RunState } from './types';

/** A battle with the real spells and mixes, rolling `dice`, against a sturdy dummy. */
function realBattle(dice: BattleConfig['dice'], rng: Rng = () => 0): { config: BattleConfig; state: BattleState } {
  const run = defaultRunConfig().battle;
  const config: BattleConfig = { ...run, dice, enemies: [{ ...DUMMY, maxHp: 100 }] };
  return { config, state: createBattle(config, rng).state };
}

function cast(state: BattleState, config: BattleConfig, attackId: string): BattleState {
  const result = applyAction(state, { type: 'trigger', attackId }, config, () => 0);
  if (!result.ok) throw new Error(`cast ${attackId} failed: ${result.error}`);
  return result.state;
}

describe('rolling secondary colors (vault dice)', () => {
  it('rolls pre-mixed colors straight into the pool, in dice order, with a rolled event', () => {
    const alchemist = VAULT_DICE.alchemist.die;
    // Faces 0, 1, 2: Purple, Cyan, Orange.
    const { config } = realBattle([alchemist, alchemist, alchemist]);
    const { state, events } = createBattle(config, sequenceRng([0, 0.2, 0.4]));
    expect(state.pool).toEqual(['purple', 'cyan', 'orange']);
    expect(events).toContainEqual({ type: 'rolled', colors: ['purple', 'cyan', 'orange'], faces: [0, 1, 2], discarded: [] });
  });

  it('rolls Pink, Frost, Crimson, Blight, Grey, and Gold faces too', () => {
    const { state } = realBattle(
      [VAULT_DICE.rose.die, VAULT_DICE.rose.die, VAULT_DICE.void.die, VAULT_DICE.void.die, VAULT_DICE.void.die, VAULT_DICE.golden.die],
      sequenceRng([0, 0.4, 0, 0.2, 0.4, 0.9]),
    );
    expect(state.pool).toEqual(['pink', 'frost', 'crimson', 'blight', 'grey', 'gold']);
  });

  it('still respects the pool limit: overflowing secondary colors are discarded', () => {
    const cfg = testConfig({ maxPoolSize: 2, dice: [fixedDie('purple'), fixedDie('cyan'), fixedDie('orange')] });
    const { state, events } = createBattle(cfg, () => 0);
    expect(state.pool).toEqual(['purple', 'cyan']);
    expect(events).toContainEqual({ type: 'rolled', colors: ['purple', 'cyan', 'orange'], faces: [0, 0, 0], discarded: ['orange'] });
  });

  it('casts secondary-color spells with rolled colors, no mixing', () => {
    const { config, state } = realBattle([fixedDie('red')]);
    let s = withState(state, { pool: ['purple', 'cyan', 'orange', 'pink'], player: { ...state.player, hp: 20 } });
    s = cast(s, config, 'steamBurst');
    s = cast(s, config, 'toxicTide');
    s = cast(s, config, 'wildfire');
    s = cast(s, config, 'mend');
    expect(s.pool).toEqual([]);
    expect(s.enemies[0]!.hp).toBeLessThan(100);
    expect(s.enemies[0]!.statuses.poison).toBeGreaterThan(0);
    expect(s.player.hp).toBeGreaterThan(20);
  });

  it('a rolled secondary color can never go into the bowl', () => {
    const { config, state } = realBattle([fixedDie('red')]);
    const s = withState(state, { pool: ['purple', 'red', 'pink', 'white'] });
    for (const colors of [['purple', 'red'], ['pink', 'white'], ['purple', 'pink']] as const) {
      expect(applyAction(s, { type: 'mix', colors }, config, () => 0)).toMatchObject({ ok: false });
    }
  });

  it('mix hints use a rolled secondary color as it is', () => {
    const { recipes } = defaultRunConfig().battle;
    expect(findMixPlan(['purple'], { purple: 1 }, recipes, MIX_HINT_MAX_MIXES)).toEqual([]);
    // Splash (Purple + Red): the rolled Purple pays its part; nothing needs mixing.
    expect(findMixPlan(['purple', 'red'], { purple: 1, red: 1 }, recipes, MIX_HINT_MAX_MIXES)).toEqual([]);
    // Prism with a rolled Purple only needs the other two mixes.
    const plan = findMixPlan(['purple', 'blue', 'green', 'red', 'green'], { purple: 1, cyan: 1, orange: 1 }, recipes, MIX_HINT_MAX_MIXES);
    expect(plan?.map((r) => r.output).sort()).toEqual(['cyan', 'orange']);
  });
});

// Issue #17: characters that start with a vault die roll its secondary colors in fight 1
// and can cast a spell that costs one with no mixing.
describe('characters starting with a vault die', () => {
  it.each([
    ['pyro', 'orange', 'wildfire'],
    ['pyro', 'purple', 'steamBurst'],
    ['support', 'pink', 'mend'],
    ['support', 'frost', 'frostbite'],
    ['plaguemancer', 'crimson', 'soulSiphon'],
    ['plaguemancer', 'blight', 'plagueBurst'],
    ['plaguemancer', 'grey', 'eclipse'],
  ] as const)('%s rolls %s in fight 1 and casts %s straight away', (id, color, spell) => {
    // A run without a map starts in fight 1 (a map run chooses its node first).
    const config = { ...runConfigFor(id, 1, BASE_PALETTE), map: null };
    // The first seed whose opening roll has the color (the second die is the vault die).
    let found: RunState | undefined;
    for (let seed = 1; seed <= 200 && !found; seed++) {
      const run = createRun(config, createSeededRng(seed)).state;
      if (run.battle!.pool.includes(color)) found = run;
    }
    expect(found, `no seed rolled ${color}`).toBeDefined();
    expect(found!.dice).toEqual(CHARACTERS[id].dice);
    const result = applyRunAction(found!, { type: 'battle', action: { type: 'trigger', attackId: spell } }, config, () => 0);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state.battle!.pool.filter((c) => c === color).length).toBe(found!.battle!.pool.filter((c) => c === color).length - 1);
  });
});

/** Wins fight 1 at once (one enemy left at 1 HP, Ember in the pool), takes the gold reward, and arrives at the shop. */
function toFirstShop(config: RunConfig, rng: Rng): RunState {
  const act = (run: RunState, action: RunAction) => {
    const result = applyRunAction(run, action, config, rng);
    if (!result.ok) throw new Error(`Run action failed: ${result.error}`);
    return result.state;
  };
  // A run without a map, so a shop follows the fight.
  config = { ...config, map: null };
  let run = createRun(config, rng).state;
  const battle = run.battle!;
  run = {
    ...run,
    battle: { ...battle, pool: ['red'], enemies: battle.enemies.map((e, i) => ({ ...e, hp: i === 0 ? 1 : 0, block: 0 })) },
  };
  run = act(run, { type: 'battle', action: { type: 'trigger', attackId: 'ember' } });
  run = act(run, { type: 'continue' });
  return act(run, { type: 'chooseReward', index: 0 });
}

function shopIdsOverSeeds(config: RunConfig, seeds = 120): Set<string> {
  const ids = new Set<string>();
  for (let seed = 1; seed <= seeds; seed++) {
    for (const offer of toFirstShop(config, createSeededRng(seed)).shopStock) ids.add(offer.die.id);
  }
  return ids;
}

describe('vault dice in the shop', () => {
  const vaultIds = new Set<string>(VAULT_DIE_ORDER);

  it('never sells a vault die that is not unlocked', () => {
    const ids = shopIdsOverSeeds(runConfigFor('apprentice'));
    expect([...ids].filter((id) => vaultIds.has(id))).toEqual([]);
  });

  it('sells unlocked vault dice, at their price, drawn by the run RNG', () => {
    const config = runConfigFor('apprentice', 1, BASE_PALETTE, ['alchemist', 'storm']);
    const ids = shopIdsOverSeeds(config);
    expect(ids.has('alchemist')).toBe(true);
    expect(ids.has('storm')).toBe(true);
    expect(ids.has('magma')).toBe(false);
    expect(config.shopDice.find((o) => o.die.id === 'alchemist')?.price).toBe(60);
    // Same seed, same stock.
    const a = toFirstShop(config, createSeededRng(9)).shopStock;
    expect(toFirstShop(config, createSeededRng(9)).shopStock).toEqual(a);
  });

  it('leaves out an unlocked vault die until its paints are unlocked', () => {
    const all: VaultDieId[] = [...VAULT_DIE_ORDER];
    const ids = (colors: Parameters<typeof runConfigFor>[2]) =>
      runConfigFor('apprentice', 1, colors, all).shopDice.map((o) => o.die.id).filter((id) => vaultIds.has(id));
    expect(ids(BASE_PALETTE)).toEqual(['alchemist', 'storm', 'magma']);
    expect(ids([...BASE_PALETTE, 'white'])).toEqual(['alchemist', 'storm', 'magma', 'rose']);
    expect(ids([...BASE_PALETTE, 'white', 'black'])).toEqual(['alchemist', 'storm', 'magma', 'rose', 'void']);
    expect(ids([...BASE_PALETTE, 'white', 'black', 'gold'])).toEqual(all);
  });

  it('a bought vault die can replace one of yours, and its faces can be repainted to any unlocked paint or mix', () => {
    const config = runConfigFor('apprentice', 1, BASE_PALETTE, ['alchemist']);
    const shop = { ...toFirstShop(config, createSeededRng(1)), shopStock: [{ ...config.shopDice.at(-1)!, sold: false }] };
    expect(shop.shopStock[0]!.die.id).toBe('alchemist');
    const act = (run: RunState, action: RunAction) => applyRunAction({ ...run, gold: 500 }, action, config, () => 0);
    const bought = act(shop, { type: 'buyDie', offerIndex: 0, replaceIndex: 1 });
    expect(bought.ok && bought.state.dice[1]!.id).toBe('alchemist');
    if (!bought.ok) return;
    /** A pending Draft Repaint of these colors, then the pick. */
    const pick = (color: Color, faceIndex: number) =>
      act(
        { ...bought.state, shopRepaint: { ...bought.state.shopRepaint, draftSold: true, draftChoices: [color] } },
        { type: 'pickDraftRepaint', target: { dieIndex: 1, faceIndex, color } },
      );
    // Purple face -> Red, and Red face -> Cyan (a mix of unlocked paints) are fine.
    const painted = pick('red', 0);
    expect(painted.ok && painted.state.dice[1]!.faces[0]).toBe('red');
    const mixed = pick('cyan', 3);
    expect(mixed.ok && mixed.state.dice[1]!.faces[3]).toBe('cyan');
    // A locked paint (White on a base-palette run), or a mix that needs one (Pink), is refused.
    expect(config.repaintColors).toEqual(['red', 'blue', 'green']);
    expect(pick('white', 3)).toMatchObject({ ok: false });
    expect(pick('pink', 3)).toMatchObject({ ok: false });
  });
});
