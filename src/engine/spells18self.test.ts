import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_GOALS } from '../data/achievements';
import { TERTIARY_ATTACKS } from '../data/attacks';
import { defaultRunConfig } from '../data/run';
import { runAchievements } from './achievements';
import { applyAction, cleanableFaces, createBattle } from './battle';
import { applyRunAction, createRun, stainRecords, stainsFromEvents } from './run';
import { botAction } from './testBot';
import { DUMMY, fixedDie, noopRng, patchEnemy, sequenceRng, testConfig, testPet, withState } from './testUtils';
import type {
  AttackDefinition,
  BattleAction,
  BattleConfig,
  BattleState,
  Color,
  DieDefinition,
  EnemyDefinition,
  Rng,
  RunConfig,
  RunState,
} from './types';

// The Milestone 18 spells for you (RULES.md §2): Amp up, Tidal Recycle, Reroll, Echo Cast, Spike
// Chestplate, Sanctuary. The test config: player 20 HP, Dummy 30 HP attacking for 6 every turn,
// max pool 6, ampMultiplier 2. Dice roll red/blue/green. `hit` deals 5 for Red.

const base = testConfig();
const HIT_PLUS: AttackDefinition = {
  id: 'hit',
  cost: { red: 1 },
  effects: [{ type: 'damage', amount: 5 }],
  upgrade: { effects: [{ type: 'damage', amount: 7 }] },
};
const config: BattleConfig = {
  ...base,
  attacks: [HIT_PLUS, ...base.attacks.filter((a) => a.id !== 'hit'), ...Object.values(TERTIARY_ATTACKS)],
};
const plus = (id: keyof typeof TERTIARY_ATTACKS, cfg: BattleConfig = config): BattleConfig => ({
  ...cfg,
  attacks: cfg.attacks.map((a) => (a.id === id ? { ...a, effects: TERTIARY_ATTACKS[id].upgrade.effects, upgraded: true as const } : a)),
});

function start(cfg: BattleConfig = config, rng: Rng = noopRng): BattleState {
  return createBattle(cfg, rng).state;
}

function act(state: BattleState, action: BattleAction, cfg: BattleConfig = config, rng: Rng = noopRng) {
  const result = applyAction(state, action, cfg, rng);
  if (!result.ok) throw new Error(`Action failed: ${result.error}`);
  return result;
}

const cast = (state: BattleState, attackId: string, cfg?: BattleConfig, rng?: Rng, target?: number) =>
  act(state, { type: 'trigger', attackId, target }, cfg, rng);
const endTurn = (state: BattleState, cfg?: BattleConfig, rng?: Rng) => act(state, { type: 'endTurn' }, cfg, rng);
const refusal = (state: BattleState, attackId: string, cfg: BattleConfig = config, target?: number) => {
  const result = applyAction(state, { type: 'trigger', attackId, target }, cfg, noopRng);
  expect(result.state).toBe(state);
  return result.ok ? null : result.error;
};
const withPool = (state: BattleState, pool: Color[]) => withState(state, { pool });

