import { describe, expect, it } from 'vitest';
import { MASTERY_DROP_LIMIT, MASTERY_STATS, MASTERY_THRESHOLDS, runMasteryConfig } from '../data/mastery';
import { runConfigFor } from '../data/run';
import { tutorialRunConfig } from '../data/tutorial';
import { applyAction, attackHitDamage, createBattle, enemyTickStatus } from './battle';
import { addMasteryGain, countedDrops, drawMasteryColors, masteryAmounts, masteryDropLimit, masteryGain, masteryLevel, masteryStatusConfig } from './mastery';
import { createSeededRng } from './rng';
import { applyRunAction, battleConfigFor, createRun, runPoolSize, victoryGold } from './run';
import { emptyRunStats } from './stats';
import { botAction } from './testBot';
import { countingRng, noopRng, patchEnemy, testConfig, testPet, withState } from './testUtils';
import type {
  BattleConfig,
  BattleEvent,
  BattleState,
  BrushNumbers,
  CleanColor,
  Color,
  EnemyDefinition,
  MasteryAmounts,
  MasteryDrops,
  MasteryRules,
  MasteryStat,
  Rng,
  RunAction,
  RunConfig,
  RunState,
} from './types';

// Paint Mastery (Milestone 27, RULES.md §4 Paint Mastery). Test amounts, not MASTERY_STATS, so tuning never breaks these;
// the tiers are the real ones, and src/data/mastery.test.ts holds the real numbers.

const AMOUNTS: Partial<Record<CleanColor, number>> = { gold: 2, pink: 3, cyan: 7, crimson: 3, frost: 0.05 };
const COLORS = Object.keys(MASTERY_STATS) as CleanColor[];
/** Every color can be mastered, so each test picks its own; `drawMasteryColors` has its own tests. */
const RULES: MasteryRules = {
  colors: COLORS,
  draw: { base: 21, secondary: 21, tertiary: 21 },
  stats: Object.fromEntries(
    Object.entries(MASTERY_STATS).map(([color, stat]) => [color, { ...stat, amountPerLevel: AMOUNTS[color as CleanColor] ?? 1 }]),
  ) as Record<CleanColor, MasteryStat>,
  thresholds: { base: 5, secondary: 4, tertiary: 3 },
  limit: { max: 10, fullThroughTurn: 3, lessPerTurn: 1, min: 2 },
};
const many = (color: Color, n: number): Color[] => Array<Color>(n).fill(color);

const calm: EnemyDefinition = { id: 'calm', maxHp: 40, intents: [{ type: 'block', amount: 0 }] };
const frail: EnemyDefinition = { id: 'frail', maxHp: 3, intents: [{ type: 'block', amount: 0 }] };

function start(config: BattleConfig, patch: Partial<BattleState> = {}): BattleState {
  return withState(createBattle(config, noopRng).state, patch);
}

function cast(state: BattleState, attackId: string, config: BattleConfig, target = 0): { state: BattleState; events: BattleEvent[] } {
  const result = applyAction(state, { type: 'trigger', attackId, target }, config, noopRng);
  if (!result.ok) throw new Error(result.error);
  return result;
}

function endTurn(state: BattleState, config: BattleConfig): { state: BattleState; events: BattleEvent[] } {
  const result = applyAction(state, { type: 'endTurn' }, config, noopRng);
  if (!result.ok) throw new Error(result.error);
  return result;
}

/** A test fight with these Mastery amounts. */
function cfg(mastery: MasteryAmounts, extra: Partial<BattleConfig> = {}): BattleConfig {
  const base = testConfig({ enemies: [calm], ...extra });
  return {
    ...base,
    attacks: [
      ...base.attacks,
      { id: 'splash', cost: { blue: 1 }, effects: [{ type: 'damage', amount: 3, area: true }] },
      { id: 'twice', cost: { blue: 1 }, effects: [{ type: 'damage', amount: 3 }, { type: 'damage', amount: 3 }] },
      { id: 'echo', cost: { green: 1 }, effects: [{ type: 'echo' }] },
    ],
    mastery,
  };
}

