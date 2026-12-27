import { describe, expect, it } from 'vitest';
import { defaultBattleConfig } from '../data/battles';
import { ENEMIES } from '../data/enemies';
import { STATUS_CONFIG } from '../data/balance';
import { PET_NUMBERS, runPetConfig } from '../data/pets';
import { BRUSH_NUMBERS } from '../data/brushes';
import {
  applyAction,
  canAfford,
  castError,
  createBattle,
  createSeededRng,
  findRecipe,
  firstTargetableEnemy,
  type BattleAction,
  type BattleConfig,
  type BattleEvent,
  type BattleState,
  type DieDefinition,
  type Rng,
} from '../engine';
import { reviveBattle } from '../engine/battle';
import { stainsFromEvents } from '../engine/run';
import { beatDuration } from './anim';
import { beforeOpeningRoll, buildTimeline, diceAtBeat, type Conditions } from './timeline';

function battle(overrides: Partial<BattleState> = {}): BattleState {
  const base = createBattle(defaultBattleConfig(), createSeededRng(1)).state;
  return { ...base, ...overrides };
}

function withVitals(state: BattleState, who: 'player' | 'enemy', hp: number, block: number): BattleState {
  if (who === 'player') return { ...state, player: { ...state.player, hp, block } };
  return { ...state, enemies: state.enemies.map((e, i) => (i === 0 ? { ...e, hp, block } : e)) };
}

const conditionsOf = (e: Partial<Conditions>) => ({
  cursed: e.cursed,
  silenced: e.silenced,
  silenceImmune: e.silenceImmune,
  chilled: e.chilled,
  bounty: e.bounty,
  bleed: e.bleed,
  ignite: e.ignite,
  slowed: e.slowed,
  slowImmune: e.slowImmune,
  scared: e.scared,
  scareImmune: e.scareImmune,
  confused: e.confused,
  scapegoat: e.scapegoat,
  hidden: e.hidden,
  thorns: e.thorns,
});
const vitalsOf = (c: { hp: number; block: number; statuses: BattleState['player']['statuses'] }) => ({
  hp: c.hp,
  block: c.block,
  statuses: c.statuses,
});

describe('a revive (Milestone 31)', () => {
  it('stands you up on its own beat, and starts the turn on the roll after it', () => {
    const config: BattleConfig = defaultBattleConfig();
    const base = battle({ phase: 'defeat', pool: ['red'] });
    const fallen: BattleState = {
      ...base,
      player: { ...base.player, hp: 0, block: 3, statuses: { poison: 2, burn: 1 } },
      enemies: base.enemies.map((e) => ({ ...e, cursed: true, scapegoat: true })),
    };
    const { state, events } = reviveBattle(fallen, 5, config, createSeededRng(4));
    const steps = buildTimeline(fallen, events, state, config.status);
    expect(steps.map((s) => s.event?.type)).toEqual(['revived', 'rolled']);
    expect(steps[0]).toMatchObject({ player: { hp: 5, block: 3, statuses: { poison: 0, burn: 0 } }, enemies: [{ cursed: false, scapegoat: false }], pool: ['red'] });
    expect(steps[1]).toMatchObject({ player: { hp: 5, block: 0 }, pool: state.pool });
  });
});

