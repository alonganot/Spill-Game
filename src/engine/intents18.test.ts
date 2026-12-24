import { describe, expect, it } from 'vitest';
import { TERTIARY_ATTACKS } from '../data/attacks';
import { defaultRunConfig } from '../data/run';
import { applyAction, armPetError, createBattle, draggedDice, firstTargetableEnemy, scramblePool } from './battle';
import { battleConfigFor } from './run';
import { applyRunAction, createRun } from './run';
import { createSeededRng } from './rng';
import { botAction } from './testBot';
import { countingRng, DUMMY, noopRng, patchEnemy, sequenceRng, testConfig, testPet, withState } from './testUtils';
import type { AttackDefinition, BattleAction, BattleConfig, BattleEvent, BattleState, Color, EnemyDefinition, Rng } from './types';

// The Milestone 18 enemy intents (RULES.md §3): Drag, Hide, Scramble, and Thorns, with the skips,
// Chill, Confuse, Scapegoat, and Scrape; and Pyroclasm's Burns landing as one application.
// The test config: player 20 HP, dice fixed Red/Blue/Green, Dummy 30 HP attacking for 6, thornsShare 0.5.

const SPLASH: AttackDefinition = { id: 'splash', cost: { blue: 1 }, effects: [{ type: 'damage', amount: 3, area: true }] };
const base = testConfig();
const config: BattleConfig = { ...base, attacks: [...base.attacks, SPLASH, ...Object.values(TERTIARY_ATTACKS)] };

const DRAGGER: EnemyDefinition = { id: 'dragger', maxHp: 30, intents: [{ type: 'drag' }] };
const HIDER: EnemyDefinition = { id: 'hider', maxHp: 30, intents: [{ type: 'hide' }, { type: 'attack', amount: 6 }] };
const THORNY: EnemyDefinition = { id: 'thorny', maxHp: 30, intents: [{ type: 'thorns' }] };
const SCRAMBLER: EnemyDefinition = { id: 'scrambler', maxHp: 30, intents: [{ type: 'scramble', drops: 2 }] };
const BRUTE: EnemyDefinition = { id: 'brute', maxHp: 30, intents: [{ type: 'attack', amount: 7 }] };

const fight = (...enemies: EnemyDefinition[]): BattleConfig => ({ ...config, enemies });

function start(cfg: BattleConfig, rng: Rng = noopRng): BattleState {
  return createBattle(cfg, rng).state;
}

function act(state: BattleState, action: BattleAction, cfg: BattleConfig, rng: Rng = noopRng) {
  const result = applyAction(state, action, cfg, rng);
  if (!result.ok) throw new Error(`Action failed: ${result.error}`);
  return result;
}

const cast = (state: BattleState, attackId: string, cfg: BattleConfig, target?: number) => act(state, { type: 'trigger', attackId, target }, cfg);
const endTurn = (state: BattleState, cfg: BattleConfig, rng?: Rng) => act(state, { type: 'endTurn' }, cfg, rng);
const ofType = <T extends BattleEvent['type']>(events: readonly BattleEvent[], type: T) =>
  events.filter((e): e is Extract<BattleEvent, { type: T }> => e.type === type);
const scrape = testPet('scrape', { usesPerFight: 1, dropsEaten: 1 });

