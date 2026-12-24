import { describe, expect, it } from 'vitest';
import { BRUSH_ORDER } from '../data/brushes';
import { runConfigFor } from '../data/run';
import { tutorialRunConfig } from '../data/tutorial';
import { applyAction, createBattle } from './battle';
import { brushPoolSize, gainBrush, shopPrice } from './brushes';
import { createSeededRng } from './rng';
import { applyRunAction, createRun, runPoolSize, victoryGold } from './run';
import { botAction } from './testBot';
import { noopRng, patchEnemy, sequenceRng, testConfig, testPet, withState } from './testUtils';
import type {
  BattleConfig,
  BattleEvent,
  BattleState,
  BrushId,
  BrushNumbers,
  EnemyDefinition,
  Rng,
  RunAction,
  RunConfig,
  RunState,
} from './types';

// Brushes (Milestone 22.4, RULES.md §4 Brushes). Test numbers, not BRUSH_NUMBERS, so tuning never breaks these.

const NUMBERS: BrushNumbers = {
  palette_knife: { damage: 2 },
  gesso_brush: { block: 2 },
  stippling_brush: { poison: 1 },
  charcoal_brush: { burnDamage: 2 },
  siphon_brush: { healPerKill: 2 },
  golden_bristle: { goldPerWin: 3 },
  turpentine_sponge: { dropsPerTurn: 1 },
  wide_flat: { poolSizeChange: 2 },
  loaded_brush: { extraDice: 1 },
  hake_brush: { maxHp: 8 },
  hagglers_brush: { discount: 0.2 },
  fresh_bristles: {},
};

const calm: EnemyDefinition = { id: 'calm', maxHp: 30, intents: [{ type: 'block', amount: 0 }] };
const frail: EnemyDefinition = { id: 'frail', maxHp: 3, intents: [{ type: 'block', amount: 0 }] };
const brute: EnemyDefinition = { id: 'brute', maxHp: 30, intents: [{ type: 'attack', amount: 50 }] };

/** A test fight with these Brushes (and anything else in `extra`). */
function cfg(owned: BrushId[], extra: Partial<BattleConfig> = {}): BattleConfig {
  const base = testConfig({ enemies: [calm], ...extra });
  return {
    ...base,
    attacks: [
      ...base.attacks,
      { id: 'splash', cost: { blue: 1 }, effects: [{ type: 'damage', amount: 3, area: true }] },
      { id: 'ward', cost: { blue: 1 }, effects: [{ type: 'block', amount: 4, cleanAmount: 6 }] },
      { id: 'echo', cost: { green: 1 }, effects: [{ type: 'echo' }] },
    ],
    brushes: { owned, numbers: NUMBERS },
  };
}

function start(config: BattleConfig, patch: Partial<BattleState> = {}): BattleState {
  return withState(createBattle(config, noopRng).state, patch);
}

function cast(state: BattleState, attackId: string, config: BattleConfig, target = 0): { state: BattleState; events: BattleEvent[] } {
  const result = applyAction(state, { type: 'trigger', attackId, target }, config, noopRng);
  if (!result.ok) throw new Error(result.error);
  return { state: result.state, events: result.events };
}

function endTurn(state: BattleState, config: BattleConfig, rng: Rng = noopRng): { state: BattleState; events: BattleEvent[] } {
  const result = applyAction(state, { type: 'endTurn' }, config, rng);
  if (!result.ok) throw new Error(result.error);
  return { state: result.state, events: result.events };
}

const hpOf = (s: BattleState, i = 0) => s.enemies[i]!.hp;