describe('buildTimeline', () => {
  it('returns one beat of the final state when there are no events', () => {
    const after = battle();
    const steps = buildTimeline(after, [], after, STATUS_CONFIG);
    expect(steps).toHaveLength(1);
    expect(steps[0]!.event).toBeNull();
    expect(steps[0]!.player.hp).toBe(after.player.hp);
  });

  it("shows Hum's meter filling and emptying, and Scrape's guard arming and ending, beat by beat", () => {
    const before = battle({ petMeter: 3, petUses: 1, guarding: null });
    const events: BattleEvent[] = [
      { type: 'petFed', amount: 1, meter: 4 },
      { type: 'petActed', pet: 'hum' },
      { type: 'damaged', target: 'player', amount: 2, blocked: 0, source: 'pet' },
      { type: 'petActed', pet: 'scrape', enemy: 0 },
      { type: 'petArmed', enemy: 0, eaten: ['red', 'blue'] },
      { type: 'petGuarded', enemy: 0 },
      { type: 'petGuardBack', enemy: 0 },
    ];
    const after = battle({ petMeter: 0, petUses: 1, guarding: null });
    const steps = buildTimeline(before, events, after, STATUS_CONFIG);
    expect(steps.map((s) => s.pet)).toEqual([
      { meter: 4, uses: 1, guarding: null },
      { meter: 4, uses: 1, guarding: null },
      { meter: 0, uses: 1, guarding: null },
      { meter: 0, uses: 1, guarding: null },
      { meter: 0, uses: 0, guarding: 0 },
      { meter: 0, uses: 0, guarding: null },
      { meter: 0, uses: 1, guarding: null },
    ]);
  });

  it('lets block absorb damage before HP drops', () => {
    const before = withVitals(battle(), 'player', 30, 5);
    const events: BattleEvent[] = [
      { type: 'enemyIntent', enemy: 0, intent: { type: 'attack', amount: 8 } },
      { type: 'damaged', target: 'player', amount: 3, blocked: 5, source: 'attack' },
      { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'poison', stacks: 1 },
    ];
    const after = withVitals(before, 'player', 27, 0);
    const steps = buildTimeline(before, events, after, STATUS_CONFIG);
    expect(steps.map((s) => ({ hp: s.player.hp, block: s.player.block }))).toEqual([
      { hp: 30, block: 5 },
      { hp: 27, block: 0 },
      { hp: 27, block: 0 },
    ]);
  });

  it('shows Curse, Silence, and Chill coming and going beat by beat', () => {
    const before = battle();
    const events: BattleEvent[] = [
      { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'curse', stacks: 1 },
      { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'silence', stacks: 1 },
      { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'chill', stacks: 1 },
      { type: 'enemySkipped', enemy: 0, intent: { type: 'attack', amount: 6 } },
      { type: 'rolled', colors: [], faces: [], discarded: [] },
    ];
    const after = { ...before, enemies: [{ ...before.enemies[0]!, silenceImmune: true, chilled: true }] };
    const flags = buildTimeline(before, events, after, STATUS_CONFIG).map((s) => {
      const { cursed, silenced, silenceImmune, chilled } = s.enemies[0]!;
      return { cursed, silenced, silenceImmune, chilled };
    });
    expect(flags).toEqual([
      { cursed: true, silenced: false, silenceImmune: false, chilled: false },
      { cursed: true, silenced: true, silenceImmune: false, chilled: false },
      { cursed: true, silenced: true, silenceImmune: false, chilled: true },
      { cursed: false, silenced: false, silenceImmune: true, chilled: true },
      { cursed: false, silenced: false, silenceImmune: true, chilled: true },
    ]);
  });

  it('a Hush+ skip leaves no Silence Immunity', () => {
    const base = battle();
    const before = { ...base, enemies: [{ ...base.enemies[0]!, silenced: true, silenceNoImmunity: true }] };
    const events: BattleEvent[] = [{ type: 'enemySkipped', enemy: 0, intent: { type: 'attack', amount: 6 }, noImmunity: true }];
    const after = { ...before, enemies: [{ ...before.enemies[0]!, silenced: false, silenceNoImmunity: false }] };
    const [step] = buildTimeline(before, events, after, STATUS_CONFIG);
    expect(step!.enemies[0]).toMatchObject({ silenced: false, silenceImmune: false });
  });

  it('applies and uses up statuses beat by beat', () => {
    const base = battle();
    const before = { ...base, enemies: [{ ...base.enemies[0]!, statuses: { poison: 3, burn: 1 } }] };
    const events: BattleEvent[] = [
      { type: 'damaged', target: 'enemy', enemy: 0, amount: 3, blocked: 0, source: 'poison' },
      { type: 'damaged', target: 'enemy', enemy: 0, amount: 4, blocked: 0, source: 'burn' },
      { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'poison', stacks: 2 },
      { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'burn', stacks: 1 },
      { type: 'enemyIntent', enemy: 0, intent: { type: 'block', amount: 1 } },
    ];
    const steps = buildTimeline(before, events, before, { ...STATUS_CONFIG, poisonDecay: 1 });
    expect(steps.slice(0, -1).map((s) => s.enemies[0]!.statuses)).toEqual([
      { poison: 2, burn: 1 },
      { poison: 2, burn: 0 },
      { poison: 4, burn: 0 },
      { poison: 4, burn: 1 },
    ]);
  });

  it("puts an Ignited enemy's Burn out only on its last tick, and adds up Bleed and Ignite", () => {
    const base = battle();
    const enemy = { ...base.enemies[0]!, hp: 30, maxHp: 30, bleed: 1, ignite: 0, statuses: { poison: 0, burn: 2 } };
    const before = { ...base, enemies: [enemy, { ...enemy }] };
    const tick = (i: number): BattleEvent => ({ type: 'damaged', target: 'enemy', enemy: i, amount: 8, blocked: 0, source: 'burn' });
    const events: BattleEvent[] = [
      { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'bleed', stacks: 2 },
      { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'ignite', stacks: 1 },
      tick(0),
      tick(0),
      tick(1),
      { type: 'victory' },
    ];
    const steps = buildTimeline(before, events, before, STATUS_CONFIG);
    expect(steps[1]!.enemies[0]).toMatchObject({ bleed: 3, ignite: 1 });
    expect(steps.slice(2, 5).map((s) => s.enemies.map((e) => [e.hp, e.statuses.burn]))).toEqual([
      [[22, 2], [30, 2]],
      [[14, 0], [30, 2]],
      [[14, 0], [22, 0]],
    ]);
  });

  it('drops the Burn of an enemy its Poison defeats, with no Burn tick to come', () => {
    const base = battle();
    const before = { ...base, enemies: [{ ...base.enemies[0]!, hp: 2, statuses: { poison: 3, burn: 2 } }] };
    const events: BattleEvent[] = [{ type: 'damaged', target: 'enemy', enemy: 0, amount: 2, blocked: 0, source: 'poison' }, { type: 'victory' }];
    expect(buildTimeline(before, events, before, STATUS_CONFIG)[0]!.enemies[0]).toMatchObject({ hp: 0, statuses: { poison: 2, burn: 0 } });
  });

  it('steps poison and burn ticks one at a time', () => {
    const before = withVitals(battle(), 'enemy', 20, 0);
    const events: BattleEvent[] = [
      { type: 'damaged', target: 'enemy', enemy: 0, amount: 3, blocked: 0, source: 'poison' },
      { type: 'damaged', target: 'enemy', enemy: 0, amount: 4, blocked: 0, source: 'burn' },
    ];
    const steps = buildTimeline(before, events, withVitals(before, 'enemy', 13, 0), STATUS_CONFIG);
    expect(steps.map((s) => s.enemies[0]!.hp)).toEqual([17, 13]);
  });

  it("drops the enemy's old block when it acts, then adds new block", () => {
    const before = withVitals(battle(), 'enemy', 20, 6);
    const events: BattleEvent[] = [
      { type: 'enemyIntent', enemy: 0, intent: { type: 'block', amount: 4 } },
      { type: 'blockGained', target: 'enemy', enemy: 0, amount: 4 },
    ];
    const steps = buildTimeline(before, events, withVitals(before, 'enemy', 20, 4), STATUS_CONFIG);
    expect(steps.map((s) => s.enemies[0]!.block)).toEqual([0, 4]);
  });

  it('keeps the old pool until the dice land', () => {
    const before = battle({ pool: ['red'] });
    const after = { ...withVitals(before, 'player', before.player.hp - 2, 0), pool: ['red', 'blue', 'green'] as const };
    const events: BattleEvent[] = [
      { type: 'damaged', target: 'player', amount: 2, blocked: 0, source: 'poison' },
      { type: 'rolled', colors: ['blue', 'green'], faces: [2, 4], discarded: [] },
    ];
    const steps = buildTimeline(before, events, { ...after, pool: [...after.pool] }, STATUS_CONFIG);
    expect(steps.map((s) => s.pool)).toEqual([['red'], ['red', 'blue', 'green']]);
  });
});

