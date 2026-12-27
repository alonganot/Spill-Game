import { describe, expect, it } from 'vitest';
import { paintTiersFor } from '../data/colors';
import { applyAction, createBattle } from './battle';
import { petPoolSize, startingSelfPoison } from './pets';
import { applyRunAction, createRun, runPoolSize, victoryGold } from './run';
import { countingRng, fixedDie, noopRng, patchEnemy, sequenceRng, testConfig, testPet } from './testUtils';
import type { BattleConfig, BattleEvent, BattleState, Color, DieDefinition, EnemyDefinition, Rng, RunAction, RunConfig, RunState } from './types';

// The Milestone 21 pets (RULES.md §4, Pets): Suds, Tock, and Snare. Test numbers, not PET_NUMBERS.

const tock = testPet('tock', { everyTurns: 3, poolSizeChange: -2 });
const snare = testPet('snare', { damagePerSkip: 5, startingSelfPoison: 1 });
const calm: EnemyDefinition = { id: 'calm', maxHp: 30, intents: [{ type: 'block', amount: 1 }] };
const stainer: EnemyDefinition = { id: 'stainer', maxHp: 30, intents: [{ type: 'stain' }] };

function endTurn(state: BattleState, config: BattleConfig, rng: Rng = noopRng): { state: BattleState; events: BattleEvent[] } {
  const result = applyAction(state, { type: 'endTurn' }, config, rng);
  if (!result.ok) throw new Error(result.error);
  return { state: result.state, events: result.events };
}

describe('Tock', () => {
  it('holds two fewer drops, never below 1', () => {
    expect(petPoolSize(8, tock)).toBe(6);
    expect(petPoolSize(2, tock)).toBe(1);
    expect(petPoolSize(8, snare)).toBe(8);
  });

  it('Slows a random enemy on turns 3 and 6, right after the roll, and not on the turns between', () => {
    const config = testConfig({ pet: tock, enemies: [calm, calm] });
    let state = createBattle(config, noopRng).state;
    const slowsOn: number[] = [];
    for (let turn = 2; turn <= 7; turn++) {
      // Clear any Slow first, so every Tock turn has both enemies to pick from.
      state = { ...state, enemies: state.enemies.map((e) => ({ ...e, slowed: false, slowImmune: false })) };
      // The fight's draws: three dice, then Tock's pick (0.9 of two enemies is the second).
      const next = endTurn(state, config, sequenceRng([0, 0, 0, 0.9]));
      state = next.state;
      expect(state.turn).toBe(turn);
      const acted = next.events.filter((e) => e.type === 'petActed');
      if (acted.length > 0) {
        slowsOn.push(turn);
        expect(acted).toEqual([{ type: 'petActed', pet: 'tock', enemy: 1 }]);
        expect(next.events.at(-1)).toEqual({ type: 'statusApplied', target: 'enemy', enemy: 1, status: 'slow', stacks: 1 });
        // Right after the roll: the roll is the beat just before Tock's.
        expect(next.events.at(-3)?.type).toBe('rolled');
        expect(state.enemies[1]!.slowed).toBe(true);
      }
    }
    expect(slowsOn).toEqual([3, 6]);
  });

  it('passes over enemies that are Scared, Hidden, Slow-immune, already Slowed, defeated, or about to Stain', () => {
    const config = testConfig({ pet: tock, enemies: [calm, calm, calm, calm, calm, stainer, calm] });
    let state = { ...createBattle(config, noopRng).state, turn: 2 };
    state = patchEnemy(state, { scared: 1 }, 0);
    state = patchEnemy(state, { hidden: true }, 1);
    state = patchEnemy(state, { slowImmune: true }, 2);
    state = patchEnemy(state, { slowed: true }, 3);
    state = patchEnemy(state, { hp: 0 }, 4);
    // Hidden ends as the enemy's turn comes; a Scared enemy skips and stays Scared at 1 → 0, so keep it Scared longer.
    state = patchEnemy(state, { scared: 3 }, 0);
    const { state: after, events } = endTurn(state, config);
    expect(after.turn).toBe(3);
    // Enemy 1's Hide ended as its turn came, so it can be Slowed again; enemy 3's Slow was used up by its skip,
    // which gave it Slow Immunity. With noopRng Tock picks the first enemy it can.
    expect(events).toContainEqual({ type: 'petActed', pet: 'tock', enemy: 1 });
    expect(after.enemies[6]!.slowed).toBe(false);
    expect(after.enemies[5]!.slowed).toBe(false);
  });

  it('with no enemy it can Slow, does nothing and draws nothing', () => {
    const config = testConfig({ pet: tock, enemies: [stainer] });
    const plain = testConfig({ enemies: [stainer] });
    const begin = (cfg: BattleConfig) => ({ ...createBattle(cfg, noopRng).state, turn: 2 });
    const withTock = countingRng();
    const without = countingRng();
    const { events } = endTurn(begin(config), config, withTock);
    endTurn(begin(plain), plain, without);
    expect(events.some((e) => e.type === 'petActed')).toBe(false);
    expect(withTock.draws()).toBe(without.draws());
  });

  it('its Slow makes the enemy skip its next action, which comes back the turn after', () => {
    const hitter: EnemyDefinition = { id: 'hitter', maxHp: 30, intents: [{ type: 'attack', amount: 4 }, { type: 'block', amount: 2 }] };
    const config = testConfig({ pet: tock, enemies: [hitter] });
    const state = { ...createBattle(config, noopRng).state, turn: 2 };
    const slowed = endTurn(state, config).state;
    expect(slowed.enemies[0]!.slowed).toBe(true);
    const shown = slowed.enemies[0]!.intentIndex;
    const { state: after, events } = endTurn(slowed, config);
    expect(events).toContainEqual({ type: 'enemySkipped', enemy: 0, intent: hitter.intents[shown % 2], by: 'slow' });
    // A Slowed intent isn't used up: the same one shows again.
    expect(after.enemies[0]!.intentIndex).toBe(shown);
  });
});

