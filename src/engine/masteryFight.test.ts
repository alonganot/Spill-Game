import { describe, expect, it } from 'vitest';
import { dailyConfig } from '../data/daily';
import { MASTERY_STATS, runMasteryConfig } from '../data/mastery';
import { runConfigFor } from '../data/run';
import { applyAction, createBattle } from './battle';
import { createSeededRng } from './rng';
import { applyRunAction, createRun } from './run';
import { botAction } from './testBot';
import { countingRng, fixedDie, noopRng, patchEnemy, sequenceRng, testConfig, testPet, withState } from './testUtils';
import type {
  BattleConfig,
  BattleEvent,
  BattleState,
  EnemyDefinition,
  EnemyIntent,
  MasteryAmounts,
  Rng,
  RunAction,
  RunConfig,
  RunState,
  StainRecord,
} from './types';

// The 9 Paint Mastery stats that act in a fight (Milestone 27 Stage 4, RULES.md §4 Paint Mastery), with test amounts.

const foe = (id: string, maxHp: number, ...intents: EnemyIntent[]): EnemyDefinition => ({ id, maxHp, intents });
const calm = foe('calm', 40, { type: 'block', amount: 0 });
const hitter = foe('hitter', 40, { type: 'attack', amount: 6 });
const flurry = foe('flurry', 40, { type: 'attack', amount: 4, hits: 3 });

function cfg(mastery: MasteryAmounts | null, enemies: EnemyDefinition[], extra: Partial<BattleConfig> = {}): BattleConfig {
  return { ...testConfig({ enemies, ...extra }), mastery };
}

const start = (config: BattleConfig, patch: Partial<BattleState> = {}) => withState(createBattle(config, noopRng).state, patch);

type Played = { state: BattleState; events: BattleEvent[] };

function play(state: BattleState, action: Parameters<typeof applyAction>[1], config: BattleConfig, rng: Rng = noopRng): Played {
  const result = applyAction(state, action, config, rng);
  if (!result.ok) throw new Error(result.error);
  return result;
}
const endTurn = (state: BattleState, config: BattleConfig, rng?: Rng) => play(state, { type: 'endTurn' }, config, rng);

const of = <T extends BattleEvent['type']>(events: readonly BattleEvent[], type: T) =>
  events.filter((e): e is Extract<BattleEvent, { type: T }> => e.type === type);
const hitsOn = (events: readonly BattleEvent[], target: 'player' | 'enemy') => of(events, 'damaged').filter((e) => e.target === target);

const scrape = testPet('scrape', { dropsEaten: 1, usesPerFight: 1 });
/** Scrape armed on the first enemy. */
const guarded = (config: BattleConfig): BattleState => start(config, { guarding: 0, petUses: 0 });