describe('buildTimeline: your Milestone 18 statuses and Reroll', () => {
  it('shows Amped and Spikes on you from the beat they land to the beat they end', () => {
    const before = battle({ amped: false, spikes: false });
    const events: BattleEvent[] = [
      { type: 'statusApplied', target: 'player', status: 'amped', stacks: 1 },
      { type: 'statusApplied', target: 'player', status: 'spikes', stacks: 1 },
      { type: 'statusEnded', target: 'player', status: 'amped' },
      { type: 'blockGained', target: 'player', amount: 3 },
    ];
    const after = battle({ amped: false, spikes: true });
    const steps = buildTimeline(before, events, after, STATUS_CONFIG);
    expect(steps.map((s) => [s.player.amped, s.player.spikes])).toEqual([
      [true, false],
      [true, true],
      [false, true],
      [false, true],
    ]);
  });

  it("keeps a Reroll's new drops for its own beat: the cast beat shows only the Dirty drops it kept", () => {
    const before = battle({ pool: ['dirty', 'red', 'violet'] });
    const events: BattleEvent[] = [
      { type: 'triggered', attackId: 'reroll', target: 0 },
      { type: 'rerolled', thrown: ['red'], colors: ['blue', 'green'], faces: [1, 2], discarded: [] },
    ];
    const after = battle({ pool: ['dirty', 'blue', 'green'] });
    const steps = buildTimeline(before, events, after, STATUS_CONFIG);
    expect(steps.map((s) => s.pool)).toEqual([['dirty'], ['dirty', 'blue', 'green']]);
  });
});

