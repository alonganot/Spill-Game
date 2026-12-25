import { describe, expect, it } from 'vitest';
import { SCALING_ATTACKS, TERTIARY_ATTACKS } from '../data/attacks';
import { BRUSH_NUMBERS } from '../data/brushes';
import { runConfigFor } from '../data/run';
import { applyAction, createBattle } from './battle';
import { applyRunAction, createRun } from './run';
import { createSeededRng } from './rng';
import { botAction } from './testBot';
import { DUMMY, noopRng, patchEnemy, testConfig, testPet, withState } from './testUtils';
import type { AttackDefinition, BattleAction, BattleConfig, BattleEvent, BattleState, Color, EnemyDefinition, EnemyState, RunAction, RunConfig, RunState } from './types';

// Milestone 27 (issue #78): Bleed, Ignite, and their spells (RULES.md §2, Bleed and Ignite).
// The test config: player 20 HP, Dummy 30 HP attacking for 6, burnDamage 4, curseBonus 3, bleedBonus 1.

const SPLASH: AttackDefinition = { id: 'splash', cost: { red: 1 }, effects: [{ type: 'damage', amount: 4, area: true }] };
const base = testConfig({ maxPoolSize: 10 });
const config: BattleConfig = {
  ...base,
  attacks: [...base.attacks, SPLASH, ...Object.values(TERTIARY_ATTACKS), ...Object.values(SCALING_ATTACKS)],
};
const BRUTE: EnemyDefinition = { id: 'brute', maxHp: 30, intents: [{ type: 'attack', amount: 7 }] };
const TWO: BattleConfig = { ...config, enemies: [DUMMY, BRUTE] };
const plus = (id: keyof typeof SCALING_ATTACKS | 'pyroclasm', cfg: BattleConfig = config): BattleConfig => ({
  ...cfg,
  attacks: cfg.attacks.map((a) => (a.id === id ? { ...a, effects: a.upgrade!.effects, upgraded: true as const } : a)),
});

const start = (cfg: BattleConfig = config, pool: Color[] = []): BattleState => withState(createBattle(cfg, noopRng).state, { pool });

function act(state: BattleState, action: BattleAction, cfg: BattleConfig = config) {
  const result = applyAction(state, action, cfg, noopRng);
  if (!result.ok) throw new Error(`Action failed: ${result.error}`);
  return result;
}
const cast = (state: BattleState, attackId: string, cfg: BattleConfig = config, target = 0) => act(state, { type: 'trigger', attackId, target }, cfg);
const endTurn = (state: BattleState, cfg: BattleConfig = config) => act(state, { type: 'endTurn' }, cfg);

const applied = (events: readonly BattleEvent[], status: string) =>
  events.flatMap((e) => (e.type === 'statusApplied' && e.status === status ? [{ enemy: e.enemy, stacks: e.stacks }] : []));
/** What each hit or tick from `source` took off an enemy. */
const hits = (events: readonly BattleEvent[], source: 'attack' | 'poison' | 'burn') =>
  events.flatMap((e) => (e.type === 'damaged' && e.target === 'enemy' && e.source === source ? [e.amount] : []));
const burning = (burn: number, patch: Partial<EnemyState> = {}): Partial<EnemyState> => ({ statuses: { poison: 0, burn }, ...patch });