describe('Amp up', () => {
  it('Amps you; your next spell has its numbers doubled, then Amped is used up', () => {
    const amped = cast(withPool(start(), ['yellow', 'blue', 'red', 'red']), 'ampUp');
    expect(amped.state.amped).toBe(true);
    expect(amped.events).toContainEqual({ type: 'statusApplied', target: 'player', status: 'amped', stacks: 1 });

    const hit = cast(amped.state, 'hit');
    expect(hit.state.enemies[0]!.hp).toBe(20);
    expect(hit.state.amped).toBe(false);
    expect(hit.events).toContainEqual({ type: 'statusEnded', target: 'player', status: 'amped' });
    expect(cast(hit.state, 'hit').state.enemies[0]!.hp).toBe(15);
  });

  it("doesn't double itself, lasts across turns until you cast, and Amp up+ adds Block", () => {
    const { state } = cast(withPool(start(plus('ampUp')), ['yellow', 'blue']), 'ampUp', plus('ampUp'));
    expect(state).toMatchObject({ amped: true, player: { block: 4 } });
    const next = endTurn(state, plus('ampUp')).state;
    expect(next.amped).toBe(true);
  });

  it('a charged Hum and Amped both apply to one spell (×4)', () => {
    const hum = { ...config, pet: testPet('hum', { meterSize: 1, spellMultiplier: 2, stingHp: 1 }) };
    const s = withState(start(hum), { pool: ['red'], amped: true, petMeter: 1 });
    const { state, events } = cast(s, 'hit', hum);
    expect(state.enemies[0]!.hp).toBe(10);
    expect(state).toMatchObject({ amped: false, petMeter: 0 });
    expect(events.filter((e) => e.type === 'petActed' || e.type === 'statusEnded')).toHaveLength(2);
  });

  it("doubles Steam Forge's Block per Burn stack, not Scare's length", () => {
    const forge = withState(patchEnemy(start(), { statuses: { poison: 0, burn: 2 } }), { pool: ['amber', 'blue'], amped: true });
    expect(cast(forge, 'steamForge').state.player.block).toBe(12);
    const scare = withState(start(), { pool: ['yellow', 'black'], amped: true });
    expect(cast(scare, 'scare').state.enemies[0]!.scared).toBe(1);
  });
});

describe('Tidal Recycle', () => {
  it('deals 8 damage, then adds 2 drops drawn among Green, Black, and Blue', () => {
    const { state, events } = cast(withPool(start(), ['teal', 'blue']), 'tidalRecycle', config, sequenceRng([0, 0.5]));
    expect(state.enemies[0]!.hp).toBe(22);
    expect(state.pool).toEqual(['green', 'black']);
    expect(events).toContainEqual({ type: 'recycled', added: ['green', 'black'], discarded: [] });
  });

  it('drops that don’t fit are lost; Amped doubles the damage, not the drops; the + form adds a drop', () => {
    const full = withPool(start(), ['teal', 'blue', 'red', 'red', 'red', 'red', 'red']);
    const { state, events } = cast(full, 'tidalRecycle', config, sequenceRng([0.9]));
    expect(state.pool).toHaveLength(6);
    expect(events).toContainEqual({ type: 'recycled', added: ['blue'], discarded: ['blue'] });

    const amped = cast(withState(start(), { pool: ['teal', 'blue'], amped: true }), 'tidalRecycle');
    expect(amped.state.enemies[0]!.hp).toBe(14);
    expect(amped.state.pool).toHaveLength(2);
    expect(cast(withPool(start(), ['teal', 'blue']), 'tidalRecycle', plus('tidalRecycle')).state.pool).toHaveLength(3);
  });
});

describe('Reroll', () => {
  it('throws away every clean drop, keeps Dirty ones, and rolls every die again (not a new turn)', () => {
    const s = withState(start(), { pool: ['violet', 'dirty', 'red', 'cyan'], player: { ...start().player, block: 5 } });
    const { state, events } = cast(s, 'reroll');
    expect(state.pool).toEqual(['dirty', 'red', 'blue', 'green']);
    expect(events).toContainEqual({
      type: 'rerolled',
      thrown: ['red', 'cyan'],
      colors: ['red', 'blue', 'green'],
      faces: [0, 0, 0],
      discarded: [],
    });
    expect(events.some((e) => e.type === 'rolled')).toBe(false);
    expect(state).toMatchObject({ turn: s.turn, player: { block: 5 } });
  });

  it('Reroll+ also gives 4 Block', () => {
    expect(cast(withPool(start(), ['violet']), 'reroll', plus('reroll')).state.player.block).toBe(4);
  });
});