describe('Palette Knife', () => {
  it('adds its damage to each damage effect of your spells, once per enemy for an area spell', () => {
    const config = cfg(['palette_knife'], { enemies: [calm, calm] });
    const hit = cast(start(config, { pool: ['red'] }), 'hit', config);
    expect(hpOf(hit.state)).toBe(30 - 7);
    expect(hit.events).toContainEqual({ type: 'brushActed', brush: 'palette_knife' });
    const splash = cast(start(config, { pool: ['blue'] }), 'splash', config);
    expect(splash.state.enemies.map((e) => e.hp)).toEqual([25, 25]);
  });

  it('comes after Amped and a charged Hum, so its bonus is never doubled; Curse still adds to the hit', () => {
    const config = cfg(['palette_knife']);
    expect(hpOf(cast(start(config, { pool: ['red'], amped: true }), 'hit', config).state)).toBe(30 - 12);
    const hum = { ...config, pet: testPet('hum', { meterSize: 1, spellMultiplier: 2, stingHp: 1 }) };
    expect(hpOf(cast(start(hum, { pool: ['red'], petMeter: 1 }), 'hit', hum).state)).toBe(30 - 12);
    // Both: ×4, then +2.
    expect(hpOf(cast(start(hum, { pool: ['red'], petMeter: 1, amped: true }), 'hit', hum).state)).toBe(30 - 22);
    const cursed = patchEnemy(start(config, { pool: ['red'] }), { cursed: true });
    expect(hpOf(cast(cursed, 'hit', config).state)).toBe(30 - 10);
  });

  it("adds to Echo Cast's copy too", () => {
    const config = cfg(['palette_knife']);
    const first = cast(start(config, { pool: ['red', 'green'] }), 'hit', config).state;
    const echoed = cast(first, 'echo', config);
    expect(hpOf(echoed.state)).toBe(30 - 14);
    expect(echoed.events).toContainEqual({ type: 'brushActed', brush: 'palette_knife' });
  });

  it('adds nothing to spells without damage, and nothing without the Brush', () => {
    const config = cfg(['palette_knife']);
    expect(cast(start(config, { pool: ['blue'] }), 'guard', config).events.some((e) => e.type === 'brushActed')).toBe(false);
    const plain = cfg([]);
    expect(hpOf(cast(start(plain, { pool: ['red'] }), 'hit', plain).state)).toBe(25);
  });
});

describe('Gesso Brush', () => {
  it('adds its Block to each Block effect, after the multipliers, clean amount included', () => {
    const config = cfg(['gesso_brush']);
    expect(cast(start(config, { pool: ['blue'] }), 'guard', config).state.player.block).toBe(6);
    expect(cast(start(config, { pool: ['blue'], amped: true }), 'guard', config).state.player.block).toBe(10);
    // No Poison or Burn on you: the clean amount (6), plus 2.
    expect(cast(start(config, { pool: ['blue'] }), 'ward', config).state.player.block).toBe(8);
  });
});

describe('Stippling Brush', () => {
  it('adds its Poison to each Poison effect of your spells, after the multipliers', () => {
    const config = cfg(['stippling_brush']);
    expect(cast(start(config, { pool: ['green'] }), 'venom', config).state.enemies[0]!.statuses.poison).toBe(4);
    expect(cast(start(config, { pool: ['green'], amped: true }), 'venom', config).state.enemies[0]!.statuses.poison).toBe(7);
  });

  it('three bonus Brushes on one spell act in their own order', () => {
    const config = { ...cfg(['stippling_brush', 'palette_knife', 'gesso_brush']), attacks: [
      { id: 'all', cost: { red: 1 }, effects: [{ type: 'poison' as const, stacks: 1 }, { type: 'block' as const, amount: 1 }, { type: 'damage' as const, amount: 1 }] },
    ] };
    const { state, events } = cast(start(config, { pool: ['red'] }), 'all', config);
    expect(events.filter((e) => e.type === 'brushActed').map((e) => e.type === 'brushActed' && e.brush)).toEqual([
      'palette_knife',
      'gesso_brush',
      'stippling_brush',
    ]);
    expect([state.enemies[0]!.statuses.poison, state.player.block, hpOf(state)]).toEqual([2, 3, 27]);
  });
});

