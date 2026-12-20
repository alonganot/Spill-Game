import { describe, expect, it } from 'vitest';
import { defaultBattleConfig } from '../data/battles';
import { toughened } from '../data/enemies';
import { applyAction, createBattle, furyBonus, getEnemyIntent, healTargets } from './battle';
import { multiplySpellEffects } from './pets';
import { createSeededRng } from './rng';
import { countingRng, DUMMY, fixedDie, noopRng, patchEnemy, sequenceRng, testConfig, testPet, withState } from './testUtils';
import type { BattleAction, BattleConfig, BattleEvent, BattleState, EnemyDefinition, EnemyIntent, HealTarget } from './types';

function start(config: BattleConfig = testConfig()): BattleState {
  return createBattle(config, noopRng).state;
}

function act(state: BattleState, action: BattleAction, config: BattleConfig = testConfig()) {
  const result = applyAction(state, action, config, noopRng);
  if (!result.ok) throw new Error(`Action failed: ${result.error}`);
  return result;
}

describe('createBattle', () => {
  it('starts on turn 1 with the first roll in the pool', () => {
    const { state, events } = createBattle(testConfig(), noopRng);
    expect(state).toMatchObject({ turn: 1, phase: 'player', pool: ['red', 'blue', 'green'] });
    expect(state.player).toMatchObject({ hp: 20, block: 0 });
    expect(state.enemies[0]).toMatchObject({ hp: 30, block: 0 });
    expect(events).toEqual([{ type: 'rolled', colors: ['red', 'blue', 'green'], faces: [0, 0, 0], discarded: [] }]);
  });

  it('can start the player below max HP (HP carried from earlier fights)', () => {
    const state = start(testConfig({ playerStartHp: 12 }));
    expect(state.player).toMatchObject({ hp: 12, maxHp: 20 });
  });

  it('never starts the player above max HP', () => {
    expect(start(testConfig({ playerStartHp: 99 })).player.hp).toBe(20);
  });

  it('never starts the player at 0 HP or below', () => {
    expect(start(testConfig({ playerStartHp: 0 })).player.hp).toBe(1);
    expect(start(testConfig({ playerStartHp: -5 })).player.hp).toBe(1);
  });
});

describe('player actions', () => {
  it('mixing consumes colors and adds the result to the pool', () => {
    const { state } = act(start(), { type: 'mix', colors: ['red', 'blue'] });
    expect(state.pool).toEqual(['green', 'purple']);
  });

  it('mixed colors can be spent on attacks', () => {
    const mixed = act(start(), { type: 'mix', colors: ['red', 'blue'] }).state;
    const { state } = act(mixed, { type: 'trigger', attackId: 'blast' });
    expect(state.pool).toEqual(['green']);
    expect(state.enemies[0]!.hp).toBe(22);
  });

  it('damage attacks hit enemy block first', () => {
    const s = start();
    const { state } = act(patchEnemy(s, { block: 3 }), { type: 'trigger', attackId: 'hit' });
    expect(state.enemies[0]).toMatchObject({ block: 0, hp: 28 });
  });

  it('block attacks add block to the player', () => {
    const { state, events } = act(start(), { type: 'trigger', attackId: 'guard' });
    expect(state.player.block).toBe(4);
    expect(state.pool).toEqual(['red', 'green']);
    expect(events).toContainEqual({ type: 'blockGained', target: 'player', amount: 4 });
  });

  it('burning an enemy twice stacks, and both stacks hit when Burn resolves', () => {
    let s = withState(start(), { pool: ['red', 'red', 'red', 'red'] });
    s = act(s, { type: 'trigger', attackId: 'scorch' }).state;
    s = act(s, { type: 'trigger', attackId: 'scorch' }).state;
    expect(s.enemies[0]!.statuses.burn).toBe(2);
    const { state } = act(s, { type: 'endTurn' });
    expect(state.enemies[0]!).toMatchObject({ hp: 30 - 2 * 4, statuses: { burn: 0 } });
  });

  it('status attacks apply poison stacks and burn to the enemy', () => {
    let s = withState(start(), { pool: ['green', 'green', 'red', 'red'] });
    s = act(s, { type: 'trigger', attackId: 'venom' }).state;
    s = act(s, { type: 'trigger', attackId: 'venom' }).state;
    s = act(s, { type: 'trigger', attackId: 'scorch' }).state;
    expect(s.enemies[0]!.statuses).toEqual({ poison: 6, burn: 1 });
    expect(s.pool).toEqual([]);
  });

  it('multi-color combos consume every required color', () => {
    const s = withState(start(), { pool: ['purple', 'red', 'cyan', 'orange'] });
    const { state } = act(s, { type: 'trigger', attackId: 'combo' });
    expect(state.pool).toEqual(['red']);
    expect(state.enemies[0]!.hp).toBe(0);
  });

  it('allows several actions in one turn', () => {
    let s = start();
    s = act(s, { type: 'trigger', attackId: 'hit' }).state;
    s = act(s, { type: 'trigger', attackId: 'guard' }).state;
    s = act(s, { type: 'trigger', attackId: 'venom' }).state;
    expect(s.pool).toEqual([]);
    expect(s.turn).toBe(1);
  });
});

describe('invalid actions', () => {
  const s = start();

  it.each<[string, BattleAction, string]>([
    ['unknown attack', { type: 'trigger', attackId: 'nope' }, 'unknown_attack'],
    ['unaffordable attack', { type: 'trigger', attackId: 'scorch' }, 'missing_colors'],
    ['mix with no recipe', { type: 'mix', colors: ['red', 'red'] }, 'no_recipe'],
    ['mix with missing color', { type: 'mix', colors: ['purple', 'red'] }, 'no_recipe'],
  ])('rejects %s and leaves state unchanged', (_, action, error) => {
    const result = applyAction(s, action, testConfig(), noopRng);
    expect(result).toEqual({ ok: false, state: s, error });
  });

  it('rejects a mix when one input is not in the pool', () => {
    const result = applyAction(withState(s, { pool: ['red'] }), { type: 'mix', colors: ['red', 'blue'] }, testConfig(), noopRng);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe('missing_colors');
  });

  it('rejects every action once the battle is over', () => {
    const over = withState(s, { phase: 'victory' });
    for (const action of [
      { type: 'endTurn' },
      { type: 'trigger', attackId: 'hit' },
      { type: 'mix', colors: ['red', 'blue'] },
    ] as BattleAction[]) {
      expect(applyAction(over, action, testConfig(), noopRng)).toEqual({ ok: false, state: over, error: 'battle_over' });
    }
  });
});