describe('Echo Cast', () => {
  it("can't be cast before another spell this turn; then casts the last one again, free", () => {
    const s = withPool(start(), ['red', 'violet', 'white']);
    expect(refusal(s, 'echoCast')).toBe('echo_nothing');
    const hit = cast(s, 'hit').state;
    const { state, events } = cast(hit, 'echoCast');
    expect(state.enemies[0]!.hp).toBe(20);
    expect(state.pool).toEqual([]);
    expect(events).toContainEqual({ type: 'echoed', attackId: 'hit', upgraded: false, target: 0 });
  });

  it('never copies Echo Cast: a second Echo Cast copies the same spell; the turn ending forgets it', () => {
    let s = withPool(start(), ['red', 'violet', 'white', 'violet', 'white']);
    s = cast(s, 'hit').state;
    s = cast(s, 'echoCast').state;
    s = cast(s, 'echoCast').state;
    expect(s.enemies[0]!.hp).toBe(15);
    expect(s.lastCast).toBe('hit');
    const next = endTurn(s).state;
    expect(next.lastCast).toBeNull();
    expect(refusal(withPool(next, ['violet', 'white']), 'echoCast')).toBe('echo_nothing');
  });

  it('Echo Cast+ casts the copy in its + form; the copy uses up Amped', () => {
    let s = withPool(start(plus('echoCast')), ['red', 'violet', 'white']);
    s = cast(s, 'hit', plus('echoCast')).state;
    const { state, events } = cast(withState(s, { amped: true }), 'echoCast', plus('echoCast'));
    expect(events).toContainEqual({ type: 'echoed', attackId: 'hit', upgraded: true, target: 0 });
    expect(state.enemies[0]!.hp).toBe(25 - 14);
    expect(state.amped).toBe(false);
  });

  it("follows the copy's rules: refused at a Scared enemy, or where the copy itself would be", () => {
    const two = { ...config, enemies: [DUMMY, DUMMY] };
    let s = withPool(start(two), ['red', 'violet', 'white', 'yellow', 'black']);
    s = cast(s, 'hit', two, noopRng, 0).state;
    s = patchEnemy(s, { scared: 1 }, 1);
    expect(refusal(s, 'echoCast', two, 1)).toBe('untouchable');
    // A copy of a spell on you can still be cast while every enemy is Scared.
    let guard = withPool(start(), ['blue', 'violet', 'white']);
    guard = patchEnemy(cast(guard, 'guard').state, { scared: 1 });
    expect(cast(guard, 'echoCast').state.player.block).toBe(8);
  });

  it("feeds no Hum meter with the copy (Echo Cast's own cost is what's spent)", () => {
    const hum = { ...config, pet: testPet('hum', { meterSize: 3, spellMultiplier: 2, stingHp: 1 }), petColor: 'purple' as const };
    let s = withPool(start(hum), ['purple', 'violet', 'white']);
    s = cast(s, 'blast', hum).state;
    expect(s.petMeter).toBe(1);
    expect(cast(s, 'echoCast', hum).state.petMeter).toBe(1);
  });
});