const burnTicks = (events: readonly BattleEvent[]) =>
  events.flatMap((e) => (e.type === 'damaged' && e.target === 'enemy' && e.source === 'burn' ? [e.amount] : []));
const heals = (events: readonly BattleEvent[]) => events.flatMap((e) => (e.type === 'healed' && e.target === 'player' ? [e.amount] : []));

// ---------- Counting ----------

describe('the drop limit', () => {
  it('is 10 through turn 3, then 1 fewer each turn, never below 2 (the table in RULES.md §4)', () => {
    const turns = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 40];
    expect(turns.map((t) => masteryDropLimit(t, MASTERY_DROP_LIMIT))).toEqual([10, 10, 10, 9, 8, 7, 6, 5, 4, 3, 2, 2, 2]);
  });
});

describe('drawMasteryColors', () => {
  const full = runConfigFor('apprentice');
  const tiers = (colors: readonly CleanColor[]) => (['base', 'secondary', 'tertiary'] as const).map((t) => colors.filter((c) => MASTERY_STATS[c].tier === t).length);
  const seeds = Array.from({ length: 300 }, (_, i) => i);

  it('draws 2 base, 2 Secondary, and 1 Tertiary color, in the config’s order, and every color comes up', () => {
    const seen = new Set<CleanColor>();
    for (const seed of seeds) {
      const colors = drawMasteryColors(full, seed);
      expect(tiers(colors)).toEqual([2, 2, 1]);
      expect(colors).toEqual(COLORS.filter((c) => colors.includes(c)));
      colors.forEach((c) => seen.add(c));
    }
    expect(seen.size).toBe(COLORS.length);
  });

  it('draws only colors the run can make, a new player’s third Secondary in place of the Tertiary', () => {
    const fresh = runConfigFor('apprentice', 1, ['red', 'blue', 'green'], [], null, []);
    for (const seed of seeds) {
      const colors = drawMasteryColors(fresh, seed);
      expect(tiers(colors)).toEqual([2, 3, 0]);
      expect(colors.slice(2)).toEqual(['purple', 'cyan', 'orange']);
    }
  });

  it('gives a share no tier can fill to Secondary, and never more colors than there are', () => {
    const draw = { base: 5, secondary: 1, tertiary: 0 };
    const few = runConfigFor('apprentice', 1, ['red', 'blue', 'green'], [], null, []);
    expect(tiers(drawMasteryColors({ ...few, mastery: { ...few.mastery!, draw } }, 1))).toEqual([3, 3, 0]);
    expect(drawMasteryColors({ ...few, mastery: { ...few.mastery!, draw: { ...draw, base: 50 } } }, 1)).toHaveLength(6);
  });

  it('comes from the seed alone: the same for every run on it, and it leaves the run’s own draws as they were', () => {
    const run = createRun(full, createSeededRng(12), 12).state;
    expect(run.masteryColors).toEqual(drawMasteryColors(full, 12));
    const [rng, bare] = [createSeededRng(12), createSeededRng(12)];
    const without = createRun({ ...full, mastery: null }, bare, 12).state;
    expect({ ...createRun(full, rng, 12).state, masteryColors: [] }).toEqual(without);
    expect(rng()).toBe(bare());
    expect(tutorialRunConfig().mastery).toBeNull();
    expect(without.masteryColors).toEqual([]);
  });

  it('only those colors count when a fight is won', () => {
    const rules = { ...RULES, colors: ['red', 'pink'] as const };
    expect(countedDrops(['blue', 'red', 'yellow', 'pink', 'red'], 1, rules)).toEqual([1, 3, 4]);
    // The others take none of the limit.
    expect(countedDrops(['yellow', 'yellow', 'red', 'red', 'red'], 11, rules)).toEqual([2, 3]);
  });
});