describe('Drag', () => {
  it('leaves one die out of your next roll (drawn first), then is used up', () => {
    const cfg = fight(DRAGGER);
    const { state, events } = endTurn(start(cfg), cfg);
    expect(events).toContainEqual({ type: 'statusApplied', target: 'player', status: 'dragged', stacks: 1 });
    expect(events).toContainEqual({ type: 'statusEnded', target: 'player', status: 'dragged' });
    expect(ofType(events, 'rolled')).toEqual([{ type: 'rolled', colors: ['blue', 'green'], faces: [0, 0], discarded: [], dragged: [0] }]);
    expect(state.pool).toEqual(['red', 'blue', 'green', 'blue', 'green']);
    expect(state.dragged).toBe(0);
  });

  it('adds up, but always leaves one die to roll', () => {
    const cfg = fight(DRAGGER, DRAGGER, DRAGGER);
    const { events } = endTurn(start(cfg), cfg);
    expect(ofType(events, 'rolled')[0]).toMatchObject({ colors: ['green'], dragged: [0, 1] });
  });

  it('draws nothing without a Drag', () => {
    const rng = countingRng();
    expect(draggedDice(3, 0, rng)).toEqual([]);
    expect(rng.draws()).toBe(0);
    expect(draggedDice(3, 2, sequenceRng([0.99, 0]))).toEqual([0, 2]);
  });

  it("doesn't apply to Reroll: it waits for the next turn's roll", () => {
    const cfg = fight(DUMMY);
    const dragged = withState(start(cfg), { pool: ['violet'], dragged: 1 });
    const rerolled = cast(dragged, 'reroll', cfg);
    expect(ofType(rerolled.events, 'rerolled')[0]!.colors).toEqual(['red', 'blue', 'green']);
    expect(rerolled.state.dragged).toBe(1);
    expect(ofType(endTurn(rerolled.state, cfg).events, 'rolled')[0]).toMatchObject({ dragged: [0] });
  });

  it('is skipped when Silenced, Slowed, or Scared', () => {
    const cfg = fight(DRAGGER);
    for (const patch of [{ silenced: true }, { slowed: true }, { scared: 1 }]) {
      const { state, events } = endTurn(patchEnemy(start(cfg), patch), cfg);
      expect(ofType(events, 'enemySkipped')).toHaveLength(1);
      expect(ofType(events, 'rolled')[0]!.dragged).toBeUndefined();
      expect(state.dragged).toBe(0);
    }
  });

  it('fizzles when Confused, and Chill does nothing to it but is used up', () => {
    const cfg = fight(DRAGGER);
    const { state, events } = endTurn(patchEnemy(start(cfg), { confused: true, chilled: true }), cfg);
    expect(events).toContainEqual({ type: 'fizzled', enemy: 0 });
    expect(ofType(events, 'statusApplied')).toEqual([]);
    expect(ofType(events, 'rolled')[0]!.dragged).toBeUndefined();
    expect(state.enemies[0]).toMatchObject({ confused: false, chilled: false });
  });

  it('Scrape can guard against it: the Drag does nothing', () => {
    const cfg = { ...fight(DRAGGER), pet: scrape };
    expect(armPetError(start(cfg), cfg, 0)).toBeNull();
    const armed = act(start(cfg), { type: 'armPet', target: 0 }, cfg).state;
    const { events } = endTurn(armed, cfg);
    expect(events).toContainEqual({ type: 'petGuarded', enemy: 0 });
    expect(ofType(events, 'rolled')[0]!.dragged).toBeUndefined();
  });

  it('a Scapegoat never takes it: it still reaches you', () => {
    const cfg = fight(DUMMY, DRAGGER);
    const { events } = endTurn(patchEnemy(start(cfg), { scapegoat: true }, 0), cfg);
    expect(ofType(events, 'redirected')).toEqual([]);
    expect(ofType(events, 'rolled')[0]!.dragged).toEqual([0]);
  });
});