describe('Charcoal Brush', () => {
  it('makes each enemy Burn stack deal more when it ticks, and leaves Burn on you alone', () => {
    const config = cfg(['charcoal_brush']);
    let state = patchEnemy(start(config), { statuses: { poison: 0, burn: 2 } });
    state = { ...state, player: { ...state.player, statuses: { poison: 0, burn: 1 } } };
    const { state: after, events } = endTurn(state, config);
    expect(hpOf(after)).toBe(30 - 12);
    expect(after.player.hp).toBe(20 - 4);
    expect(events).toContainEqual({ type: 'brushActed', brush: 'charcoal_brush', enemy: 0 });
  });

  it("cancels Cinder's weaker Burn", () => {
    const config = cfg(['charcoal_brush'], { pet: testPet('cinder', { bountyPerBurn: 1, burnTickReduction: 2 }) });
    const state = patchEnemy(start(config), { statuses: { poison: 0, burn: 1 } });
    expect(hpOf(endTurn(state, config).state)).toBe(30 - 4);
  });

  it('acts only on an enemy that is Burning', () => {
    const config = cfg(['charcoal_brush']);
    expect(endTurn(start(config), config).events.some((e) => e.type === 'brushActed')).toBe(false);
  });
});

describe('Siphon Brush', () => {
  it('heals you for each enemy a spell defeats, after the spell, capped at max HP', () => {
    const config = cfg(['siphon_brush'], { enemies: [frail, frail, calm] });
    const hurt = start(config, { pool: ['blue'], player: { hp: 10, maxHp: 20, block: 0, armor: 0, statuses: { poison: 0, burn: 0 } } });
    const { state, events } = cast(hurt, 'splash', config);
    expect(state.player.hp).toBe(14);
    expect(events.filter((e) => e.type === 'brushActed')).toEqual([
      { type: 'brushActed', brush: 'siphon_brush', enemy: 0 },
      { type: 'brushActed', brush: 'siphon_brush', enemy: 1 },
    ]);
    const nearlyFull = withState(hurt, { player: { ...hurt.player, hp: 19 } });
    expect(cast(nearlyFull, 'splash', config).state.player.hp).toBe(20);
  });

  it('heals for a kill by a Poison tick, and for the kill that wins the fight', () => {
    const config = cfg(['siphon_brush'], { enemies: [frail] });
    let state = patchEnemy(start(config), { statuses: { poison: 5, burn: 0 } });
    state = { ...state, player: { ...state.player, hp: 10 } };
    const { state: after } = endTurn(state, config);
    expect(after.phase).toBe('victory');
    expect(after.player.hp).toBe(12);
  });

  it('heals after the enemy action that made the kill (Spikes), before the next enemy hits', () => {
    const spiker: EnemyDefinition = { id: 'spiker', maxHp: 3, intents: [{ type: 'attack', amount: 4 }] };
    const hitter: EnemyDefinition = { id: 'hitter', maxHp: 30, intents: [{ type: 'attack', amount: 9 }] };
    const config = cfg(['siphon_brush'], { enemies: [spiker, hitter] });
    const state = start(config, { spikes: true, player: { hp: 12, maxHp: 20, block: 0, armor: 0, statuses: { poison: 0, burn: 0 } } });
    // 12 − 4 (the spiked hit, dealt back: the spiker falls) + 2 (Siphon) − 9 = 1. Healed only at the end, 8 − 9 would be a loss.
    const after = endTurn(state, config).state;
    expect(after.enemies[0]!.hp).toBe(0);
    expect(after.player.hp).toBe(1);
  });

  it('never heals once you are down', () => {
    const config = cfg(['siphon_brush'], { enemies: [frail, brute] });
    const state = patchEnemy(start(config), { statuses: { poison: 5, burn: 0 } });
    const { state: after, events } = endTurn(state, config);
    expect(after.phase).toBe('defeat');
    // The Poison kill healed (you were standing then); the brute's hit took you down after.
    expect(events.filter((e) => e.type === 'brushActed')).toHaveLength(1);
    expect(after.player.hp).toBe(0);
  });
});

