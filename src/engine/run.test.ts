import { describe, expect, it } from 'vitest';
import { CHARACTERS } from '../data/characters';
import { paintTiersFor } from '../data/colors';
import { defaultRunConfig, runConfigFor } from '../data/run';
import { PET_NUMBERS, PET_ORDER } from '../data/pets';
import { createSeededRng } from './rng';
import {
  applyRunAction,
  battleConfigFor,
  calculateGoldInterest,
  capUpgradePrice,
  createRun,
  draftRepaintPrice,
  drawEndlessStage,
  drawFavoriteColor,
  drawPaints,
  goldFromEvents,
  nextNodes,
  onFinalFight,
  paintTier,
  runFoe,
  runPoolSize,
  runStep,
  runWon,
  victoryGold,
} from './run';
import { botAction } from './testBot';
import { countingRng, fixedDie, noopRng, testConfig, testPet } from './testUtils';
import type { Color, EnemyDefinition, RunAction, RunConfig, RunState } from './types';

function enemy(id: string, maxHp = 10): EnemyDefinition {
  return { id, maxHp, intents: [{ type: 'attack', amount: 3 }] };
}

function testRunConfig(overrides: Partial<RunConfig> = {}): RunConfig {
  const { dice: _dice, enemies: _enemies, ...battle } = testConfig();
  return {
    battle,
    encounters: [
      { kind: 'normal', act: 1, groups: [[enemy('n1')]] },
      { kind: 'elite', act: 1, groups: [[enemy('elite'), enemy('minion', 4)]] },
      { kind: 'boss', act: 2, groups: [[enemy('boss')]] },
    ],
    map: null,
    endless: {
      slots: [
        { kind: 'normal', act: 2, groups: [[enemy('e1')]] },
        { kind: 'elite', act: 2, groups: [[enemy('e2')], [enemy('e2b')]] },
      ],
      hpPerFight: 0.5,
      powerPerFight: 1,
      bossExtraSteps: 0,
    },
    startingDice: [fixedDie('red'), fixedDie('blue')],
    startingGold: 0,
    startingDiceCap: 3,
    maxDiceCap: 4,
    shopDice: [
      { die: fixedDie('green'), price: 30 },
      { die: { id: 'mixed', faces: ['red', 'blue'] }, price: 40 },
      { die: fixedDie('red'), price: 50 },
    ],
    economy: {
      goldPerWin: { normal: 10, elite: 20, boss: 0 },
      leftoverColorGold: 2,
      // Off by default so gold totals elsewhere stay simple; the interest tests turn it on.
      interest: { step: 5, max: 0 },
      rewards: { normal: { gold: 15, heal: 5 }, elite: { gold: 25, heal: 9 }, boss: { gold: 40, heal: 12 } },
      upgradeRewardChance: 0.5,
      rest: { healShare: 0.3 },
      shop: {
        spotlightRepaintPrice: 4,
        draftRepaintPrice: 10,
        draftRepaintPriceStep: 5,
        draftRepaintChoices: 3,
        healPrice: 8,
        healAmount: 6,
        capPrice: 20,
        capPriceStep: 10,
        diceForSale: 2,
        spotlightPrice: 5,
        draftPrice: 7,
        draftChoices: 2,
        targetedPrice: 12,
        targetedPriceStep: 3,
        brushPrice: 40,
      },
    },
    floor: 1,
    essenceMultiplier: 1,
    repaintColors: ['red', 'blue', 'green', 'white', 'black', 'gold'],
    paintTiers: paintTiersFor(overrides.repaintColors ?? ['red', 'blue', 'green', 'white', 'black', 'gold']),
    rainbowRepaintChance: 0,
    pet: null,
    secondaryColors: ['purple', 'cyan', 'orange'],
    brushes: null,
    mastery: null,
    revives: { ad: { hp: 5, uses: 1 } },
    ...overrides,
  };
}

const config = testRunConfig();

function act(run: RunState, action: RunAction, cfg: RunConfig = config): RunState {
  const result = applyRunAction(run, action, cfg, noopRng);
  if (!result.ok) throw new Error(`Run action failed: ${result.error}`);
  return result.state;
}

/** Leaves one enemy at 1 HP (the rest defeated), kills it with a red attack, and returns the finished-fight state. */
function winFight(run: RunState, playerHp?: number): RunState {
  const battle = run.battle!;
  const rigged: RunState = {
    ...run,
    battle: {
      ...battle,
      pool: ['red'],
      enemies: battle.enemies.map((e, i) => ({ ...e, hp: i === 0 ? 1 : 0, block: 0 })),
      player: { ...battle.player, hp: playerHp ?? battle.player.hp },
    },
  };
  const won = act(rigged, { type: 'battle', action: { type: 'trigger', attackId: 'hit' } });
  expect(won.battle?.phase).toBe('victory');
  return won;
}