describe('Spike Chestplate', () => {
  it('deals each enemy Attack hit back to its attacker until your next turn starts', () => {
    const { state } = cast(withPool(start(), ['silver']), 'spikeChestplate');
    expect(state.spikes).toBe(true);
    const turn = endTurn(state);
    expect(turn.state.player.hp).toBe(14);
    expect(turn.state.enemies[0]!.hp).toBe(24);
    expect(turn.events).toContainEqual({ type: 'spiked', enemy: 0 });
    expect(turn.events).toContainEqual({ type: 'statusEnded', target: 'player', status: 'spikes' });
    expect(turn.state.spikes).toBe(false);
    // They're gone: the next Attack isn't dealt back.
    expect(endTurn(turn.state).state.enemies[0]!.hp).toBe(24);
  });

  it('deals back the damage after Chill and before your Block; Spike Chestplate+ adds 5 Block', () => {
    const chilled = patchEnemy(withPool(start(plus('spikeChestplate')), ['silver']), { chilled: true });
    const { state } = cast(chilled, 'spikeChestplate', plus('spikeChestplate'));
    expect(state.player.block).toBe(5);
    const turn = endTurn(state, plus('spikeChestplate')).state;
    expect(turn.enemies[0]!.hp).toBe(27);
    expect(turn.player.hp).toBe(20);
  });

  it("a kill pays the Bounty and stops the attacker's other hits; Poison isn't dealt back", () => {
    const twin: EnemyDefinition = { id: 'twin', maxHp: 30, intents: [{ type: 'attack', amount: 3, hits: 3 }] };
    const cfg = { ...config, enemies: [twin] };
    const s = patchEnemy(withState(start(cfg), { spikes: true }), { hp: 3, bounty: 1 });
    const { state, events } = endTurn(s, cfg);
    expect(state.phase).toBe('victory');
    expect(state.player.hp).toBe(17);
    expect(events).toContainEqual({ type: 'goldGained', amount: 3, source: 'bounty', enemy: 0 });

    const venom: EnemyDefinition = { id: 'venom', maxHp: 30, intents: [{ type: 'poison', stacks: 2 }] };
    const poisoner = { ...config, enemies: [venom] };
    expect(endTurn(withState(start(poisoner), { spikes: true }), poisoner).state.enemies[0]!.hp).toBe(30);
  });

  it("isn't dealt back for a hit that defeats you, so the fight is lost, not won at 0 HP", () => {
    const s = patchEnemy(withState(start(), { spikes: true, player: { ...start().player, hp: 4 } }), { hp: 5 });
    const { state, events } = endTurn(s);
    expect(state.phase).toBe('defeat');
    expect(state.enemies[0]!.hp).toBe(5);
    expect(events.some((e) => e.type === 'spiked')).toBe(false);
  });

  it("isn't dealt back for a hit Scrape absorbs", () => {
    const twin: EnemyDefinition = { id: 'twin', maxHp: 30, intents: [{ type: 'attack', amount: 3, hits: 2 }] };
    const cfg = { ...config, enemies: [twin], pet: testPet('scrape', { usesPerFight: 1, dropsEaten: 0 }) };
    let s = withState(start(cfg), { spikes: true });
    s = act(s, { type: 'armPet', target: 0 }, cfg).state;
    expect(endTurn(s, cfg).state.enemies[0]!.hp).toBe(27);
  });
});

describe('Sanctuary', () => {
  const dirtyDice: DieDefinition[] = [{ id: 'd', faces: ['dirty', 'blue', 'dirty'] }];
  const stained = { ...config, dice: dirtyDice, stains: [{ dieIndex: 0, faceIndex: 0, from: 'red' as Color }, { dieIndex: 0, faceIndex: 2, from: 'green' as Color }] };

  it('cleanses, heals 6, and cleans 1 Dirty face back to its color before the Stain', () => {
    const hurt = withState(start(stained), {
      pool: ['silver', 'pink'],
      player: { ...start(stained).player, hp: 10, statuses: { poison: 3, burn: 2 } },
    });
    const { state, events } = cast(hurt, 'sanctuary', stained, sequenceRng([0.9]));
    expect(state.player).toMatchObject({ hp: 16, statuses: { poison: 0, burn: 0 } });
    expect(events).toContainEqual({ type: 'cleaned', die: 0, face: 2, to: 'green' });
  });

  it('Sanctuary+ heals 9 and cleans 2 faces; with no Dirty face, its cleaning does nothing', () => {
    const { events } = cast(withPool(start(plus('sanctuary', stained)), ['silver', 'pink']), 'sanctuary', plus('sanctuary', stained));
    expect(events.filter((e) => e.type === 'cleaned')).toHaveLength(2);
    const clean = cast(withPool(start(), ['silver', 'pink']), 'sanctuary');
    expect(clean.events.some((e) => e.type === 'cleaned')).toBe(false);
  });

  it('only faces whose color before the Stain is known can be cleaned (the latest record wins)', () => {
    const records = [
      { dieIndex: 0, faceIndex: 0, from: 'red' as Color },
      { dieIndex: 0, faceIndex: 0, from: 'white' as Color },
    ];
    expect(cleanableFaces(dirtyDice, records)).toEqual([{ dieIndex: 0, faceIndex: 0, from: 'white' }]);
  });
});