describe('Armor', () => {
  it('is there before the opening roll, and soaks a hit after Block and before HP', () => {
    const config = cfg({ armor: 5 }, [hitter]);
    const state = start(config);
    expect(state.player).toMatchObject({ armor: 5, block: 0, hp: 20 });
    const { state: after, events } = endTurn({ ...state, player: { ...state.player, block: 2 } }, config);
    expect(after.player).toMatchObject({ armor: 1, hp: 20 });
    expect(hitsOn(events, 'player')).toEqual([{ type: 'damaged', target: 'player', amount: 0, blocked: 2, armored: 4, source: 'attack' }]);
  });

  it("lasts from turn to turn, runs out into HP, and an unarmored hit's event names none", () => {
    const config = cfg({ armor: 8 }, [hitter]);
    const first = endTurn(start(config), config);
    expect(first.state.player).toMatchObject({ armor: 2, hp: 20 });
    const second = endTurn(first.state, config);
    expect(second.state.player).toMatchObject({ armor: 0, hp: 16 });
    const third = endTurn(second.state, config);
    expect(hitsOn(third.events, 'player')).toEqual([{ type: 'damaged', target: 'player', amount: 6, blocked: 0, source: 'attack' }]);
  });

  it("isn't Block: no Block is gained, and enemies have none", () => {
    const { state, events } = createBattle(cfg({ armor: 5 }, [hitter]), noopRng);
    expect(of(events, 'blockGained')).toEqual([]);
    expect(state.enemies[0]!.armor).toBe(0);
  });

  it("Poison, Burn, and Hum's sting ignore it", () => {
    const config = cfg({ armor: 5 }, [calm], { pet: testPet('hum', { meterSize: 3, spellMultiplier: 2, stingHp: 2 }) });
    const state = start(config, { pool: ['red'], petMeter: 3 });
    const sick = { ...state, player: { ...state.player, statuses: { poison: 3, burn: 1 } } };
    expect(endTurn(sick, config).state.player).toMatchObject({ armor: 5, hp: 20 - 3 - 4 });
    expect(play(state, { type: 'trigger', attackId: 'hit' }, config).state.player).toMatchObject({ armor: 5, hp: 18 });
  });

  it("soaks an enemy's Thorns", () => {
    const config = cfg({ armor: 5 }, [calm]);
    const thorny = patchEnemy(start(config, { pool: ['red'] }), { thorns: true });
    const { state, events } = play(thorny, { type: 'trigger', attackId: 'hit' }, config);
    expect(state.player).toMatchObject({ armor: 3, hp: 20 });
    expect(hitsOn(events, 'player')[0]).toMatchObject({ amount: 0, armored: 2 });
  });

  it('a hit it soaks is still dealt back by Spikes; one Scrape absorbs leaves it whole', () => {
    const config = cfg({ armor: 9 }, [hitter], { pet: scrape });
    expect(endTurn(start(config, { spikes: true }), config).state).toMatchObject({ player: { armor: 3 }, enemies: [{ hp: 34 }] });
    expect(endTurn(guarded(config), config).state.player).toMatchObject({ armor: 9, hp: 20 });
  });

  it('is untouched by an Attack that Confuse or a Scapegoat turns away', () => {
    const config = cfg({ armor: 9 }, [hitter, calm]);
    expect(endTurn(patchEnemy(start(config), { confused: true }), config).state.player.armor).toBe(9);
    expect(endTurn(patchEnemy(start(config), { scapegoat: true }, 1), config).state.player.armor).toBe(9);
  });
});

describe('Armor and achievements', () => {
  it('counts as no HP lost and no Block gained', () => {
    const real = { ...runConfigFor('apprentice'), map: null };
    const run = createRun(real, noopRng).state;
    const armored: RunState = { ...run, battle: { ...run.battle!, player: { ...run.battle!.player, armor: 999 } } };
    const result = applyRunAction(armored, { type: 'battle', action: { type: 'endTurn' } }, real, noopRng);
    expect(result.state.battle!.player.armor).toBeLessThan(999);
    expect([result.state.stats.battle.hpLost, result.state.stats.blockGained]).toEqual([0, 0]);
  });
});

describe('Purity', () => {
  const venomous = foe('venomous', 40, { type: 'poison', stacks: 3 }, { type: 'burn' });

  it('ignores the first stacks of the fight one by one, and the rest land', () => {
    const config = cfg({ purity: 2 }, [venomous]);
    const { state, events } = endTurn(start(config), config);
    expect([state.purity, state.player.statuses.poison]).toEqual([0, 1]);
    expect(of(events, 'statusIgnored')).toEqual([{ type: 'statusIgnored', target: 'player', status: 'poison', stacks: 2 }]);
    expect(of(events, 'statusApplied')).toEqual([{ type: 'statusApplied', target: 'player', status: 'poison', stacks: 1 }]);
  });

  it('counts Poison and Burn together, and says nothing landed when all of it was ignored', () => {
    const config = cfg({ purity: 4 }, [venomous]);
    const first = endTurn(start(config), config);
    expect([first.state.purity, first.state.player.statuses.poison]).toEqual([1, 0]);
    expect(of(first.events, 'statusApplied')).toEqual([]);
    const second = endTurn(first.state, config);
    expect([second.state.purity, second.state.player.statuses.burn]).toEqual([0, 0]);
    expect(of(second.events, 'statusIgnored')).toEqual([{ type: 'statusIgnored', target: 'player', status: 'burn', stacks: 1 }]);
  });

  it("leaves Smear's and Snare's own starting Poison, which uses none of it", () => {
    const smear = cfg({ purity: 2 }, [calm], { pet: testPet('smear', { poisonPerTurn: 1, startingSelfPoison: 2 }) });
    const snare = cfg({ purity: 2 }, [calm], { pet: testPet('snare', { damagePerSkip: 1, startingSelfPoison: 2 }) });
    for (const config of [smear, snare]) expect(start(config)).toMatchObject({ purity: 2, player: { statuses: { poison: 2 } } });
  });

  it("isn't used up by a Poison that Scrape absorbs, or that Confuse or a Scapegoat turns away", () => {
    const config = cfg({ purity: 2 }, [venomous, calm], { pet: scrape });
    for (const state of [
      guarded(config),
      patchEnemy(start(config), { confused: true }),
      patchEnemy(start(config), { scapegoat: true }, 1),
    ]) {
      const { state: after, events } = endTurn(state, config);
      expect([after.purity, after.player.statuses.poison, of(events, 'statusIgnored')]).toEqual([2, 0, []]);
    }
  });
});