/** A new run in its first fight: a map run (real data) moves to its first row 1 node. */
function start(cfg: RunConfig = config): RunState {
  const run = createRun(cfg, noopRng).state;
  if (run.phase !== 'map') return run;
  const result = applyRunAction(run, { type: 'chooseNode', nodeId: nextNodes(run)[0]!.id }, cfg, noopRng);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

/** Plays from the start to the first shop (after fight 1), taking the gold reward. */
function toFirstShop(): RunState {
  const run = act(winFight(start()), { type: 'continue' });
  return act(run, { type: 'chooseReward', index: 0 });
}

function withGold(run: RunState, gold: number): RunState {
  return { ...run, gold };
}

describe('createRun', () => {
  it('starts fight 1 with starting dice, full HP, and no gold', () => {
    const { state, events } = createRun(config, noopRng);
    expect(state).toMatchObject({ stageIndex: 0, phase: 'battle', hp: 20, gold: 0, diceCap: 3 });
    expect(state.dice).toHaveLength(2);
    expect(state.battle?.pool).toEqual(['red', 'blue']);
    expect(state.battle?.enemies.map((e) => e.hp)).toEqual([10]);
    expect(events[0]?.type).toBe('rolled');
  });

  it('uses 2 Standard dice and cap 3 in the real data', () => {
    const real = start(defaultRunConfig());
    expect(real.dice.map((d) => d.id)).toEqual(['standard', 'standard']);
    expect(real.diceCap).toBe(3);
  });
});

describe('pets at run start (Milestone 17)', () => {
  it('starts without a pet when none is picked', () => {
    expect(createRun(config, noopRng).state.pet).toBeNull();
  });

  it('carries a pet that draws nothing, and draws nothing for it', () => {
    const rngA = createSeededRng(4);
    const rngB = createSeededRng(4);
    const withGilt = createRun(runConfigFor('apprentice', 1, undefined, [], 'gilt'), rngA).state;
    const without = createRun(runConfigFor('apprentice'), rngB).state;
    expect(withGilt.pet).toEqual({ id: 'gilt', favoriteColor: null });
    // Same draws: the same fights, the same first roll, and the RNG left in the same place.
    expect({ ...withGilt, pet: null }).toEqual(without);
    expect(rngA()).toBe(rngB());
  });

  it("draws Hum's favorite color from the run RNG, among the primary paints and the secondary colors the run can mix", () => {
    const seen = new Set<Color>();
    for (let seed = 1; seed <= 60; seed++) {
      const cfg = runConfigFor('apprentice', 1, ['red', 'blue', 'green'], [], 'hum');
      const a = createRun(cfg, createSeededRng(seed)).state;
      const b = createRun(cfg, createSeededRng(seed)).state;
      expect(a.pet).toEqual(b.pet);
      expect(a.pet?.id).toBe('hum');
      seen.add(a.pet!.favoriteColor!);
    }
    // The primaries (Milestone 22.4), and the Purple, Cyan, and Orange that Red, Blue, and Green mix; each shows up.
    expect([...seen].sort()).toEqual(['blue', 'cyan', 'green', 'orange', 'purple', 'red']);
  });

  it("lets the character's own dice widen Hum's colors (the Healer's White)", () => {
    const seen = new Set<Color>();
    for (let seed = 1; seed <= 200; seed++) {
      const cfg = runConfigFor('healer', 1, ['red', 'blue', 'green'], [], 'hum');
      seen.add(createRun(cfg, createSeededRng(seed)).state.pet!.favoriteColor!);
    }
    expect([...seen].sort()).toEqual(['blue', 'cyan', 'frost', 'green', 'jade', 'orange', 'pink', 'purple', 'red']);
  });

  it('may favor Navy once Black is in play, and never a Tertiary color (Milestone 18)', () => {
    const seen = new Set<Color>();
    for (let seed = 1; seed <= 300; seed++) {
      const cfg = runConfigFor('demon', 10, undefined, [], 'hum');
      seen.add(createRun(cfg, createSeededRng(seed)).state.pet!.favoriteColor!);
    }
    expect(seen).toContain('navy');
    for (const c of ['yellow', 'teal', 'amber', 'violet', 'silver'] as const) expect(seen).not.toContain(c);
  });

  it('picks evenly among the outputs, ignoring repeats, and none without recipes', () => {
    const recipes = [
      { inputs: ['red', 'blue'], output: 'purple' },
      { inputs: ['blue', 'red'], output: 'purple' },
      { inputs: ['blue', 'green'], output: 'cyan' },
    ] as const;
    const secondary = ['purple', 'cyan'] as const;
    expect(drawFavoriteColor(recipes, secondary, () => 0.49)).toBe('purple');
    expect(drawFavoriteColor(recipes, secondary, () => 0.5)).toBe('cyan');
    expect(drawFavoriteColor(recipes, secondary, () => 0.9999999)).toBe('cyan');
    expect(drawFavoriteColor([], secondary, () => 0.5)).toBeNull();
    // Primaries come first in the draw (Milestone 22.4).
    expect(drawFavoriteColor(recipes, secondary, () => 0, ['red'])).toBe('red');
    expect(drawFavoriteColor([], secondary, () => 0.5, ['red', 'blue'])).toBe('blue');
    // Never a base color, even if a recipe made one.
    expect(drawFavoriteColor([{ inputs: ['red', 'red'], output: 'red' }], secondary, () => 0.5)).toBeNull();
  });
});

describe('characters', () => {
  it("a Tank's 42 HP and dice reach the fight", () => {
    const cfg = runConfigFor('tank');
    const run = start(cfg);
    expect(run).toMatchObject({ hp: 42, maxHp: 42 });
    expect(run.battle?.player).toMatchObject({ hp: 42, maxHp: 42 });
    expect(battleConfigFor(run, cfg)).toMatchObject({ playerMaxHp: 42, playerStartHp: 42 });
    expect(battleConfigFor(run, cfg).dice.map((d) => d.id)).toEqual(['lagoon', 'standard']);
  });

  it("each character rolls its own dice in the first fight", () => {
    const demon = createRun({ ...runConfigFor('demon'), map: null }, createSeededRng(9)).state;
    const healer = createRun({ ...runConfigFor('healer'), map: null }, createSeededRng(9)).state;
    expect(demon.dice.map((d) => d.id)).toEqual(['standard', 'shade']);
    expect(healer.dice.map((d) => d.id)).toEqual(['standard', 'halo']);
    // Same seed, same roll positions; the second die's faces differ between them.
    const second = (run: RunState) => run.battle!.pool[1];
    expect(['black', 'red', 'green']).toContain(second(demon));
    expect(['white', 'red', 'blue']).toContain(second(healer));
  });

  it.each(['warrior', 'pyro', 'support', 'plaguemancer'] as const)('a %s run replays exactly from its seed and actions', (id) => {
    const cfg = runConfigFor(id);
    const play = (rng = createSeededRng(77)) => {
      let { state: run } = createRun(cfg, rng);
      const actions: RunAction[] = [];
      for (let i = 0; i < 300 && run.phase !== 'victory' && run.phase !== 'defeat'; i++) {
        const action = botAction(run, cfg);
        const result = applyRunAction(run, action, cfg, rng);
        if (!result.ok) throw new Error(result.error);
        actions.push(action);
        run = result.state;
      }
      return { run, actions };
    };
    const first = play();
    const rng = createSeededRng(77);
    let { state: replayed } = createRun(cfg, rng);
    for (const action of first.actions) {
      const result = applyRunAction(replayed, action, cfg, rng);
      if (!result.ok) throw new Error(result.error);
      replayed = result.state;
    }
    expect(replayed).toEqual(first.run);
    // A run starts on its character's max HP (an event may change it later).
    expect(createRun(cfg, createSeededRng(77)).state.maxHp).toBe(CHARACTERS[id].maxHp);
  });
});

describe('stage progression', () => {
  it('follows every fight but the last with a reward, then a shop', () => {
    const phases: string[] = [];
    let run = start();
    for (let guard = 0; guard < 20 && run.phase !== 'victory'; guard++) {
      phases.push(`${run.phase}:${run.stageIndex}`);
      if (run.phase === 'battle') run = act(winFight(run), { type: 'continue' });
      else if (run.phase === 'reward') run = act(run, { type: 'chooseReward', index: 0 });
      else if (run.phase === 'shop') run = act(run, { type: 'leaveShop' });
    }
    expect(phases).toEqual([
      'battle:0', 'reward:0', 'shop:0', 'battle:1', 'reward:1', 'shop:1', 'battle:2',
    ]);
    expect(run.phase).toBe('victory');
  });

  it('starts a fight with every enemy of its stage', () => {
    const run = act(toFirstShop(), { type: 'leaveShop' });
    expect(run.stageIndex).toBe(1);
    expect(run.battle?.enemies.map((e) => e.hp)).toEqual([10, 4]);
    expect(battleConfigFor(run, config).enemies.map((e) => e.id)).toEqual(['elite', 'minion']);
  });

  it('cannot continue while the fight is still going', () => {
    expect(applyRunAction(start(), { type: 'continue' }, config, noopRng)).toMatchObject({
      ok: false,
      error: 'battle_not_over',
    });
  });

  it('passes battle actions through and keeps battle errors', () => {
    const run = start();
    const ok = applyRunAction(run, { type: 'battle', action: { type: 'trigger', attackId: 'hit' } }, config, noopRng);
    expect(ok.ok && ok.state.battle?.enemies[0]!.hp).toBe(5);
    const bad = applyRunAction(run, { type: 'battle', action: { type: 'trigger', attackId: 'scorch' } }, config, noopRng);
    expect(bad).toMatchObject({ ok: false, error: 'missing_colors', state: run });
  });

  it('losing a fight ends the run', () => {
    const run = start();
    const dying: RunState = { ...run, battle: { ...run.battle!, player: { ...run.battle!.player, hp: 1 } } };
    const lost = act(dying, { type: 'battle', action: { type: 'endTurn' } });
    expect(lost.battle?.phase).toBe('defeat');
    expect(act(lost, { type: 'continue' })).toMatchObject({ phase: 'defeat', hp: 0, battle: null });
  });

  it('rejects actions from the wrong phase', () => {
    const run = start();
    for (const action of [
      { type: 'chooseReward', index: 0 },
      { type: 'buyHeal' },
      { type: 'leaveShop' },
      { type: 'buyDie', offerIndex: 0 },
    ] as RunAction[]) {
      expect(applyRunAction(run, action, config, noopRng)).toMatchObject({ ok: false, error: 'wrong_phase' });
    }
    const shop = toFirstShop();
    expect(applyRunAction(shop, { type: 'continue' }, config, noopRng)).toMatchObject({ error: 'wrong_phase' });
    expect(applyRunAction(shop, { type: 'battle', action: { type: 'endTurn' } }, config, noopRng)).toMatchObject({
      error: 'wrong_phase',
    });
  });
});

describe('runFoe (the main menu enemy)', () => {
  it('is the fight being fought, the next one between fights, and the one a run ended on', () => {
    const run = start();
    expect(runFoe(run)).toBe('n1');
    const reward = act(winFight(run), { type: 'continue' });
    expect(reward.phase).toBe('reward');
    // In Reward and the shop it's the next fight; of a group, the toughest (the elite, not its minion).
    expect(runFoe(reward)).toBe('elite');
    expect(runFoe({ ...reward, phase: 'shop' })).toBe('elite');
    expect(runFoe({ ...reward, phase: 'defeat', stageIndex: 1 })).toBe('elite');
    expect(runFoe({ ...reward, phase: 'victory', stageIndex: 2 })).toBe('boss');
  });
});

describe('HP and gold between fights', () => {
  it('carries HP into the next fight and resets block, statuses, and pool', () => {
    let run = winFight(start(), 13);
    run = act(run, { type: 'continue' });
    expect(run.hp).toBe(13);
    run = act(act(run, { type: 'chooseReward', index: 0 }), { type: 'leaveShop' });
    expect(run.battle?.player).toMatchObject({ hp: 13, maxHp: 20, block: 0, statuses: { poison: 0, burn: 0 } });
    expect(run.battle?.pool).toEqual(['red', 'blue']);
    expect(battleConfigFor(run, config).playerStartHp).toBe(13);
  });

  it('pays a bonus for every color left in the pool', () => {
    const won = winFight(start());
    const rich: RunState = { ...won, battle: { ...won.battle!, pool: ['red', 'blue', 'green', 'red'] } };
    expect(victoryGold(rich, config)).toMatchObject({ base: 10, leftover: 4, perColor: 2, bonus: 8, interest: 0, total: 18 });
    expect(act(rich, { type: 'continue' }).gold).toBe(18);
    expect(victoryGold(won, config)).toMatchObject({ base: 10, leftover: 0, perColor: 2, bonus: 0, interest: 0, total: 10 });
    const none = testRunConfig({ economy: { ...config.economy, leftoverColorGold: 0 } });
    expect(act(rich, { type: 'continue' }, none).gold).toBe(10);
  });

  it('pays gold per win by fight kind', () => {
    let run = act(winFight(start()), { type: 'continue' });
    expect(run.gold).toBe(10);
    run = act(act(run, { type: 'chooseReward', index: 0 }), { type: 'leaveShop' }); // +15
    run = act(winFight(run), { type: 'continue' }); // elite +20
    expect(run.gold).toBe(45);
  });
});

describe('gold interest', () => {
  const rule = { step: 5, max: 5 };
  const interestConfig = testRunConfig({ economy: { ...config.economy, interest: rule } });

  it.each([
    [0, 0],
    [4, 0],
    [5, 1],
    [14, 2],
    [18, 3],
    [25, 5],
    [50, 5],
    [999, 5],
    [-10, 0],
  ])('%ig held pays %ig', (gold, interest) => {
    expect(calculateGoldInterest(gold, rule)).toBe(interest);
  });

  it('pays nothing with a zero step or cap', () => {
    expect(calculateGoldInterest(50, { step: 0, max: 5 })).toBe(0);
    expect(calculateGoldInterest(50, { step: 5, max: 0 })).toBe(0);
  });

  it('adds interest on gold held to the victory gold', () => {
    const won = winFight(withGold(start(), 18));
    const painted: RunState = { ...won, battle: { ...won.battle!, pool: ['red', 'blue'] } };
    expect(victoryGold(painted, interestConfig)).toEqual({
      base: 10,
      leftover: 2,
      brushGold: 0,
      masteryGold: 0,
      perColor: 2,
      bonus: 4,
      held: 18,
      interest: 3,
      interestRule: rule,
      total: 17,
    });
    expect(act(painted, { type: 'continue' }, interestConfig).gold).toBe(18 + 17);
  });

  it("counts gold held before the fight's own gold", () => {
    const won = winFight(withGold(start(), 3));
    expect(victoryGold(won, interestConfig)).toMatchObject({ held: 3, interest: 0, total: 10 });
    expect(act(won, { type: 'continue' }, interestConfig).gold).toBe(13);
  });

  it('caps interest however much gold is held', () => {
    const won = winFight(withGold(start(), 200));
    expect(act(won, { type: 'continue' }, interestConfig).gold).toBe(200 + 10 + 5);
  });
});

describe('rewards', () => {
  const atReward = () => act(winFight(start(), 10), { type: 'continue' });

  it('offers gold, heal, and a paint tube with normal amounts', () => {
    expect(atReward().rewardOffers).toEqual([
      { type: 'gold', amount: 15 },
      { type: 'heal', amount: 5 },
      { type: 'repaint', color: 'red' }, // noopRng draws the first unlocked color
    ]);
  });

  it("draws the paint tube's color from the unlocked colors, Secondary ones included", () => {
    const run = winFight(start());
    const offers = (roll: number) =>
      applyRunAction(run, { type: 'continue' }, config, () => roll).state.rewardOffers;
    // 0.99 rolls the Secondary tier, then its last color (Jade, Milestone 23).
    expect(offers(0.99)[2]).toEqual({ type: 'repaint', color: 'jade' });
    // With only Red/Blue/Green, the Secondary tier holds only their mixes.
    const basePalette = testRunConfig({ repaintColors: ['red', 'blue', 'green'] });
    expect(applyRunAction(run, { type: 'continue' }, basePalette, () => 0.99).state.rewardOffers[2]).toEqual({
      type: 'repaint',
      color: 'orange',
    });
  });

  it('never draws a paint tube color that every face already has', () => {
    const won = winFight(start());
    const allRed: RunState = { ...won, dice: won.dice.map((d) => ({ ...d, faces: ['red'] })) };
    // noopRng would draw red, the first unlocked color; red can't go anywhere, so blue comes first.
    expect(act(allRed, { type: 'continue' }).rewardOffers[2]).toEqual({ type: 'repaint', color: 'blue' });
  });

  it('gives bigger amounts after an elite', () => {
    let run = act(act(atReward(), { type: 'chooseReward', index: 0 }), { type: 'leaveShop' });
    run = act(winFight(run), { type: 'continue' });
    expect(run.rewardOffers.slice(0, 2)).toEqual([
      { type: 'gold', amount: 25 },
      { type: 'heal', amount: 9 },
    ]);
  });

  it('picking a reward moves on to the shop', () => {
    const run = act(atReward(), { type: 'chooseReward', index: 0 });
    expect(run).toMatchObject({ gold: 25, phase: 'shop', stageIndex: 0, rewardOffers: [], battle: null });
    expect(run.shopStock).toHaveLength(2);
  });

  it('heal reward restores HP but not above max', () => {
    expect(act(atReward(), { type: 'chooseReward', index: 1 }).hp).toBe(15);
    const nearlyFull = act(winFight(start(), 18), { type: 'continue' });
    expect(act(nearlyFull, { type: 'chooseReward', index: 1 }).hp).toBe(20);
  });

  /** The reward with a paint tube of this color as its third offer. */
  const withTube = (color: Color): RunState => {
    const run = atReward();
    return { ...run, rewardOffers: [...run.rewardOffers.slice(0, 2), { type: 'repaint', color }] };
  };

  it("a paint tube paints the chosen face its own color, for free", () => {
    const repainted = act(withTube('green'), { type: 'chooseReward', index: 2, repaint: { dieIndex: 0, faceIndex: 0 } });
    expect(repainted.dice.map((d) => d.faces)).toEqual([['green'], ['blue']]);
    expect(repainted.gold).toBe(10);
    expect(repainted.purchases.repaint).toBe(0); // a free tube doesn't raise the Draft price
    const gold = act(withTube('gold'), { type: 'chooseReward', index: 2, repaint: { dieIndex: 1, faceIndex: 0 } });
    expect(gold.dice[1]?.faces).toEqual(['gold']);
    const purple = act(withTube('purple'), { type: 'chooseReward', index: 2, repaint: { dieIndex: 1, faceIndex: 0 } });
    expect(purple.dice[1]?.faces).toEqual(['purple']);
  });

  it('a paint tube needs a valid face that is not already its color', () => {
    const run = withTube('red');
    for (const repaint of [
      undefined,
      { dieIndex: 5, faceIndex: 0 },
      { dieIndex: 1, faceIndex: 3 },
      { dieIndex: 0, faceIndex: 0 }, // already red
    ] as const) {
      expect(applyRunAction(run, { type: 'chooseReward', index: 2, repaint }, config, noopRng)).toMatchObject({
        ok: false,
        error: 'invalid_target',
      });
    }
    expect(applyRunAction(run, { type: 'chooseReward', index: 9 }, config, noopRng)).toMatchObject({
      error: 'invalid_target',
    });
  });
});

describe('paint draws', () => {
  const dice = [fixedDie('red'), fixedDie('blue')];
  /** The tier the first draw lands in for this roll. */
  const tierOf = (roll: number, cfg: RunConfig = config) => paintTier(drawPaints(dice, cfg, 1, () => roll)[0]!, cfg);

  it('rolls Primary, Cosmic, and Secondary by their weights (60 / 30 / 5, out of 95)', () => {
    expect(tierOf(0)).toBe('primary');
    expect(tierOf(0.63)).toBe('primary');
    expect(tierOf(0.64)).toBe('cosmic');
    expect(tierOf(0.94)).toBe('cosmic');
    expect(tierOf(0.95)).toBe('secondary');
    expect(tierOf(0.999)).toBe('secondary');
  });

  it('shares an empty tier\'s weight out among the others', () => {
    // No Cosmic paint unlocked: Primary 60 / Secondary 5, out of 65.
    const basePalette = testRunConfig({ repaintColors: ['red', 'blue', 'green'] });
    expect(tierOf(0.92, basePalette)).toBe('primary');
    expect(tierOf(0.93, basePalette)).toBe('secondary');
  });

  it('only draws colors that fit some face', () => {
    const allRed = [fixedDie('red')];
    const onlyRed = testRunConfig({ paintTiers: [{ tier: 'primary', weight: 60, colors: ['red', 'blue'] }] });
    for (const roll of [0, 0.3, 0.6, 0.99]) expect(drawPaints(allRed, onlyRed, 1, () => roll)).toEqual(['blue']);
  });

  it('draws distinct colors, and stops when none are left', () => {
    const rng = createSeededRng(7);
    for (let i = 0; i < 50; i++) {
      const drawn = drawPaints(dice, config, 3, rng);
      expect(drawn).toHaveLength(3);
      expect(new Set(drawn).size).toBe(3);
    }
    const two = testRunConfig({ paintTiers: [{ tier: 'primary', weight: 60, colors: ['red', 'green'] }] });
    expect(drawPaints(dice, two, 3, rng).sort()).toEqual(['green', 'red']);
  });

  it('lands near its weights over many seeded draws', () => {
    const rng = createSeededRng(11);
    const counts = { primary: 0, cosmic: 0, secondary: 0, mythic: 0 };
    for (let i = 0; i < 4000; i++) counts[paintTier(drawPaints(dice, config, 1, rng)[0]!, config)!]++;
    expect(counts.primary / 4000).toBeCloseTo(60 / 95, 1);
    expect(counts.cosmic / 4000).toBeCloseTo(30 / 95, 1);
    expect(counts.secondary / 4000).toBeCloseTo(5 / 95, 1);
  });
});

describe('shop', () => {
  it('stocks 2 distinct dice', () => {
    const stock = toFirstShop().shopStock;
    expect(stock).toHaveLength(2);
    expect(new Set(stock.map((o) => o.die.id)).size).toBe(2);
    expect(stock.every((o) => !o.sold)).toBe(true);
  });

  it('draws a Spotlight color on arrival from the unlocked colors', () => {
    expect(toFirstShop().shopRepaint).toEqual({ spotlight: 'red', spotlightSold: false, draftSold: false, draftChoices: null });
    const reward = act(winFight(start()), { type: 'continue' });
    const basePalette = testRunConfig({ repaintColors: ['red', 'blue', 'green'] });
    const shop = applyRunAction(reward, { type: 'chooseReward', index: 0 }, basePalette, () => 0.99).state;
    expect(shop.shopRepaint.spotlight).toBe('orange');
  });

  it('never draws a Spotlight color that every face already has', () => {
    const reward = act(winFight(start()), { type: 'continue' });
    const allRed: RunState = { ...reward, dice: reward.dice.map((d) => ({ ...d, faces: ['red'] })) };
    expect(act(allRed, { type: 'chooseReward', index: 0 }).shopRepaint.spotlight).toBe('blue');
  });

  it('a Spotlight color on every face is refused without charging', () => {
    const shop = toFirstShop();
    const allGreen: RunState = {
      ...withGold(shop, 100),
      dice: shop.dice.map((d) => ({ ...d, faces: ['green'] })),
      shopRepaint: { spotlight: 'green', spotlightSold: false, draftSold: false, draftChoices: null },
    };
    const result = applyRunAction(allGreen, { type: 'buySpotlightRepaint', face: { dieIndex: 0, faceIndex: 0 } }, config, noopRng);
    expect(result).toMatchObject({ ok: false, error: 'invalid_target' });
    expect(result.state.gold).toBe(100);
    expect(result.state.shopRepaint.spotlightSold).toBe(false);
  });

  /** The first shop with this Spotlight color and gold. */
  const spotlightShop = (gold: number, spotlight: 'green' | 'red' = 'green'): RunState => ({
    ...withGold(toFirstShop(), gold),
    shopRepaint: { spotlight, spotlightSold: false, draftSold: false, draftChoices: null },
  });

  it('Spotlight Repaint paints the chosen face its color, once per visit', () => {
    let run = act(spotlightShop(100), { type: 'buySpotlightRepaint', face: { dieIndex: 1, faceIndex: 0 } });
    expect(run.dice.map((d) => d.faces)).toEqual([['red'], ['green']]);
    expect(run.gold).toBe(96);
    expect(run.shopRepaint.spotlightSold).toBe(true);
    expect(
      applyRunAction(run, { type: 'buySpotlightRepaint', face: { dieIndex: 0, faceIndex: 0 } }, config, noopRng),
    ).toMatchObject({ ok: false, error: 'sold_out' });
    // Leaving resets it; the next shop draws a new one.
    run = act(run, { type: 'leaveShop' });
    expect(run.shopRepaint).toEqual({ spotlight: null, spotlightSold: false, draftSold: false, draftChoices: null });
  });

  it('Spotlight Repaint fails without gold, on a bad face, or on a face already its color', () => {
    const face = { dieIndex: 1, faceIndex: 0 };
    expect(applyRunAction(spotlightShop(3), { type: 'buySpotlightRepaint', face }, config, noopRng)).toMatchObject({
      error: 'not_enough_gold',
    });
    for (const bad of [{ dieIndex: 0, faceIndex: 0 }, { dieIndex: 1, faceIndex: 2 }, { dieIndex: 9, faceIndex: 0 }]) {
      const result = applyRunAction(spotlightShop(100, 'red'), { type: 'buySpotlightRepaint', face: bad }, config, noopRng);
      expect(result).toMatchObject({ ok: false, error: 'invalid_target' });
      expect(result.state.shopRepaint.spotlightSold).toBe(false);
    }
  });

  /** A Draft Repaint bought in the first shop with these colors rolled (the run RNG is bypassed). */
  const drafted = (gold: number, choices: Color[]): RunState => {
    const bought = act(spotlightShop(gold), { type: 'buyDraftRepaint' });
    return { ...bought, shopRepaint: { ...bought.shopRepaint, draftChoices: choices } };
  };

  it('Draft Repaint charges first, rolls distinct colors, and paints one of them, once per visit', () => {
    const shop = spotlightShop(100);
    expect(draftRepaintPrice(shop, config)).toBe(10);
    let run = act(shop, { type: 'buyDraftRepaint' });
    expect(run.gold).toBe(90);
    expect(run.purchases.repaint).toBe(1);
    const choices = run.shopRepaint.draftChoices!;
    expect(choices).toHaveLength(3);
    expect(new Set(choices).size).toBe(3);
    run = act(run, { type: 'pickDraftRepaint', target: { dieIndex: 1, faceIndex: 0, color: choices[0]! } });
    expect(run.dice[1]?.faces).toEqual([choices[0]]);
    expect(run.shopRepaint).toMatchObject({ draftSold: true, draftChoices: null });
    expect(applyRunAction(run, { type: 'buyDraftRepaint' }, config, noopRng)).toMatchObject({ error: 'sold_out' });
  });

  it('a pending Draft Repaint blocks the shop until it is picked or cancelled, with no refund', () => {
    const run = drafted(100, ['purple', 'gold', 'green']);
    expect(applyRunAction(run, { type: 'leaveShop' }, config, noopRng)).toMatchObject({ error: 'draft_pending' });
    expect(applyRunAction(run, { type: 'buyHeal' }, config, noopRng)).toMatchObject({ error: 'draft_pending' });
    const cancelled = act(run, { type: 'cancelDraftRepaint' });
    expect(cancelled).toMatchObject({ gold: 90, dice: run.dice });
    expect(cancelled.shopRepaint).toMatchObject({ draftSold: true, draftChoices: null });
    expect(applyRunAction(cancelled, { type: 'cancelDraftRepaint' }, config, noopRng)).toMatchObject({
      error: 'no_draft_pending',
    });
    expect(act(cancelled, { type: 'leaveShop' }).phase).toBe('battle');
  });

  it('a Draft pick must be one of its colors, on a valid face that is not already that color', () => {
    const run = drafted(100, ['purple', 'gold', 'green']);
    const pick = (state: RunState, target: { dieIndex: number; faceIndex: number; color: Color }) =>
      applyRunAction(state, { type: 'pickDraftRepaint', target }, config, noopRng);
    expect(pick(run, { dieIndex: 0, faceIndex: 0, color: 'white' })).toMatchObject({ error: 'invalid_target' });
    expect(pick(run, { dieIndex: 0, faceIndex: 3, color: 'gold' })).toMatchObject({ error: 'invalid_target' });
    expect(pick(run, { dieIndex: 1, faceIndex: 0, color: 'green' }).ok).toBe(true);
    const greenFaced: RunState = { ...run, dice: run.dice.map((d) => ({ ...d, faces: ['green'] })) };
    expect(pick(greenFaced, { dieIndex: 0, faceIndex: 0, color: 'green' })).toMatchObject({ error: 'invalid_target' });
    expect(pick(spotlightShop(100), { dieIndex: 0, faceIndex: 0, color: 'green' })).toMatchObject({
      error: 'no_draft_pending',
    });
  });

  it('Draft Repaint needs the gold, and its price climbs with every shop repaint, Spotlight included', () => {
    expect(applyRunAction(spotlightShop(9), { type: 'buyDraftRepaint' }, config, noopRng)).toMatchObject({
      error: 'not_enough_gold',
    });
    let run = act(spotlightShop(100), { type: 'buySpotlightRepaint', face: { dieIndex: 1, faceIndex: 0 } });
    expect(draftRepaintPrice(run, config)).toBe(15);
    run = act(run, { type: 'buyDraftRepaint' });
    expect(run.gold).toBe(100 - 4 - 15);
    run = act(run, { type: 'cancelDraftRepaint' });
    run = act(run, { type: 'leaveShop' });
    expect(run.shopRepaint).toMatchObject({ draftSold: false, draftChoices: null });
    expect(draftRepaintPrice(run, config)).toBe(20);
  });

  it('repaint refuses a color that is still locked, and a mix of a locked paint', () => {
    const basePalette = testRunConfig({ repaintColors: ['red', 'blue', 'green'] });
    const shop = withGold(toFirstShop(), 99);
    for (const color of ['white', 'black', 'gold', 'pink', 'grey'] as const) {
      const run = { ...shop, shopRepaint: { ...shop.shopRepaint, draftSold: true, draftChoices: [color] } };
      const target = { dieIndex: 0, faceIndex: 0, color };
      expect(applyRunAction(run, { type: 'pickDraftRepaint', target }, basePalette, noopRng)).toMatchObject({
        ok: false,
        error: 'invalid_target',
      });
    }
    expect(paintTier('purple', basePalette)).toBe('secondary');
    expect(paintTier('pink', basePalette)).toBeNull();
  });

  it('repaints are refused outside the shop', () => {
    const reward = act(winFight(start()), { type: 'continue' });
    expect(
      applyRunAction(reward, { type: 'buySpotlightRepaint', face: { dieIndex: 0, faceIndex: 0 } }, config, noopRng),
    ).toMatchObject({ error: 'wrong_phase' });
    expect(applyRunAction(reward, { type: 'buyDraftRepaint' }, config, noopRng)).toMatchObject({ error: 'wrong_phase' });
  });

  it('heal costs gold, caps at max HP, and is refused at full HP', () => {
    const shop: RunState = { ...withGold(toFirstShop(), 20), hp: 17 };
    const healed = act(shop, { type: 'buyHeal' });
    expect(healed).toMatchObject({ hp: 20, gold: 12 });
    expect(applyRunAction(healed, { type: 'buyHeal' }, config, noopRng)).toMatchObject({ error: 'already_full_hp' });
    expect(applyRunAction({ ...shop, gold: 7 }, { type: 'buyHeal' }, config, noopRng)).toMatchObject({
      error: 'not_enough_gold',
    });
  });

  it('cap upgrades rise in price and stop at the max cap', () => {
    let run = withGold(toFirstShop(), 100);
    expect(capUpgradePrice(run, config)).toBe(20);
    run = act(run, { type: 'buyCapUpgrade' });
    expect(run).toMatchObject({ diceCap: 4, gold: 80 });
    expect(capUpgradePrice(run, config)).toBe(30);
    expect(applyRunAction(run, { type: 'buyCapUpgrade' }, config, noopRng)).toMatchObject({ error: 'cap_max_reached' });
    expect(applyRunAction(withGold(toFirstShop(), 19), { type: 'buyCapUpgrade' }, config, noopRng)).toMatchObject({
      error: 'not_enough_gold',
    });
  });

  it('buying a die adds it, marks it sold, and respects the cap', () => {
    let run = withGold(toFirstShop(), 200);
    const [first, second] = run.shopStock;
    run = act(run, { type: 'buyDie', offerIndex: 0 });
    expect(run.dice).toHaveLength(3);
    expect(run.dice[2]).toEqual(first!.die);
    expect(run.gold).toBe(200 - first!.price);
    expect(run.shopStock[0]?.sold).toBe(true);
    expect(applyRunAction(run, { type: 'buyDie', offerIndex: 0 }, config, noopRng)).toMatchObject({ error: 'sold_out' });
    expect(applyRunAction(run, { type: 'buyDie', offerIndex: 1 }, config, noopRng)).toMatchObject({
      error: 'dice_cap_reached',
    });
    run = act(run, { type: 'buyCapUpgrade' });
    run = act(run, { type: 'buyDie', offerIndex: 1 });
    expect(run.dice[3]).toEqual(second!.die);
  });

  it('buying a die can replace one of yours, in its place, even with every slot full', () => {
    let run = withGold(toFirstShop(), 200);
    const [first, second] = run.shopStock;
    run = act(run, { type: 'buyDie', offerIndex: 0 }); // 3 / 3 slots
    const before = run.dice;
    run = act(run, { type: 'buyDie', offerIndex: 1, replaceIndex: 0 });
    expect(run.dice).toEqual([second!.die, before[1], first!.die]);
    expect(run.gold).toBe(200 - first!.price - second!.price);
    expect(run.shopStock[1]?.sold).toBe(true);
  });

  it('replacing works with a free slot too, and needs a die at that index', () => {
    const shop = withGold(toFirstShop(), 200);
    const swapped = act(shop, { type: 'buyDie', offerIndex: 0, replaceIndex: 1 });
    expect(swapped.dice).toEqual([shop.dice[0], shop.shopStock[0]!.die]);
    for (const replaceIndex of [2, -1, 0.5]) {
      expect(applyRunAction(shop, { type: 'buyDie', offerIndex: 0, replaceIndex }, config, noopRng)).toMatchObject({
        ok: false,
        error: 'invalid_target',
      });
    }
    expect(
      applyRunAction(withGold(shop, 0), { type: 'buyDie', offerIndex: 0, replaceIndex: 0 }, config, noopRng),
    ).toMatchObject({ error: 'not_enough_gold' });
  });

  it('buying a die fails without enough gold or a bad offer index', () => {
    const shop = withGold(toFirstShop(), 0);
    expect(applyRunAction(shop, { type: 'buyDie', offerIndex: 0 }, config, noopRng)).toMatchObject({
      error: 'not_enough_gold',
    });
    expect(applyRunAction(shop, { type: 'buyDie', offerIndex: 5 }, config, noopRng)).toMatchObject({
      error: 'invalid_target',
    });
  });

  it('bought and repainted dice roll in the next fight', () => {
    let run = withGold(toFirstShop(), 200);
    run = act(run, { type: 'buyDraftRepaint' });
    run = act(run, { type: 'pickDraftRepaint', target: { dieIndex: 0, faceIndex: 0, color: 'green' } });
    run = act(run, { type: 'buyDie', offerIndex: 0 });
    run = act(run, { type: 'leaveShop' });
    expect(run.phase).toBe('battle');
    expect(run.battle?.pool).toEqual(['green', 'blue', run.dice[2]!.faces[0]]);
  });
});

describe('Dirty paint (Issue #36)', () => {
  const stainer: EnemyDefinition = { id: 'stainer', maxHp: 10, intents: [{ type: 'stain' }] };
  const stainConfig = testRunConfig({
    encounters: [
      { kind: 'normal', act: 1, groups: [[stainer]] },
      { kind: 'normal', act: 1, groups: [[enemy('n2')]] },
      { kind: 'boss', act: 2, groups: [[enemy('boss')]] },
    ],
  });
  const stained = (): RunState => {
    const run = createRun(stainConfig, noopRng).state;
    return act(run, { type: 'battle', action: { type: 'endTurn' } }, stainConfig);
  };

  it("a Stain marks the run's own dice, and the stain lasts into the next fight", () => {
    const run = stained();
    expect(run.dice.map((d) => d.faces)).toEqual([['dirty'], ['blue']]);
    expect(run.battle?.pool).toContain('dirty');
    let next = act(winFight(run), { type: 'continue' }, stainConfig);
    next = act(act(next, { type: 'chooseReward', index: 0 }, stainConfig), { type: 'leaveShop' }, stainConfig);
    expect(next.dice.map((d) => d.faces)).toEqual([['dirty'], ['blue']]);
    expect(battleConfigFor(next, stainConfig).dice[0]?.faces).toEqual(['dirty']);
    expect(next.battle?.pool).toEqual(['dirty', 'blue']);
  });

  it("a Stain of 2 marks two of the run's faces, and both last (Issue #47)", () => {
    const twoConfig = testRunConfig({
      ...stainConfig,
      encounters: [{ kind: 'normal', act: 1, groups: [[{ ...stainer, intents: [{ type: 'stain', faces: 2 }] }]] }, ...stainConfig.encounters.slice(1)],
    });
    const run = act(createRun(twoConfig, noopRng).state, { type: 'battle', action: { type: 'endTurn' } }, twoConfig);
    expect(run.dice.map((d) => d.faces)).toEqual([['dirty'], ['dirty']]);
  });

  it('Dirty drops left in the pool pay no leftover gold', () => {
    const won = winFight(stained());
    const left: RunState = { ...won, battle: { ...won.battle!, pool: ['dirty', 'red', 'dirty'] } };
    expect(victoryGold(left, stainConfig)).toMatchObject({ leftover: 1, bonus: 2 });
  });

  it('every repaint can paint over a Dirty face', () => {
    const dirtyDice = [fixedDie('dirty'), fixedDie('blue')];
    const tube: RunState = { ...act(winFight(start(), 10), { type: 'continue' }), dice: dirtyDice, rewardOffers: [{ type: 'repaint', color: 'green' }] };
    expect(act(tube, { type: 'chooseReward', index: 0, repaint: { dieIndex: 0, faceIndex: 0 } }).dice[0]?.faces).toEqual(['green']);

    const shop: RunState = {
      ...withGold(toFirstShop(), 100),
      dice: dirtyDice,
      shopRepaint: { spotlight: 'red', spotlightSold: false, draftSold: false, draftChoices: null },
    };
    expect(act(shop, { type: 'buySpotlightRepaint', face: { dieIndex: 0, faceIndex: 0 } }).dice[0]?.faces).toEqual(['red']);
    const draft = act(shop, { type: 'buyDraftRepaint' });
    const color = draft.shopRepaint.draftChoices![0]!;
    const picked = act(draft, { type: 'pickDraftRepaint', target: { dieIndex: 0, faceIndex: 0, color } });
    expect(picked.dice[0]?.faces).toEqual([color]);
  });

  it('no repaint ever draws or paints Dirty', () => {
    expect(paintTier('dirty', config)).toBeNull();
    const shop: RunState = { ...withGold(toFirstShop(), 100), shopRepaint: { spotlight: 'dirty', spotlightSold: false, draftSold: false, draftChoices: null } };
    expect(applyRunAction(shop, { type: 'buySpotlightRepaint', face: { dieIndex: 0, faceIndex: 0 } }, config, noopRng)).toMatchObject({
      ok: false,
      error: 'invalid_target',
    });
  });
});

describe('determinism and simulation', () => {
  it('the same seed gives the same run', () => {
    const play = () => {
      const cfg = defaultRunConfig();
      const rng = createSeededRng(123);
      let { state } = createRun(cfg, rng);
      state = applyRunAction(state, { type: 'battle', action: { type: 'endTurn' } }, cfg, rng).state;
      return state;
    };
    expect(play()).toEqual(play());
  });

  it('a simple bot plays full runs through the map with the real data without errors', () => {
    const cfg = defaultRunConfig();
    const furthestStage: number[] = [];
    for (let seed = 1; seed <= 20; seed++) {
      const rng = createSeededRng(seed);
      let { state: run } = createRun(cfg, rng, seed);
      let furthest = 0;
      for (let guard = 0; guard < 2000 && run.phase !== 'victory' && run.phase !== 'defeat'; guard++) {
        const action = botAction(run, cfg);
        const result = applyRunAction(run, action, cfg, rng);
        expect(result.ok, `seed ${seed}: ${JSON.stringify(action)}`).toBe(true);
        run = result.state;
        expect(run.dice.length).toBeLessThanOrEqual(run.diceCap);
        expect(run.diceCap).toBeLessThanOrEqual(cfg.maxDiceCap);
        expect(run.gold).toBeGreaterThanOrEqual(0);
        furthest = Math.max(furthest, run.route!.steps);
      }
      expect(['victory', 'defeat']).toContain(run.phase);
      furthestStage.push(furthest);
    }
    // Catches broken stage order or degenerate data, not exact balance.
    expect(furthestStage.every((s) => s >= 1), 'every run should get past the first fight').toBe(true);
    // Some run gets past Act 1's Boss. Winning is a balance matter, retuned for the map in 22.4 Stage 3.
    expect(Math.max(...furthestStage)).toBeGreaterThanOrEqual(9);
  }, 90_000); // The bot weighs every repaint in each shop (one after every fight), so 20 full runs take a while.
});

describe('gold earned mid-fight (Gold spells, Bounty)', () => {
  const mint = { id: 'mint', cost: { gold: 1 }, effects: [{ type: 'gold', amount: 2 }] } as const;
  const goldConfig = testRunConfig({
    battle: { ...config.battle, attacks: [...config.battle.attacks, mint] },
    economy: { ...config.economy, interest: { step: 5, max: 5 } },
  });

  function withPool(run: RunState, pool: Color[]): RunState {
    return { ...run, battle: { ...run.battle!, pool } };
  }

  it('goes straight into the run gold when the spell is cast', () => {
    const run = { ...withPool(createRun(goldConfig, noopRng).state, ['gold']), gold: 3 };
    const result = applyRunAction(run, { type: 'battle', action: { type: 'trigger', attackId: 'mint' } }, goldConfig, noopRng);
    expect(result.ok && result.state.gold).toBe(5);
    expect(result.ok && goldFromEvents(result.events)).toBe(2);
  });

  it('counts as gold held for the interest of the fight it was earned in', () => {
    const run = { ...withPool(createRun(goldConfig, noopRng).state, ['gold']), gold: 3 };
    const minted = act(run, { type: 'battle', action: { type: 'trigger', attackId: 'mint' } }, goldConfig);
    expect(victoryGold(minted, goldConfig)).toMatchObject({ held: 5, interest: 1 });
  });

  it('a Bounty kill pays into the run gold', () => {
    const run = createRun(goldConfig, noopRng).state;
    const rigged: RunState = {
      ...run,
      battle: { ...run.battle!, pool: ['red'], enemies: run.battle!.enemies.map((e) => ({ ...e, hp: 1, bounty: 2 })) },
    };
    const won = act(rigged, { type: 'battle', action: { type: 'trigger', attackId: 'hit' } }, goldConfig);
    expect(won.gold).toBe(run.gold + 2 * goldConfig.battle.status.bountyGold);
  });

  it('goldFromEvents sums only goldGained events', () => {
    expect(
      goldFromEvents([
        { type: 'goldGained', amount: 2, source: 'spell' },
        { type: 'victory' },
        { type: 'goldGained', amount: 6, source: 'bounty', enemy: 1 },
      ]),
    ).toBe(8);
    expect(goldFromEvents([])).toBe(0);
  });

  it('the real shop never offers a die with Gold faces', () => {
    const real = defaultRunConfig();
    const rng = createSeededRng(12);
    let run = createRun(real, rng).state;
    for (let i = 0; i < 400 && run.phase !== 'victory' && run.phase !== 'defeat'; i++) {
      if (run.phase === 'shop') for (const offer of run.shopStock) expect(offer.die.faces).not.toContain('gold');
      const result = applyRunAction(run, botAction(run, real), real, rng);
      if (!result.ok) break;
      run = result.state;
    }
  });
});

describe('pets in a run (RULES.md §4, Pets)', () => {
  const continueRun = (run: RunState, cfg: RunConfig) => {
    const result = applyRunAction(run, { type: 'continue' }, cfg, noopRng);
    if (!result.ok) throw new Error(result.error);
    return result;
  };

  it('hands the fight its pet, and the real config carries PET_NUMBERS', () => {
    const smear = testPet('smear', { poisonPerTurn: 1, startingSelfPoison: 2 });
    const cfg = testRunConfig({ pet: smear });
    expect(battleConfigFor(start(cfg), cfg).pet).toBe(smear);
    expect(battleConfigFor(start(), config).pet).toBeNull();
    expect(runConfigFor('apprentice', 1, undefined, [], 'cinder').pet).toEqual({
      id: 'cinder',
      kind: 'passive',
      numbers: PET_NUMBERS.cinder,
    });
  });

  it('Smear: every fight starts with you Poisoned', () => {
    const cfg = testRunConfig({ pet: testPet('smear', { poisonPerTurn: 1, startingSelfPoison: 2 }) });
    const first = start(cfg);
    expect(first.battle!.player.statuses.poison).toBe(2);
    const second = act(act(act(winFight(first), { type: 'continue' }, cfg), { type: 'chooseReward', index: 0 }, cfg), { type: 'leaveShop' }, cfg);
    expect(second.stageIndex).toBe(1);
    expect(second.battle!.player.statuses.poison).toBe(2);
  });

  describe('Prism Beetle', () => {
    const cfg = testRunConfig({ pet: testPet('prism_beetle', { firstMixDrops: 2, poolSizeChange: -1 }) });

    it('makes the pool one drop smaller in every fight', () => {
      expect(runPoolSize(cfg)).toBe(config.battle.maxPoolSize - 1);
      expect(battleConfigFor(start(cfg), cfg).maxPoolSize).toBe(config.battle.maxPoolSize - 1);
      expect(runPoolSize(config)).toBe(config.battle.maxPoolSize);
    });

    it("rolls into the smaller pool and doubles the fight's first mix", () => {
      const run = start(cfg);
      const full = { ...run, battle: { ...run.battle!, pool: ['red', 'blue', 'green', 'green', 'green'] as Color[] } };
      const turn = act(full, { type: 'battle', action: { type: 'endTurn' } }, cfg);
      expect(turn.battle!.pool).toHaveLength(cfg.battle.maxPoolSize - 1);
      const mixed = act(turn, { type: 'battle', action: { type: 'mix', colors: ['red', 'blue'] } }, cfg);
      expect(mixed.battle!.pool.filter((c) => c === 'purple')).toHaveLength(2);
    });
  });

  describe('Gilt', () => {
    const cfg = testRunConfig({ pet: testPet('gilt', { goldPerKill: 2, goldPerBounty: 1 }) });

    it('puts its kill gold into the run gold', () => {
      const run = start(cfg);
      const rigged: RunState = { ...run, battle: { ...run.battle!, pool: ['red'], enemies: run.battle!.enemies.map((e) => ({ ...e, hp: 1, bounty: 2 })) } };
      const won = act(rigged, { type: 'battle', action: { type: 'trigger', attackId: 'hit' } }, cfg);
      expect(won.gold).toBe(run.gold + 2 * cfg.battle.status.bountyGold + 2 + 2);
    });

    it('pays no leftover paint bonus for a won fight', () => {
      const won = winFight({ ...start(cfg) });
      const left = { ...won, battle: { ...won.battle!, pool: ['blue', 'green', 'green'] as Color[] } };
      expect(victoryGold(left, cfg)).toMatchObject({ leftover: 3, perColor: 0, bonus: 0, total: 10 });
      expect(victoryGold(left, config)).toMatchObject({ leftover: 3, perColor: 2, bonus: 6 });
      expect(continueRun(left, cfg).state.gold).toBe(left.gold + 10);
    });
  });

  describe('Quill', () => {
    const upgradable = (id: string) => ({ id, cost: { blue: 1 }, effects: [{ type: 'block', amount: 1 }], upgrade: { effects: [{ type: 'block', amount: 2 }] } }) as const;
    const quill = testPet('quill', { winsPerUpgrade: 2 });
    const spells = (pet: RunConfig['pet']) =>
      testRunConfig({
        pet,
        battle: { ...config.battle, attacks: [...config.battle.attacks, upgradable('ward'), upgradable('wall')] },
        economy: { ...config.economy, upgradeRewardChance: 1 },
      });
    /** The run at fight 2 (the elite), won. */
    const eliteWon = (cfg: RunConfig) => {
      const shop = act(act(winFight(start(cfg)), { type: 'continue' }, cfg), { type: 'chooseReward', index: 0 }, cfg);
      return winFight(act(shop, { type: 'leaveShop' }, cfg));
    };

    it('upgrades a random spell for free after every second win (here the elite), before the Reward', () => {
      const cfg = spells(quill);
      const won = eliteWon(cfg);
      expect(currentStageKind(won)).toBe('elite');
      const { state, events } = continueRun(won, cfg);
      expect(state.upgradedSpells).toEqual(['ward']);
      expect(state.purchases.upgrade).toBe(0);
      expect(events).toEqual([{ type: 'petActed', pet: 'quill' }, { type: 'petUpgraded', attackId: 'ward' }]);
      // Its cost: the Reward's third offer is a paint tube, even at a 100% upgrade chance.
      expect(state.rewardOffers[2]?.type).toBe('repaint');
    });

    it('does nothing after the first win, or once no spell is left to upgrade', () => {
      const cfg = spells(quill);
      const normal = continueRun(winFight(start(cfg)), cfg);
      expect(normal.state.upgradedSpells).toEqual([]);
      expect(normal.events).toEqual([]);
      expect(normal.state.rewardOffers[2]?.type).toBe('repaint');
      const won = eliteWon(cfg);
      const allDone = continueRun({ ...won, upgradedSpells: ['ward', 'wall'] }, cfg);
      expect(allDone.state.upgradedSpells).toEqual(['ward', 'wall']);
      expect(allDone.events).toEqual([]);
    });

    it('leaves the Reward offering upgrades without Quill', () => {
      const cfg = spells(null);
      const { state, events } = continueRun(eliteWon(cfg), cfg);
      expect(state.upgradedSpells).toEqual([]);
      expect(events).toEqual([]);
      expect(state.rewardOffers[2]?.type).toBe('upgrade');
    });
  });

  /** From a won fight, through the Reward and the shop, into the next fight. */
  const nextFight = (won: RunState, cfg: RunConfig) =>
    act(act(act(won, { type: 'continue' }, cfg), { type: 'chooseReward', index: 0 }, cfg), { type: 'leaveShop' }, cfg);

  describe('Hum', () => {
    const cfg = testRunConfig({ pet: testPet('hum', { meterSize: 4, spellMultiplier: 2, stingHp: 2 }) });
    const withPurple = (run: RunState): RunState => ({ ...run, pet: { id: 'hum', favoriteColor: 'purple' } });

    it("hands the fight Hum's favorite color, and none without a fed pet", () => {
      const run = start(cfg);
      expect(run.pet?.favoriteColor).not.toBeNull();
      expect(battleConfigFor(run, cfg).petColor).toBe(run.pet!.favoriteColor);
      expect(battleConfigFor(start(), config).petColor).toBeNull();
    });

    it('fills its meter in a fight, and starts the next fight empty', () => {
      const run = withPurple(start(cfg));
      const rigged = { ...run, battle: { ...run.battle!, pool: ['purple'] as Color[] } };
      const fed = act(rigged, { type: 'battle', action: { type: 'trigger', attackId: 'blast' } }, cfg);
      expect(fed.battle!.petMeter).toBe(1);
      const next = nextFight(winFight(fed), cfg);
      expect(next.stageIndex).toBe(1);
      expect(next.battle!.petMeter).toBe(0);
    });

    it("counts the sting as HP lost in the fight (it costs Untouchable), and the doubled spell's paint as spent", () => {
      const run = withPurple(start(cfg));
      const rigged = { ...run, battle: { ...run.battle!, pool: ['purple'] as Color[], petMeter: 4 } };
      const fired = act(rigged, { type: 'battle', action: { type: 'trigger', attackId: 'blast' } }, cfg);
      expect(fired.stats.battle.hpLost).toBe(2);
      expect(fired.stats.colorsSpent).toEqual({ purple: 1 });
    });
  });

  describe('Scrape', () => {
    const cfg = testRunConfig({ pet: testPet('scrape', { usesPerFight: 1, dropsEaten: 2 }) });

    it('is armed with a run action; the drops it eats are not paint spent', () => {
      const run = start(cfg);
      const armed = act(run, { type: 'battle', action: { type: 'armPet', target: 0 } }, cfg);
      expect(armed.battle).toMatchObject({ guarding: 0, petUses: 0, pool: [] });
      expect(armed.stats.colorsSpent).toEqual({});
      // Its hit is absorbed: no HP lost this turn.
      const turn = act(armed, { type: 'battle', action: { type: 'endTurn' } }, cfg);
      expect(turn.battle!.player.hp).toBe(run.battle!.player.hp);
      expect(turn.stats.battle.hpLost).toBe(0);
    });

    it('is ready again in the next fight', () => {
      const armed = act(start(cfg), { type: 'battle', action: { type: 'armPet', target: 0 } }, cfg);
      const refused = applyRunAction(armed, { type: 'battle', action: { type: 'armPet', target: 0 } }, cfg, noopRng);
      expect(refused).toMatchObject({ ok: false, error: 'pet_unavailable' });
      const next = nextFight(winFight(armed), cfg);
      expect(next.battle).toMatchObject({ petUses: 1, guarding: null });
    });
  });

  it('has the bot fire Hum and arm Scrape in real runs', () => {
    for (const pet of ['hum', 'scrape'] as const) {
      // Floor 1's paints, so Hum's favorite color is one the Apprentice's dice can mix.
      const cfg = runConfigFor('apprentice', 1, ['red', 'blue', 'green'], [], pet);
      let used = 0;
      for (let seed = 1; seed <= 5; seed++) {
        const rng = createSeededRng(seed);
        let run = createRun(cfg, rng).state;
        for (let i = 0; i < 2000 && run.phase !== 'victory' && run.phase !== 'defeat'; i++) {
          const result = applyRunAction(run, botAction(run, cfg), cfg, rng);
          if (!result.ok) throw new Error(`${pet}: ${result.error}`);
          used += result.events.filter((e) => e.type === 'petActed' && e.pet === pet).length;
          run = result.state;
        }
      }
      expect(used, pet).toBeGreaterThan(0);
    }
  });

  it('plays seeded runs with each pet to the end, the same way twice', () => {
    for (const pet of PET_ORDER) {
      const play = () => {
        const cfg = runConfigFor('apprentice', 1, undefined, [], pet);
        const rng = createSeededRng(21);
        let run = createRun(cfg, rng).state;
        for (let i = 0; i < 2000 && run.phase !== 'victory' && run.phase !== 'defeat'; i++) {
          const result = applyRunAction(run, botAction(run, cfg), cfg, rng);
          if (!result.ok) throw new Error(`${pet}: ${result.error}`);
          run = result.state;
          if (run.battle) expect(run.battle.pool.length).toBeLessThanOrEqual(runPoolSize(cfg, run));
        }
        return run;
      };
      const a = play();
      expect(['victory', 'defeat']).toContain(a.phase);
      expect(play()).toEqual(a);
    }
  }, 60_000);
});

function currentStageKind(run: RunState) {
  return run.stages[run.stageIndex]?.kind;
}

describe('a run with no Endless Mode (a daily, Milestone 20)', () => {
  it('refuses to go on after the final win, and still finishes', () => {
    const foe = { id: 'puddleSlime', maxHp: 1, intents: [{ type: 'attack' as const, amount: 1 }] };
    const cfg: RunConfig = { ...runConfigFor('apprentice'), map: null, encounters: [{ kind: 'boss', act: 1, groups: [[foe]] }], endless: null };
    const rng = createSeededRng(3);
    let run = createRun(cfg, rng).state;
    while (run.battle?.phase === 'player') {
      const result = applyRunAction(run, botAction(run, cfg), cfg, rng);
      if (!result.ok) throw new Error(result.error);
      run = result.state;
    }
    expect(run.battle?.phase).toBe('victory');
    expect(applyRunAction(run, { type: 'enterEndless' }, cfg, rng)).toEqual({ ok: false, state: run, error: 'wrong_phase' });
    // The bot asked to go on finishes the run instead.
    expect(botAction(run, cfg, { endless: true })).toEqual({ type: 'continue' });
    expect(applyRunAction(run, { type: 'continue' }, cfg, rng).state.phase).toBe('victory');
  });
});

describe('Endless Mode (Milestone 20)', () => {
  const ENDLESS_ACTIONS: RunAction[] = [{ type: 'enterEndless' }, { type: 'endRun' }];

  /** Plays to the won final fight (fight 3 of the test run), before any button. */
  function wonFinalFight(): RunState {
    let run = start();
    while (!onFinalFight(run)) run = nextFight(act(winFight(run), { type: 'continue' }));
    return winFight(run);
  }

  /** From a Reward to the next fight. */
  function nextFight(run: RunState): RunState {
    return act(act(run, { type: 'chooseReward', index: 0 }), { type: 'leaveShop' });
  }

  function withBattlePhase(run: RunState, phase: 'player' | 'defeat'): RunState {
    return { ...run, battle: { ...run.battle!, phase } };
  }

  function refused(run: RunState, action: RunAction, error: string): void {
    expect(applyRunAction(run, action, config, noopRng)).toEqual({ ok: false, state: run, error });
  }

  it('goes on from the won final fight: the win is paid, then its boss Reward and Shop, then the next fight', () => {
    const won = { ...wonFinalFight(), gold: 50 };
    const finished = act(won, { type: 'continue' });
    const on = act(won, { type: 'enterEndless' });
    expect(finished).toMatchObject({ phase: 'victory', endless: null });
    expect(finished.stages).toHaveLength(3);
    expect(on).toMatchObject({ phase: 'reward', endless: { won: 0 }, gold: finished.gold, hp: finished.hp, stageIndex: 2 });
    expect(on.rewardOffers[0]).toEqual({ type: 'gold', amount: config.economy.rewards.boss.gold });
    expect([runWon(won), runWon(finished), runWon(on)]).toEqual([false, true, true]);
    // The next fight is already drawn, so the menu can show its enemy.
    expect(on.stages).toHaveLength(4);
    expect(runFoe(on)).toBe('e1');
    const fight = nextFight(on);
    expect(fight).toMatchObject({ phase: 'battle', stageIndex: 3 });
    expect(onFinalFight(fight)).toBe(false);
  });

  it('only the won final fight can go on, and only an Endless run can be ended', () => {
    const fresh = start();
    for (const action of ENDLESS_ACTIONS) refused(fresh, action, 'wrong_phase');
    for (const action of ENDLESS_ACTIONS) refused(winFight(fresh), action, 'wrong_phase');
    const final = wonFinalFight();
    refused(final, { type: 'endRun' }, 'wrong_phase');
    refused(withBattlePhase(final, 'player'), { type: 'enterEndless' }, 'battle_not_over');
    refused(withBattlePhase(final, 'defeat'), { type: 'enterEndless' }, 'wrong_phase');
    const on = act(final, { type: 'enterEndless' });
    refused(on, { type: 'enterEndless' }, 'wrong_phase');
    refused(winFight(nextFight(on)), { type: 'enterEndless' }, 'wrong_phase');
    refused(act(on, { type: 'endRun' }), { type: 'endRun' }, 'wrong_phase');
  });

  it('never finishes by winning: each won fight counts and draws the next, repeating the slots', () => {
    let run = act(wonFinalFight(), { type: 'enterEndless' });
    for (let won = 1; won <= 5; won++) {
      run = act(winFight(nextFight(run)), { type: 'continue' });
      expect(run).toMatchObject({ phase: 'reward', endless: { won }, stageIndex: 2 + won });
      expect(run.stages).toHaveLength(4 + won);
    }
    expect(run.stages.slice(3).map((s) => s.kind)).toEqual(['normal', 'elite', 'normal', 'elite', 'normal', 'elite']);
  });

  it('toughens enemies a step more each fight, with no cap', () => {
    const at = (n: number) => drawEndlessStage(config.endless!, n, noopRng).enemies[0]!;
    expect(at(1)).toMatchObject({ maxHp: 15, intents: [{ type: 'attack', amount: 6 }] });
    expect(at(3)).toMatchObject({ maxHp: 25, intents: [{ type: 'attack', amount: 12 }] });
    expect(at(101).maxHp).toBe(515);
  });

  it('a lost fight ends it as a defeat, and the run stays won', () => {
    const fight = nextFight(act(wonFinalFight(), { type: 'enterEndless' }));
    const lost = act(withBattlePhase(fight, 'defeat'), { type: 'continue' });
    expect(lost).toMatchObject({ phase: 'defeat', hp: 0, endless: { won: 0 }, stageIndex: 3 });
    expect(runWon(lost)).toBe(true);
  });

  it('ends from anywhere, drawing nothing', () => {
    const reward = act(wonFinalFight(), { type: 'enterEndless' });
    const shop = act(reward, { type: 'chooseReward', index: 0 });
    const draft = act({ ...shop, gold: 100 }, { type: 'buyDraftRepaint' });
    expect(draft.shopRepaint.draftChoices).not.toBeNull();
    const fight = act(shop, { type: 'leaveShop' });
    const rng = countingRng();
    for (const run of [reward, shop, draft, fight]) {
      const result = applyRunAction(run, { type: 'endRun' }, config, rng);
      expect(result.ok && result.state).toMatchObject({ phase: 'victory', battle: null, endless: { won: 0 }, rewardOffers: [], shopStock: [] });
    }
    expect(rng.draws()).toBe(0);
  });

  it('counts a fight that was won but not confirmed, and loses one that was lost', () => {
    const fight = nextFight(act(wonFinalFight(), { type: 'enterEndless' }));
    const won = winFight(fight, 7);
    const ended = act(won, { type: 'endRun' });
    expect(ended).toMatchObject({ phase: 'victory', endless: { won: 1 }, hp: 7, gold: won.gold + victoryGold(won, config).total });
    expect(act(withBattlePhase(fight, 'defeat'), { type: 'endRun' })).toMatchObject({ phase: 'defeat', hp: 0, endless: { won: 0 } });
  });

  it('the bot reaches step 37 (a second Endless map) with no refused action, and its runs end', () => {
    const cfg = runConfigFor('support', 1);
    let deepest = 0;
    for (let seed = 1; seed <= 20 && deepest < 37; seed++) {
      const rng = createSeededRng(seed);
      let run = createRun(cfg, rng, seed).state;
      for (let i = 0; i < 20000 && run.phase !== 'victory' && run.phase !== 'defeat'; i++) {
        const action = botAction(run, cfg, { endless: true });
        const result = applyRunAction(run, action, cfg, rng);
        if (!result.ok) throw new Error(`${JSON.stringify(action)} failed with ${result.error}`);
        run = result.state;
      }
      expect(run.phase, `seed ${seed}`).toBe('defeat');
      if (run.endless) expect(run.endless.won).toBe(run.route!.steps - 27);
      deepest = Math.max(deepest, runStep(run));
    }
    expect(deepest).toBeGreaterThanOrEqual(37);
  }, 60_000);
});
