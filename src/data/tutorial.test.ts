import { describe, expect, it } from 'vitest';
import { applyAction, createBattle } from '../engine/battle';
import { createSeededRng } from '../engine/rng';
import { masteryGain } from '../engine/mastery';
import { applyRunAction, createRun, victoryGold } from '../engine/run';
import type { BattleAction, BattleState, RunAction } from '../engine/types';
import { ECONOMY } from './economy';
import { ATTACKS } from './attacks';
import { enemySprite } from './sprites';
import {
  TUTORIAL_BLOB,
  TUTORIAL_BLOB_INDEX,
  TUTORIAL_ENEMY,
  TUTORIAL_GOLD,
  TUTORIAL_GUIDE_ID,
  TUTORIAL_PLAYER_HP,
  TUTORIAL_SHOP_SEED,
  TUTORIAL_SLIME_INDEX,
  tutorialBattleConfig,
  tutorialRng,
  tutorialRunConfig,
} from './tutorial';

function play(state: BattleState, actions: readonly BattleAction[], rng = tutorialRng()): BattleState {
  const config = tutorialBattleConfig();
  let current = state;
  for (const action of actions) {
    const result = applyAction(current, action, config, rng);
    expect(result.ok, `${JSON.stringify(action)} should work`).toBe(true);
    current = result.state;
  }
  return current;
}

const SLIME = TUTORIAL_SLIME_INDEX;
const BLOB = TUTORIAL_BLOB_INDEX;

describe('tutorial practice fight', () => {
  it('rolls Red, Red, Blue, Green on turn 1, against the slime and the blob', () => {
    const { state } = createBattle(tutorialBattleConfig(), tutorialRng());
    expect(state.pool).toEqual(['red', 'red', 'blue', 'green']);
    expect(state.player.hp).toBe(TUTORIAL_PLAYER_HP);
    expect(tutorialBattleConfig().enemies.map((e) => e.id)).toEqual(['practiceSlime', 'practiceBlob']);
    expect(state.enemies[SLIME]!.hp).toBe(TUTORIAL_ENEMY.maxHp);
    expect(state.enemies[BLOB]!.hp).toBe(TUTORIAL_BLOB.maxHp);
  });

  it('has a blob that one Ember finishes', () => {
    const emberDamage = ATTACKS.ember.effects.reduce((n, e) => (e.type === 'damage' ? n + e.amount : n), 0);
    expect(emberDamage).toBeGreaterThanOrEqual(TUTORIAL_BLOB.maxHp);
  });

  it('has only the base-paint spells and mixes, Ember and Steam Burst among them', () => {
    const config = tutorialBattleConfig();
    const ids = config.attacks.map((a) => a.id);
    for (const id of ['ember', 'ripple', 'thorn', 'steamBurst']) expect(ids).toContain(id);
    for (const attack of config.attacks) {
      for (const color of Object.keys(attack.cost)) expect(['white', 'black', 'gold', 'pink', 'grey', 'crimson', 'blight', 'frost']).not.toContain(color);
    }
    expect(config.recipes.map((r) => r.output).sort()).toEqual(['cyan', 'orange', 'purple']);
  });

  it('uses existing sprites for the slime, the blob, and the guide', () => {
    expect(enemySprite(TUTORIAL_ENEMY.id)).toBeDefined();
    expect(enemySprite(TUTORIAL_BLOB.id)).toBeDefined();
    expect(enemySprite(TUTORIAL_GUIDE_ID)).toBeDefined();
  });

  it('shows aiming, Block, and Poison on turn 1, and is won on turn 2 by the scripted moves', () => {
    const rng = tutorialRng();
    const config = tutorialBattleConfig();
    const { state } = createBattle(config, rng);
    // Turn 1: Ember the slime (4), Ember the blob (gone), Ripple (4 Block), Thorn the slime (2 Poison), end turn.
    const beforeEnd = play(
      state,
      [
        { type: 'trigger', attackId: 'ember', target: SLIME },
        { type: 'trigger', attackId: 'ember', target: BLOB },
        { type: 'trigger', attackId: 'ripple', target: SLIME },
        { type: 'trigger', attackId: 'thorn', target: SLIME },
      ],
      rng,
    );
    expect(beforeEnd.enemies[BLOB]!.hp).toBe(0);
    expect(beforeEnd.player.block).toBe(4);
    expect(beforeEnd.enemies[SLIME]!.statuses.poison).toBe(2);
    expect(beforeEnd.pool).toEqual([]);
    const afterTurn1 = play(beforeEnd, [{ type: 'endTurn' }], rng);
    // Poison ticks for 2 and drops to 1 stack; the slime's 4 hit lands fully on the 4 Block (the blob is down).
    expect(afterTurn1.enemies[SLIME]!.hp).toBe(TUTORIAL_ENEMY.maxHp - 4 - 2);
    expect(afterTurn1.enemies[SLIME]!.statuses.poison).toBe(1);
    expect(afterTurn1.player.hp).toBe(TUTORIAL_PLAYER_HP);
    // Block is gone at the start of the new turn.
    expect(afterTurn1.player.block).toBe(0);
    expect(afterTurn1.turn).toBe(2);
    expect(afterTurn1.pool).toEqual(['red', 'blue', 'red', 'green']);
    // Turn 2: Red + Blue -> Purple, Steam Burst (7), Ember (4), then the last Poison tick finishes it.
    const lastHit = play(
      afterTurn1,
      [
        { type: 'mix', colors: ['red', 'blue'] },
        { type: 'trigger', attackId: 'steamBurst' },
        { type: 'trigger', attackId: 'ember' },
      ],
      rng,
    );
    expect(lastHit.enemies[SLIME]!.hp).toBe(1);
    const won = play(lastHit, [{ type: 'endTurn' }], rng);
    expect(won.phase).toBe('victory');
    expect(won.player.hp).toBe(TUTORIAL_PLAYER_HP);
  });

  it('keeps rolling the script in a loop', () => {
    const rng = tutorialRng();
    const config = tutorialBattleConfig();
    let { state } = createBattle(config, rng);
    const rolls: (readonly string[])[] = [state.pool];
    for (let turn = 0; turn < 3; turn++) {
      // Spend nothing: end turns and look at each roll (the pool itself fills up).
      const result = applyAction(state, { type: 'endTurn' }, config, rng);
      if (!result.ok) throw new Error(result.error);
      state = result.state;
      const rolled = result.events.find((e) => e.type === 'rolled');
      rolls.push(rolled?.type === 'rolled' ? rolled.colors : []);
    }
    expect(rolls).toEqual([
      ['red', 'red', 'blue', 'green'],
      ['red', 'blue', 'red', 'green'],
      ['red', 'red', 'blue', 'green'],
      ['red', 'blue', 'red', 'green'],
    ]);
  });
});