describe('Hide', () => {
  const cfg = fight(HIDER, DUMMY);
  const hidden = () => endTurn(start(cfg), cfg).state;

  it('makes the enemy untouchable until its next action, which it still takes', () => {
    const s = hidden();
    expect(s.enemies[0]!.hidden).toBe(true);
    expect(applyAction(s, { type: 'trigger', attackId: 'hit', target: 0 }, cfg, noopRng)).toMatchObject({ ok: false, error: 'untouchable' });
    expect(firstTargetableEnemy(s)).toBe(1);
    expect(cast(s, 'hit', cfg).state.enemies.map((e) => e.hp)).toEqual([30, 25]);
    // An area spell passes it by.
    expect(cast(s, 'splash', cfg).state.enemies.map((e) => e.hp)).toEqual([30, 27]);

    // Its Poison still ticks; then its turn comes: Hidden ends and it attacks.
    const { state, events } = endTurn(patchEnemy(s, { statuses: { poison: 2, burn: 0 } }), cfg);
    expect(events).toContainEqual({ type: 'damaged', target: 'enemy', enemy: 0, amount: 2, blocked: 0, source: 'poison' });
    expect(state.enemies[0]!.hidden).toBe(false);
    expect(state.player.hp).toBe(20 - 6 - 6 - 6);
  });

  it('ends when its turn comes even if it skips, and a skipped Hide hides nothing', () => {
    const skipped = endTurn(patchEnemy(hidden(), { silenced: true }), cfg).state;
    expect(skipped.enemies[0]!.hidden).toBe(false);
    expect(endTurn(patchEnemy(start(cfg), { silenced: true }), cfg).state.enemies[0]!.hidden).toBe(false);
  });

  it('happens as normal when Confused, and Confuse clears', () => {
    const { state, events } = endTurn(patchEnemy(start(cfg), { confused: true }), cfg);
    expect(state.enemies[0]).toMatchObject({ hidden: true, confused: false });
    expect(ofType(events, 'confused')).toEqual([]);
  });

  it("isn't guardable by Scrape", () => {
    const pet = { ...cfg, pet: scrape };
    expect(armPetError(start(pet), pet, 0)).toBe('not_guardable');
  });

  it("can't be marked as Scapegoat, and a Scapegoat that Hides sends the others' actions back to you", () => {
    const s = withState(hidden(), { pool: ['silver', 'red'] });
    expect(applyAction(s, { type: 'trigger', attackId: 'scapegoat', target: 0 }, cfg, noopRng)).toMatchObject({ ok: false, error: 'untouchable' });

    const goat = fight(HIDER, BRUTE);
    const { state, events } = endTurn(patchEnemy(start(goat), { scapegoat: true }, 0), goat);
    expect(ofType(events, 'redirected')).toEqual([]);
    expect(state.player.hp).toBe(13);
  });

  it('a Confused action never picks a Hidden enemy (no draw with one choice left)', () => {
    const three = fight(BRUTE, DUMMY, HIDER);
    const s = patchEnemy(patchEnemy(start(three), { confused: true }, 0), { hidden: true }, 2);
    const { events } = endTurn(s, three, sequenceRng([0.99]));
    expect(events).toContainEqual({ type: 'confused', enemy: 0, target: 'enemy', at: 1 });
  });
});