describe('the Bleed and Ignite spells', () => {
  it('Rend deals its damage, then Bleeds, so a cast never boosts itself', () => {
    const { state, events } = cast(start(config, ['purple', 'purple']), 'rend');
    expect(state.enemies[0]).toMatchObject({ hp: 22, bleed: 1 });
    expect(events.map((e) => e.type)).toEqual(['triggered', 'damaged', 'statusApplied']);
    expect(cast(start(config, ['purple', 'purple']), 'rend', plus('rend')).state.enemies[0]).toMatchObject({ hp: 19, bleed: 2 });
  });

  it('Bloodletting also heals', () => {
    const s = start(config, ['crimson', 'red']);
    const hurt = { ...s, player: { ...s.player, hp: 5 } };
    const { state } = cast(hurt, 'bloodletting');
    expect(state.enemies[0]).toMatchObject({ hp: 22, bleed: 1 });
    expect(state.player.hp).toBe(9);
    const up = cast(hurt, 'bloodletting', plus('bloodletting')).state;
    expect(up.enemies[0]).toMatchObject({ hp: 19, bleed: 2 });
    expect(up.player.hp).toBe(11);
  });

  it('Stoke lands its Burn together, then Ignites (Stoke+ adds a Burn, not an Ignite)', () => {
    const { state, events } = cast(start(config, ['orange', 'orange']), 'stoke');
    expect(state.enemies[0]).toMatchObject({ ignite: 1, statuses: { burn: 1 } });
    expect(applied(events, 'burn')).toEqual([{ enemy: 0, stacks: 1 }]);
    const up = cast(start(config, ['orange', 'orange']), 'stoke', plus('stoke'));
    expect(up.state.enemies[0]).toMatchObject({ ignite: 1, statuses: { burn: 2 } });
    expect(applied(up.events, 'burn')).toEqual([{ enemy: 0, stacks: 2 }]);
  });

  it('Pyroclasm Ignites every enemy it can touch', () => {
    const s = start(TWO, ['amber']);
    expect(cast(s, 'pyroclasm', TWO).state.enemies.map((e) => [e.statuses.burn, e.ignite])).toEqual([[2, 1], [2, 1]]);
    expect(cast(s, 'pyroclasm', plus('pyroclasm', TWO)).state.enemies.map((e) => [e.statuses.burn, e.ignite])).toEqual([[3, 1], [3, 1]]);
    for (const patch of [{ scared: 1 }, { hidden: true }]) {
      const passed = cast(patchEnemy(s, patch, 1), 'pyroclasm', TWO, 0);
      expect(passed.state.enemies.map((e) => e.ignite)).toEqual([1, 0]);
    }
  });

  it('puts no Bleed on an enemy the damage defeats', () => {
    const { state, events } = cast(patchEnemy(start(TWO, ['purple', 'purple']), { hp: 8 }), 'rend', TWO);
    expect(state.enemies[0]!.bleed).toBe(0);
    expect(applied(events, 'bleed')).toEqual([]);
  });

  it('Amped, a charged Hum, and both multiply the stacks', () => {
    const hum = { ...config, pet: testPet('hum', { meterSize: 3, spellMultiplier: 2, stingHp: 1 }) };
    const pool: Color[] = ['orange', 'orange'];
    const stoked = (s: BattleState, cfg: BattleConfig) => {
      const e = cast(s, 'stoke', cfg).state.enemies[0]!;
      return [e.statuses.burn, e.ignite];
    };
    expect(stoked(withState(start(config, pool), { amped: true }), config)).toEqual([2, 2]);
    expect(stoked(withState(start(hum, pool), { petMeter: 3 }), hum)).toEqual([2, 2]);
    expect(stoked(withState(start(hum, pool), { petMeter: 3, amped: true }), hum)).toEqual([4, 4]);
    const rend = cast(withState(start(config, ['purple', 'purple']), { amped: true }), 'rend').state.enemies[0]!;
    expect(rend).toMatchObject({ hp: 14, bleed: 2 });
  });

  it('Echo Cast puts them on again, and its copy is boosted by the first cast', () => {
    const first = cast(start(config, ['purple', 'purple', 'violet', 'white']), 'rend').state;
    const { state, events } = cast(first, 'echoCast');
    expect(hits(events, 'attack')).toEqual([9]);
    expect(state.enemies[0]).toMatchObject({ hp: 13, bleed: 2 });
  });
});

describe('Bleed', () => {
  it('adds its stacks to each damage effect, on each enemy of an area spell', () => {
    const s = patchEnemy(patchEnemy(start(TWO, ['red']), { bleed: 2 }), { bleed: 5 }, 1);
    expect(hits(cast(s, 'splash', TWO).events, 'attack')).toEqual([6, 9]);
  });

  it('adds to Curse, before the Block, and is never multiplied by Amped', () => {
    const s = withState(patchEnemy(start(config, ['red']), { bleed: 2, cursed: true, block: 4 }), { amped: true });
    // 5 × 2 + 3 (Curse) + 2 (Bleed) = 15, 4 of it blocked.
    expect(cast(s, 'hit').events).toContainEqual({ type: 'damaged', target: 'enemy', enemy: 0, amount: 11, blocked: 4, source: 'attack' });
  });

  it('comes back through Thorns in the share', () => {
    const s = patchEnemy(start(config, ['red']), { bleed: 3, thorns: true });
    // (5 + 3) × 50% = 4; without Bleed it would be 2.
    expect(cast(s, 'hit').state.player.hp).toBe(16);
  });

  it('adds nothing to Poison, Burn, Spikes, Snare, or another enemy, and never fades', () => {
    const ticked = endTurn(patchEnemy(start(), burning(1, { bleed: 4, statuses: { poison: 2, burn: 1 } })));
    expect([hits(ticked.events, 'poison'), hits(ticked.events, 'burn')]).toEqual([[2], [4]]);
    expect(ticked.state.enemies[0]!.bleed).toBe(4);
    expect(hits(endTurn(withState(patchEnemy(start(), { bleed: 4 }), { spikes: true })).events, 'attack')).toEqual([6]);

    const snare = { ...config, pet: testPet('snare', { damagePerSkip: 5, startingSelfPoison: 0 }) };
    expect(endTurn(patchEnemy(start(snare), { bleed: 4, silenced: true }), snare).state.enemies[0]!.hp).toBe(25);

    const confused = endTurn(patchEnemy(patchEnemy(start(TWO), { bleed: 4 }), { confused: true }, 1), TWO);
    expect(hits(confused.events, 'attack')).toEqual([7]);
  });
});