describe('end of turn', () => {
  it('carries unspent colors over and adds the new roll', () => {
    const s = act(start(), { type: 'trigger', attackId: 'hit' }).state;
    const { state } = act(s, { type: 'endTurn' });
    expect(state.turn).toBe(2);
    expect(state.pool).toEqual(['blue', 'green', 'red', 'blue', 'green']);
  });

  it('caps the pool at the max size and reports discarded colors', () => {
    const { state, events } = act(start(), { type: 'endTurn' });
    expect(state.pool).toHaveLength(6);
    const third = act(state, { type: 'endTurn' });
    expect(third.state.pool).toHaveLength(6);
    expect(third.events).toContainEqual({ type: 'rolled', colors: ['red', 'blue', 'green'], faces: [0, 0, 0], discarded: ['red', 'blue', 'green'] });
    expect(events.at(-1)).toEqual({ type: 'rolled', colors: ['red', 'blue', 'green'], faces: [0, 0, 0], discarded: [] });
  });

  it('resolves in order: statuses, enemy action, next roll', () => {
    const s = start();
    const poisoned = patchEnemy(s, { statuses: { poison: 2, burn: 1 } });
    const { events } = act(poisoned, { type: 'endTurn' });
    expect(events.map((e) => e.type)).toEqual(['damaged', 'damaged', 'enemyIntent', 'damaged', 'rolled']);
  });

  it('ticks poison and burn on the enemy', () => {
    const s = start();
    const poisoned = patchEnemy(s, { statuses: { poison: 3, burn: 1 } });
    const { state } = act(poisoned, { type: 'endTurn' });
    expect(state.enemies[0]!.hp).toBe(30 - 3 - 4);
    expect(state.enemies[0]!.statuses).toEqual({ poison: 2, burn: 0 });
  });

  it('enemy attacks hit player block first', () => {
    const s = act(start(), { type: 'trigger', attackId: 'guard' }).state;
    const { events } = act(s, { type: 'endTurn' });
    expect(events).toContainEqual({ type: 'damaged', target: 'player', amount: 2, blocked: 4, source: 'attack' });
  });

  it('player block expires at the start of their next turn', () => {
    const s = withState(start(), { pool: ['blue', 'blue', 'blue'] });
    let next = act(s, { type: 'trigger', attackId: 'guard' }).state;
    next = act(next, { type: 'trigger', attackId: 'guard' }).state;
    next = act(next, { type: 'trigger', attackId: 'guard' }).state;
    const { state } = act(next, { type: 'endTurn' });
    expect(state.player).toMatchObject({ hp: 20, block: 0 });
  });

  it('enemy intents cycle, and enemy block lasts until its next action', () => {
    const config = testConfig({
      enemies: [
        {
          id: 'turtle',
          maxHp: 30,
          intents: [
            { type: 'block', amount: 5 },
            { type: 'attack', amount: 3 },
          ],
        },
      ],
    });
    let s = start(config);
    expect(getEnemyIntent(s, config, 0)).toEqual({ type: 'block', amount: 5 });

    s = act(s, { type: 'endTurn' }, config).state;
    expect(s.enemies[0]!.block).toBe(5);
    expect(getEnemyIntent(s, config, 0)).toEqual({ type: 'attack', amount: 3 });

    s = act(s, { type: 'trigger', attackId: 'hit' }, config).state;
    expect(s.enemies[0]).toMatchObject({ block: 0, hp: 30 });

    s = act(s, { type: 'endTurn' }, config).state;
    expect(s.player.hp).toBe(17);
    expect(getEnemyIntent(s, config, 0)).toEqual({ type: 'block', amount: 5 });
  });
});

describe('how an enemy is defeated (read by achievements, RULES.md §4)', () => {
  it('records a Poison tick kill, with the Poison it had', () => {
    const dying = patchEnemy(start(), { hp: 3, statuses: { poison: 3, burn: 0 } });
    const { state } = act(dying, { type: 'endTurn' });
    expect(state.enemies[0]!.defeat).toEqual({ by: 'poison', poison: 3, bounty: 0 });
  });

  it('credits Burn when the Poison tick left the enemy standing', () => {
    // Poison ticks first (2 damage: 5 -> 3), then Burn's 4 finishes it.
    const dying = patchEnemy(start(), { hp: 5, statuses: { poison: 2, burn: 1 } });
    const { state } = act(dying, { type: 'endTurn' });
    expect(state.enemies[0]!.defeat).toEqual({ by: 'burn', poison: 2, bounty: 0 });
  });

  it('records an attack kill with the Bounty it carried, and pays the Bounty once', () => {
    const marked = patchEnemy(start(), { hp: 5, bounty: 2 });
    const { state, events } = act(marked, { type: 'trigger', attackId: 'hit' });
    expect(state.enemies[0]).toMatchObject({ defeat: { by: 'attack', poison: 0, bounty: 2 }, bounty: 0 });
    expect(events).toContainEqual({ type: 'goldGained', amount: 6, source: 'bounty', enemy: 0 });
  });

  it('leaves an enemy still standing without one', () => {
    const { state } = act(start(), { type: 'trigger', attackId: 'hit' });
    expect(state.enemies[0]!.defeat).toBeUndefined();
  });
});

describe('victory and defeat', () => {
  it('wins immediately when an attack drops the enemy to 0', () => {
    const s = start();
    const { state, events } = act(patchEnemy(s, { hp: 5 }), { type: 'trigger', attackId: 'hit' });
    expect(state.phase).toBe('victory');
    expect(events.at(-1)).toEqual({ type: 'victory' });
  });

  it('wins from status damage before the enemy can act', () => {
    const s = start();
    const dying = patchEnemy(s, { hp: 2, statuses: { poison: 2, burn: 0 } });
    const { state, events } = act(dying, { type: 'endTurn' });
    expect(state.phase).toBe('victory');
    expect(state.player.hp).toBe(20);
    expect(events.map((e) => e.type)).toEqual(['damaged', 'victory']);
  });

  it('loses when the enemy drops the player to 0, and no new dice are rolled', () => {
    const s = start();
    const weak = withState(s, { player: { ...s.player, hp: 6 } });
    const { state, events } = act(weak, { type: 'endTurn' });
    expect(state.phase).toBe('defeat');
    expect(state.player.hp).toBe(0);
    expect(state.turn).toBe(1);
    expect(events.map((e) => e.type)).not.toContain('rolled');
  });

  it('loses from player status damage before the enemy acts', () => {
    const s = start();
    const weak = withState(s, { player: { ...s.player, hp: 3, statuses: { poison: 0, burn: 1 } } });
    const { state, events } = act(weak, { type: 'endTurn' });
    expect(state.phase).toBe('defeat');
    expect(events.map((e) => e.type)).not.toContain('enemyIntent');
  });
});