describe('Thorns', () => {
  const cfg = fight(THORNY);
  const thorned = () => endTurn(start(cfg), cfg).state;

  it('deals half of a spell hit back to you, rounded down, through your Block', () => {
    const s = thorned();
    expect(s.enemies[0]!.thorns).toBe(true);
    const { state, events } = cast(s, 'hit', cfg);
    expect(state.enemies[0]!.hp).toBe(25);
    expect(events).toContainEqual({ type: 'thorned', enemy: 0 });
    expect(events).toContainEqual({ type: 'damaged', target: 'player', amount: 2, blocked: 0, source: 'attack' });
    expect(state.player.hp).toBe(18);

    const guarded = cast(cast(s, 'guard', cfg).state, 'hit', cfg).state;
    expect(guarded.player).toMatchObject({ hp: 20, block: 2 });
  });

  it("counts Curse, before the enemy's Block", () => {
    const s = patchEnemy(thorned(), { cursed: true, block: 10 });
    const { state } = cast(s, 'hit', cfg);
    expect(state.enemies[0]!.hp).toBe(30);
    expect(state.player.hp).toBe(16);
  });

  it("doesn't deal back a hit that defeats the enemy", () => {
    const { state, events } = cast(patchEnemy(thorned(), { hp: 5 }), 'hit', cfg);
    expect(ofType(events, 'thorned')).toEqual([]);
    expect(state.player.hp).toBe(20);
    expect(state.phase).toBe('victory');
  });

  it("is dealt back by each Thorned enemy an area spell hits, and by Echo Cast's copy", () => {
    const two = fight(THORNY, THORNY);
    const s = endTurn(start(two), two).state;
    expect(ofType(cast(s, 'splash', two).events, 'thorned')).toHaveLength(2);
    const echoed = cast(cast(withState(s, { pool: ['red', 'violet', 'white'] }), 'hit', two, 0).state, 'echoCast', two, 1);
    expect(ofType(echoed.events, 'thorned')).toEqual([{ type: 'thorned', enemy: 1 }]);
  });

  it('stops the spell once it takes you down: the fight is lost', () => {
    const two = fight(THORNY, THORNY);
    const big: AttackDefinition = { id: 'big', cost: { red: 1 }, effects: [{ type: 'damage', amount: 4, area: true }, { type: 'block', amount: 5 }] };
    const cfgBig = { ...two, attacks: [big] };
    const s = withState(endTurn(start(two), two).state, { player: { hp: 2, maxHp: 20, block: 0, armor: 0, statuses: { poison: 0, burn: 0 } } });
    const { state, events } = cast(s, 'big', cfgBig);
    expect(state.enemies.map((e) => e.hp)).toEqual([26, 30]);
    expect(state.player).toMatchObject({ hp: 0, block: 0 });
    expect(state.phase).toBe('defeat');
    expect(events[events.length - 1]).toEqual({ type: 'defeat' });
  });

  it('ends when its turn comes (a skipped Thorns gives none), and happens as normal when Confused', () => {
    expect(endTurn(patchEnemy(thorned(), { silenced: true }), cfg).state.enemies[0]!.thorns).toBe(false);
    expect(endTurn(patchEnemy(start(cfg), { confused: true }), cfg).state.enemies[0]).toMatchObject({ thorns: true, confused: false });
  });

  it("deals back only your spells: not a Confused enemy's Attack on it", () => {
    const two = fight(BRUTE, THORNY);
    const s = patchEnemy(patchEnemy(start(two), { confused: true }, 0), { thorns: true }, 1);
    const { state, events } = endTurn(s, two);
    expect(state.enemies[1]!.hp).toBe(23);
    expect(ofType(events, 'thorned')).toEqual([]);
    expect(state.player.hp).toBe(20);
  });

  it("isn't guardable by Scrape", () => {
    const pet = { ...cfg, pet: scrape };
    expect(armPetError(start(pet), pet, 0)).toBe('not_guardable');
  });
});