describe('Fresh Bristles', () => {
  it('starts each fight Amped, so the first spell is doubled and Amp is used up', () => {
    const config = cfg(['fresh_bristles']);
    const { state, events } = createBattle(config, noopRng);
    expect(state.amped).toBe(true);
    expect(events.slice(0, 2)).toEqual([
      { type: 'brushActed', brush: 'fresh_bristles' },
      { type: 'statusApplied', target: 'player', status: 'amped', stacks: 1 },
    ]);
    const first = cast(withState(state, { pool: ['red', 'red'] }), 'hit', config).state;
    expect([hpOf(first), first.amped]).toEqual([20, false]);
    expect(hpOf(cast(first, 'hit', config).state)).toBe(15);
  });

  it('with Palette Knife: doubled, then +2', () => {
    const config = cfg(['fresh_bristles', 'palette_knife']);
    const state = withState(createBattle(config, noopRng).state, { pool: ['red'] });
    expect(hpOf(cast(state, 'hit', config).state)).toBe(30 - 12);
  });
});

describe('Loaded Brush', () => {
  it("rolls one extra die (drawn from the fight RNG) on the fight's first roll only", () => {
    const config = cfg(['loaded_brush'], { maxPoolSize: 10 });
    // Three dice roll (red, blue, green); 0.9 of three dice picks the green one again.
    const { state, events } = createBattle(config, sequenceRng([0, 0, 0, 0.9, 0]));
    expect(state.pool).toEqual(['red', 'blue', 'green', 'green']);
    expect(events).toContainEqual({ type: 'brushDrops', die: 2, face: 0, added: ['green'], discarded: [] });
    const next = endTurn(withState(state, { pool: [] }), config).state;
    expect(next.pool).toEqual(['red', 'blue', 'green']);
  });

  it('loses the drop when the pool is full', () => {
    const config = cfg(['loaded_brush'], { maxPoolSize: 3 });
    const { state, events } = createBattle(config, noopRng);
    expect(state.pool).toHaveLength(3);
    expect(events).toContainEqual({ type: 'brushDrops', die: 0, face: 0, added: [], discarded: ['red'] });
  });
});

describe('Turpentine Sponge', () => {
  it('removes one Dirty drop at the start of each of your turns, right after the roll and before a pet', () => {
    const config = cfg(['turpentine_sponge'], { maxPoolSize: 10, pet: testPet('smear', { poisonPerTurn: 1, startingSelfPoison: 0 }) });
    const state = start(config, { pool: ['dirty', 'red', 'dirty'] });
    const { state: after, events } = endTurn(state, config);
    expect(after.pool.filter((c) => c === 'dirty')).toHaveLength(1);
    const types = events.map((e) => e.type);
    expect(types.indexOf('dropsScrubbed')).toBeGreaterThan(types.lastIndexOf('rolled'));
    expect(types.indexOf('dropsScrubbed')).toBeLessThan(types.lastIndexOf('petActed'));
    expect(events).toContainEqual({ type: 'dropsScrubbed', removed: 1 });
  });

  it('does nothing with no Dirty drop', () => {
    const config = cfg(['turpentine_sponge']);
    expect(endTurn(start(config, { pool: [] }), config).events.some((e) => e.type === 'dropsScrubbed')).toBe(false);
  });
});

describe('Wide Flat', () => {
  it('holds more drops, on top of the pets that hold fewer', () => {
    const owned = { owned: ['wide_flat'] as BrushId[], numbers: NUMBERS };
    expect(brushPoolSize(10, owned)).toBe(12);
    expect(brushPoolSize(10, { owned: [], numbers: NUMBERS })).toBe(10);
    const run = runConfigFor('apprentice', 1, undefined, [], 'tock');
    expect(runPoolSize(run, { brushes: ['wide_flat'] })).toBe(runPoolSize(run) + run.brushes!.numbers.wide_flat.poolSizeChange);
  });
});