describe('Arcana and Contagion', () => {
  it('each put every stack on one random enemy, before the opening roll', () => {
    const config = cfg({ arcana: 2, contagion: 6 }, [calm, calm, calm]);
    const { state, events } = createBattle(config, sequenceRng([0.99, 0.4, 0, 0, 0]));
    expect(state.enemies.map((e) => [e.bleed, e.statuses.poison])).toEqual([[0, 0], [0, 6], [2, 0]]);
    expect(events.map((e) => e.type)).toEqual(['statusApplied', 'statusApplied', 'rolled']);
    expect(of(events, 'statusApplied').map((e) => [e.enemy, e.status, e.stacks])).toEqual([[2, 'bleed', 2], [1, 'poison', 6]]);
  });

  it('can land on the same enemy, and then work as usual', () => {
    const config = cfg({ arcana: 1, contagion: 3 }, [calm]);
    const state = start(config, { pool: ['red'] });
    expect(play(state, { type: 'trigger', attackId: 'hit' }, config).state.enemies[0]!.hp).toBe(40 - 6);
    expect(endTurn(state, config).state.enemies[0]).toMatchObject({ hp: 37, bleed: 1, statuses: { poison: 2 } });
  });
});

describe('Evasion', () => {
  it('dodges each Attack hit on its own: a dodged hit touches nothing', () => {
    const config = cfg({ evasion: 0.3, armor: 1 }, [flurry]);
    const state = start(config);
    // The three hits' rolls (dodged, hit, hit), then the next turn's dice.
    const { state: after, events } = endTurn({ ...state, player: { ...state.player, block: 2 } }, config, sequenceRng([0.29, 0.3, 0.9, 0, 0, 0]));
    expect(of(events, 'dodged')).toEqual([{ type: 'dodged', enemy: 0 }]);
    expect(hitsOn(events, 'player').map((e) => [e.amount, e.blocked, e.armored])).toEqual([[1, 2, 1], [4, 0, undefined]]);
    expect(after.player.hp).toBe(15);
  });

  it("a dodged hit isn't dealt back by Spikes or Thorns", () => {
    const config = cfg({ evasion: 0.3, thorns: 2 }, [flurry]);
    const dodgedAll = endTurn(start(config, { spikes: true }), config, () => 0);
    expect([dodgedAll.state.enemies[0]!.hp, of(dodgedAll.events, 'spiked')]).toEqual([40, []]);
    const dodgedOne = endTurn(start(config, { spikes: true }), config, sequenceRng([0, 0.9, 0.9, 0, 0, 0]));
    expect(dodgedOne.state.enemies[0]!.hp).toBe(40 - 2 * (4 + 2));
  });

  it("Scrape absorbs first, and the hit it absorbs isn't rolled", () => {
    const config = cfg({ evasion: 0.3 }, [flurry], { pet: scrape, dice: [] });
    const rng = countingRng();
    const { events } = endTurn(guarded(config), config, rng);
    expect([of(events, 'petGuarded').length, of(events, 'dodged').length, rng.draws()]).toEqual([1, 2, 2]);
  });

  it("isn't rolled for Poison and Burn, or for an Attack that Confuse or a Scapegoat turns away", () => {
    const evasive = { evasion: 1 };
    const sick = cfg(evasive, [foe('sick', 40, { type: 'poison', stacks: 2 }), foe('hot', 40, { type: 'burn' })], { dice: [] });
    const still = countingRng();
    expect(endTurn(start(sick), sick, still).state.player.statuses).toEqual({ poison: 2, burn: 1 });
    const pair = cfg(evasive, [hitter, calm], { dice: [] });
    const confused = endTurn(patchEnemy(start(pair), { confused: true }), pair, still);
    const redirected = endTurn(patchEnemy(start(pair), { scapegoat: true }, 1), pair, still);
    for (const { state, events } of [confused, redirected]) {
      expect([state.enemies[1]!.hp, of(events, 'dodged')]).toEqual([34, []]);
    }
    expect(still.draws()).toBe(0);
  });
});