describe('Scramble', () => {
  it('turns up to N distinct clean drops into another base paint, leaving Dirty alone', () => {
    const events: BattleEvent[] = [];
    expect(scramblePool(['red', 'red', 'dirty', 'blue'], 2, ['red', 'blue', 'green'], 0, noopRng, events)).toEqual(['blue', 'blue', 'dirty', 'blue']);
    expect(events).toEqual([
      { type: 'scrambled', enemy: 0, drops: [{ index: 0, from: 'red', to: 'blue' }, { index: 1, from: 'red', to: 'blue' }] },
    ]);
  });

  it('scrambles what it can: a mixed drop turns into any base paint, and with no clean drop nothing changes', () => {
    const events: BattleEvent[] = [];
    expect(scramblePool(['purple'], 2, ['red', 'blue'], 1, sequenceRng([0, 0.99]), events)).toEqual(['blue']);
    expect(scramblePool(['dirty'], 2, ['red'], 1, noopRng, events)).toEqual(['dirty']);
    expect(events).toEqual([
      { type: 'scrambled', enemy: 1, drops: [{ index: 0, from: 'purple', to: 'blue' }] },
      { type: 'scrambled', enemy: 1, drops: [] },
    ]);
  });

  it("uses the run's base paints, on the drops you carry over, before your next roll", () => {
    const cfg = { ...fight(SCRAMBLER), basePaints: ['white', 'black'] as const };
    const { state } = endTurn(start(cfg), cfg);
    expect(state.pool).toEqual(['white', 'white', 'green', 'red', 'blue', 'green']);
  });

  it('fizzles when Confused, is skipped when Silenced, and Scrape absorbs it', () => {
    const cfg = fight(SCRAMBLER);
    const rolled: Color[] = ['red', 'blue', 'green', 'red', 'blue', 'green'];
    const confused = endTurn(patchEnemy(start(cfg), { confused: true }), cfg);
    expect(confused.events).toContainEqual({ type: 'fizzled', enemy: 0 });
    expect(confused.state.pool).toEqual(rolled);
    expect(endTurn(patchEnemy(start(cfg), { silenced: true }), cfg).state.pool).toEqual(rolled);

    const pet = { ...cfg, pet: scrape };
    const armed = act(start(pet), { type: 'armPet', target: 0 }, pet).state;
    const guarded = endTurn(armed, pet);
    expect(ofType(guarded.events, 'scrambled')).toEqual([]);
    expect(guarded.state.pool).toEqual(['blue', 'green', 'red', 'blue', 'green']);
  });

  it("gets the run's unlocked base paints in a run", () => {
    const cfg = { ...defaultRunConfig(), map: null };
    const { state } = createRun(cfg, noopRng);
    expect(battleConfigFor(state, cfg).basePaints).toEqual(cfg.repaintColors);
  });
});

describe('Pyroclasm (one Burn line per enemy)', () => {
  const two = fight(DUMMY, BRUTE);
  const burns = (events: readonly BattleEvent[]) => ofType(events, 'statusApplied').filter((e) => e.status === 'burn');
  const plus = { ...two, attacks: [{ ...TERTIARY_ATTACKS.pyroclasm, effects: TERTIARY_ATTACKS.pyroclasm.upgrade.effects }] };

  it('puts 2 Burn on each enemy as one application (3 for Pyroclasm+)', () => {
    const s = withState(start(two), { pool: ['amber'] });
    const { state, events } = cast(s, 'pyroclasm', two);
    expect(burns(events)).toEqual([
      { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'burn', stacks: 2 },
      { type: 'statusApplied', target: 'enemy', enemy: 1, status: 'burn', stacks: 2 },
    ]);
    expect(state.enemies.map((e) => e.statuses.burn)).toEqual([2, 2]);
    expect(burns(cast(s, 'pyroclasm', plus).events).map((e) => e.stacks)).toEqual([3, 3]);
  });

  it('pays Cinder only for the enemies it ignites, passes Scared ones by, and Amped doubles the stacks', () => {
    const cinder = { ...two, pet: testPet('cinder', { bountyPerBurn: 1, burnTickReduction: 0 }) };
    const s = patchEnemy(withState(start(cinder), { pool: ['amber'] }), { statuses: { poison: 0, burn: 1 } }, 1);
    const { state, events } = cast(s, 'pyroclasm', cinder);
    expect(ofType(events, 'statusApplied').filter((e) => e.status === 'bounty')).toEqual([
      { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'bounty', stacks: 1 },
    ]);
    expect(state.enemies.map((e) => e.statuses.burn)).toEqual([2, 3]);

    const scared = patchEnemy(withState(start(two), { pool: ['amber'] }), { scared: 1 }, 0);
    expect(burns(cast(scared, 'pyroclasm', two).events)).toEqual([{ type: 'statusApplied', target: 'enemy', enemy: 1, status: 'burn', stacks: 2 }]);

    const amped = withState(start(two), { pool: ['amber'], amped: true });
    expect(burns(cast(amped, 'pyroclasm', two).events).map((e) => e.stacks)).toEqual([4, 4]);
  });
});