describe("Haggler's Brush", () => {
  it('lowers a price by its share, rounded down', () => {
    const owned = { owned: ['hagglers_brush'] as BrushId[], numbers: NUMBERS };
    expect([shopPrice(25, owned), shopPrice(14, owned), shopPrice(12, owned), shopPrice(60, owned)]).toEqual([20, 11, 9, 48]);
    expect(shopPrice(25, null)).toBe(25);
  });
});

// ---------- In a run ----------

const weak = (e: EnemyDefinition): EnemyDefinition => ({ ...e, maxHp: 1 });

/** The Apprentice's real run, without a map: a normal fight, an elite, and a boss, then a normal fight. */
function runConfig(patch: Partial<RunConfig> = {}): RunConfig {
  const real = runConfigFor('apprentice');
  const slot = (kind: 'normal' | 'elite' | 'boss') => real.encounters.find((s) => s.kind === kind)!;
  const encounters = [slot('normal'), slot('elite'), slot('boss'), slot('normal')].map((s) => ({ ...s, groups: [s.groups[0]!.map(weak)] }));
  return { ...real, map: null, encounters, brushes: { pool: BRUSH_ORDER, numbers: NUMBERS }, ...patch };
}

function act(run: RunState, action: RunAction, config: RunConfig, rng: Rng = noopRng): RunState {
  const result = applyRunAction(run, action, config, rng);
  if (!result.ok) throw new Error(`${action.type}: ${result.error}`);
  return result.state;
}

/** Wins the current fight on the spot and collects it. */
function win(run: RunState, config: RunConfig, rng: Rng = noopRng): RunState {
  const battle = run.battle!;
  const won: RunState = { ...run, battle: { ...battle, phase: 'victory', pool: [], enemies: battle.enemies.map((e) => ({ ...e, hp: 0 })) } };
  return act(won, { type: 'continue' }, config, rng);
}

describe('Brush rewards', () => {
  it('a normal fight offers no Brush; an Elite or Boss Reward has a fourth offer, a Brush', () => {
    const config = runConfig();
    const normal = win(createRun(config, noopRng).state, config);
    expect(normal.rewardOffers.some((o) => o.type === 'brush')).toBe(false);
    const elite = win(act(act(normal, { type: 'chooseReward', index: 0 }, config), { type: 'leaveShop' }, config), config);
    expect(elite.rewardOffers).toHaveLength(4);
    expect(elite.rewardOffers[3]).toEqual({ type: 'brush', brush: BRUSH_ORDER[0] });
  });

  it('taking it gives the Brush, and the run is never offered one it has, nor any once it has them all', () => {
    const config = runConfig();
    const toElite = (brushes: BrushId[]) => {
      const run = createRun(config, noopRng).state;
      const normal = win({ ...run, brushes }, config);
      return win(act(act(normal, { type: 'chooseReward', index: 0 }, config), { type: 'leaveShop' }, config), config);
    };
    const elite = toElite(['palette_knife']);
    expect(elite.rewardOffers[3]).toEqual({ type: 'brush', brush: 'gesso_brush' });
    const taken = act(elite, { type: 'chooseReward', index: 3 }, config);
    expect(taken.brushes).toEqual(['palette_knife', 'gesso_brush']);
    expect(toElite([...BRUSH_ORDER]).rewardOffers).toHaveLength(3);
  });

  it('Hake Brush raises max HP and HP when you get it, once', () => {
    const config = runConfig();
    const run = { ...createRun(config, noopRng).state, hp: 30, maxHp: 40 };
    const after = gainBrush(run, config, 'hake_brush');
    expect([after.maxHp, after.hp, after.brushes]).toEqual([48, 38, ['hake_brush']]);
    expect(gainBrush(after, config, 'hake_brush')).toBe(after);
  });

  it('the tutorial has no Brushes', () => {
    expect(tutorialRunConfig().brushes).toBeNull();
  });
});

