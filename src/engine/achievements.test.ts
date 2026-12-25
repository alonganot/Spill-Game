import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_GOALS as GOALS } from '../data/achievements';
import { paintTiersFor } from '../data/colors';
import { metaAchievements, runAchievements, type MetaProgress } from './achievements';
import { applyRunAction, createRun } from './run';
import { fixedDie, noopRng, testConfig, testPet } from './testUtils';
import type { AchievementId, BattleState, EnemyDefinition, EnemyState, RunAction, RunConfig, RunState } from './types';

function enemy(id: string, maxHp = 10): EnemyDefinition {
  return { id, maxHp, intents: [{ type: 'attack', amount: 3 }] };
}

const { dice: _dice, enemies: _enemies, ...battle } = testConfig();
const config: RunConfig = {
  battle: {
    ...battle,
    attacks: [
      ...battle.attacks,
      { id: 'splash', cost: { blue: 1 }, effects: [{ type: 'damage', amount: 50, area: true }] },
      { id: 'smite', cost: { blue: 1 }, effects: [{ type: 'damage', amount: 50 }] },
      { id: 'wall', cost: { blue: 1 }, effects: [{ type: 'block', amount: 60 }] },
      { id: 'purify', cost: { blue: 1 }, effects: [{ type: 'cleanse' }] },
    ],
  },
  encounters: [
    { kind: 'normal', act: 1, groups: [[enemy('a'), enemy('b'), enemy('c')]] },
    { kind: 'boss', act: 1, groups: [[enemy('boss')]] },
  ],
  map: null,
  endless: { slots: [{ kind: 'boss', act: 1, groups: [[enemy('endless')]] }], hpPerFight: 0, powerPerFight: 0, bossExtraSteps: 0 },
  startingDice: [fixedDie('red'), fixedDie('blue')],
  startingGold: 0,
  startingDiceCap: 3,
  maxDiceCap: 4,
  shopDice: [{ die: fixedDie('green'), price: 30 }],
  economy: {
    goldPerWin: { normal: 10, elite: 20, boss: 0 },
    leftoverColorGold: 0,
    interest: { step: 5, max: 0 },
    rewards: { normal: { gold: 15, heal: 5 }, elite: { gold: 25, heal: 9 }, boss: { gold: 40, heal: 12 } },
    upgradeRewardChance: 0,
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
  pet: null,
  secondaryColors: [],
  brushes: null,
  mastery: null,
};

/** Applies an action and returns what it earned. */
function step(run: RunState, action: RunAction, cfg: RunConfig = config): { run: RunState; earned: AchievementId[] } {
  const result = applyRunAction(run, action, cfg, noopRng);
  if (!result.ok) throw new Error(`Run action failed: ${result.error}`);
  return { run: result.state, earned: runAchievements({ before: run, after: result.state, action, events: result.events }, cfg, GOALS) };
}

const cast = (attackId: string, target?: number): RunAction => ({ type: 'battle', action: { type: 'trigger', attackId, target } });

function withBattle(run: RunState, patch: (b: BattleState) => BattleState): RunState {
  return { ...run, battle: patch(run.battle!) };
}

const start = () => createRun(config, noopRng).state;

/** A run in its last (boss) fight, with a pool of blues. */
function atBoss(patch: Partial<RunState> = {}): RunState {
  const run = start();
  return { ...run, stageIndex: 1, ...patch, battle: { ...run.battle!, enemies: [run.battle!.enemies[0]!], pool: ['blue', 'blue', 'blue'] } };
}

describe('fight feats', () => {
  it('Double Trouble: an area spell that defeats 3 enemies at once, not a single-target one', () => {
    const run = withBattle(start(), (b) => ({ ...b, pool: ['blue'] }));
    expect(step(run, cast('splash')).earned).toContain('double_trouble');
    const two = withBattle(run, (b) => ({ ...b, enemies: b.enemies.map((e, i) => (i === 2 ? { ...e, hp: 0, defeat: { by: 'attack', poison: 0, bounty: 0 } } : e)) }));
    expect(step(two, cast('splash')).earned).not.toContain('double_trouble');
    expect(step(run, cast('smite')).earned).not.toContain('double_trouble');
  });

  it('Toxic Overload: a Poison tick defeats an enemy with 40+ Poison', () => {
    const poisoned = (poison: number, hp: number) =>
      withBattle(start(), (b) => ({
        ...b,
        enemies: b.enemies.map((e, i) => (i === 0 ? { ...e, hp, statuses: { poison, burn: 0 } } : e)),
      }));
    expect(step(poisoned(GOALS.poisonKill, 10), { type: 'battle', action: { type: 'endTurn' } }).earned).toContain('toxic_overload');
    expect(step(poisoned(GOALS.poisonKill - 1, 10), { type: 'battle', action: { type: 'endTurn' } }).earned).not.toContain('toxic_overload');
    // Burn, not Poison, finishing it off doesn't count.
    const burnt = withBattle(start(), (b) => ({
      ...b,
      enemies: b.enemies.map((e, i) => (i === 0 ? { ...e, hp: 45, statuses: { poison: 40, burn: 2 } } : e)),
    }));
    expect(step(burnt, { type: 'battle', action: { type: 'endTurn' } }).earned).not.toContain('toxic_overload');
  });

  it('Wanted Dead: defeating an enemy with 4+ Bounty', () => {
    const run = withBattle(start(), (b) => ({ ...b, pool: ['blue'], enemies: b.enemies.map((e, i) => (i === 0 ? { ...e, bounty: GOALS.bounty } : e)) }));
    expect(step(run, cast('smite', 0)).earned).toContain('wanted_dead');
    const low = withBattle(run, (b) => ({ ...b, enemies: b.enemies.map((e, i) => (i === 0 ? { ...e, bounty: GOALS.bounty - 1 } : e)) }));
    expect(step(low, cast('smite', 0)).earned).not.toContain('wanted_dead');
  });

  it('Fortress and Clean Slate', () => {
    const run = withBattle(start(), (b) => ({ ...b, pool: ['blue'], player: { ...b.player, statuses: { poison: 3, burn: 2 } } }));
    expect(step(run, cast('wall')).earned).toContain('fortress');
    expect(step(run, cast('purify')).earned).toContain('clean_slate');
    const light = withBattle(run, (b) => ({ ...b, player: { ...b.player, statuses: { poison: 2, burn: 2 } } }));
    expect(step(light, cast('purify')).earned).not.toContain('clean_slate');
  });

  it('Trial by Fire: 5 Burn on one enemy in one turn', () => {
    let run = withBattle(start(), (b) => ({ ...b, pool: ['red', 'red', 'red', 'red', 'red', 'red', 'red', 'red', 'red', 'red'] }));
    const earned: AchievementId[] = [];
    for (let i = 0; i < GOALS.burnInTurn; i++) {
      const next = step(run, cast('scorch', 0));
      run = next.run;
      earned.push(...next.earned);
    }
    expect(earned).toEqual(['trial_by_fire']);
  });

  it('Palette Overflow: a turn starts with the pool full', () => {
    const full = withBattle(start(), (b) => ({ ...b, pool: Array(config.battle.maxPoolSize).fill('green') }));
    expect(step(full, { type: 'battle', action: { type: 'endTurn' } }).earned).toContain('palette_overflow');
    expect(step(start(), { type: 'battle', action: { type: 'endTurn' } }).earned).not.toContain('palette_overflow');
    // Dirty drops (Issue #36) fill slots by themselves, so they don't count.
    const clogged = withBattle(start(), (b) => ({ ...b, pool: [...Array(config.battle.maxPoolSize - 1).fill('green'), 'dirty'] }));
    expect(step(clogged, { type: 'battle', action: { type: 'endTurn' } }).earned).not.toContain('palette_overflow');
  });
});

describe('pet effects count (RULES.md §4, Pets)', () => {
  const endTurn: RunAction = { type: 'battle', action: { type: 'endTurn' } };
  /** Only the first enemy left standing, changed by `patch`. */
  const only = (run: RunState, patch: (e: EnemyState) => EnemyState) =>
    withBattle(run, (b) => ({ ...b, enemies: b.enemies.map((e, i) => (i === 0 ? patch(e) : { ...e, hp: 0 })) }));

  it("Toxic Overload: Smear's Poison stacks count toward the kill", () => {
    // Smear's 2 a turn bring the 38 left after the first tick back to 40, and that tick kills.
    const smear = { ...config, pet: testPet('smear', { poisonPerTurn: 2, startingSelfPoison: 0 }) };
    const fresh = createRun(smear, noopRng).state;
    const play = (cfg: RunConfig, run: RunState) => {
      const set = only(run, (e) => ({ ...e, hp: 79, statuses: { poison: GOALS.poisonKill - 1, burn: 0 } }));
      const first = step(set, endTurn, cfg);
      return step(first.run, endTurn, cfg);
    };
    const withPet = play(smear, fresh);
    expect(withPet.run.battle!.enemies[0]!.defeat).toMatchObject({ by: 'poison', poison: GOALS.poisonKill });
    expect(withPet.earned).toContain('toxic_overload');
    const without = play(config, start());
    expect(without.run.battle!.enemies[0]!.hp).toBeGreaterThan(0);
    expect(without.earned).not.toContain('toxic_overload');
  });

  it("Wanted Dead: Cinder's Bounty counts", () => {
    const cinder = { ...config, pet: testPet('cinder', { bountyPerBurn: 1, burnTickReduction: 1 }) };
    const kill = (cfg: RunConfig) => {
      // Only the Burn that ignites the enemy adds Bounty; the second Scorch adds none.
      let run = only(createRun(cfg, noopRng).state, (e) => ({ ...e, bounty: GOALS.bounty - 1 }));
      run = withBattle(run, (b) => ({ ...b, pool: ['red', 'red', 'red', 'red', 'blue'] }));
      run = step(run, cast('scorch', 0), cfg).run;
      run = step(run, cast('scorch', 0), cfg).run;
      return step(run, cast('smite', 0), cfg).earned;
    };
    expect(kill(cinder)).toContain('wanted_dead');
    expect(kill(config)).not.toContain('wanted_dead');
  });

  it("Untouchable: Smear's Poison on you is HP lost", () => {
    const smear = { ...config, pet: testPet('smear', { poisonPerTurn: 1, startingSelfPoison: 2 }) };
    const run = createRun(smear, noopRng).state;
    // Block soaks the boss's hit, but not the Poison Smear put on you.
    const boss: RunState = { ...run, stageIndex: 1, battle: { ...run.battle!, enemies: [run.battle!.enemies[0]!], pool: [], player: { ...run.battle!.player, block: 10 } } };
    const turned = step(boss, endTurn, smear).run;
    expect(turned.stats.battle.hpLost).toBe(2);
    const won = step(withBattle(turned, (b) => ({ ...b, pool: ['blue'] })), cast('smite', 0), smear);
    expect(won.run.battle!.phase).toBe('victory');
    expect(won.earned).not.toContain('untouchable');
  });

  it("Palette Overflow: with Prism Beetle the pool is full one drop sooner", () => {
    const beetle = { ...config, pet: testPet('prism_beetle', { firstMixDrops: 2, poolSizeChange: -1 }) };
    const run = createRun(beetle, noopRng).state;
    const nearlyFull = withBattle(run, (b) => ({ ...b, pool: Array(config.battle.maxPoolSize - 3).fill('green') }));
    // Two dice roll in: the pool reaches the Beetle's smaller maximum.
    expect(step(nearlyFull, endTurn, beetle).earned).toContain('palette_overflow');
    expect(step(nearlyFull, endTurn, config).earned).not.toContain('palette_overflow');
  });
});

describe('Hum and Scrape count (RULES.md §4, Pets)', () => {
  const endTurn: RunAction = { type: 'battle', action: { type: 'endTurn' } };
  const humCfg: RunConfig = {
    ...config,
    battle: { ...config.battle, attacks: [...config.battle.attacks, { id: 'bulwark', cost: { blue: 1 }, effects: [{ type: 'block', amount: GOALS.block / 2 }] }] },
    pet: testPet('hum', { meterSize: 4, spellMultiplier: 2, stingHp: 2 }),
  };
  /** A run with Hum (favorite color purple), charged. */
  const charged = (run: RunState): RunState => withBattle({ ...run, pet: { id: 'hum', favoriteColor: 'purple' } }, (b) => ({ ...b, petMeter: 4 }));

  it("Fortress and Trial by Fire: a charged Hum's doubled Block and Burn count", () => {
    const run = charged(withBattle(createRun(humCfg, noopRng).state, (b) => ({ ...b, pool: ['blue', 'red', 'red'] })));
    expect(step(run, cast('bulwark'), humCfg).earned).toContain('fortress');
    expect(step({ ...run, pet: null }, cast('bulwark'), { ...humCfg, pet: null }).earned).not.toContain('fortress');
    // Two Burn from one doubled cast, after 3 this turn already.
    const burning = { ...run, stats: { ...run.stats, battle: { ...run.stats.battle, burnThisTurn: [GOALS.burnInTurn - 2] } } };
    expect(step(burning, cast('scorch', 0), humCfg).earned).toContain('trial_by_fire');
  });

  it("Untouchable: Hum's sting is HP lost", () => {
    const run = createRun(humCfg, noopRng).state;
    const boss = charged({ ...run, stageIndex: 1, battle: { ...run.battle!, enemies: [run.battle!.enemies[0]!], pool: ['blue'] } });
    const won = step(boss, cast('smite', 0), humCfg);
    expect(won.run.battle!.phase).toBe('victory');
    expect(won.run.stats.battle.hpLost).toBe(2);
    expect(won.earned).not.toContain('untouchable');
  });

  it("Untouchable: a hit Scrape absorbs is no HP lost", () => {
    const scrape = { ...config, pet: testPet('scrape', { usesPerFight: 1, dropsEaten: 2 }) };
    const run = createRun(scrape, noopRng).state;
    const boss: RunState = { ...run, stageIndex: 1, battle: { ...run.battle!, enemies: [run.battle!.enemies[0]!], pool: ['blue', 'blue'] } };
    const play = (guard: boolean) => {
      const armed = guard ? step(boss, { type: 'battle', action: { type: 'armPet', target: 0 } }, scrape).run : boss;
      const turned = step(armed, endTurn, scrape).run;
      return step(turned, cast('smite', 0), scrape);
    };
    const guarded = play(true);
    expect(guarded.run.battle!.phase).toBe('victory');
    expect(guarded.earned).toContain('untouchable');
    expect(play(false).earned).not.toContain('untouchable');
  });
});

describe('boss feats', () => {
  it('Untouchable: Block absorbing hits is fine, losing HP is not (Poison included)', () => {
    expect(step(atBoss(), cast('smite')).earned).toContain('untouchable');
    const hurt = atBoss();
    const hit = { ...hurt, stats: { ...hurt.stats, battle: { ...hurt.stats.battle, hpLost: 1 } } };
    expect(step(hit, cast('smite')).earned).not.toContain('untouchable');
    // Only a boss counts.
    const normal = withBattle(start(), (b) => ({ ...b, pool: ['blue'], enemies: [b.enemies[0]!] }));
    expect(step(normal, cast('smite', 0)).earned).not.toContain('untouchable');
  });

  it('One-Color Wonder: every face of every die is the same color', () => {
    expect(step(atBoss({ dice: [fixedDie('blue'), { id: 'b6', faces: Array(6).fill('blue') }] }), cast('smite')).earned).toContain(
      'one_color_wonder',
    );
    expect(step(atBoss(), cast('smite')).earned).not.toContain('one_color_wonder');
    // Dirty faces are an enemy's doing, not a color you chose (Issue #36).
    expect(step(atBoss({ dice: [fixedDie('dirty'), fixedDie('dirty')] }), cast('smite')).earned).not.toContain('one_color_wonder');
  });

  it('The Hard Way: no + spells and no mixes in that fight', () => {
    expect(step(atBoss(), cast('smite')).earned).toContain('the_hard_way');
    const upgraded = atBoss({ upgradedSpells: ['smite'] });
    expect(step(upgraded, cast('smite')).earned).not.toContain('the_hard_way');
  });

  it('By a Thread: winning with exactly 1 HP', () => {
    const run = withBattle(atBoss(), (b) => ({ ...b, player: { ...b.player, hp: 1 } }));
    expect(step(run, cast('smite')).earned).toContain('by_a_thread');
    expect(step(atBoss(), cast('smite')).earned).not.toContain('by_a_thread');
  });
});

describe('run victory', () => {
  const won = (patch: Partial<RunState['stats']> = {}, gold = 0) => {
    const run = step(atBoss(), cast('smite')).run;
    return step({ ...run, gold, stats: { ...run.stats, colorsSpent: {}, ...patch } }, { type: 'continue' }).earned;
  };

  it('a clean win earns every challenge', () => {
    expect(won()).toEqual(
      expect.arrayContaining(['minimalist', 'crimson_abstinence', 'sapphire_abstinence', 'emerald_abstinence', 'primary_purist', 'glass_cannon', 'broke_champion']),
    );
  });

  it('each paint abstinence fails once that paint is spent or mixed', () => {
    const earned = won({ colorsSpent: { red: 1 } });
    expect(earned).not.toContain('crimson_abstinence');
    expect(earned).toContain('sapphire_abstinence');
    // `blue` is the boss-killing spell's cost: the real fold counts it.
    const real = step(step(atBoss(), cast('smite')).run, { type: 'continue' }).earned;
    expect(real).not.toContain('sapphire_abstinence');
    expect(real).toContain('emerald_abstinence');
  });

  it('Glass Cannon, Broke Champion, Minimalist, Primary Purist, Penny Pincher', () => {
    expect(won({ blockGained: 1 })).not.toContain('glass_cannon');
    expect(won({ shopGoldSpent: 1 })).not.toContain('broke_champion');
    expect(won({ diceBought: 1 })).not.toContain('minimalist');
    expect(won({ capUpgrades: 1 })).not.toContain('minimalist');
    expect(won({ mixes: 1 })).not.toContain('primary_purist');
    expect(won({}, GOALS.goldAtVictory)).toContain('penny_pincher');
    expect(won({}, GOALS.goldAtVictory - 1)).not.toContain('penny_pincher');
  });
});

describe('Monochrome Obsession', () => {
  it('counts only a repaint that finishes a one-color die', () => {
    const shop: RunState = {
      ...start(),
      phase: 'shop',
      battle: null,
      gold: 100,
      dice: [{ id: 'almost', faces: ['red', 'red', 'red', 'red', 'red', 'blue'] }, { id: 'golden', faces: Array(6).fill('gold') }],
      shopRepaint: { spotlight: 'red', spotlightSold: false, draftSold: false, draftChoices: null },
    };
    expect(step(shop, { type: 'buySpotlightRepaint', face: { dieIndex: 0, faceIndex: 5 } }).earned).toEqual(['monochrome_obsession']);
    // A repaint that leaves a die mixed doesn't count the already one-color Golden die.
    const twoBlue = { ...shop, dice: [{ id: 'mixed', faces: ['red', 'red', 'red', 'red', 'blue', 'blue'] as const }, shop.dice[1]!] };
    expect(step(twoBlue, { type: 'buySpotlightRepaint', face: { dieIndex: 0, faceIndex: 5 } }).earned).toEqual([]);
  });

  it("doesn't count cleaning a Dirty face off a die that was one color besides it", () => {
    const stained = { id: 'ember', faces: ['red', 'red', 'red', 'red', 'red', 'dirty'] as const };
    const shop: RunState = {
      ...start(),
      phase: 'shop',
      battle: null,
      gold: 100,
      dice: [stained],
      shopRepaint: { spotlight: 'red', spotlightSold: false, draftSold: false, draftChoices: null },
    };
    const cleaned = step(shop, { type: 'buySpotlightRepaint', face: { dieIndex: 0, faceIndex: 5 } });
    expect(cleaned.run.dice[0]!.faces).toEqual(Array(6).fill('red'));
    expect(cleaned.earned).toEqual([]);
  });
});

describe('metaAchievements', () => {
  const none: MetaProgress = {
    floorsCleared: 0,
    floors: [1, 2, 3],
    unlockedColors: ['red', 'blue', 'green'],
    characters: ['a', 'b'],
    unlocked: ['a'],
    floorClears: {},
    progressPercent: 0,
    lifetimeEssence: 0,
  };

  it('a new player has none', () => {
    expect(metaAchievements(none, GOALS)).toEqual([]);
  });

  it('reads each kind of progress', () => {
    expect(
      metaAchievements(
        {
          ...none,
          floorsCleared: 3,
          unlockedColors: ['red', 'blue', 'green', 'white', 'black', 'gold'],
          unlocked: ['a', 'b'],
          floorClears: { b: [1, 2, 3] },
          progressPercent: 100,
          lifetimeEssence: GOALS.lifetimeEssence,
        },
        GOALS,
      ),
    ).toEqual([
      'tower_climber',
      'pure_light',
      'dark_abyss',
      'golden_touch',
      'master_of_the_spectrum',
      'full_roster',
      'workshop_completionist',
      'chroma_champion',
      'essence_millionaire',
    ]);
    expect(metaAchievements({ ...none, floorClears: { a: [1, 3], b: [2] } }, GOALS)).not.toContain('chroma_champion');
  });
});

describe('Endless Mode (Milestone 20)', () => {
  it('checks the run-win achievements once: on the win, not when Endless ends', () => {
    const run = createRun(config, noopRng).state;
    const boss: RunState = { ...run, stageIndex: 1, gold: GOALS.goldAtVictory, battle: { ...run.battle!, phase: 'victory' } };
    const finished = step(boss, { type: 'continue' });
    const on = step(boss, { type: 'enterEndless' });
    expect(finished.run.phase).toBe('victory');
    expect(on.run.phase).toBe('reward');
    expect(finished.earned).toContain('penny_pincher');
    expect(on.earned).toEqual(finished.earned);
    expect(step(on.run, { type: 'endRun' }).earned).toEqual([]);
    const fight = step(step(on.run, { type: 'chooseReward', index: 0 }).run, { type: 'leaveShop' }).run;
    const lost = step({ ...fight, battle: { ...fight.battle!, phase: 'defeat' } }, { type: 'continue' });
    expect(lost.run.phase).toBe('defeat');
    expect(lost.earned).toEqual([]);
  });
});