describe('Control', () => {
  const silenced = (config: BattleConfig, patch = {}) => patchEnemy(start(config), { silenced: true, ...patch });

  it('sometimes takes the Silence Immunity away, rolled as the enemy skips', () => {
    const config = cfg({ control: 0.25 }, [hitter], { dice: [] });
    const lucky = endTurn(silenced(config), config, () => 0.24);
    expect(lucky.state.enemies[0]).toMatchObject({ silenced: false, silenceImmune: false });
    expect(of(lucky.events, 'enemySkipped')).toEqual([{ type: 'enemySkipped', enemy: 0, intent: hitter.intents[0], noImmunity: true }]);
    const plain = endTurn(silenced(config), config, () => 0.25);
    expect(plain.state.enemies[0]!.silenceImmune).toBe(true);
    expect(of(plain.events, 'enemySkipped')[0]).not.toHaveProperty('noImmunity');
  });

  it("isn't rolled for Hush+, Slow, or Scare", () => {
    const config = cfg({ control: 1 }, [hitter], { dice: [] });
    const rng = countingRng();
    expect(endTurn(silenced(config, { silenceNoImmunity: true }), config, rng).state.enemies[0]!.silenceImmune).toBe(false);
    expect(endTurn(patchEnemy(start(config), { slowed: true }), config, rng).state.enemies[0]!.slowImmune).toBe(true);
    expect(endTurn(patchEnemy(start(config), { scared: 1 }), config, rng).state.enemies[0]!.scareImmune).toBe(true);
    expect(rng.draws()).toBe(0);
  });
});

describe('Cleansing', () => {
  const dirty = { id: 'dirty', faces: ['dirty'] as const };
  const stains: StainRecord[] = [{ dieIndex: 0, faceIndex: 0, from: 'red' }, { dieIndex: 1, faceIndex: 0, from: 'blue' }];

  it('may clean one Dirty face before the opening roll, which already uses it', () => {
    const config = cfg({ cleansing: 0.05 }, [calm], { dice: [dirty, dirty], stains });
    const { state, events } = createBattle(config, sequenceRng([0.04, 0.9, 0, 0]));
    expect(events.map((e) => e.type)).toEqual(['cleaned', 'rolled']);
    expect(of(events, 'cleaned')).toEqual([{ type: 'cleaned', die: 1, face: 0, to: 'blue' }]);
    expect(state.pool).toEqual(['dirty', 'blue']);
    const missed = createBattle(config, sequenceRng([0.05, 0, 0]));
    expect([missed.events.map((e) => e.type), missed.state.pool]).toEqual([['rolled'], ['dirty', 'dirty']]);
  });

  it('cleans at most one face, and draws nothing with none to clean', () => {
    const sure = cfg({ cleansing: 5 }, [calm], { dice: [dirty, dirty], stains });
    expect(of(createBattle(sure, noopRng).events, 'cleaned')).toHaveLength(1);
    const rng = countingRng();
    createBattle({ ...sure, dice: [fixedDie('red')], stains: [] }, rng);
    expect(rng.draws()).toBe(1);
  });

  it("cleans the run's own dice, for the rest of the run", () => {
    const real = runConfigFor('apprentice');
    const slot = real.encounters.find((s) => s.kind === 'normal')!;
    const config: RunConfig = {
      ...real,
      map: null,
      encounters: Array(2).fill(slot),
      mastery: { ...runMasteryConfig(), stats: { ...MASTERY_STATS, jade: { ...MASTERY_STATS.jade, amountPerLevel: 1 } } },
    };
    const opening = createRun(config, noopRng).state;
    const dice = opening.dice.map((d, i) => (i === 0 ? { ...d, faces: ['dirty' as const, ...d.faces.slice(1)] } : d));
    const run: RunState = { ...opening, phase: 'shop', battle: null, dice, stains: [{ dieIndex: 0, faceIndex: 0, from: 'red' }], paintMastery: { jade: 4 } };
    const next = applyRunAction(run, { type: 'leaveShop' }, config, noopRng);
    expect(next.ok).toBe(true);
    expect([next.state.phase, next.state.dice[0]!.faces[0], next.state.stains]).toEqual(['battle', 'red', []]);
    const unlevelled = applyRunAction({ ...run, paintMastery: { jade: 3 } }, { type: 'leaveShop' }, config, noopRng);
    expect(unlevelled.state.dice[0]!.faces[0]).toBe('dirty');
  });
});