describe('the Shop Brush', () => {
  /** The first shop, with `gold` and these Brushes. */
  function shop(config: RunConfig, gold: number, brushes: BrushId[] = []): RunState {
    const run = { ...createRun(config, noopRng).state, brushes };
    const reward = win(run, config);
    return { ...act(reward, { type: 'chooseReward', index: 1 }, config), gold };
  }

  it('one Brush the run lacks is for sale each visit, once', () => {
    const config = runConfig();
    const at = shop(config, 100, ['palette_knife']);
    expect(at.shopBrush).toEqual({ brush: 'gesso_brush', sold: false });
    const bought = act(at, { type: 'buyBrush' }, config);
    expect([bought.gold, bought.brushes, bought.shopBrush]).toEqual([100 - config.economy.shop.brushPrice, ['palette_knife', 'gesso_brush'], { brush: 'gesso_brush', sold: true }]);
    expect(applyRunAction(bought, { type: 'buyBrush' }, config, noopRng)).toMatchObject({ ok: false, error: 'sold_out' });
    expect(act(bought, { type: 'leaveShop' }, config).shopBrush).toBeNull();
  });

  it("needs the gold, and isn't there once the run has every Brush", () => {
    const config = runConfig();
    expect(applyRunAction(shop(config, 10), { type: 'buyBrush' }, config, noopRng)).toMatchObject({ ok: false, error: 'not_enough_gold' });
    const all = shop(config, 100, [...BRUSH_ORDER]);
    expect(all.shopBrush).toBeNull();
    expect(applyRunAction(all, { type: 'buyBrush' }, config, noopRng)).toMatchObject({ ok: false, error: 'invalid_target' });
  });

  it("Haggler's Brush lowers every Shop price from then on, the Brush included", () => {
    const config = runConfig();
    const at = shop(config, 200, ['hagglers_brush']);
    const { shop: prices } = config.economy;
    const brush = act(at, { type: 'buyBrush' }, config);
    expect(at.gold - brush.gold).toBe(Math.floor(prices.brushPrice * 0.8));
    const hurt = { ...brush, hp: 1 };
    const healed = act(hurt, { type: 'buyHeal' }, config);
    expect(hurt.gold - healed.gold).toBe(Math.floor(prices.healPrice * 0.8));
    const die = act(healed, { type: 'buyDie', offerIndex: 0 }, config);
    expect(healed.gold - die.gold).toBe(Math.floor(healed.shopStock[0]!.price * 0.8));
  });

  it('Golden Bristle adds its gold to every won fight', () => {
    const config = runConfig();
    const run = { ...createRun(config, noopRng).state, brushes: ['golden_bristle'] as BrushId[] };
    const won = { ...run, battle: { ...run.battle!, phase: 'victory' as const, pool: [] } };
    const gold = victoryGold(won, config);
    expect(gold.brushGold).toBe(3);
    expect(gold.total).toBe(gold.base + gold.bonus + gold.interest + 3);
  });
});

describe('the bot and Brushes', () => {
  it('collects Brushes on real map runs, which replay exactly from their actions', () => {
    const config = runConfigFor('apprentice');
    let collected = 0;
    for (const seed of [3, 5]) {
      const rng = createSeededRng(seed);
      let run = createRun(config, rng, seed).state;
      const actions: RunAction[] = [];
      for (let n = 0; n < 20000 && run.phase !== 'victory' && run.phase !== 'defeat'; n++) {
        const action = botAction(run, config);
        run = act(run, action, config, rng);
        actions.push(action);
      }
      collected += run.brushes.length;
      expect(new Set(run.brushes).size).toBe(run.brushes.length);
      const replayRng = createSeededRng(seed);
      let replay = createRun(config, replayRng, seed).state;
      for (const action of actions) replay = act(replay, action, config, replayRng);
      expect(replay).toEqual(run);
    }
    expect(collected).toBeGreaterThan(0);
  }, 60_000);
});