describe('the bot against the Milestone 18 intents', () => {
  const HIT: AttackDefinition = { id: 'hit', cost: { red: 1 }, effects: [{ type: 'damage', amount: 6 }] };

  /** The bot's next action in a fight against `enemies`, with this pool, these spells, and a patch on the fight. */
  function botMove(enemies: EnemyDefinition[], pool: Color[], attacks: AttackDefinition[], patch: (s: BattleState) => BattleState = (s) => s) {
    const defaults = defaultRunConfig();
    const cfg = { ...defaults, battle: { ...defaults.battle, attacks }, map: null, encounters: [{ kind: 'normal' as const, act: 1, groups: [enemies] }] };
    const { state } = createRun(cfg, noopRng);
    return botAction({ ...state, battle: patch({ ...state.battle!, pool }) }, cfg);
  }

  it("never casts a spell whose Thorns would take it down, and doesn't aim at a Hidden enemy", () => {
    const thorns = (hp: number) => (s: BattleState) => patchEnemy(withState(s, { player: { ...s.player, hp } }), { thorns: true });
    expect(botMove([THORNY], ['red'], [HIT], thorns(3))).toEqual({ type: 'battle', action: { type: 'endTurn' } });
    expect(botMove([THORNY], ['red'], [HIT], thorns(30))).toEqual({ type: 'battle', action: { type: 'trigger', attackId: 'hit', target: 0 } });
    const hidden = (s: BattleState) => patchEnemy(s, { hidden: true });
    expect(botMove([HIDER, DUMMY], ['red'], [HIT], hidden)).toEqual({ type: 'battle', action: { type: 'trigger', attackId: 'hit', target: 1 } });
  });

  it('Slows a Hide, but wastes no Confuse on it', () => {
    expect(botMove([HIDER], ['yellow'], [TERTIARY_ATTACKS.slow])).toEqual({ type: 'battle', action: { type: 'trigger', attackId: 'slow', target: 0 } });
    expect(botMove([HIDER], ['navy', 'pink'], [TERTIARY_ATTACKS.confuse])).toEqual({ type: 'battle', action: { type: 'endTurn' } });
  });

  it('plays full runs against all four intents without a refused action', () => {
    const roster: EnemyDefinition[] = [
      { id: 'dragger', maxHp: 18, intents: [{ type: 'drag' }, { type: 'attack', amount: 5 }] },
      { id: 'hider', maxHp: 16, intents: [{ type: 'attack', amount: 6 }, { type: 'hide' }] },
      { id: 'thorny', maxHp: 20, intents: [{ type: 'thorns' }, { type: 'attack', amount: 4 }] },
      { id: 'scrambler', maxHp: 18, intents: [{ type: 'scramble', drops: 2 }, { type: 'attack', amount: 5 }] },
    ];
    const defaults = defaultRunConfig();
    const cfg = {
      ...defaults,
      encounters: defaults.encounters.map((slot, i) => ({
        ...slot,
        groups: [slot.kind === 'normal' && i < 3 ? [roster[i % 4]!] : [roster[i % 4]!, roster[(i + 1) % 4]!]],
      })),
    };
    for (let seed = 1; seed <= 3; seed++) {
      const rng = createSeededRng(seed);
      let { state: run } = createRun(cfg, rng);
      for (let guard = 0; guard < 3000 && run.phase !== 'victory' && run.phase !== 'defeat'; guard++) {
        const action = botAction(run, cfg);
        const result = applyRunAction(run, action, cfg, rng);
        expect(result.ok, `seed ${seed}: ${JSON.stringify(action)} ${result.ok ? '' : result.error}`).toBe(true);
        run = result.state;
      }
      expect(['victory', 'defeat']).toContain(run.phase);
    }
  }, 20_000);
});