describe('beforeOpeningRoll', () => {
  it('removes only the rolled colors that made it into the pool', () => {
    const after = battle({ pool: ['red', 'red', 'blue'] });
    const events: BattleEvent[] = [{ type: 'rolled', colors: ['red', 'blue', 'green'], faces: [0, 2, 4], discarded: ['green'] }];
    expect(beforeOpeningRoll(after, events).pool).toEqual(['red']);
  });

  it('returns the state unchanged when nothing was rolled', () => {
    const after = battle({ pool: ['red'] });
    expect(beforeOpeningRoll(after, []).pool).toEqual(['red']);
  });

  it("takes back Smear's opening Poison, so the playback ends where the fight starts", () => {
    const config = { ...defaultBattleConfig(), pet: runPetConfig('smear') };
    const { state, events } = createBattle(config, createSeededRng(1));
    const before = beforeOpeningRoll(state, events);
    expect(before.player.statuses.poison).toBe(0);
    expect(before.enemies.every((e) => e.statuses.poison === 0)).toBe(true);
    const steps = buildTimeline(before, events, state, config.status);
    const selfPoison = steps.find((s) => s.event?.type === 'statusApplied' && s.event.target === 'player');
    expect(selfPoison?.player.statuses.poison).toBe(PET_NUMBERS.smear.startingSelfPoison);
    expect(steps.at(-1)?.enemies.map((e) => e.statuses.poison)).toEqual(state.enemies.map((e) => e.statuses.poison));
  });

  it("takes back Ward's Block, so it shows only once the roll is done", () => {
    const config: BattleConfig = { ...defaultBattleConfig(), mastery: { ward: 7 } };
    const { state, events } = createBattle(config, createSeededRng(1));
    const before = beforeOpeningRoll(state, events);
    expect([state.player.block, before.player.block]).toEqual([7, 0]);
    const steps = buildTimeline(before, events, state, config.status);
    expect(steps.find((s) => s.event?.type === 'rolled')?.player.block).toBe(0);
    expect(steps.at(-1)?.player.block).toBe(7);
  });
});