describe('several enemies', () => {
  const imp = { id: 'imp', maxHp: 10, intents: [{ type: 'attack', amount: 2 }] } as const;
  const config = testConfig({
    enemies: [imp, DUMMY],
    attacks: [
      ...testConfig().attacks,
      { id: 'splash', cost: { blue: 1 }, effects: [{ type: 'damage', amount: 3, area: true }] },
      { id: 'cloud', cost: { green: 1 }, effects: [{ type: 'poison', stacks: 2, area: true }, { type: 'burn', area: true }] },
    ],
  });
  const begin = () => start(config);
  const go = (s: BattleState, action: BattleAction) => act(s, action, config);

  it('starts every enemy at full HP with its own intent', () => {
    const s = begin();
    expect(s.enemies.map((e) => e.hp)).toEqual([10, 30]);
    expect(getEnemyIntent(s, config, 0)).toEqual({ type: 'attack', amount: 2 });
    expect(getEnemyIntent(s, config, 1)).toEqual({ type: 'attack', amount: 6 });
    expect(getEnemyIntent(s, config, 2)).toBeUndefined();
  });

  it('single-target spells hit the chosen enemy, or the first living one by default', () => {
    let s = withState(begin(), { pool: ['red', 'red'] });
    const aimed = go(s, { type: 'trigger', attackId: 'hit', target: 1 });
    expect(aimed.state.enemies.map((e) => e.hp)).toEqual([10, 25]);
    expect(aimed.events[0]).toEqual({ type: 'triggered', attackId: 'hit', target: 1 });
    expect(aimed.events).toContainEqual({ type: 'damaged', target: 'enemy', enemy: 1, amount: 5, blocked: 0, source: 'attack' });

    s = patchEnemy(s, { hp: 0 }, 0);
    expect(go(s, { type: 'trigger', attackId: 'hit' }).state.enemies.map((e) => e.hp)).toEqual([0, 25]);
  });

  it.each([
    ['a defeated enemy', 0],
    ['an enemy that does not exist', 5],
    ['a negative index', -1],
  ])('rejects aiming at %s', (_, target) => {
    const s = patchEnemy(begin(), { hp: 0 }, 0);
    const result = applyAction(s, { type: 'trigger', attackId: 'hit', target }, config, noopRng);
    expect(result).toEqual({ ok: false, state: s, error: 'invalid_target' });
  });

  it('area spells hit every living enemy and skip defeated ones', () => {
    const three = testConfig({ ...config, enemies: [imp, DUMMY, imp] });
    let s = patchEnemy(start(three), { hp: 0 }, 2);
    s = patchEnemy(s, { block: 2 }, 1);
    const splash = act(s, { type: 'trigger', attackId: 'splash' }, three);
    expect(splash.state.enemies.map((e) => [e.hp, e.block])).toEqual([[7, 0], [29, 0], [0, 0]]);
    expect(splash.events.filter((e) => e.type === 'damaged')).toHaveLength(2);

    const cloud = act(splash.state, { type: 'trigger', attackId: 'cloud' }, three);
    expect(cloud.state.enemies.map((e) => e.statuses)).toEqual([
      { poison: 2, burn: 1 },
      { poison: 2, burn: 1 },
      { poison: 0, burn: 0 },
    ]);
  });

  it('every living enemy ticks statuses, then acts in order; defeated enemies do nothing', () => {
    let s = patchEnemy(begin(), { statuses: { poison: 1, burn: 0 } }, 1);
    const { state, events } = go(s, { type: 'endTurn' });
    expect(events.map((e) => [e.type, 'enemy' in e ? e.enemy : 'player'])).toEqual([
      ['damaged', 1],
      ['enemyIntent', 0],
      ['damaged', 'player'],
      ['enemyIntent', 1],
      ['damaged', 'player'],
      ['rolled', 'player'],
    ]);
    expect(state.player.hp).toBe(20 - 2 - 6);
    expect(state.enemies.map((e) => e.intentIndex)).toEqual([1, 1]);

    s = patchEnemy(begin(), { hp: 0 }, 0);
    const solo = go(s, { type: 'endTurn' });
    expect(solo.events.filter((e) => e.type === 'enemyIntent')).toEqual([{ type: 'enemyIntent', enemy: 1, intent: { type: 'attack', amount: 6 } }]);
    expect(solo.state.enemies[0]!.intentIndex).toBe(0);
  });

  it('wins only once the last enemy is down', () => {
    let s = withState(patchEnemy(begin(), { hp: 5 }, 0), { pool: ['red', 'red'] });
    s = go(s, { type: 'trigger', attackId: 'hit', target: 0 }).state;
    expect(s.phase).toBe('player');
    s = patchEnemy(s, { hp: 5 }, 1);
    const last = go(s, { type: 'trigger', attackId: 'hit', target: 1 });
    expect(last.state.phase).toBe('victory');
    expect(last.events.at(-1)).toEqual({ type: 'victory' });
  });

  it('an enemy with no intents does nothing, and keeps its block', () => {
    const idle = { id: 'idle', maxHp: 10, intents: [] };
    const cfg = testConfig({ enemies: [idle, DUMMY] });
    const s = patchEnemy(start(cfg), { block: 6 }, 0);
    const { state, events } = act(s, { type: 'endTurn' }, cfg);
    expect(state.enemies[0]).toMatchObject({ block: 6, intentIndex: 0 });
    expect(events.filter((e) => e.type === 'enemyIntent').map((e) => 'enemy' in e && e.enemy)).toEqual([1]);
  });

  it('stops the enemy phase as soon as the player falls', () => {
    const s = withState(begin(), { player: { ...begin().player, hp: 2 } });
    const { state, events } = go(s, { type: 'endTurn' });
    expect(state.phase).toBe('defeat');
    expect(events.filter((e) => e.type === 'enemyIntent')).toHaveLength(1);
  });
});

describe('enemy intents', () => {
  const withIntents = (...intents: EnemyIntent[]) =>
    testConfig({ enemies: [{ id: 'x', maxHp: 30, intents }] });

  it('multi-hit attacks hit block first, one hit at a time', () => {
    const config = withIntents({ type: 'attack', amount: 3, hits: 3 });
    const s = act(start(config), { type: 'trigger', attackId: 'guard' }, config).state;
    const { state, events } = act(s, { type: 'endTurn' }, config);
    expect(events.filter((e) => e.type === 'damaged')).toEqual([
      { type: 'damaged', target: 'player', amount: 0, blocked: 3, source: 'attack' },
      { type: 'damaged', target: 'player', amount: 2, blocked: 1, source: 'attack' },
      { type: 'damaged', target: 'player', amount: 3, blocked: 0, source: 'attack' },
    ]);
    expect(state.player.hp).toBe(15);
  });

  it('multi-hit attacks stop once the player is down', () => {
    const config = withIntents({ type: 'attack', amount: 3, hits: 5 });
    const s = withState(start(config), { player: { ...start(config).player, hp: 4 } });
    const { state, events } = act(s, { type: 'endTurn' }, config);
    expect(state.phase).toBe('defeat');
    expect(events.filter((e) => e.type === 'damaged')).toHaveLength(2);
  });

  it('enemies can poison and burn the player, which ticks at the next end of turn', () => {
    const config = withIntents({ type: 'poison', stacks: 3 }, { type: 'burn' });
    let { state, events } = act(start(config), { type: 'endTurn' }, config);
    expect(events).toContainEqual({ type: 'statusApplied', target: 'player', status: 'poison', stacks: 3 });
    expect(state.player).toMatchObject({ hp: 20, statuses: { poison: 3, burn: 0 } });

    ({ state, events } = act(state, { type: 'endTurn' }, config));
    expect(events).toContainEqual({ type: 'statusApplied', target: 'player', status: 'burn', stacks: 1 });
    expect(state.player).toMatchObject({ hp: 17, statuses: { poison: 2, burn: 1 } });

    ({ state } = act(state, { type: 'endTurn' }, config));
    expect(state.player.hp).toBe(17 - 2 - 4);
  });
});