describe('Luck', () => {
  const config = cfg({ luck: 2 }, [calm], { maxPoolSize: 5 });

  it('throws every clean drop away, keeps the Dirty ones, and rolls every die again', () => {
    const { state, events } = play(start(config, { pool: ['dirty', 'red', 'purple', 'dirty', 'dirty'] }), { type: 'freeReroll' }, config);
    expect([state.pool, state.freeRerolls]).toEqual([['dirty', 'dirty', 'dirty', 'red', 'blue'], 1]);
    expect(events).toEqual([
      { type: 'rerolled', thrown: ['red', 'purple'], colors: ['red', 'blue', 'green'], faces: [0, 0, 0], discarded: ['green'] },
    ]);
  });

  it('works once per level each fight, and never without levels', () => {
    let state = start(config);
    for (let n = 0; n < 2; n++) state = play(state, { type: 'freeReroll' }, config).state;
    expect(applyAction(state, { type: 'freeReroll' }, config, noopRng)).toEqual({ ok: false, state, error: 'no_free_reroll' });
    const next = endTurn(state, config).state;
    expect(next.freeRerolls).toBe(0);
    const none = cfg({}, [calm]);
    expect(applyAction(start(none), { type: 'freeReroll' }, none, noopRng)).toMatchObject({ ok: false, error: 'no_free_reroll' });
  });

  it("isn't a cast: Amped, Hum's charge, and what Echo Cast copies stay", () => {
    const hummed = { ...config, pet: testPet('hum', { meterSize: 3, spellMultiplier: 2, stingHp: 1 }) };
    const before = start(hummed, { amped: true, petMeter: 3, lastCast: 'hit', dragged: 1 });
    const { state } = play(before, { type: 'freeReroll' }, hummed);
    expect(state).toMatchObject({ amped: true, petMeter: 3, lastCast: 'hit', dragged: 1, turn: before.turn, player: before.player });
  });

  it("counts no paint as spent and no cast in the run's stats", () => {
    const real = runConfigFor('apprentice');
    const run = createRun({ ...real, map: null }, noopRng).state;
    const lucky: RunState = { ...run, battle: { ...run.battle!, freeRerolls: 1 } };
    const result = applyRunAction(lucky, { type: 'battle', action: { type: 'freeReroll' } }, { ...real, map: null }, noopRng);
    expect(result.ok).toBe(true);
    expect(result.state.stats).toEqual(run.stats);
  });
});