describe('Milestone 18 spells for you in a run', () => {
  const STAINER: EnemyDefinition = { id: 'stainer', maxHp: 60, intents: [{ type: 'stain' }, { type: 'attack', amount: 1 }] };

  function runWith(enemies: EnemyDefinition[], dice: DieDefinition[]): RunConfig {
    const defaults = defaultRunConfig();
    return {
      ...defaults,
      battle: { ...defaults.battle, attacks: [...defaults.battle.attacks] },
      startingDice: dice,
      map: null,
      encounters: [{ kind: 'boss', act: 1, groups: [enemies] }],
    };
  }

  function runAct(run: RunState, action: BattleAction, cfg: RunConfig, rng: Rng = noopRng) {
    const result = applyRunAction(run, { type: 'battle', action }, cfg, rng);
    if (!result.ok) throw new Error(`Run action failed: ${result.error}`);
    return result;
  }

  it('the run remembers a Stained face’s color, and Sanctuary puts it back for the rest of the run', () => {
    const cfg = runWith([STAINER], [{ id: 'd', faces: ['red', 'blue'] }, fixedDie('red')]);
    let run = createRun(cfg, noopRng).state;
    run = runAct(run, { type: 'endTurn' }, cfg).state;
    expect(run.dice[0]!.faces).toEqual(['dirty', 'blue']);
    expect(run.stains).toEqual([{ dieIndex: 0, faceIndex: 0, from: 'red' }]);

    run = { ...run, battle: { ...run.battle!, pool: ['silver', 'pink'] } };
    const result = runAct(run, { type: 'trigger', attackId: 'sanctuary' }, cfg);
    expect(result.state.dice[0]!.faces).toEqual(['red', 'blue']);
    expect(result.state.stains).toEqual([]);
  });

  it('a Stain record is dropped once its face is no longer Dirty, and a face stained again keeps its newest color', () => {
    const dice: DieDefinition[] = [{ id: 'd', faces: ['dirty', 'blue'] }];
    const stains = [{ dieIndex: 0, faceIndex: 0, from: 'red' as Color }];
    expect(stainRecords(stains, [], [{ id: 'd', faces: ['white', 'blue'] }])).toEqual([]);
    const again = [{ type: 'stained' as const, enemy: 0, die: 0, face: 0, from: 'gold' as Color }];
    expect(stainRecords(stains, again, dice)).toEqual([{ dieIndex: 0, faceIndex: 0, from: 'gold' }]);
    const cleaned = [{ type: 'cleaned' as const, die: 0, face: 0, to: 'red' as Color }];
    expect(stainsFromEvents(dice, cleaned)[0]!.faces).toEqual(['red', 'blue']);
  });

  it("paint Reroll throws away or Tidal Recycle adds isn't counted as spent", () => {
    const cfg = runWith([DUMMY], [fixedDie('red')]);
    const run = createRun(cfg, noopRng).state;
    const rerolled = runAct({ ...run, battle: { ...run.battle!, pool: ['violet', 'blue', 'blue'] } }, { type: 'trigger', attackId: 'reroll' }, cfg);
    expect(rerolled.state.stats.colorsSpent).toEqual({ violet: 1 });
    const recycled = runAct(
      { ...run, battle: { ...run.battle!, pool: ['teal', 'blue'] } },
      { type: 'trigger', attackId: 'tidalRecycle' },
      cfg,
      sequenceRng([0.9]),
    );
    expect(recycled.state.battle!.pool).toEqual(['blue', 'blue']);
    expect(recycled.state.stats.colorsSpent).toEqual({ teal: 1, blue: 1 });
  });

  describe('achievements', () => {
    const goals = ACHIEVEMENT_GOALS;

    it('Fortress counts Block an Amped spell doubles', () => {
      const cfg = runWith([DUMMY], [fixedDie('red')]);
      const before = createRun(cfg, noopRng).state;
      // Tidal Wall's 10 Block, doubled, on top of 30: 50.
      const amped = { ...before, battle: { ...before.battle!, pool: ['blue', 'blue'] as Color[], amped: true, player: { ...before.battle!.player, block: goals.block - 20 } } };
      const action = { type: 'battle' as const, action: { type: 'trigger' as const, attackId: 'tidalWall' } };
      const { state, events } = runAct(amped, action.action, cfg);
      expect(state.battle!.player.block).toBe(goals.block);
      expect(runAchievements({ before: amped, after: state, action, events }, cfg, goals)).toContain('fortress');
      const unamped = { ...amped, battle: { ...amped.battle!, amped: false } };
      const plain = runAct(unamped, action.action, cfg);
      expect(runAchievements({ before: unamped, after: plain.state, action, events: plain.events }, cfg, goals)).not.toContain('fortress');
    });

    it('Clean Slate counts what Sanctuary cleanses', () => {
      const cfg = runWith([DUMMY], [fixedDie('red')]);
      const before = createRun(cfg, noopRng).state;
      const sick = { ...before, battle: { ...before.battle!, pool: ['silver', 'pink'] as Color[], player: { ...before.battle!.player, statuses: { poison: 3, burn: 2 } } } };
      const action = { type: 'battle' as const, action: { type: 'trigger' as const, attackId: 'sanctuary' } };
      const { state, events } = runAct(sick, action.action, cfg);
      expect(runAchievements({ before: sick, after: state, action, events }, cfg, goals)).toContain('clean_slate');
    });

    it("The Hard Way: an Echo Cast+ copy is a + cast, so a boss won that way doesn't earn it", () => {
      const weak: EnemyDefinition = { id: 'weak', maxHp: 1, intents: [{ type: 'attack', amount: 1 }] };
      const cfg = runWith([weak, weak], [fixedDie('red')]);
      const red = cfg.battle.attacks.find((a) => a.cost.red === 1 && Object.keys(a.cost).length === 1 && a.effects.every((e) => e.type === 'damage' && !('area' in e)))!;
      const spell = (run: RunState, attackId: string, target: number) => {
        const action = { type: 'battle' as const, action: { type: 'trigger' as const, attackId, target } };
        const result = runAct(run, action.action, cfg);
        return { ...result, earned: runAchievements({ before: run, after: result.state, action, events: result.events }, cfg, goals) };
      };
      const start = createRun(cfg, noopRng).state;
      const pooled = { ...start, battle: { ...start.battle!, pool: ['red', 'violet', 'white'] as Color[] } };
      const first = spell(pooled, red.id, 0);
      const plain = spell(first.state, 'echoCast', 1);
      expect(plain.earned).toContain('the_hard_way');
      const upgraded = spell({ ...first.state, upgradedSpells: ['echoCast'] }, 'echoCast', 1);
      expect(upgraded.events).toContainEqual({ type: 'echoed', attackId: red.id, upgraded: true, target: 1 });
      expect(upgraded.earned).not.toContain('the_hard_way');
    });
  });

  it('the bot casts the new spells where they help', () => {
    const defaults = defaultRunConfig();
    const move = (pool: Color[], patch: Partial<BattleState> = {}, enemies: EnemyDefinition[] = [DUMMY]) => {
      const cfg = { ...defaults, map: null, encounters: [{ kind: 'normal' as const, act: 1, groups: [enemies] }] };
      const { state } = createRun(cfg, noopRng);
      return botAction({ ...state, battle: { ...state.battle!, pool, ...patch } }, cfg);
    };
    const trigger = (attackId: string) => expect.objectContaining({ action: expect.objectContaining({ type: 'trigger', attackId }) });
    expect(move(['silver'])).toEqual(trigger('spikeChestplate'));
    expect(move(['violet', 'white'])).not.toEqual(trigger('echoCast'));
    expect(move(['violet'])).toEqual(trigger('reroll'));
    // A pool already full of paint for strong spells isn't thrown away.
    expect(move(['violet', 'red', 'red', 'red', 'blue', 'blue', 'blue', 'green', 'green', 'green'])).not.toEqual(trigger('reroll'));
  });
});