describe('buildTimeline with the fight stats of Paint Mastery', () => {
  it("starts from before Arcana's Bleed and Contagion's Poison, so each shows once", () => {
    const config: BattleConfig = { ...defaultBattleConfig(), mastery: { arcana: 2, contagion: 3 } };
    const { state, events } = createBattle(config, createSeededRng(1));
    const before = beforeOpeningRoll(state, events);
    expect(before.enemies.every((e) => e.bleed === 0 && e.statuses.poison === 0)).toBe(true);
    const steps = buildTimeline(before, events, state, config.status);
    expect(Math.max(...steps.flatMap((s) => s.enemies.map((e) => e.bleed ?? 0)))).toBe(2);
    expect(Math.max(...steps.flatMap((s) => s.enemies.map((e) => e.statuses.poison)))).toBe(3);
  });

  it("ends an enemy's turn on the real numbers: Armor soaks, Purity ignores, Evasion dodges", () => {
    const base = defaultBattleConfig();
    const config: BattleConfig = {
      ...base,
      enemies: [
        { id: 'a', maxHp: 40, intents: [{ type: 'attack', amount: 4, hits: 3 }] },
        { id: 'b', maxHp: 40, intents: [{ type: 'poison', stacks: 3 }] },
      ],
      mastery: { armor: 5, purity: 2, evasion: 0.3, thorns: 2 },
    };
    const state = createBattle(config, createSeededRng(1)).state;
    let n = 0;
    const result = applyAction(state, { type: 'endTurn' }, config, () => (n++ === 0 ? 0 : 0.5));
    if (!result.ok) throw new Error(result.error);
    const types = result.events.map((e) => e.type);
    expect(types).toContain('dodged');
    expect(types).toContain('statusIgnored');
    const replayed = buildTimeline(state, [...result.events, { type: 'victory' }], result.state, config.status).at(-2)!;
    expect([replayed.player.hp, replayed.player.armor, replayed.player.statuses]).toEqual([result.state.player.hp, result.state.player.armor, result.state.player.statuses]);
    // Armor is there from the start, and goes on the beat of the hit it soaks. Each Thorns strike says so first.
    const steps = buildTimeline(state, result.events, result.state, config.status);
    expect([...new Set(steps.map((s) => s.player.armor))]).toEqual([5, 1, 0]);
    expect(types.filter((type, i) => type === 'pricked' && result.events[i + 1]!.type === 'damaged')).toHaveLength(2);
    expect(replayed.enemies.map((e) => e.hp)).toEqual(result.state.enemies.map((e) => e.hp));
  });
});

describe("Cleansing's face as a fight starts", () => {
  it('stays Dirty until its own beat, which comes before the opening roll', () => {
    const base = defaultBattleConfig();
    const dirty: DieDefinition = { id: 'a', faces: ['dirty', 'red', 'red', 'red', 'red', 'red'] };
    const stains = [{ dieIndex: 0, faceIndex: 0, from: 'blue' as const }];
    const { state, events } = createBattle({ ...base, dice: [dirty], stains, mastery: { cleansing: 1, armor: 4 } }, () => 0);
    // The run's dice, and so the fight's config, are clean already as the beats start.
    const dice = stainsFromEvents([dirty], events);
    expect(dice[0]!.faces[0]).toBe('blue');
    const cleanedAt = events.findIndex((e) => e.type === 'cleaned');
    expect(cleanedAt).toBeLessThan(events.findIndex((e) => e.type === 'rolled'));
    expect(diceAtBeat(dice, events, cleanedAt - 1)[0]!.faces[0]).toBe('dirty');
    expect(diceAtBeat(dice, events, cleanedAt)[0]!.faces[0]).toBe('blue');
    // The cleaned face lands as clean paint, only once the dice do.
    const steps = buildTimeline(beforeOpeningRoll(state, events), events, state, base.status);
    expect(steps.map((s) => s.pool)).toEqual([[], ['blue']]);
    expect(steps.map((s) => s.player.armor)).toEqual([4, 4]);
  });
});