describe('enemy stain intent (Issue #36)', () => {
  const STAINER = { id: 'stainer', maxHp: 30, intents: [{ type: 'stain' as const }] };
  const config = testConfig({ enemies: [STAINER] });

  it('stains one random clean face Dirty, and the next roll already uses it', () => {
    // 0.5 of the three clean faces picks the second die (Blue); the roll then draws 0s.
    const result = applyAction(start(config), { type: 'endTurn' }, config, sequenceRng([0.5, 0]));
    if (!result.ok) throw new Error(result.error);
    const { state, events } = result;
    expect(events).toContainEqual({ type: 'stained', enemy: 0, die: 1, face: 0, from: 'blue' });
    expect(events.at(-1)).toEqual({ type: 'rolled', colors: ['red', 'dirty', 'green'], faces: [0, 0, 0], discarded: [] });
    expect(state.pool).toEqual(['red', 'blue', 'green', 'red', 'dirty', 'green']);
  });

  it('skips faces already Dirty, and fizzles without an RNG draw when every face is', () => {
    const half = testConfig({ enemies: [STAINER], dice: [{ id: 'd', faces: ['dirty', 'red'] }] });
    const { events } = act(start(half), { type: 'endTurn' }, half);
    expect(events).toContainEqual({ type: 'stained', enemy: 0, die: 0, face: 1, from: 'red' });

    const dirty = testConfig({ enemies: [STAINER], dice: [fixedDie('dirty')] });
    let draws = 0;
    const counting = () => (draws++, 0);
    const result = applyAction(start(dirty), { type: 'endTurn' }, dirty, counting);
    if (!result.ok) throw new Error(result.error);
    expect(result.events).toContainEqual({ type: 'stainFizzled', enemy: 0 });
    expect(result.events.some((e) => e.type === 'stained')).toBe(false);
    expect(draws).toBe(1); // only the roll
  });

  it("Stains even when Silenced: Stain can't be Silenced, and the Silence clears (Issue #47)", () => {
    const silenced = patchEnemy(start(config), { silenced: true, silenceNoImmunity: true });
    const { state, events } = act(silenced, { type: 'endTurn' }, config);
    expect(events.some((e) => e.type === 'enemySkipped')).toBe(false);
    expect(events).toContainEqual({ type: 'enemyIntent', enemy: 0, intent: { type: 'stain' } });
    expect(events.some((e) => e.type === 'stained')).toBe(true);
    expect(state.enemies[0]).toMatchObject({ silenced: false, silenceImmune: false, silenceNoImmunity: false, intentIndex: 1 });
  });

  it('a Stain of N turns N distinct faces Dirty, one RNG draw each (Issue #47)', () => {
    const two = testConfig({ enemies: [{ ...STAINER, intents: [{ type: 'stain', faces: 2 }] }] });
    // 0.5 of red/blue/green picks Blue; 0.5 of the two left (red/green) picks Green; the roll draws 0s.
    const result = applyAction(start(two), { type: 'endTurn' }, two, sequenceRng([0.5, 0.5, 0]));
    if (!result.ok) throw new Error(result.error);
    expect(result.events.filter((e) => e.type === 'stained')).toEqual([
      { type: 'stained', enemy: 0, die: 1, face: 0, from: 'blue' },
      { type: 'stained', enemy: 0, die: 2, face: 0, from: 'green' },
    ]);
    expect(result.events.at(-1)).toMatchObject({ type: 'rolled', colors: ['red', 'dirty', 'dirty'] });
  });

  it('a Stain of N with fewer clean faces stains those left, without fizzling', () => {
    const three = testConfig({
      enemies: [{ ...STAINER, intents: [{ type: 'stain', faces: 3 }] }],
      dice: [{ id: 'd', faces: ['dirty', 'red', 'blue'] }],
    });
    let draws = 0;
    const counting = () => (draws++, 0);
    const result = applyAction(start(three), { type: 'endTurn' }, three, counting);
    if (!result.ok) throw new Error(result.error);
    expect(result.events.filter((e) => e.type === 'stained').map((e) => e.type === 'stained' && e.face)).toEqual([1, 2]);
    expect(result.events.some((e) => e.type === 'stainFizzled')).toBe(false);
    expect(draws).toBe(3); // two stains and the roll
  });

  it('a Dirty drop takes a pool slot and carries over, but cannot be mixed or spent', () => {
    const s = withState(start(), { pool: ['dirty', 'red'] });
    expect(applyAction(s, { type: 'mix', colors: ['dirty', 'red'] }, testConfig(), noopRng)).toMatchObject({ ok: false, error: 'no_recipe' });
    const spent = act(s, { type: 'trigger', attackId: 'hit' }).state;
    expect(spent.pool).toEqual(['dirty']);
    const next = act(spent, { type: 'endTurn' }).state;
    expect(next.pool).toEqual(['dirty', 'red', 'blue', 'green']);
    const full = withState(start(), { pool: ['dirty', 'dirty', 'dirty', 'dirty', 'dirty'] });
    expect(act(full, { type: 'endTurn' }).events.at(-1)).toMatchObject({ colors: ['red', 'blue', 'green'], discarded: ['blue', 'green'] });
  });
});

describe('enemy heal intent', () => {
  const heal = (amount: number, target?: HealTarget): EnemyIntent =>
    target ? { type: 'heal', amount, target } : { type: 'heal', amount };
  const ATTACK: EnemyIntent = { type: 'attack', amount: 5 };
  const BLOCK: EnemyIntent = { type: 'block', amount: 1 };
  const team = (...intents: EnemyIntent[][]) =>
    testConfig({ enemies: intents.map((list, i) => ({ id: `e${i}`, maxHp: 30, intents: list })) });
  const intentOf = (state: BattleState, config: BattleConfig, i = 0) => getEnemyIntent(state, config, i);

  it('heals itself, capped at max HP, and does nothing to the player', () => {
    const config = team([heal(8)], [BLOCK]);
    const hurt = patchEnemy(patchEnemy(start(config), { hp: 25 }), { hp: 5 }, 1);
    const { state, events } = act(hurt, { type: 'endTurn' }, config);
    expect(events).toContainEqual({ type: 'enemyIntent', enemy: 0, intent: { type: 'heal', amount: 8 } });
    expect(events.filter((e) => e.type === 'healed')).toEqual([{ type: 'healed', target: 'enemy', enemy: 0, amount: 5 }]);
    expect(state.enemies.map((e) => e.hp)).toEqual([30, 5]);
    expect(state.player.hp).toBe(20);
  });

  it("'all' heals every hurt living enemy, skipping full and defeated ones", () => {
    const config = team([BLOCK], [heal(6, 'all')], [BLOCK], [BLOCK]);
    let s = start(config);
    s = patchEnemy(patchEnemy(patchEnemy(s, { hp: 10 }), { hp: 27 }, 1), { hp: 0 }, 2);
    const { state, events } = act(s, { type: 'endTurn' }, config);
    expect(events.filter((e) => e.type === 'healed')).toEqual([
      { type: 'healed', target: 'enemy', enemy: 0, amount: 6 },
      { type: 'healed', target: 'enemy', enemy: 1, amount: 3 },
    ]);
    expect(state.enemies.map((e) => e.hp)).toEqual([16, 30, 0, 30]);
  });

  it("'lowest' heals the hurt enemy with the lowest HP, itself included; ties go left", () => {
    const config = team([BLOCK], [heal(6, 'lowest')], [BLOCK]);
    const intent = heal(6, 'lowest') as Extract<EnemyIntent, { type: 'heal' }>;
    const base = start(config);
    // Enemy 2 is lowest.
    let s = patchEnemy(patchEnemy(patchEnemy(base, { hp: 20 }), { hp: 25 }, 1), { hp: 8 }, 2);
    expect(healTargets(s, 1, intent)).toEqual([2]);
    let { state, events } = act(s, { type: 'endTurn' }, config);
    expect(events.filter((e) => e.type === 'healed')).toEqual([{ type: 'healed', target: 'enemy', enemy: 2, amount: 6 }]);
    expect(state.enemies.map((e) => e.hp)).toEqual([20, 25, 14]);
    // The healer itself is lowest.
    s = patchEnemy(patchEnemy(base, { hp: 20 }), { hp: 4 }, 1);
    expect(healTargets(s, 1, intent)).toEqual([1]);
    // A full-HP enemy is never picked, however low its max HP; a defeated one neither.
    s = patchEnemy(patchEnemy(patchEnemy(base, { hp: 0 }), { hp: 29 }, 1), { hp: 30 }, 2);
    expect(healTargets(s, 1, intent)).toEqual([1]);
    // Ties go to the leftmost.
    s = patchEnemy(patchEnemy(base, { hp: 12 }), { hp: 12 }, 2);
    expect(healTargets(s, 1, intent)).toEqual([0]);
    ({ events } = act(s, { type: 'endTurn' }, config));
    expect(events.filter((e) => e.type === 'healed')).toEqual([{ type: 'healed', target: 'enemy', enemy: 0, amount: 6 }]);
  });

  it('a heal no one needs is skipped: at full HP the enemy shows its next intent instead', () => {
    const config = team([heal(8), ATTACK]);
    const s = start(config);
    expect(intentOf(s, config)).toEqual(ATTACK);
    expect(s.enemies[0]!.intentIndex).toBe(1);
  });

  it('the intent is settled at the start of the turn, then stays as shown', () => {
    const config = team([heal(8), ATTACK]);
    // Fight starts full: the heal is skipped, the attack is shown.
    let state = start(config);
    // Hurting it now doesn't bring the heal back this turn: the shown attack happens.
    state = act(state, { type: 'trigger', attackId: 'hit' }, config).state;
    expect(state.enemies[0]!.hp).toBe(25);
    expect(intentOf(state, config)).toEqual(ATTACK);
    let events: BattleEvent[];
    ({ state, events } = act(state, { type: 'endTurn' }, config));
    expect(events.filter((e) => e.type === 'damaged' && e.target === 'player')).toHaveLength(1);
    // Next turn it is hurt, so the heal comes up and is shown, then really heals.
    expect(intentOf(state, config)).toEqual(heal(8));
    ({ state, events } = act(state, { type: 'endTurn' }, config));
    expect(events).toContainEqual({ type: 'healed', target: 'enemy', enemy: 0, amount: 5 });
    expect(state.enemies[0]!.hp).toBe(30);
    // Full again: the heal is skipped once more.
    ({ state } = act(state, { type: 'endTurn' }, config));
    expect(intentOf(state, config)).toEqual(ATTACK);
  });

  it("an 'all' or 'lowest' heal shows up when an ally is hurt, even if the healer is full", () => {
    for (const target of ['all', 'lowest'] as const) {
      const config = team([heal(5, target), ATTACK], [BLOCK]);
      let state = start(config);
      expect(intentOf(state, config), target).toEqual(ATTACK);
      state = act(state, { type: 'trigger', attackId: 'hit', target: 1 }, config).state;
      ({ state } = act(state, { type: 'endTurn' }, config));
      expect(intentOf(state, config), target).toEqual(heal(5, target));
    }
  });

  it('a self heal ignores hurt allies', () => {
    const config = team([heal(5), ATTACK], [BLOCK]);
    let state = start(config);
    state = act(state, { type: 'trigger', attackId: 'hit', target: 1 }, config).state;
    ({ state } = act(state, { type: 'endTurn' }, config));
    expect(intentOf(state, config)).toEqual(ATTACK);
  });

  it('an enemy that only heals keeps its heal when no one needs it, and does nothing', () => {
    const config = team([heal(8)]);
    const s = start(config);
    expect(intentOf(s, config)).toEqual(heal(8));
    const { events } = act(s, { type: 'endTurn' }, config);
    expect(events.some((e) => e.type === 'healed')).toBe(false);
  });

  it('a Silenced healer skips its heal', () => {
    const config = team([heal(8)]);
    const s = patchEnemy(start(config), { hp: 10, silenced: true });
    const { state, events } = act(s, { type: 'endTurn' }, config);
    expect(events).toContainEqual({ type: 'enemySkipped', enemy: 0, intent: heal(8) });
    expect(state.enemies[0]!.hp).toBe(10);
  });

  it('Chill does not weaken a heal, and clears after it', () => {
    const config = team([heal(8)]);
    const s = patchEnemy(start(config), { hp: 10, chilled: true });
    expect(act(s, { type: 'endTurn' }, config).state.enemies[0]!).toMatchObject({ hp: 18, chilled: false });
  });

  it('a tougher enemy heals for more, like its Block, and keeps its target', () => {
    const tough = toughened({ id: 'm', maxHp: 20, intents: [heal(8, 'lowest'), { type: 'block', amount: 8 }] }, 1, 1.5);
    expect(tough.intents).toEqual([{ type: 'heal', amount: 12, target: 'lowest' }, { type: 'block', amount: 12 }]);
  });
});