describe('tutorial practice run', () => {
  /** Plays the scripted fight inside the practice run, then continues past it on the seeded rng. */
  function wonPracticeRun() {
    const config = tutorialRunConfig();
    const battleRng = tutorialRng();
    const runRng = createSeededRng(TUTORIAL_SHOP_SEED);
    let { state } = createRun(config, battleRng);
    const act = (action: RunAction) => {
      const result = applyRunAction(state, action, config, action.type === 'battle' ? battleRng : runRng);
      if (!result.ok) throw new Error(`${action.type}: ${result.error}`);
      state = result.state;
    };
    const moves: BattleAction[] = [
      { type: 'trigger', attackId: 'ember', target: SLIME },
      { type: 'trigger', attackId: 'ember', target: BLOB },
      { type: 'trigger', attackId: 'ripple' },
      { type: 'trigger', attackId: 'thorn' },
      { type: 'endTurn' },
      { type: 'mix', colors: ['red', 'blue'] },
      { type: 'trigger', attackId: 'steamBurst' },
      { type: 'trigger', attackId: 'ember' },
      { type: 'endTurn' },
    ];
    for (const action of moves) act({ type: 'battle', action });
    return { config, act, get state() { return state; } };
  }

  it('starts with the loaned gold and a slot for every die, and plays the same fight as the practice fight', () => {
    const { state } = createRun(tutorialRunConfig(), tutorialRng());
    expect(state.gold).toBe(TUTORIAL_GOLD);
    expect(state.dice).toHaveLength(state.diceCap);
    expect(state.battle?.pool).toEqual(['red', 'red', 'blue', 'green']);
    expect(state.stages[0]!.enemies.map((e) => e.id)).toEqual(['practiceSlime', 'practiceBlob']);
  });

  it('pays base gold, leftover paint, and interest on the loan for the win', () => {
    const practice = wonPracticeRun();
    expect(practice.state.battle?.phase).toBe('victory');
    const paid = victoryGold(practice.state, practice.config);
    expect(paid.interest).toBe(Math.floor(TUTORIAL_GOLD / ECONOMY.interest.step));
    expect(paid.base).toBe(ECONOMY.goldPerWin.normal);
  });

  it('counts the leftover paint for Mastery, whose colors are always the same', () => {
    const practice = wonPracticeRun();
    // Red and Green, the drops the script usually leaves, both count.
    expect([...practice.state.masteryColors].sort()).toEqual(['cyan', 'green', 'orange', 'purple', 'red']);
    expect(masteryGain(practice.state, practice.config)?.drops).toEqual({ green: 1 });
    practice.act({ type: 'continue' });
    expect(practice.state.paintMastery).toEqual({ green: 1 });
  });

  it('then offers a reward (gold, heal, and always a Free Spell Upgrade) and a shop, the same every time', () => {
    const shops = [0, 1].map(() => {
      const practice = wonPracticeRun();
      practice.act({ type: 'continue' });
      expect(practice.state.phase).toBe('reward');
      expect(practice.state.rewardOffers.map((o) => o.type)).toEqual(['gold', 'heal', 'upgrade']);
      practice.act({ type: 'chooseReward', index: 0 });
      expect(practice.state.phase).toBe('shop');
      return practice.state;
    });
    expect(shops[0]!.shopStock).toEqual(shops[1]!.shopStock);
    expect(shops[0]!.shopUpgrades.spotlight).toBe(shops[1]!.shopUpgrades.spotlight);
    // Enough gold to actually buy something there.
    expect(shops[0]!.gold).toBeGreaterThanOrEqual(ECONOMY.shop.draftRepaintPrice);
  });
});