describe('Thorns (the stat)', () => {
  it("hits the attacker once for each hit, through its Block, and for a hit your Block soaked", () => {
    const config = cfg({ thorns: 2 }, [flurry]);
    const state = start(config);
    const { state: after, events } = endTurn({ ...state, player: { ...state.player, block: 12 } }, config);
    expect([after.player.hp, after.enemies[0]!.hp]).toEqual([20, 34]);
    expect(hitsOn(events, 'enemy')).toHaveLength(3);
  });

  it('adds to Spikes, and stops with the attacker: its Bounty pays once and its other hits never come', () => {
    const config = cfg({ thorns: 2 }, [flurry, calm]);
    const state = patchEnemy(start(config, { spikes: true }), { hp: 8, bounty: 1 });
    const { state: after, events } = endTurn(state, config);
    expect([after.enemies[0]!.hp, after.player.hp]).toEqual([0, 12]);
    // Spikes 4, Thorns 2, then Spikes finish it.
    expect(hitsOn(events, 'enemy').map((e) => e.amount)).toEqual([4, 2, 2]);
    expect(of(events, 'goldGained')).toEqual([{ type: 'goldGained', amount: 3, source: 'bounty', enemy: 0 }]);
  });

  it('wins the fight when it takes the last enemy down, but a hit that defeats you deals nothing back', () => {
    const config = cfg({ thorns: 2 }, [hitter]);
    const last = patchEnemy(start(config), { hp: 2 });
    expect(endTurn(last, config).state.phase).toBe('victory');
    const { state, events } = endTurn({ ...last, player: { ...last.player, hp: 6 } }, config);
    expect([state.phase, state.enemies[0]!.hp, hitsOn(events, 'enemy')]).toEqual(['defeat', 2, []]);
  });

  it("deals nothing back for a hit Scrape absorbs, or that Confuse or a Scapegoat turns away", () => {
    const config = cfg({ thorns: 2 }, [hitter, calm], { pet: scrape });
    for (const state of [guarded(config), patchEnemy(start(config), { confused: true }), patchEnemy(start(config), { scapegoat: true }, 1)]) {
      expect(endTurn(state, config).state.enemies[0]!.hp).toBe(40);
    }
  });
});

// ---------- Runs ----------

function act(run: RunState, action: RunAction, config: RunConfig, rng: Rng): RunState {
  const result = applyRunAction(run, action, config, rng);
  if (!result.ok) throw new Error(`${action.type}: ${result.error}`);
  return result.state;
}

/** Plays a bot run (Endless for a few fights, when it gets there), with every action it took. */
function botRun(config: RunConfig, seed: number): { run: RunState; actions: RunAction[] } {
  const rng = createSeededRng(seed);
  let run = createRun(config, rng, seed).state;
  const actions: RunAction[] = [];
  for (let n = 0; n < 20000 && run.phase !== 'victory' && run.phase !== 'defeat'; n++) {
    const action: RunAction = (run.endless?.won ?? 0) >= 3 ? { type: 'endRun' } : botAction(run, config, { endless: true });
    run = act(run, action, config, rng);
    actions.push(action);
  }
  return { run, actions };
}

function replay(config: RunConfig, seed: number, actions: readonly RunAction[]): RunState {
  const rng = createSeededRng(seed);
  return actions.reduce((run, action) => act(run, action, config, rng), createRun(config, rng, seed).state);
}

/** A real config with extra HP, so the bot gets far. */
const sturdy = (config: RunConfig): RunConfig => ({ ...config, battle: { ...config.battle, playerMaxHp: 2000 } });