describe('simulation with default data', () => {
  it('a greedy player finishes a seeded battle without errors', () => {
    const config = defaultBattleConfig();
    const rng = createSeededRng(7);
    let { state } = createBattle(config, rng);

    for (let guard = 0; guard < 200 && state.phase === 'player'; guard++) {
      const affordable = config.attacks.find((attack) =>
        applyAction(state, { type: 'trigger', attackId: attack.id }, config, rng).ok,
      );
      const action: BattleAction = affordable ? { type: 'trigger', attackId: affordable.id } : { type: 'endTurn' };
      const result = applyAction(state, action, config, rng);
      expect(result.ok).toBe(true);
      state = result.state;
      expect(state.pool.length).toBeLessThanOrEqual(config.maxPoolSize);
    }

    expect(['victory', 'defeat']).toContain(state.phase);
  });

  it('the same seed gives the same battle', () => {
    const run = () => {
      const config = defaultBattleConfig();
      const rng = createSeededRng(99);
      let { state } = createBattle(config, rng);
      for (let i = 0; i < 5; i++) state = applyAction(state, { type: 'endTurn' }, config, rng).state;
      return state;
    };
    expect(run()).toEqual(run());
  });
});

describe('pets in a fight (RULES.md §4, Pets)', () => {
  const smear = testPet('smear', { poisonPerTurn: 1, startingSelfPoison: 2 });
  const cinder = testPet('cinder', { bountyPerBurn: 1, burnTickReduction: 1 });
  const gilt = testPet('gilt', { goldPerKill: 2, goldPerBounty: 1 });
  const beetle = testPet('prism_beetle', { firstMixDrops: 2, poolSizeChange: -1 });
  const calm: EnemyDefinition = { id: 'calm', maxHp: 30, intents: [{ type: 'block', amount: 1 }] };

  it('draws nothing extra without a pet, or with a pet that has no random part', () => {
    for (const pet of [null, cinder, gilt, beetle]) {
      const rng = countingRng();
      createBattle(testConfig({ pet, enemies: [calm, calm] }), rng);
      expect(rng.draws()).toBe(3);
    }
  });

  describe('Smear', () => {
    it('starts you Poisoned, then Poisons a random living enemy right after the roll', () => {
      const config = testConfig({ pet: smear, enemies: [calm, calm] });
      // Three dice, then Smear's draw: 0.9 of two living enemies is the second.
      const { state, events } = createBattle(config, sequenceRng([0, 0, 0, 0.9]));
      expect(state.player.statuses.poison).toBe(2);
      expect(state.enemies.map((e) => e.statuses.poison)).toEqual([0, 1]);
      expect(events.map((e) => e.type)).toEqual(['petActed', 'statusApplied', 'rolled', 'petActed', 'statusApplied']);
      expect(events[0]).toEqual({ type: 'petActed', pet: 'smear' });
      expect(events[1]).toEqual({ type: 'statusApplied', target: 'player', status: 'poison', stacks: 2 });
      expect(events[3]).toEqual({ type: 'petActed', pet: 'smear', enemy: 1 });
      expect(events[4]).toEqual({ type: 'statusApplied', target: 'enemy', enemy: 1, status: 'poison', stacks: 1 });
    });

    it('acts every turn, only on living enemies, and your own Poison ticks and can be Cleansed', () => {
      const config = testConfig({
        pet: smear,
        enemies: [calm, calm],
        attacks: [...testConfig().attacks, { id: 'purify', cost: { blue: 1 }, effects: [{ type: 'cleanse' }] }],
      });
      const begun = createBattle(config, noopRng).state;
      const s = patchEnemy(begun, { hp: 0 }, 0);
      const { state, events } = applyAction(s, { type: 'endTurn' }, config, noopRng) as { state: BattleState; events: BattleEvent[] };
      // Your 2 Poison ticked (and decayed); Smear's new stack went to the only living enemy.
      expect(events).toContainEqual({ type: 'damaged', target: 'player', amount: 2, blocked: 0, source: 'poison' });
      expect(state.player.statuses.poison).toBe(1);
      expect(events.filter((e) => e.type === 'petActed')).toEqual([{ type: 'petActed', pet: 'smear', enemy: 1 }]);
      // The defeated enemy keeps the stack the opening turn gave it, and gets no more.
      expect(state.enemies[0]!.statuses.poison).toBe(s.enemies[0]!.statuses.poison);
      expect(state.enemies[1]!.statuses.poison).toBe(s.enemies[1]!.statuses.poison + 1);
      expect(act(state, { type: 'trigger', attackId: 'purify' }, config).state.player.statuses.poison).toBe(0);
    });
  });

  describe('Cinder', () => {
    it('puts Bounty on an enemy its Burn ignites, area Burn included, not on one already Burning', () => {
      const area = { id: 'wildfire', cost: { red: 1 }, effects: [{ type: 'burn', area: true } as const] };
      const config = testConfig({ pet: cinder, enemies: [calm, calm], attacks: [...testConfig().attacks, area] });
      const s = withState(start(config), { pool: ['red', 'red', 'red'] });
      const once = act(s, { type: 'trigger', attackId: 'scorch' }, config);
      expect(once.state.enemies[0]).toMatchObject({ bounty: 1, statuses: { burn: 1 } });
      expect(once.events.slice(1)).toEqual([
        { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'burn', stacks: 1 },
        { type: 'petActed', pet: 'cinder', enemy: 0 },
        { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'bounty', stacks: 1 },
      ]);
      const both = act(once.state, { type: 'trigger', attackId: 'wildfire' }, config).state;
      expect(both.enemies.map((e) => e.bounty)).toEqual([1, 1]);
    });

    it("weakens enemies' Burn ticks by 1 per stack, not yours", () => {
      const config = testConfig({ pet: cinder, enemies: [calm] });
      const s = patchEnemy(start(config), { statuses: { poison: 0, burn: 3 } });
      const burning = { ...s, player: { ...s.player, statuses: { poison: 0, burn: 2 } } };
      const { events } = act(burning, { type: 'endTurn' }, config);
      expect(events).toContainEqual({ type: 'damaged', target: 'enemy', enemy: 0, amount: 9, blocked: 0, source: 'burn' });
      expect(events).toContainEqual({ type: 'damaged', target: 'player', amount: 8, blocked: 0, source: 'burn' });
    });

    it('still lets Curse add to a weakened tick', () => {
      const config = testConfig({ pet: cinder, enemies: [calm] });
      const s = patchEnemy(start(config), { cursed: true, statuses: { poison: 0, burn: 1 } });
      expect(act(s, { type: 'endTurn' }, config).events).toContainEqual({
        type: 'damaged', target: 'enemy', enemy: 0, amount: 3 + 3, blocked: 0, source: 'burn',
      });
    });
  });

  describe('Gilt', () => {
    it('pays gold for each kill and each Bounty stack, after the Bounty itself', () => {
      const config = testConfig({ pet: gilt, enemies: [calm] });
      const s = patchEnemy(withState(start(config), { pool: ['red'] }), { hp: 5, bounty: 2 });
      const { events } = act(s, { type: 'trigger', attackId: 'hit' }, config);
      expect(events.slice(2)).toEqual([
        { type: 'goldGained', amount: 6, source: 'bounty', enemy: 0 },
        { type: 'petActed', pet: 'gilt', enemy: 0 },
        { type: 'goldGained', amount: 2 + 2, source: 'pet', enemy: 0 },
        { type: 'victory' },
      ]);
    });

    it('pays for a kill without Bounty, and for a Poison tick kill', () => {
      const config = testConfig({ pet: gilt, enemies: [calm, calm] });
      const s = patchEnemy(patchEnemy(withState(start(config), { pool: ['red'] }), { hp: 5 }, 0), { hp: 2, statuses: { poison: 3, burn: 0 } }, 1);
      const hit = act(s, { type: 'trigger', attackId: 'hit', target: 0 }, config);
      expect(hit.events).toContainEqual({ type: 'goldGained', amount: 2, source: 'pet', enemy: 0 });
      const ticked = act(hit.state, { type: 'endTurn' }, config);
      expect(ticked.events).toContainEqual({ type: 'goldGained', amount: 2, source: 'pet', enemy: 1 });
      expect(ticked.state.phase).toBe('victory');
    });

    it('pays nothing without Gilt but the Bounty', () => {
      const s = patchEnemy(withState(start(testConfig({ enemies: [calm] })), { pool: ['red'] }), { hp: 5, bounty: 2 });
      const gold = act(s, { type: 'trigger', attackId: 'hit' }, testConfig({ enemies: [calm] })).events.filter((e) => e.type === 'goldGained');
      expect(gold).toEqual([{ type: 'goldGained', amount: 6, source: 'bounty', enemy: 0 }]);
    });
  });

  describe('Prism Beetle', () => {
    it("makes 2 drops with the fight's first mix only", () => {
      const config = testConfig({ pet: beetle, enemies: [calm] });
      const s = withState(start(config), { pool: ['red', 'blue', 'red', 'blue'] });
      const first = act(s, { type: 'mix', colors: ['red', 'blue'] }, config);
      expect(first.state.pool).toEqual(['red', 'blue', 'purple', 'purple']);
      expect(first.events).toEqual([
        { type: 'mixed', inputs: ['red', 'blue'], output: 'purple' },
        { type: 'petActed', pet: 'prism_beetle' },
        { type: 'petDrops', added: ['purple'], discarded: [] },
      ]);
      const second = act(first.state, { type: 'mix', colors: ['red', 'blue'] }, config);
      expect(second.state.pool).toEqual(['purple', 'purple', 'purple']);
      expect(second.events).toHaveLength(1);
    });

    it('makes extra drops only once a fight, not again on the next turn', () => {
      const config = testConfig({ pet: beetle, enemies: [calm] });
      const mixed = act(withState(start(config), { pool: ['red', 'blue'] }), { type: 'mix', colors: ['red', 'blue'] }, config).state;
      expect(mixed.mixesThisFight).toBe(1);
      const next = withState(act(mixed, { type: 'endTurn' }, config).state, { pool: ['red', 'blue'] });
      expect(next.mixesThisFight).toBe(1);
      expect(act(next, { type: 'mix', colors: ['red', 'blue'] }, config).events.map((e) => e.type)).not.toContain('petDrops');
    });

    it('loses extra drops that would overflow the pool', () => {
      const config = testConfig({ pet: testPet('prism_beetle', { firstMixDrops: 3, poolSizeChange: 0 }), maxPoolSize: 4, enemies: [calm] });
      const s = withState(start(config), { pool: ['red', 'blue', 'green', 'green'] });
      const { state, events } = act(s, { type: 'mix', colors: ['red', 'blue'] }, config);
      expect(state.pool).toEqual(['green', 'green', 'purple', 'purple']);
      expect(events.at(-1)).toEqual({ type: 'petDrops', added: ['purple'], discarded: ['purple'] });
    });

    it('makes one drop without the pet', () => {
      const s = withState(start(), { pool: ['red', 'blue'] });
      expect(act(s, { type: 'mix', colors: ['red', 'blue'] }).state.pool).toEqual(['purple']);
    });
  });

  describe('Hum', () => {
    const hum = testPet('hum', { meterSize: 4, spellMultiplier: 2, stingHp: 2 });
    const humConfig = (overrides: Partial<BattleConfig> = {}) => testConfig({ pet: hum, petColor: 'purple', enemies: [calm], ...overrides });

    it('fills its meter with its favorite color spent on spells, up to full, and not from mixes', () => {
      const config = humConfig({ attacks: [...testConfig().attacks, { id: 'double', cost: { purple: 2 }, effects: [{ type: 'damage', amount: 1 }] }] });
      let s = withState(start(config), { pool: ['red', 'blue', 'purple', 'purple', 'purple', 'purple'] });
      s = act(s, { type: 'mix', colors: ['red', 'blue'] }, config).state;
      expect(s.petMeter).toBe(0);
      const one = act(s, { type: 'trigger', attackId: 'blast' }, config);
      expect(one.state.petMeter).toBe(1);
      expect(one.events.at(-1)).toEqual({ type: 'petFed', amount: 1, meter: 1 });
      // Other colors feed nothing.
      const red = act(withState(one.state, { pool: [...one.state.pool, 'red'] }), { type: 'trigger', attackId: 'hit' }, config);
      expect(red.state.petMeter).toBe(1);
      expect(red.events.map((e) => e.type)).not.toContain('petFed');
      const two = act(red.state, { type: 'trigger', attackId: 'double' }, config).state;
      // At 3, two more purple would make 5 of 4: it fills only up to full.
      const three = act(withState(two, { petMeter: 3 }), { type: 'trigger', attackId: 'double' }, config);
      expect(three.state.petMeter).toBe(4);
      expect(three.events.at(-1)).toEqual({ type: 'petFed', amount: 1, meter: 4 });
    });

    it('charged, doubles the next spell, then stings you for 2 HP through Block, and starts again from 0', () => {
      const config = humConfig();
      const s = { ...withState(start(config), { pool: ['purple'], petMeter: 4 }), player: { ...start(config).player, block: 5 } };
      const { state, events } = act(s, { type: 'trigger', attackId: 'blast' }, config);
      expect(events).toEqual([
        { type: 'triggered', attackId: 'blast', target: 0 },
        { type: 'petActed', pet: 'hum' },
        { type: 'damaged', target: 'enemy', enemy: 0, amount: 16, blocked: 0, source: 'attack' },
        { type: 'damaged', target: 'player', amount: 2, blocked: 0, source: 'pet' },
      ]);
      // The firing spell's own purple feeds nothing: the meter starts again from 0.
      expect(state.petMeter).toBe(0);
      expect(state.player).toMatchObject({ hp: 18, block: 5 });
    });

    it('doubles every number of the spell, area effects too; Curse, Silence, Chill, and a full Cleanse stay', () => {
      expect(
        multiplySpellEffects(
          [
            { type: 'damage', amount: 3, area: true },
            { type: 'block', amount: 2, cleanAmount: 5 },
            { type: 'heal', amount: 3 },
            { type: 'cleanse', stacks: 1 },
            { type: 'cleanse' },
            { type: 'poison', stacks: 2 },
            { type: 'burn', area: true },
            { type: 'bounty', stacks: 1 },
            { type: 'gold', amount: 4 },
            { type: 'multiplyPoison', factor: 2 },
            { type: 'curse' },
            { type: 'silence', noImmunity: true },
            { type: 'chill', area: true },
          ],
          2,
        ),
      ).toEqual([
        { type: 'damage', amount: 6, area: true },
        { type: 'block', amount: 4, cleanAmount: 10 },
        { type: 'heal', amount: 6 },
        { type: 'cleanse', stacks: 2 },
        { type: 'cleanse' },
        { type: 'poison', stacks: 4 },
        { type: 'burn', area: true },
        { type: 'burn', area: true },
        { type: 'bounty', stacks: 2 },
        { type: 'gold', amount: 8 },
        // A Poison multiplier adds twice the stacks: ×2 adds 1× the Poison, doubled it adds 2× (so ×3).
        { type: 'multiplyPoison', factor: 3 },
        { type: 'curse' },
        { type: 'silence', noImmunity: true },
        { type: 'chill', area: true },
      ]);
    });

    it('puts 2 Burn stacks on an enemy with a doubled Burn spell', () => {
      const config = humConfig();
      const s = withState(start(config), { pool: ['red', 'red'], petMeter: 4 });
      const { state, events } = act(s, { type: 'trigger', attackId: 'scorch' }, config);
      expect(state.enemies[0]!.statuses.burn).toBe(2);
      // The doubled Burns land together: one application of 2 stacks.
      expect(events.filter((e) => e.type === 'statusApplied')).toEqual([
        { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'burn', stacks: 2 },
      ]);
    });

    it('never stings you below 1 HP', () => {
      const config = humConfig();
      const s = withState(start(config), { pool: ['purple', 'purple'], petMeter: 4 });
      const at2 = act({ ...s, player: { ...s.player, hp: 2 } }, { type: 'trigger', attackId: 'blast' }, config);
      expect(at2.state.player.hp).toBe(1);
      expect(at2.events.at(-1)).toEqual({ type: 'damaged', target: 'player', amount: 1, blocked: 0, source: 'pet' });
      const at1 = act({ ...withState(at2.state, { petMeter: 4 }) }, { type: 'trigger', attackId: 'blast' }, config);
      expect(at1.state.player.hp).toBe(1);
      expect(at1.events.filter((e) => e.type === 'damaged' && e.target === 'player')).toEqual([]);
      expect(at1.state.petMeter).toBe(0);
    });

    it('keeps its meter across turns, and starts each fight empty', () => {
      const config = humConfig();
      const fed = act(withState(start(config), { pool: ['purple'] }), { type: 'trigger', attackId: 'blast' }, config).state;
      expect(act(fed, { type: 'endTurn' }, config).state.petMeter).toBe(1);
      expect(start(config).petMeter).toBe(0);
    });

    it('stays empty with no favorite color, and does nothing without Hum', () => {
      const none = humConfig({ petColor: null });
      expect(act(withState(start(none), { pool: ['purple'] }), { type: 'trigger', attackId: 'blast' }, none).state.petMeter).toBe(0);
      const noPet = testConfig({ petColor: 'purple', enemies: [calm] });
      const s = withState(start(noPet), { pool: ['purple'], petMeter: 4 });
      const { state, events } = act(s, { type: 'trigger', attackId: 'blast' }, noPet);
      expect(events.map((e) => e.type)).toEqual(['triggered', 'damaged']);
      expect(state.enemies[0]!.hp).toBe(30 - 8);
    });
  });

  describe('Scrape', () => {
    const scrape = testPet('scrape', { usesPerFight: 1, dropsEaten: 2 });
    const hitter: EnemyDefinition = { id: 'hitter', maxHp: 30, intents: [{ type: 'attack', amount: 6 }] };
    const scrapeConfig = (overrides: Partial<BattleConfig> = {}) => testConfig({ pet: scrape, enemies: [hitter], ...overrides });
    const arm = (state: BattleState, config: BattleConfig, target = 0, rng = noopRng) => {
      const result = applyAction(state, { type: 'armPet', target }, config, rng);
      if (!result.ok) throw new Error(`Arming failed: ${result.error}`);
      return result;
    };

    it('eats 2 random clean drops (never Dirty) and guards the enemy', () => {
      const config = scrapeConfig();
      const s = withState(start(config), { pool: ['red', 'dirty', 'blue', 'green'] });
      // Clean drops: red, blue, green. 0.9 picks the third (green), then 0 the first left (red).
      const { state, events } = arm(s, config, 0, sequenceRng([0.9, 0]));
      expect(state.pool).toEqual(['dirty', 'blue']);
      expect(state).toMatchObject({ petUses: 0, guarding: 0 });
      expect(events).toEqual([
        { type: 'petActed', pet: 'scrape', enemy: 0 },
        { type: 'petArmed', enemy: 0, eaten: ['green', 'red'] },
      ]);
    });

    it('refuses to arm without Scrape, twice, on a defeated enemy, on a Block or Heal, or with too few clean drops', () => {
      const config = scrapeConfig({ enemies: [hitter, calm] });
      const s = withState(start(config), { pool: ['red', 'blue', 'green', 'red'] });
      const error = (state: BattleState, target: number, cfg = config) => {
        const result = applyAction(state, { type: 'armPet', target }, cfg, noopRng);
        return result.ok ? null : result.error;
      };
      expect(error(s, 0, testConfig({ enemies: [hitter, calm] }))).toBe('pet_unavailable');
      expect(error(s, 1)).toBe('not_guardable');
      expect(error(patchEnemy(s, { hp: 0 }, 0), 0)).toBe('invalid_target');
      expect(error(s, 5)).toBe('invalid_target');
      expect(error(withState(s, { pool: ['red', 'dirty', 'dirty'] }), 0)).toBe('missing_colors');
      expect(error(arm(s, config).state, 0)).toBe('pet_unavailable');
    });

    it("absorbs a guarded attack, and only that enemy's", () => {
      const config = scrapeConfig({ enemies: [hitter, hitter] });
      const armed = arm(withState(start(config), { pool: ['red', 'blue'] }), config, 1).state;
      const { state, events } = act(armed, { type: 'endTurn' }, config);
      expect(events.filter((e) => e.type === 'damaged')).toEqual([
        { type: 'damaged', target: 'player', amount: 6, blocked: 0, source: 'attack' },
      ]);
      const second = events.findIndex((e) => e.type === 'enemyIntent' && e.enemy === 1);
      expect(events.slice(second + 1, second + 3)).toEqual([
        { type: 'petActed', pet: 'scrape', enemy: 1 },
        { type: 'petGuarded', enemy: 1 },
      ]);
      expect(state.player.hp).toBe(20 - 6);
      expect(state).toMatchObject({ guarding: null, petUses: 0 });
      // The enemy still acted: its intent moved on.
      expect(state.enemies[1]!.intentIndex).toBe(1);
    });

    it("absorbs only a multi-hit attack's first hit, before Block", () => {
      const triple: EnemyDefinition = { id: 'triple', maxHp: 30, intents: [{ type: 'attack', amount: 3, hits: 3 }] };
      const config = scrapeConfig({ enemies: [triple] });
      const armed = arm(withState(start(config), { pool: ['red', 'blue'] }), config).state;
      const blocked = { ...armed, player: { ...armed.player, block: 2 } };
      const { state, events } = act(blocked, { type: 'endTurn' }, config);
      expect(events.filter((e) => e.type === 'damaged')).toEqual([
        { type: 'damaged', target: 'player', amount: 1, blocked: 2, source: 'attack' },
        { type: 'damaged', target: 'player', amount: 3, blocked: 0, source: 'attack' },
      ]);
      expect(state.player.hp).toBe(20 - 4);
    });

    it('absorbs a whole Poison, Burn, or Stain (the Stain draws nothing)', () => {
      for (const intent of [{ type: 'poison', stacks: 3 }, { type: 'burn' }, { type: 'stain' }] as const) {
        const enemy: EnemyDefinition = { id: 'foe', maxHp: 30, intents: [intent] };
        const config = scrapeConfig({ enemies: [enemy] });
        const armed = arm(withState(start(config), { pool: ['red', 'blue'] }), config).state;
        const rng = countingRng();
        const result = applyAction(armed, { type: 'endTurn' }, config, rng);
        if (!result.ok) throw new Error(result.error);
        expect(result.events.map((e) => e.type)).not.toContain('statusApplied');
        expect(result.events.map((e) => e.type)).not.toContain('stained');
        expect(result.events).toContainEqual({ type: 'petGuarded', enemy: 0 });
        expect(result.state.player.statuses).toEqual({ poison: 0, burn: 0 });
        // Only the next roll's three dice drew.
        expect(rng.draws()).toBe(3);
      }
    });

    it('comes back when the guarded enemy is Silenced, and can be armed again (eating 2 more drops)', () => {
      const config = scrapeConfig();
      const armed = patchEnemy(arm(withState(start(config), { pool: ['red', 'blue'] }), config).state, { silenced: true });
      const { state, events } = act(armed, { type: 'endTurn' }, config);
      expect(events).toContainEqual({ type: 'petGuardBack', enemy: 0 });
      expect(events.map((e) => e.type)).not.toContain('petGuarded');
      expect(state).toMatchObject({ guarding: null, petUses: 1 });
      // The eaten drops stay spent: only the new roll is in the pool.
      expect(state.pool).toEqual(['red', 'blue', 'green']);
      const again = arm(state, config);
      expect(again.state).toMatchObject({ guarding: 0, petUses: 0, pool: ['green'] });
    });

    it('comes back when the guarded enemy is defeated first, by a spell or by a tick', () => {
      const config = scrapeConfig({ enemies: [hitter, hitter] });
      const armed = arm(withState(start(config), { pool: ['red', 'blue', 'red'] }), config, 0).state;
      // Killed by a spell during your turn: the guard comes back at the enemy step.
      const killed = act(patchEnemy(armed, { hp: 5 }, 0), { type: 'trigger', attackId: 'hit', target: 0 }, config).state;
      expect(killed.guarding).toBe(0);
      const byHit = act(killed, { type: 'endTurn' }, config);
      expect(byHit.events).toContainEqual({ type: 'petGuardBack', enemy: 0 });
      expect(byHit.state).toMatchObject({ guarding: null, petUses: 1 });
      // Killed by its Poison tick at the end of the turn.
      const poisoned = patchEnemy(armed, { hp: 2, statuses: { poison: 3, burn: 0 } }, 0);
      const byTick = act(poisoned, { type: 'endTurn' }, config);
      expect(byTick.events).toContainEqual({ type: 'petGuardBack', enemy: 0 });
      expect(byTick.state).toMatchObject({ guarding: null, petUses: 1, phase: 'player' });
      // The other enemy's hit still lands.
      expect(byTick.state.player.hp).toBe(20 - 6);
    });

    it('is ready again when the next fight starts, even after a fight won with it armed', () => {
      const config = scrapeConfig();
      const armed = arm(withState(start(config), { pool: ['red', 'blue', 'red'] }), config).state;
      const won = act(patchEnemy(armed, { hp: 5 }), { type: 'trigger', attackId: 'hit' }, config).state;
      expect(won.phase).toBe('victory');
      expect(applyAction(won, { type: 'armPet', target: 0 }, config, noopRng)).toMatchObject({ ok: false, error: 'battle_over' });
      expect(start(config)).toMatchObject({ petUses: 1, guarding: null });
    });

    it('has no uses without Scrape', () => {
      expect(start(testConfig())).toMatchObject({ petUses: 0, guarding: null, petMeter: 0 });
    });
  });
});