describe('Burn ticks', () => {
  const tick = (enemy: number): BattleEvent => ({ type: 'damaged', target: 'enemy', enemy, amount: 1, blocked: 0, source: 'burn' });
  const steps = (events: BattleEvent[]) => buildTimeline(battle(), events, battle(), STATUS_CONFIG);

  it('are counted for each enemy on its own', () => {
    expect(steps([tick(0), tick(0), tick(1), { type: 'victory' }]).map((s) => s.burnTick)).toEqual([
      { index: 0, count: 2 },
      { index: 1, count: 2 },
      { index: 0, count: 1 },
      undefined,
    ]);
  });

  it('play the first and last in full and share a bounded time between, however high the Ignite', () => {
    const lengths = (n: number) => steps(Array.from({ length: n }, () => tick(0))).map((s) => beatDuration(s.event, s.burnTick));
    expect(lengths(1)).toEqual([450]);
    expect(lengths(2)).toEqual([450, 450]);
    expect(lengths(3)).toEqual([450, 240, 450]);
    expect(lengths(100).reduce((a, b) => a + b)).toBeCloseTo(1800);
  });
});

function legalActions(state: BattleState, config: BattleConfig): BattleAction[] {
  const actions: BattleAction[] = [{ type: 'endTurn' }];
  for (const attack of config.attacks) {
    // A cast the engine refuses (a Hidden enemy, say) isn't legal. No target: the engine's default (`firstTargetableEnemy`).
    if (canAfford(state.pool, attack.cost) && !castError(state, config, attack, firstTargetableEnemy(state))) {
      actions.push({ type: 'trigger', attackId: attack.id });
    }
  }
  for (let i = 0; i < state.pool.length; i++) {
    for (let j = i + 1; j < state.pool.length; j++) {
      const a = state.pool[i]!;
      const b = state.pool[j]!;
      if (findRecipe(config.recipes, a, b)) actions.push({ type: 'mix', colors: [a, b] });
    }
  }
  return actions;
}

function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)]!;
}

describe('buildTimeline against the engine', () => {
  it('always ends on the real post-action state, with sane beats along the way', () => {
    const enemies = Object.values(ENEMIES);
    let actionsChecked = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const rng = createSeededRng(seed);
      // One, two, or three enemies, so events land on different indexes.
      const count = 1 + (seed % 3);
      const config = defaultBattleConfig(Array.from({ length: count }, (_, k) => enemies[(seed + k) % enemies.length]!));
      const opening = createBattle(config, rng);
      let state = opening.state;

      const first = buildTimeline(beforeOpeningRoll(state, opening.events), opening.events, state, config.status);
      expect(first.at(-1)!.pool).toEqual(state.pool);

      for (let n = 0; n < 80 && state.phase === 'player'; n++) {
        const result = applyAction(state, pick(legalActions(state, config), rng), config, rng);
        expect(result.ok).toBe(true);
        if (!result.ok) break;
        const steps = buildTimeline(state, result.events, result.state, config.status);
        const last = steps.at(-1)!;
        expect(last.player).toEqual({
          hp: result.state.player.hp,
          block: result.state.player.block,
          statuses: result.state.player.statuses,
          armor: result.state.player.armor,
          amped: result.state.amped,
          spikes: result.state.spikes,
          dragged: result.state.dragged,
        });
        // Dragged replays forward to the real count too.
        expect(buildTimeline(state, [...result.events, { type: 'victory' }], result.state, config.status).at(-2)!.player.dragged ?? 0).toBe(result.state.dragged);
        expect(last.enemies).toEqual(result.state.enemies.map((e) => ({ ...vitalsOf(e), ...conditionsOf(e) })));
        expect(last.pool).toEqual(result.state.pool);
        // Replaying forward should already land on the real numbers before the final snap.
        const replayed = buildTimeline(state, [...result.events, { type: 'victory' }], result.state, config.status).at(-2)!;
        expect(replayed.player.hp).toBe(result.state.player.hp);
        expect(replayed.enemies.map((e) => e.hp)).toEqual(result.state.enemies.map((e) => e.hp));
        expect(replayed.player.statuses).toEqual(result.state.player.statuses);
        expect(replayed.enemies.map((e) => e.statuses)).toEqual(result.state.enemies.map((e) => e.statuses));
        expect(replayed.enemies.map(conditionsOf)).toEqual(result.state.enemies.map(conditionsOf));
        for (const step of steps) {
          expect(step.player.hp).toBeGreaterThanOrEqual(0);
          for (const enemy of step.enemies) expect(enemy.hp).toBeGreaterThanOrEqual(0);
          expect(step.player.block).toBeGreaterThanOrEqual(0);
        }
        state = result.state;
        actionsChecked++;
      }
    }
    expect(actionsChecked).toBeGreaterThan(500);
  });
});