describe('bot runs with the fight stats', () => {
  /** Every color can be mastered, and every level comes from a single drop, so all the stats join in early. */
  const generous = (config: RunConfig): RunConfig => ({ ...config, mastery: { ...runMasteryConfig(), draw: { base: 6, secondary: 10, tertiary: 5 }, thresholds: { base: 1, secondary: 1, tertiary: 1 } } });
  const paints = ['red', 'blue', 'green', 'white', 'black', 'gold'] as const;
  const tertiary = ['yellow', 'teal', 'amber', 'violet', 'silver'] as const;

  it('replay exactly from their actions, Endless included, free rerolls and all', { timeout: 60_000 }, () => {
    const real = runConfigFor('apprentice', 1, paints, [], null, tertiary);
    // A die that rolls Luck's and Silver's paint, so those stats level up too.
    const config = generous(sturdy({ ...real, startingDice: [...real.startingDice, { id: 'lucky', faces: ['violet', 'silver', 'grey', 'navy', 'jade', 'blight'] }], startingDiceCap: real.startingDiceCap + 1 }));
    const { run, actions } = botRun(config, 6);
    expect(run.endless).not.toBeNull();
    expect(actions.some((a) => a.type === 'battle' && a.action.type === 'freeReroll')).toBe(true);
    expect(replay(config, 6, actions)).toEqual(run);
  });

  it('replay exactly on a daily', { timeout: 60_000 }, () => {
    const config = generous(sturdy(dailyConfig(runConfigFor('apprentice', 1, paints, [], null, tertiary), 'thickPaint')));
    const { run, actions } = botRun(config, 9);
    expect(replay(config, 9, actions)).toEqual(run);
  });

  it('without a level, draw and play as a run without Mastery', { timeout: 60_000 }, () => {
    const real = sturdy(runConfigFor('apprentice', 3, paints, [], null, tertiary));
    const levelless: RunConfig = { ...real, mastery: { ...runMasteryConfig(), thresholds: { base: 1e9, secondary: 1e9, tertiary: 1e9 } } };
    const { run, actions } = botRun(levelless, 6);
    expect(Object.keys(run.paintMastery).length).toBeGreaterThan(0);
    expect({ ...replay({ ...real, mastery: null }, 6, actions), masteryColors: run.masteryColors, paintMastery: run.paintMastery }).toEqual(run);
  });
});

describe('the bot', () => {
  const real = runConfigFor('apprentice');
  const mapless: RunConfig = {
    ...real,
    map: null,
    battle: { ...real.battle, maxPoolSize: 12, attacks: testConfig().attacks },
    mastery: { ...runMasteryConfig(), draw: { base: 6, secondary: 10, tertiary: 5 } },
  };
  const at = (patch: Partial<BattleState>, enemyHp = 5): RunState => {
    const run = createRun(mapless, noopRng).state;
    const battle = { ...run.battle!, ...patch };
    return { ...run, battle: { ...battle, enemies: battle.enemies.map((e, i) => ({ ...e, hp: i === 0 ? enemyHp : 0 })) } };
  };

  it('picks the winning cast that leaves the best Mastery drops', () => {
    // Blast (Purple) hits harder, but Hit (Red) also wins and keeps the Purple, worth more of a level.
    expect(botAction(at({ pool: ['purple', 'red'] }), mapless)).toEqual({ type: 'battle', action: { type: 'trigger', attackId: 'hit', target: 0 } });
    expect(botAction(at({ pool: ['purple', 'red'] }, 8), mapless)).toEqual({ type: 'battle', action: { type: 'trigger', attackId: 'blast', target: 0 } });
  });

  it('gives no worth to leftover paint the run can’t master', () => {
    // Without Purple among the run's colors, the drop left is only gold either way: the first winning cast does.
    const run = { ...at({ pool: ['purple', 'red'] }), masteryColors: ['red'] as const };
    expect(botAction(run, mapless)).toMatchObject({ action: { type: 'trigger', attackId: 'blast' } });
  });

  it('uses a free reroll once nothing is worth casting, and not to throw a full hand away', () => {
    const lucky = at({ pool: [], freeRerolls: 1 }, 40);
    expect(botAction(lucky, mapless)).toEqual({ type: 'battle', action: { type: 'freeReroll' } });
    expect(botAction(at({ pool: [], freeRerolls: 0 }, 40), mapless)).toEqual({ type: 'battle', action: { type: 'endTurn' } });
  });

  it("casts no Block for a hit its Armor soaks", () => {
    const run = at({ pool: ['blue'] }, 40);
    const intents: EnemyDefinition[] = [{ id: 'hitter', maxHp: 40, intents: [{ type: 'attack', amount: 6 }] }];
    const facing: RunState = { ...run, stages: [{ ...run.stages[0]!, enemies: intents }], battle: { ...run.battle!, enemies: [run.battle!.enemies[0]!] } };
    expect(botAction(facing, mapless)).toMatchObject({ action: { type: 'trigger', attackId: 'guard' } });
    const armored: RunState = { ...facing, battle: { ...facing.battle!, player: { ...facing.battle!.player, armor: 6 } } };
    expect(botAction(armored, mapless)).toEqual({ type: 'battle', action: { type: 'endTurn' } });
  });
});