describe('Snare', () => {
  const hitter: EnemyDefinition = { id: 'hitter', maxHp: 30, intents: [{ type: 'attack', amount: 4 }] };
  const config = testConfig({ pet: snare, enemies: [hitter, hitter] });
  const begun = createBattle(config, noopRng).state;

  it('starts you Poisoned, like Smear, from the shared rule', () => {
    expect(startingSelfPoison(snare)).toBe(1);
    expect(startingSelfPoison(testPet('smear', { poisonPerTurn: 1, startingSelfPoison: 2 }))).toBe(2);
    expect(startingSelfPoison(tock)).toBe(0);
    const { state, events } = createBattle(config, noopRng);
    expect(state.player.statuses.poison).toBe(1);
    expect(events.slice(0, 2)).toEqual([
      { type: 'petActed', pet: 'snare' },
      { type: 'statusApplied', target: 'player', status: 'poison', stacks: 1 },
    ]);
  });

  it('hurts each enemy that skips (Silenced, Slowed, or Scared) right after the skip, through its Block', () => {
    for (const status of [{ silenced: true }, { slowed: true }, { scared: 1 }]) {
      const s = patchEnemy(begun, { ...status, block: 7 }, 1);
      const { state, events } = endTurn(s, config);
      const skip = events.findIndex((e) => e.type === 'enemySkipped');
      expect(events[skip]).toMatchObject({ type: 'enemySkipped', enemy: 1 });
      expect(events.slice(skip + 1, skip + 3)).toEqual([
        { type: 'petActed', pet: 'snare', enemy: 1 },
        { type: 'damaged', target: 'enemy', enemy: 1, amount: 5, blocked: 0, source: 'pet' },
      ]);
      expect(state.enemies[1]!.hp).toBe(25);
      // The enemy that acted takes nothing from Snare.
      expect(state.enemies[0]!.hp).toBe(30);
    }
  });

  it('adds no Curse (it has cleared by then)', () => {
    const s = patchEnemy(begun, { silenced: true, cursed: true }, 0);
    const { state } = endTurn(s, config);
    expect(state.enemies[0]!.hp).toBe(25);
  });

  it('hits a Scared enemy on each action its Scare skips', () => {
    let s = patchEnemy(begun, { scared: 2 }, 0);
    s = endTurn(s, config).state;
    expect(s.enemies[0]!.hp).toBe(25);
    s = endTurn(s, config).state;
    expect(s.enemies[0]!.hp).toBe(20);
    // The Scare is over: it acts, and Snare does nothing.
    s = endTurn(s, config).state;
    expect(s.enemies[0]!.hp).toBe(20);
  });

  it('does nothing on a Stain, which no skip stops, nor without Snare', () => {
    const stainy = testConfig({ pet: snare, enemies: [stainer] });
    const s = patchEnemy(createBattle(stainy, noopRng).state, { silenced: true });
    expect(endTurn(s, stainy).events.some((e) => e.type === 'petActed' && e.pet === 'snare')).toBe(false);
    const plain = testConfig({ enemies: [hitter] });
    const quiet = patchEnemy(createBattle(plain, noopRng).state, { silenced: true });
    expect(endTurn(quiet, plain).state.enemies[0]!.hp).toBe(30);
  });

  it('a kill pays its Bounty, counts as the pet’s, and can win the fight at once', () => {
    let s = patchEnemy(begun, { silenced: true, hp: 4, bounty: 2 }, 0);
    s = patchEnemy(s, { scared: 1, hp: 5 }, 1);
    const { state, events } = endTurn(s, config);
    expect(state.phase).toBe('victory');
    expect(events).toContainEqual({ type: 'goldGained', amount: 2 * config.status.bountyGold, source: 'bounty', enemy: 0 });
    expect(state.enemies[0]!.defeat).toEqual({ by: 'pet', poison: 0, bounty: 2 });
    expect(events.at(-1)).toEqual({ type: 'victory' });
    // The fight ended there: no new turn was rolled.
    expect(events.some((e) => e.type === 'rolled')).toBe(false);
  });

  it('a kill that leaves others standing lets the rest act, and a Scrape-less pet changes nothing else', () => {
    const s = patchEnemy(begun, { silenced: true, hp: 3 }, 0);
    const { state, events } = endTurn(s, config);
    expect(state.enemies[0]!.hp).toBe(0);
    expect(state.phase).toBe('player');
    expect(events).toContainEqual({ type: 'enemyIntent', enemy: 1, intent: hitter.intents[0] });
  });
});