describe('buildTimeline: enemy heals', () => {
  it("raises each healed enemy's HP on its own beat and lands on the real state", () => {
    const config = defaultBattleConfig([
      { id: 'medic', maxHp: 40, intents: [{ type: 'heal', amount: 6, target: 'all' }] },
      { id: 'buddy', maxHp: 40, intents: [{ type: 'block', amount: 2 }] },
    ]);
    const rng = createSeededRng(4);
    const opened = createBattle(config, rng).state;
    const state = { ...opened, enemies: opened.enemies.map((e, i) => ({ ...e, hp: i === 0 ? 30 : 20 })) };
    const result = applyAction(state, { type: 'endTurn' }, config, rng);
    if (!result.ok) throw new Error(result.error);
    const steps = buildTimeline(state, result.events, result.state, config.status);
    const beats = steps.filter((s) => s.event?.type === 'healed');
    expect(beats.map((s) => s.enemies.map((e) => e.hp))).toEqual([
      [36, 20],
      [36, 26],
    ]);
    expect(steps.at(-1)!.enemies.map((e) => e.hp)).toEqual(result.state.enemies.map((e) => e.hp));
  });
});

describe('buildTimeline: Gold and Bounty', () => {
  it('adds Bounty stacks, clears them on the payout beat, and counts the gold beat by beat', () => {
    const before = battle();
    const events: BattleEvent[] = [
      { type: 'goldGained', amount: 2, source: 'spell' },
      { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'bounty', stacks: 2 },
      { type: 'damaged', target: 'enemy', enemy: 0, amount: 3, blocked: 0, source: 'attack' },
      { type: 'goldGained', amount: 6, source: 'bounty', enemy: 0 },
      { type: 'victory' },
    ];
    const after = { ...before, enemies: [{ ...before.enemies[0]!, hp: before.enemies[0]!.hp - 3 }] };
    const steps = buildTimeline(before, events, after, STATUS_CONFIG);
    expect(steps.map((s) => s.goldGained)).toEqual([2, 2, 2, 8, 8]);
    expect(steps.map((s) => s.enemies[0]!.bounty)).toEqual([0, 2, 2, 0, 0]);
  });
});