describe('levels', () => {
  it.each(COLORS)('%s gains a level each time its tier threshold is reached', (color) => {
    const needs = MASTERY_THRESHOLDS[MASTERY_STATS[color].tier];
    const at = (drops: number) => masteryLevel(color, drops, runMasteryConfig());
    expect([at(0), at(needs - 1), at(needs), at(2 * needs - 1), at(2 * needs), at(30 * needs)]).toEqual([0, 0, 1, 1, 2, 30]);
  });

  it('add up without floating-point dust, and stop at the cap', () => {
    const amounts = (frost: number) => masteryAmounts({ paintMastery: { frost } }, { mastery: runMasteryConfig() });
    expect(amounts(3)).toEqual({});
    expect(amounts(12)).toEqual({ winter: 0.15 });
    expect(amounts(32)).toEqual({ winter: 0.4 });
    expect(amounts(400)).toEqual({ winter: 0.4 });
    expect(masteryAmounts({ paintMastery: { frost: 12 } }, { mastery: null })).toBeNull();
  });
});

describe('the counting order', () => {
  it('counts every clean drop under the limit, never a Dirty one', () => {
    expect(countedDrops(['red', 'dirty', 'yellow', 'purple', 'dirty'], 1, RULES)).toEqual([0, 2, 3]);
    expect(countedDrops([], 1, RULES)).toEqual([]);
    expect(countedDrops(['dirty'], 1, RULES)).toEqual([]);
  });

  it('over the limit, counts Tertiary, then Secondary, then base', () => {
    const pool: Color[] = ['red', 'purple', 'yellow', 'blue', 'cyan', 'teal'];
    expect(countedDrops(pool, 11, RULES)).toEqual([2, 5]);
    expect(countedDrops(pool, 10, RULES)).toEqual([1, 2, 5]);
    expect(countedDrops(pool, 8, RULES)).toEqual([0, 1, 2, 4, 5]);
  });

  it('within a tier, counts the oldest first, and a Dirty drop takes no room', () => {
    expect(countedDrops(['dirty', 'green', 'red', 'blue'], 11, RULES)).toEqual([1, 2]);
    expect(countedDrops([...many('red', 6), ...many('blue', 6)], 1, RULES)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });
});

// ---------- In a run ----------

/** The Apprentice's real run without a map: `fights` one-HP normal fights, with the test Mastery rules. */
function runConfig(patch: Partial<RunConfig> = {}, fights = 3): RunConfig {
  const real = runConfigFor('apprentice');
  const slot = real.encounters.find((s) => s.kind === 'normal')!;
  const fight = { ...slot, groups: [slot.groups[0]!.map((e) => ({ ...e, maxHp: 1 }))] };
  return { ...real, map: null, encounters: Array(fights).fill(fight), mastery: RULES, ...patch };
}

function act(run: RunState, action: RunAction, config: RunConfig, rng: Rng = noopRng): RunState {
  const result = applyRunAction(run, action, config, rng);
  if (!result.ok) throw new Error(`${action.type}: ${result.error}`);
  return result.state;
}

/** The run with its fight won on `turn` with `pool` left, not yet confirmed. */
function won(run: RunState, pool: Color[], turn = 1): RunState {
  const battle = run.battle!;
  return { ...run, battle: { ...battle, phase: 'victory', turn, pool, enemies: battle.enemies.map((e) => ({ ...e, hp: 0 })) } };
}

const fresh = (config: RunConfig, paintMastery: MasteryDrops = {}): RunState => ({ ...createRun(config, noopRng).state, paintMastery });

describe('masteryGain', () => {
  const config = runConfig();

  it('gives the drops that count and the level-ups', () => {
    const run = won(fresh(config, { red: 4, yellow: 1 }), ['red', 'dirty', 'yellow', 'yellow', 'purple']);
    expect(masteryGain(run, config)).toEqual({
      limit: 10,
      counted: [0, 2, 3, 4],
      drops: { red: 1, yellow: 2, purple: 1 },
      levelUps: [
        { color: 'red', stat: 'power', from: 0, to: 1 },
        { color: 'yellow', stat: 'amp_power', from: 0, to: 1 },
      ],
    });
  });

  it('counts several levels at once, and only the limit of the turn the fight was won on', () => {
    const early = masteryGain(won(fresh(config), many('yellow', 12), 3), config)!;
    expect([early.limit, early.drops, early.levelUps]).toEqual([10, { yellow: 10 }, [{ color: 'yellow', stat: 'amp_power', from: 0, to: 3 }]]);
    const late = masteryGain(won(fresh(config), many('yellow', 12), 8), config)!;
    expect([late.limit, late.drops]).toEqual([5, { yellow: 5 }]);
  });

  it('is null until the fight is won, and without Mastery', () => {
    const run = fresh(config);
    expect(masteryGain(run, config)).toBeNull();
    expect(masteryGain({ ...run, battle: { ...run.battle!, phase: 'defeat' } }, config)).toBeNull();
    expect(masteryGain({ ...run, battle: null }, config)).toBeNull();
    expect(masteryGain(won(run, ['red']), runConfig({ mastery: null }))).toBeNull();
    expect(addMasteryGain(run, null, config)).toBe(run);
  });
});

describe('a won fight counts once', () => {
  it('through continue, and drops short of a level are kept for the next fight', () => {
    const config = runConfig();
    const first = act(won(fresh(config), many('red', 3)), { type: 'continue' }, config);
    expect(first.paintMastery).toEqual({ red: 3 });
    expect(applyRunAction(first, { type: 'continue' }, config, noopRng).ok).toBe(false);
    const next = act(act(first, { type: 'chooseReward', index: 0 }, config), { type: 'leaveShop' }, config);
    expect(next.paintMastery).toEqual({ red: 3 });
    const second = act(won(next, many('red', 3)), { type: 'continue' }, config);
    expect(second.paintMastery).toEqual({ red: 6 });
    expect(masteryAmounts(second, config)).toEqual({ power: 1 });
  });

  it('through the final fight, finished or gone on from', () => {
    const config = runConfig({}, 1);
    const run = won(fresh(config), many('pink', 4));
    const finished = act(run, { type: 'continue' }, config);
    expect([finished.phase, finished.paintMastery]).toEqual(['victory', { pink: 4 }]);
    const on = act(run, { type: 'enterEndless' }, config);
    expect([on.phase, on.paintMastery, on.maxHp]).toEqual(['reward', { pink: 4 }, run.maxHp + 3]);
    // Ending the run later adds nothing more: that fight is already counted.
    const ended = act(on, { type: 'endRun' }, config);
    expect([ended.phase, ended.paintMastery, ended.maxHp]).toEqual(['victory', { pink: 4 }, run.maxHp + 3]);
  });

  it('through endRun on a won Endless fight, but not on one still going or lost', () => {
    const config = runConfig({}, 1);
    const run: RunState = { ...fresh(config), endless: { won: 0 } };
    const ended = act(won(run, many('pink', 4)), { type: 'endRun' }, config);
    expect([ended.paintMastery, ended.maxHp, ended.hp]).toEqual([{ pink: 4 }, run.maxHp + 3, run.hp + 3]);
    const going = { ...run, battle: { ...run.battle!, pool: many('pink', 4) } };
    expect(act(going, { type: 'endRun' }, config).paintMastery).toEqual({});
    const lost = { ...going, battle: { ...going.battle, phase: 'defeat' as const } };
    expect(act(lost, { type: 'endRun' }, config).paintMastery).toEqual({});
    expect(act(lost, { type: 'continue' }, config).paintMastery).toEqual({});
  });

  it('still counts with Gilt, though the drops pay no gold', () => {
    const config = runConfig({ pet: testPet('gilt', { goldPerKill: 1, goldPerBounty: 1 }) });
    const run = won(fresh(config), many('red', 2));
    expect(victoryGold(run, config).bonus).toBe(0);
    expect(act(run, { type: 'continue' }, config).paintMastery).toEqual({ red: 2 });
  });
});

// ---------- The 12 number stats ----------

describe('Power', () => {
  const config = cfg({ power: 2 }, { enemies: [calm, calm] });

  it('adds to each damage effect, and on each enemy an area spell hits', () => {
    expect(cast(start(config, { pool: ['red'] }), 'hit', config).state.enemies[0]!.hp).toBe(40 - 7);
    expect(cast(start(config, { pool: ['blue'] }), 'twice', config).state.enemies[0]!.hp).toBe(40 - 10);
    expect(cast(start(config, { pool: ['blue'] }), 'splash', config).state.enemies.map((e) => e.hp)).toEqual([35, 35]);
  });

  it("comes after Amped and a charged Hum, so it's never doubled, with Palette Knife, and on Echo Cast's copy", () => {
    const amped = cast(start(config, { pool: ['red'], amped: true }), 'hit', config).state;
    expect(amped.enemies[0]!.hp).toBe(40 - (5 * 2 + 2));
    const hummed = { ...config, pet: testPet('hum', { meterSize: 3, spellMultiplier: 2, stingHp: 1 }) };
    expect(cast(start(hummed, { pool: ['red'], petMeter: 3 }), 'hit', hummed).state.enemies[0]!.hp).toBe(40 - (5 * 2 + 2));
    const knife = { ...config, brushes: { owned: ['palette_knife' as const], numbers: { palette_knife: { damage: 3 } } as BrushNumbers } };
    expect(cast(start(knife, { pool: ['red'] }), 'hit', knife).state.enemies[0]!.hp).toBe(40 - 10);
    const first = cast(start(config, { pool: ['red', 'green'] }), 'hit', config).state;
    expect(cast(first, 'echo', config).state.enemies[0]!.hp).toBe(40 - 14);
  });
});

describe('Venom', () => {
  it('adds stacks to each Poison effect, after Amped', () => {
    const config = cfg({ venom: 2 });
    expect(cast(start(config, { pool: ['green'] }), 'venom', config).state.enemies[0]!.statuses.poison).toBe(5);
    expect(cast(start(config, { pool: ['green'], amped: true }), 'venom', config).state.enemies[0]!.statuses.poison).toBe(8);
    expect(cast(start(config, { pool: ['red'] }), 'hit', config).state.enemies[0]!.hp).toBe(35);
  });
});

describe('Inferno and Backdraft', () => {
  const burning = (config: BattleConfig, ignite: number, burn = 2) =>
    patchEnemy(start(config), { ignite, statuses: { poison: 0, burn } });

  it('Inferno adds to every enemy Burn tick, per stack', () => {
    const config = cfg({ inferno: 1 });
    expect(burnTicks(endTurn(burning(config, 1), config).events)).toEqual([10, 10]);
  });

  it('Backdraft adds only to the extra ticks Ignite gives, per stack', () => {
    const config = cfg({ backdraft: 1 });
    expect(burnTicks(endTurn(burning(config, 0), config).events)).toEqual([8]);
    expect(burnTicks(endTurn(burning(config, 2), config).events)).toEqual([8, 10, 10]);
  });

  it('add together, with Charcoal Brush, Cinder, and Curse', () => {
    const config: BattleConfig = {
      ...cfg({ inferno: 1, backdraft: 2 }),
      brushes: { owned: ['charcoal_brush'], numbers: { charcoal_brush: { burnDamage: 2 } } as BrushNumbers },
      pet: testPet('cinder', { bountyPerBurn: 1, burnTickReduction: 1 }),
    };
    const state = patchEnemy(burning(config, 1), { cursed: true });
    // Per stack 4 - 1 + 2 + 1 = 6, then 8; Curse adds 3 to each tick.
    expect(burnTicks(endTurn(state, config).events)).toEqual([15, 19]);
    // What the Burn tooltip reads.
    expect(enemyTickStatus(config).burnDamage).toBe(6);
  });

  it('leave Burn on you as it is', () => {
    const config = cfg({ inferno: 3, backdraft: 3 });
    const state = start(config);
    const burned = { ...state, player: { ...state.player, statuses: { poison: 0, burn: 1 } } };
    expect(endTurn(burned, config).state.player.hp).toBe(state.player.hp - 4);
  });
});

describe('Ward', () => {
  const config = cfg({ ward: 7 });

  it('is Block on turn 1, gained right after the roll, and gone on turn 2', () => {
    const { state, events } = createBattle(config, noopRng);
    expect(state.player.block).toBe(7);
    expect(events.map((e) => e.type)).toEqual(['rolled', 'blockGained']);
    const next = endTurn(state, config);
    expect(next.state.player.block).toBe(0);
    expect(next.events.some((e) => e.type === 'blockGained' && e.target === 'player')).toBe(false);
  });

  it('soaks a hit and counts as Block gained in the run', () => {
    const hitter = cfg({ ward: 7 }, { enemies: [{ id: 'hitter', maxHp: 30, intents: [{ type: 'attack', amount: 9 }] }] });
    expect(endTurn(start(hitter), hitter).state.player.hp).toBe(20 - 2);
    const runCfg = runConfig();
    const at = act(won(fresh(runCfg, { cyan: 4 }), []), { type: 'continue' }, runCfg);
    const next = act(act(at, { type: 'chooseReward', index: 0 }, runCfg), { type: 'leaveShop' }, runCfg);
    expect(next.battle!.player.block).toBe(7);
    expect(next.stats.blockGained).toBe(emptyRunStats().blockGained + 7);
  });
});

describe('Vampirism', () => {
  const config = cfg({ vampirism: 3 }, { enemies: [frail, frail, calm] });
  const hurt = (c: BattleConfig, hp: number, patch: Partial<BattleState> = {}) => {
    const state = start(c, patch);
    return { ...state, player: { ...state.player, hp } };
  };

  it('heals for each enemy a spell defeats, never above max HP', () => {
    const { state, events } = cast(hurt(config, 10, { pool: ['blue'] }), 'splash', config);
    expect([state.player.hp, heals(events)]).toEqual([16, [3, 3]]);
    expect(cast(hurt(config, 19, { pool: ['blue'] }), 'splash', config).state.player.hp).toBe(20);
    expect(heals(cast(hurt(config, 10, { pool: ['red'] }), 'hit', config, 2).events)).toEqual([]);
  });

  it('heals for a kill by a tick, one that wins the fight included, and adds to Siphon Brush', () => {
    const siphon: BattleConfig = {
      ...cfg({ vampirism: 3 }, { enemies: [frail] }),
      brushes: { owned: ['siphon_brush'], numbers: { siphon_brush: { healPerKill: 2 } } as BrushNumbers },
    };
    const { state, events } = endTurn(patchEnemy(hurt(siphon, 10), { statuses: { poison: 5, burn: 0 } }), siphon);
    expect([state.phase, state.player.hp, heals(events)]).toEqual(['victory', 15, [2, 3]]);
  });

  it("heals for an enemy defeated in the enemies' turn", () => {
    const hitter: EnemyDefinition = { id: 'hitter', maxHp: 3, intents: [{ type: 'attack', amount: 5 }] };
    const spiky = cfg({ vampirism: 3 }, { enemies: [hitter, calm] });
    expect(endTurn(hurt(spiky, 15, { spikes: true }), spiky).state.player.hp).toBe(15 - 5 + 3);
  });

  it('never heals you once you are down', () => {
    const thorny = patchEnemy(hurt(config, 1, { pool: ['blue'] }), { thorns: true, hp: 30 }, 2);
    const { state, events } = cast(thorny, 'splash', config);
    expect([state.phase, state.player.hp, heals(events)]).toEqual(['defeat', 0, []]);
  });
});

describe('Malice, Winter, and Amp Power', () => {
  const config = runConfig();
  const { status } = config.battle;
  const statusWith = (paintMastery: MasteryDrops) => battleConfigFor(fresh(config, paintMastery), config).status;

  it("change the fight's own status rules, so spells, ticks, and tooltips agree", () => {
    expect(statusWith({})).toEqual(status);
    expect(statusWith({ black: 10 })).toEqual({ ...status, curseBonus: status.curseBonus + 2 });
    expect(statusWith({ yellow: 3 })).toEqual({ ...status, ampMultiplier: status.ampMultiplier + 1 });
    expect(statusWith({ frost: 4 })).toEqual({ ...status, chillMultiplier: 0.45 });
    expect(statusWith({ frost: 32 }).chillMultiplier).toBe(0.1);
    expect(statusWith({ frost: 400 }).chillMultiplier).toBe(0.1);
  });

  it('land in a fight: a Cursed hit and tick, and an Amped cast', () => {
    const base = cfg({});
    const strong = { ...base, status: masteryStatusConfig(base.status, { malice: 2, amp_power: 1 }) };
    const cursed = patchEnemy(start(strong, { pool: ['red'] }), { cursed: true, statuses: { poison: 1, burn: 0 } });
    expect(cast(cursed, 'hit', strong).state.enemies[0]!.hp).toBe(40 - (5 + 5));
    expect(endTurn(cursed, strong).state.enemies[0]!.hp).toBe(40 - (1 + 5));
    expect(cast(start(strong, { pool: ['red'], amped: true }), 'hit', strong).state.enemies[0]!.hp).toBe(40 - 15);
  });

  it('Winter rounds a Chilled hit down from the exact share', () => {
    const base = cfg({});
    const chilled = { ...start(base).enemies[0]!, chilled: true };
    const hit = (amount: number, winter: number) =>
      attackHitDamage(amount, chilled, { ...base, status: masteryStatusConfig(base.status, { winter }) });
    expect([hit(20, 0), hit(20, 0.05), hit(9, 0.05), hit(10, 0.4)]).toEqual([10, 9, 4, 1]);
    // 180 × 0.35 is 62.99… in floating point.
    expect(hit(180, 0.15)).toBe(63);
  });
});

describe('Overflow', () => {
  it('adds to the pool after everything else that changes it', () => {
    const config = runConfig({ pet: testPet('tock', { everyTurns: 3, poolSizeChange: -2 }) });
    const size = config.battle.maxPoolSize;
    const wide = config.brushes!.numbers.wide_flat.poolSizeChange;
    expect(runPoolSize(config, { paintMastery: { teal: 6 } })).toBe(size - 2 + 2);
    expect(battleConfigFor({ ...fresh(config, { teal: 3 }), brushes: ['wide_flat'] }, config).maxPoolSize).toBe(size - 2 + wide + 1);
    // Even a pool a pet would shrink to nothing: 1, then Overflow.
    const tiny = { ...config, pet: testPet('tock', { everyTurns: 3, poolSizeChange: -99 }) };
    expect(runPoolSize(tiny, { paintMastery: { teal: 3 } })).toBe(2);
  });
});

describe('Fortune', () => {
  it('is part of a won fight gold, after interest, from the fight after its level', () => {
    const config = runConfig();
    const run = won({ ...fresh(config, { gold: 5 }), gold: 20 }, []);
    const plain = victoryGold({ ...run, paintMastery: {} }, config);
    const gold = victoryGold(run, config);
    expect([gold.masteryGold, gold.interest, gold.total]).toEqual([2, plain.interest, plain.total + 2]);
    expect(act(run, { type: 'continue' }, config).gold).toBe(20 + gold.total);
    // A level this fight makes pays from the next one.
    const levelling = won(fresh(config, { gold: 4 }), ['gold']);
    expect(victoryGold(levelling, config).masteryGold).toBe(0);
    const paid = act(levelling, { type: 'continue' }, config);
    const next = act(act(paid, { type: 'chooseReward', index: 0 }, config), { type: 'leaveShop' }, config);
    expect(victoryGold(won(next, []), config).masteryGold).toBe(2);
  });
});

describe('Health', () => {
  it('raises max HP and HP at once, for each level gained and only then', () => {
    const config = runConfig();
    const base = fresh(config, { pink: 3 });
    const run = won(base, many('pink', 5));
    const hurt: RunState = { ...run, battle: { ...run.battle!, player: { ...run.battle!.player, hp: 10 } } };
    const after = act(hurt, { type: 'continue' }, config);
    expect([after.maxHp, after.hp, after.paintMastery]).toEqual([base.maxHp + 6, 16, { pink: 8 }]);
    const same = act(won({ ...base, paintMastery: { pink: 4 } }, many('pink', 1)), { type: 'continue' }, config);
    expect(same.maxHp).toBe(base.maxHp);
  });
});

// ---------- Runs ----------

describe('a run without levels', () => {
  it('plays and draws as one without Mastery', () => {
    const play = (mastery: MasteryAmounts | null) => {
      const config = { ...cfg({}), mastery };
      const rng = countingRng();
      const opening = createBattle(config, rng);
      const next = applyAction(opening.state, { type: 'endTurn' }, config, rng);
      return { opening, next, draws: rng.draws() };
    };
    expect(play({})).toEqual(play(null));
  });

  it('the tutorial has no Mastery: its win counts nothing', () => {
    const config = tutorialRunConfig();
    expect(config.mastery).toBeNull();
    const run = createRun(config, noopRng).state;
    expect(battleConfigFor(run, config).mastery).toBeNull();
    expect(battleConfigFor(run, config).status).toEqual(config.battle.status);
    const after = act(won(run, [...many('red', 5), ...many('pink', 4)]), { type: 'continue' }, config);
    expect([after.paintMastery, after.maxHp]).toEqual([{}, run.maxHp]);
  });
});

describe('the bot and Mastery', () => {
  it('levels stats up on real map runs, Endless included, which replay exactly from their actions', { timeout: 60_000 }, () => {
    const real = runConfigFor('apprentice');
    // Extra HP, so the run gets far enough to level up and go on to Endless.
    const config: RunConfig = { ...real, battle: { ...real.battle, playerMaxHp: 2000 } };
    let endless = 0;
    for (const seed of [3, 5]) {
      const rng = createSeededRng(seed);
      let run = createRun(config, rng, seed).state;
      const actions: RunAction[] = [];
      for (let n = 0; n < 20000 && run.phase !== 'victory' && run.phase !== 'defeat'; n++) {
        const goOn = applyRunAction(run, { type: 'enterEndless' }, config, rng);
        const action: RunAction = goOn.ok ? { type: 'enterEndless' } : (run.endless?.won ?? 0) >= 3 ? { type: 'endRun' } : botAction(run, config);
        run = goOn.ok ? goOn.state : act(run, action, config, rng);
        actions.push(action);
      }
      if (run.endless) endless++;
      expect(Object.keys(masteryAmounts(run, config)!).length).toBeGreaterThan(0);
      const again = createSeededRng(seed);
      let replay = createRun(config, again, seed).state;
      for (const action of actions) replay = act(replay, action, config, again);
      expect(replay).toEqual(run);
    }
    expect(endless).toBeGreaterThan(0);
  });
});