// ---------- Suds (a run rule) ----------

const suds = testPet('suds', { facesPerWin: 1, goldPerFace: 2 });
const foe: EnemyDefinition = { id: 'foe', maxHp: 10, intents: [{ type: 'attack', amount: 3 }] };

function runConfig(overrides: Partial<RunConfig> = {}): RunConfig {
  const { dice: _dice, enemies: _enemies, ...battle } = testConfig();
  return {
    battle,
    encounters: [
      { kind: 'normal', act: 1, groups: [[foe]] },
      { kind: 'boss', act: 1, groups: [[foe]] },
    ],
    map: null,
    endless: { slots: [{ kind: 'normal', act: 2, groups: [[foe]] }], hpPerFight: 0.5, powerPerFight: 1, bossExtraSteps: 0 },
    startingDice: [{ id: 'striped', faces: ['red', 'blue', 'green'] }, fixedDie('red')],
    startingGold: 0,
    startingDiceCap: 3,
    maxDiceCap: 4,
    shopDice: [{ die: fixedDie('green'), price: 30 }],
    economy: {
      goldPerWin: { normal: 10, elite: 20, boss: 30 },
      leftoverColorGold: 0,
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
        diceForSale: 1,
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
    repaintColors: ['red', 'blue', 'green'],
    paintTiers: paintTiersFor(['red', 'blue', 'green']),
    rainbowRepaintChance: 0,
    pet: suds,
    secondaryColors: ['purple', 'cyan', 'orange'],
    brushes: null,
    mastery: null,
    revives: {},
    ...overrides,
  };
}

function act(run: RunState, action: RunAction, cfg: RunConfig, rng: Rng = noopRng): { state: RunState; events: BattleEvent[] } {
  const result = applyRunAction(run, action, cfg, rng);
  if (!result.ok) throw new Error(`Run action failed: ${result.error}`);
  return { state: result.state, events: result.events };
}

/** The run with faces 0 and 2 of its first die Dirty (red and green before their Stains) and `gold` held. */
function stained(run: RunState, gold: number): RunState {
  const dice: DieDefinition[] = run.dice.map((d, i) => (i === 0 ? { ...d, faces: ['dirty', 'blue', 'dirty'] as Color[] } : d));
  return {
    ...run,
    gold,
    dice,
    stains: [
      { dieIndex: 0, faceIndex: 0, from: 'red' },
      { dieIndex: 0, faceIndex: 2, from: 'green' },
    ],
  };
}

/** The current fight won: every enemy down. */
function won(run: RunState): RunState {
  const battle = run.battle!;
  return { ...run, battle: { ...battle, phase: 'victory', pool: [], enemies: battle.enemies.map((e) => ({ ...e, hp: 0 })) } };
}

describe('Suds', () => {
  it('after a won fight, pays its fee and cleans one random Dirty face back to its old color, before the Reward', () => {
    const cfg = runConfig();
    const run = won(stained(createRun(cfg, noopRng).state, 0));
    // The fight pays 10 gold; then Suds's draw: 0.9 of two Dirty faces is the second (die 0, face 2).
    const { state, events } = act(run, { type: 'continue' }, cfg, sequenceRng([0.9, 0, 0, 0, 0]));
    expect(events.slice(0, 3)).toEqual([
      { type: 'petActed', pet: 'suds' },
      { type: 'petFee', amount: 2 },
      { type: 'cleaned', die: 0, face: 2, to: 'green' },
    ]);
    expect(state.phase).toBe('reward');
    expect(state.gold).toBe(10 - 2);
    expect(state.dice[0]!.faces).toEqual(['dirty', 'blue', 'green']);
    // The cleaned face's record goes; the other Dirty face keeps its own.
    expect(state.stains).toEqual([{ dieIndex: 0, faceIndex: 0, from: 'red' }]);
  });

  it("counts the win's full gold in the Journal tally, and its fee isn't shop spending", () => {
    const cfg = runConfig();
    const run = won(stained(createRun(cfg, noopRng).state, 0));
    const { state } = act(run, { type: 'continue' }, cfg);
    expect(state.stats.tally.gold - run.stats.tally.gold).toBe(victoryGold(run, cfg).total);
    expect(state.stats.shopGoldSpent).toBe(0);
  });

  it('cleans nothing, and draws nothing, when the gold held after the win is short of its fee', () => {
    const cfg = runConfig({ economy: { ...runConfig().economy, goldPerWin: { normal: 1, elite: 1, boss: 1 } } });
    const run = won(stained(createRun(cfg, noopRng).state, 0));
    const withSuds = countingRng();
    const without = countingRng();
    const { state, events } = act(run, { type: 'continue' }, cfg, withSuds);
    act(run, { type: 'continue' }, { ...cfg, pet: null }, without);
    expect(events.some((e) => e.type === 'petActed')).toBe(false);
    expect(state.gold).toBe(1);
    expect(state.dice).toEqual(run.dice);
    expect(withSuds.draws()).toBe(without.draws());
  });

  it('with no Dirty face (or none whose old color the run knows), does nothing and costs nothing', () => {
    const cfg = runConfig();
    const clean = won(createRun(cfg, noopRng).state);
    expect(act(clean, { type: 'continue' }, cfg).state.gold).toBe(10);
    const unknown = won({ ...stained(createRun(cfg, noopRng).state, 0), stains: [] });
    const { state, events } = act(unknown, { type: 'continue' }, cfg);
    expect(state.gold).toBe(10);
    expect(events).toEqual([]);
  });

  it('cleans as many faces as it can pay for, up to its count', () => {
    const cfg = runConfig({ pet: testPet('suds', { facesPerWin: 3, goldPerFace: 4 }) });
    const run = won(stained(createRun(cfg, noopRng).state, 0));
    // 10 gold pays for two faces of 4; the third (none left anyway) isn't tried.
    const { state, events } = act(run, { type: 'continue' }, cfg);
    expect(events.filter((e) => e.type === 'cleaned')).toHaveLength(2);
    expect(state.gold).toBe(2);
    expect(state.dice[0]!.faces).toEqual(['red', 'blue', 'green']);
    expect(state.stains).toEqual([]);
  });

  it("does nothing after the run's last fight", () => {
    const cfg = runConfig({ endless: null });
    let run = stained(createRun(cfg, noopRng).state, 0);
    run = act(won(run), { type: 'continue' }, cfg).state;
    run = act(run, { type: 'chooseReward', index: 0 }, cfg).state;
    run = act(run, { type: 'leaveShop' }, cfg).state;
    const before = run.dice;
    const { state, events } = act(won(run), { type: 'continue' }, cfg);
    expect(state.phase).toBe('victory');
    expect(events).toEqual([]);
    expect(state.dice).toEqual(before);
  });

  it('acts in Endless too, after the next fight is drawn', () => {
    const cfg = runConfig();
    let run = createRun(cfg, noopRng).state;
    run = act(won(run), { type: 'continue' }, cfg).state;
    run = act(run, { type: 'chooseReward', index: 0 }, cfg).state;
    run = act(run, { type: 'leaveShop' }, cfg).state;
    const last = won(stained(run, 0));
    const { state, events } = act(last, { type: 'enterEndless' }, cfg);
    expect(state.endless).toEqual({ won: 0 });
    expect(state.stages).toHaveLength(3);
    expect(events.map((e) => e.type)).toEqual(['petActed', 'petFee', 'cleaned']);
    expect(state.gold).toBe(30 - 2);
  });

  it('leaves the pool its full size, unlike Tock', () => {
    expect(runPoolSize(runConfig())).toBe(runConfig().battle.maxPoolSize);
    expect(runPoolSize(runConfig({ pet: tock }))).toBe(runConfig().battle.maxPoolSize - 2);
  });
});