describe('diceAtBeat', () => {
  const stained: DieDefinition[] = [
    { id: 'a', faces: ['red', 'dirty', 'blue', 'red', 'blue', 'green'] },
    { id: 'b', faces: ['dirty', 'white', 'white', 'black', 'black', 'gold'] },
  ];
  const events: BattleEvent[] = [
    { type: 'enemyIntent', enemy: 0, intent: { type: 'stain' } },
    { type: 'stained', enemy: 0, die: 0, face: 1, from: 'green' },
    { type: 'enemyIntent', enemy: 1, intent: { type: 'stain' } },
    { type: 'stained', enemy: 1, die: 1, face: 0, from: 'white' },
    { type: 'rolled', colors: ['dirty', 'dirty'], faces: [1, 0], discarded: [] },
  ];

  it("keeps each face's old color until its stained beat plays", () => {
    expect(diceAtBeat(stained, events, 0).map((d) => d.faces[1])).toEqual(['green', 'white']);
    expect(diceAtBeat(stained, events, 0)[1]!.faces[0]).toBe('white');
    // On the stained beat itself the face is Dirty already, so the splat lands on it.
    expect(diceAtBeat(stained, events, 1)[0]!.faces[1]).toBe('dirty');
    expect(diceAtBeat(stained, events, 1)[1]!.faces[0]).toBe('white');
    expect(diceAtBeat(stained, events, 3)).toBe(stained);
  });

  it('splats a Stain 2 one face per beat, even two faces of the same die (Issue #47)', () => {
    const dice: DieDefinition[] = [{ id: 'a', faces: ['dirty', 'red', 'dirty', 'red', 'blue', 'green'] }];
    const two: BattleEvent[] = [
      { type: 'enemyIntent', enemy: 0, intent: { type: 'stain', faces: 2 } },
      { type: 'stained', enemy: 0, die: 0, face: 2, from: 'blue' },
      { type: 'stained', enemy: 0, die: 0, face: 0, from: 'red' },
    ];
    expect(diceAtBeat(dice, two, 0)[0]!.faces.slice(0, 3)).toEqual(['red', 'red', 'blue']);
    expect(diceAtBeat(dice, two, 1)[0]!.faces.slice(0, 3)).toEqual(['red', 'red', 'dirty']);
    expect(diceAtBeat(dice, two, 2)).toBe(dice);
  });

  it('returns the dice themselves when no Stain is still to come', () => {
    expect(diceAtBeat(stained, events, 4)).toBe(stained);
    expect(diceAtBeat(stained, [], 0)).toBe(stained);
  });

  it("plays Loaded Brush's drop and Fresh Bristles' Amped on their own beats", () => {
    const config: BattleConfig = { ...defaultBattleConfig(), brushes: { owned: ['loaded_brush', 'fresh_bristles'], numbers: BRUSH_NUMBERS } };
    const { state, events } = createBattle(config, createSeededRng(3));
    const before = beforeOpeningRoll(state, events);
    expect(before.pool).toEqual([]);
    expect(before.amped).toBe(false);
    const steps = buildTimeline(before, events, state, config.status);
    const roll = events.find((e) => e.type === 'rolled')!;
    const drops = events.find((e) => e.type === 'brushDrops')!;
    const at = (type: BattleEvent['type']) => steps.find((s) => s.event?.type === type)!;
    expect(at('statusApplied').player.amped).toBe(true);
    expect(at('rolled').pool).toEqual(roll.type === 'rolled' ? roll.colors.slice(0, roll.colors.length - roll.discarded.length) : []);
    expect(at('brushDrops').pool).toEqual(state.pool);
    expect(drops.type === 'brushDrops' && drops.added).toHaveLength(1);
  });
});

describe('buildTimeline with Turpentine Sponge', () => {
  it('scrubs the Dirty drop on its own beat, after the roll', () => {
    const before = battle({ pool: ['blue', 'dirty'] });
    const events: BattleEvent[] = [
      { type: 'rolled', colors: ['dirty', 'red'], faces: [0, 1], discarded: [] },
      { type: 'brushActed', brush: 'turpentine_sponge' },
      { type: 'dropsScrubbed', removed: 1 },
    ];
    const after = battle({ pool: ['blue', 'dirty', 'red'] });
    const steps = buildTimeline(before, events, after, STATUS_CONFIG);
    expect(steps.map((s) => s.pool)).toEqual([
      ['blue', 'dirty', 'dirty', 'red'],
      ['blue', 'dirty', 'dirty', 'red'],
      ['blue', 'dirty', 'red'],
    ]);
  });
});