describe('Ignite', () => {
  it('ticks the whole Burn 1 + Ignite times, clears it after the last, and stays', () => {
    const { state, events } = endTurn(patchEnemy(start(), burning(2, { ignite: 1 })));
    expect(hits(events, 'burn')).toEqual([8, 8]);
    expect(state.enemies[0]).toMatchObject({ hp: 14, ignite: 1, statuses: { burn: 0 } });
  });

  it('does nothing without Burn', () => {
    expect(hits(endTurn(patchEnemy(start(), { ignite: 3 })).events, 'burn')).toEqual([]);
  });

  it('gets Curse, Charcoal Brush, and Cinder on every tick', () => {
    const s = patchEnemy(start(), burning(1, { ignite: 1 }));
    expect(hits(endTurn(patchEnemy(s, { cursed: true })).events, 'burn')).toEqual([7, 7]);
    const charcoal = { ...config, brushes: { owned: ['charcoal_brush' as const], numbers: { ...BRUSH_NUMBERS, charcoal_brush: { burnDamage: 2 } } } };
    const brushed = endTurn(s, charcoal).events;
    expect(hits(brushed, 'burn')).toEqual([6, 6]);
    expect(brushed.filter((e) => e.type === 'brushActed')).toHaveLength(1);
    const cinder = { ...config, pet: testPet('cinder', { bountyPerBurn: 1, burnTickReduction: 1 }) };
    expect(hits(endTurn(s, cinder).events, 'burn')).toEqual([3, 3]);
  });

  it('pays Cinder once when Stoke ignites an enemy, and again only once its Burn has gone out', () => {
    const cinder = { ...config, pet: testPet('cinder', { bountyPerBurn: 1, burnTickReduction: 2 }) };
    const first = cast(start(cinder, ['orange', 'orange', 'orange', 'orange']), 'stoke', cinder).state;
    expect(first.enemies[0]!.bounty).toBe(1);
    const second = cast(first, 'stoke', cinder).state;
    expect(second.enemies[0]).toMatchObject({ bounty: 1, ignite: 2 });
    const after = withState(endTurn(second, cinder).state, { pool: ['orange', 'orange'] });
    // 2 stacks × 2 × 3 ticks = 12.
    expect(after.enemies[0]!.hp).toBe(18);
    expect(cast(after, 'stoke', cinder).state.enemies[0]!.bounty).toBe(2);
  });

  it('stops at the tick that defeats the enemy, which pays its Bounty once', () => {
    const s = patchEnemy(start(TWO), burning(1, { hp: 7, ignite: 4, bounty: 2 }));
    const { state, events } = endTurn(s, TWO);
    expect(hits(events, 'burn')).toEqual([4, 3]);
    expect(events.filter((e) => e.type === 'goldGained')).toEqual([{ type: 'goldGained', amount: 6, source: 'bounty', enemy: 0 }]);
    expect(state.enemies[0]).toMatchObject({ hp: 0, bounty: 0, statuses: { burn: 0 }, defeat: { by: 'burn', bounty: 2 } });
  });

  it('never ticks on an enemy its Poison already defeated', () => {
    const charcoal = { ...TWO, brushes: { owned: ['charcoal_brush' as const], numbers: BRUSH_NUMBERS } };
    const s = patchEnemy(start(charcoal), { hp: 2, ignite: 1, bounty: 1, statuses: { poison: 3, burn: 2 } });
    const { state, events } = endTurn(s, charcoal);
    expect([hits(events, 'poison'), hits(events, 'burn')]).toEqual([[2], []]);
    expect(events.some((e) => e.type === 'brushActed')).toBe(false);
    expect(events.filter((e) => e.type === 'goldGained')).toHaveLength(1);
    expect(state.enemies[0]).toMatchObject({ statuses: { burn: 0 }, defeat: { by: 'poison' } });
  });

  it('keeps ticking on an untouchable enemy', () => {
    expect(hits(endTurn(patchEnemy(start(), burning(1, { ignite: 1, scared: 1 }))).events, 'burn')).toEqual([4, 4]);
  });

  it("is kept by Steam Forge, which uses up the Burn", () => {
    const s = patchEnemy(start(config, ['amber', 'blue']), burning(2, { ignite: 2 }));
    expect(cast(s, 'steamForge').state.enemies[0]).toMatchObject({ ignite: 2, statuses: { burn: 0 } });
  });

  it('never changes your own Burn', () => {
    const s = patchEnemy(start(), { ignite: 3 });
    const { events } = endTurn({ ...s, player: { ...s.player, statuses: { poison: 0, burn: 1 } } });
    expect(events.filter((e) => e.type === 'damaged' && e.source === 'burn')).toEqual([
      { type: 'damaged', target: 'player', amount: 4, blocked: 0, source: 'burn' },
    ]);
  });
});