describe('Fury (Milestone 22.4)', () => {
  it('adds nothing before turn 30, then 1 more per hit each turn', () => {
    const status = testConfig().status;
    expect([1, 29, 30, 31, 35].map((turn) => furyBonus(turn, status))).toEqual([0, 0, 1, 2, 6]);
  });

  it("raises an Attack intent's amount, as shown and as dealt, and says so as the turn starts", () => {
    const config = testConfig();
    const late = withState(start(config), { turn: 29 });
    expect(getEnemyIntent(late, config, 0)).toEqual({ type: 'attack', amount: 6 });
    const { state, events } = act(late, { type: 'endTurn' }, config);
    expect(state.turn).toBe(30);
    expect(events).toContainEqual({ type: 'fury', bonus: 1 });
    expect(getEnemyIntent(state, config, 0)).toEqual({ type: 'attack', amount: 7 });
    const hp = state.player.hp;
    const next = act(state, { type: 'endTurn' }, config);
    expect(next.state.player.hp).toBe(hp - 7);
    expect(next.events).toContainEqual({ type: 'fury', bonus: 2 });
  });

  it('leaves intents that are not Attacks alone', () => {
    const config = testConfig({ enemies: [{ id: 'wall', maxHp: 30, intents: [{ type: 'block', amount: 5 }] }] });
    expect(getEnemyIntent(withState(start(config), { turn: 40 }), config, 0)).toEqual({ type: 'block', amount: 5 });
  });
});