describe('the bot with Bleed and Ignite', () => {
  /** Every spell the bot casts this turn. */
  function botCasts(state: BattleState, attacks: readonly AttackDefinition[]): string[] {
    const cfg: RunConfig = { ...runConfigFor('apprentice', 1), map: null };
    const battle = { ...cfg.battle, attacks };
    const run = { ...createRun({ ...cfg, battle }, noopRng, 1).state };
    const casts: string[] = [];
    let current: RunState = { ...run, battle: { ...run.battle!, pool: state.pool, enemies: run.battle!.enemies.map((e) => ({ ...e, hp: 60, maxHp: 60 })) } };
    for (let i = 0; i < 10; i++) {
      const action = botAction(current, { ...cfg, battle });
      if (action.type !== 'battle' || action.action.type === 'endTurn') break;
      if (action.action.type === 'trigger') casts.push(action.action.attackId);
      current = applyRunAction(current, action, { ...cfg, battle }, noopRng).state;
    }
    return casts;
  }

  it('sees worth in the stacks: Rend over the same damage alone, Stoke over the same Burn alone', () => {
    const hit: AttackDefinition = { id: 'plainHit', cost: { purple: 2 }, effects: [{ type: 'damage', amount: 8 }] };
    expect(botCasts(start(config, ['purple', 'purple']), [hit, SCALING_ATTACKS.rend])).toEqual(['rend']);
    const burn: AttackDefinition = { id: 'plainBurn', cost: { orange: 2 }, effects: [{ type: 'burn' }] };
    expect(botCasts(start(config, ['orange', 'orange']), [burn, SCALING_ATTACKS.stoke])).toEqual(['stoke']);
  });
});

describe('runs with Bleed and Ignite', () => {
  it('replay exactly, and the bot casts the new spells', { timeout: 30_000 }, () => {
    const cfg = runConfigFor('pyro', 5, ['red', 'blue', 'green', 'white', 'black', 'gold'], [], null, ['yellow', 'teal', 'amber']);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 8; seed++) {
      const actions: RunAction[] = [];
      const rng = createSeededRng(seed);
      let run = createRun(cfg, rng, seed).state;
      while (run.phase !== 'victory' && run.phase !== 'defeat' && actions.length < 4000) {
        const action = botAction(run, cfg);
        const result = applyRunAction(run, action, cfg, rng);
        if (!result.ok) throw new Error(result.error);
        for (const e of result.events) if (e.type === 'statusApplied' && (e.status === 'bleed' || e.status === 'ignite')) seen.add(e.status);
        run = result.state;
        actions.push(action);
      }
      const again = createSeededRng(seed);
      let replayed = createRun(cfg, again, seed).state;
      for (const action of actions) replayed = applyRunAction(replayed, action, cfg, again).state;
      expect(replayed).toEqual(run);
    }
    expect([...seen].sort()).toEqual(['bleed', 'ignite']);
  });
});
