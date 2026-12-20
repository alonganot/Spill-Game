import { describe, expect, it } from 'vitest';
import { TERTIARY_ATTACKS } from '../data/attacks';
import { defaultRunConfig, runConfigFor } from '../data/run';
import { BASE_COLORS } from '../data/colors';
import { applyAction, createBattle, firstTargetableEnemy } from './battle';
import { skipResistance } from './attacks';
import { applyRunAction, createRun } from './run';
import { createSeededRng } from './rng';
import { botAction } from './testBot';
import { countingRng, DUMMY, noopRng, patchEnemy, sequenceRng, testConfig, testPet, withState } from './testUtils';
import type { BattleAction, BattleConfig, BattleState, Color, EnemyDefinition, Rng } from './types';

// The Milestone 18 spells against enemies (RULES.md §2, §3): Slow, Scare, Confuse, Pandemic,
// Pyroclasm, Steam Forge, Scapegoat. The test config: player 20 HP, Dummy 30 HP attacking for 6
// every turn, curseBonus 3, burnDamage 4, confusedStainDamage 1. Dice roll red/blue/green.

const base = testConfig();
const config: BattleConfig = { ...base, attacks: [...base.attacks, ...Object.values(TERTIARY_ATTACKS)] };

const STAINER: EnemyDefinition = { id: 'stainer', maxHp: 30, intents: [{ type: 'stain' }, { type: 'attack', amount: 4 }] };
const CYCLER: EnemyDefinition = {
  id: 'cycler',
  maxHp: 30,
  intents: [{ type: 'attack', amount: 6 }, { type: 'block', amount: 5 }],
};
const BRUTE: EnemyDefinition = { id: 'brute', maxHp: 30, intents: [{ type: 'attack', amount: 7 }] };
const TWO = { ...config, enemies: [DUMMY, BRUTE] };

function start(cfg: BattleConfig = config, rng: Rng = noopRng): BattleState {
  return createBattle(cfg, rng).state;
}

function act(state: BattleState, action: BattleAction, cfg: BattleConfig = config, rng: Rng = noopRng) {
  const result = applyAction(state, action, cfg, rng);
  if (!result.ok) throw new Error(`Action failed: ${result.error}`);
  return result;
}

const cast = (state: BattleState, attackId: string, target?: number, cfg?: BattleConfig) =>
  act(state, { type: 'trigger', attackId, target }, cfg);
const endTurn = (state: BattleState, cfg?: BattleConfig, rng?: Rng) => act(state, { type: 'endTurn' }, cfg, rng);
const refusal = (state: BattleState, attackId: string, target?: number, cfg: BattleConfig = config) => {
  const result = applyAction(state, { type: 'trigger', attackId, target }, cfg, noopRng);
  expect(result.state).toBe(state);
  return result.ok ? null : result.error;
};
const withPool = (state: BattleState, pool: Color[]) => withState(state, { pool });

describe('Slow', () => {
  it('skips the next action and keeps the intent for next turn, then grants Slow Immunity', () => {
    const cfg = { ...config, enemies: [CYCLER] };
    const { state: slowed, events } = cast(withPool(start(cfg), ['yellow']), 'slow', 0, cfg);
    expect(slowed.enemies[0]!.slowed).toBe(true);
    expect(events).toContainEqual({ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'slow', stacks: 1 });

    const turn = endTurn(slowed, cfg);
    expect(turn.events).toContainEqual({ type: 'enemySkipped', enemy: 0, intent: CYCLER.intents[0], by: 'slow' });
    expect(turn.state.player.hp).toBe(20);
    expect(turn.state.enemies[0]).toMatchObject({ slowed: false, slowImmune: true, intentIndex: 0 });

    // The same Attack comes back, and once it really acts the immunity ends.
    const next = endTurn(turn.state, cfg);
    expect(next.state.player.hp).toBe(14);
    expect(next.state.enemies[0]).toMatchObject({ slowImmune: false, intentIndex: 1 });
  });

  it("can't be cast on an immune enemy or one about to Stain; Slow+ casts, and only its Slow is resisted", () => {
    const immune = patchEnemy(withPool(start(), ['yellow']), { slowImmune: true });
    expect(refusal(immune, 'slow')).toBe('slow_immune');

    const cfg = { ...config, enemies: [STAINER] };
    const stain = withPool(start(cfg), ['yellow']);
    expect(refusal(stain, 'slow', 0, cfg)).toBe('slow_stain');

    const plus = { ...cfg, attacks: [{ ...TERTIARY_ATTACKS.slow, effects: TERTIARY_ATTACKS.slow.upgrade.effects }] };
    const { state, events } = cast(stain, 'slow', 0, plus);
    expect(state.enemies[0]).toMatchObject({ hp: 26, slowed: false });
    expect(events).toContainEqual({ type: 'statusResisted', enemy: 0, status: 'slow' });
  });

  it('a Stainer carrying a Slow (built by hand) Stains anyway, and the Slow is used up', () => {
    const cfg = { ...config, enemies: [STAINER] };
    const s = patchEnemy(start(cfg), { slowed: true });
    const { state, events } = endTurn(s, cfg);
    expect(events.some((e) => e.type === 'stained')).toBe(true);
    expect(state.enemies[0]).toMatchObject({ slowed: false, slowImmune: false, intentIndex: 1 });
  });
});

describe('Scare', () => {
  it('Scared 1: skips an action (the intent counts as used), then Scare Immunity until it really acts', () => {
    const cfg = { ...config, enemies: [CYCLER] };
    const { state: scared, events } = cast(withPool(start(cfg), ['yellow', 'black']), 'scare', 0, cfg);
    expect(scared.enemies[0]!.scared).toBe(1);
    expect(events).toContainEqual({ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'scare', stacks: 1 });

    const turn = endTurn(scared, cfg);
    expect(turn.events).toContainEqual({ type: 'enemySkipped', enemy: 0, intent: CYCLER.intents[0], by: 'scare' });
    expect(turn.state.player.hp).toBe(20);
    expect(turn.state.enemies[0]).toMatchObject({ scared: 0, scareImmune: true, intentIndex: 1 });
    expect(refusal(withPool(turn.state, ['yellow', 'black']), 'scare', 0, cfg)).toBe('scare_immune');

    const next = endTurn(turn.state, cfg);
    expect(next.state.enemies[0]).toMatchObject({ scareImmune: false, intentIndex: 2 });
  });

  it('Scared 2 skips two actions, with no immunity until the last', () => {
    const plus = { ...config, enemies: [CYCLER], attacks: [{ ...TERTIARY_ATTACKS.scare, effects: TERTIARY_ATTACKS.scare.upgrade.effects }] };
    const scared = cast(withPool(start(plus), ['yellow', 'black']), 'scare', 0, plus).state;
    const one = endTurn(scared, plus);
    expect(one.events).toContainEqual({ type: 'enemySkipped', enemy: 0, intent: CYCLER.intents[0], by: 'scare', noImmunity: true });
    expect(one.state.enemies[0]).toMatchObject({ scared: 1, scareImmune: false });
    const two = endTurn(one.state, plus);
    expect(two.events).toContainEqual({ type: 'enemySkipped', enemy: 0, intent: CYCLER.intents[1], by: 'scare' });
    expect(two.state.enemies[0]).toMatchObject({ scared: 0, scareImmune: true, intentIndex: 2 });
    expect(two.state.player.hp).toBe(20);
  });

  it("can't be cast on an enemy about to Stain", () => {
    const cfg = { ...config, enemies: [STAINER] };
    expect(refusal(withPool(start(cfg), ['yellow', 'black']), 'scare', 0, cfg)).toBe('scare_stain');
  });

  it('makes the enemy untouchable: no aimed spells, area spells pass it by, its ticks still run', () => {
    let s = patchEnemy(withPool(start(TWO), ['red', 'amber']), { scared: 1, statuses: { poison: 3, burn: 0 } });
    expect(refusal(s, 'hit', 0, TWO)).toBe('untouchable');
    // A spell aimed at no one (Block) is fine, and the default target skips the Scared enemy.
    expect(firstTargetableEnemy(s)).toBe(1);
    s = cast(s, 'hit', undefined, TWO).state;
    expect(s.enemies[1]!.hp).toBe(25);
    s = cast(s, 'pyroclasm', 1, TWO).state;
    expect(s.enemies[0]!.statuses.burn).toBe(0);
    expect(s.enemies[1]!.statuses.burn).toBe(2);
    const { state } = endTurn(s, TWO);
    expect(state.enemies[0]!.hp).toBe(27);
  });

  it("Smear's Poison can't land on a Scared enemy", () => {
    const smear = { ...TWO, pet: testPet('smear', { poisonPerTurn: 2, startingSelfPoison: 0 }) };
    const s = patchEnemy(start(smear), { scared: 2 });
    const { events } = endTurn(s, smear);
    expect(events).toContainEqual({ type: 'statusApplied', target: 'enemy', enemy: 1, status: 'poison', stacks: 2 });
  });
});

describe('Confuse', () => {
  const confused = (cfg: BattleConfig, index = 0, rng: Rng = noopRng) =>
    endTurn(patchEnemy(start(cfg), { confused: true }, index), cfg, rng);

  it("turns an Attack on a random other enemy (through its Block), and a kill pays that enemy's Bounty", () => {
    const three = { ...config, enemies: [DUMMY, BRUTE, CYCLER] };
    let s = patchEnemy(start(three), { confused: true });
    s = patchEnemy(s, { block: 2 }, 2);
    s = patchEnemy(s, { hp: 3, bounty: 1 }, 2);
    const { state, events } = endTurn(s, three, sequenceRng([0.9]));
    expect(events).toContainEqual({ type: 'confused', enemy: 0, target: 'enemy', at: 2 });
    expect(events).toContainEqual({ type: 'goldGained', amount: 3, source: 'bounty', enemy: 2 });
    expect(state.enemies[2]!.hp).toBe(0);
    expect(state.enemies[0]!.confused).toBe(false);
    // Only the Brute reached the player.
    expect(state.player.hp).toBe(13);
  });

  it('hits itself when alone, and draws nothing with one choice', () => {
    const rng = countingRng();
    const { state, events } = confused(config, 0, rng);
    expect(events).toContainEqual({ type: 'confused', enemy: 0, target: 'enemy', at: 0 });
    expect(state.enemies[0]!.hp).toBe(24);
    expect(state.player.hp).toBe(20);
    expect(rng.draws()).toBe(3); // only the next turn's dice
  });

  it('gives you its Block or Heal', () => {
    const wall: EnemyDefinition = { id: 'wall', maxHp: 30, intents: [{ type: 'block', amount: 5 }] };
    const block = confused({ ...config, enemies: [wall] });
    expect(block.events).toContainEqual({ type: 'blockGained', target: 'player', amount: 5 });
    expect(block.state.enemies[0]!.block).toBe(0);

    const medic: EnemyDefinition = { id: 'medic', maxHp: 30, intents: [{ type: 'heal', amount: 4 }] };
    const cfg = { ...config, enemies: [medic] };
    const s = patchEnemy(withState(start(cfg), { player: { ...start(cfg).player, hp: 10 } }), { hp: 20, confused: true });
    const heal = endTurn(s, cfg);
    expect(heal.state.player.hp).toBe(14);
    expect(heal.state.enemies[0]!.hp).toBe(20);
  });

  it('makes a Stain fizzle: no face is stained, and it takes 1 damage', () => {
    const cfg = { ...config, enemies: [STAINER] };
    const { state, events } = confused(cfg);
    expect(events.some((e) => e.type === 'stained')).toBe(false);
    expect(events).toContainEqual({ type: 'damaged', target: 'enemy', enemy: 0, amount: 1, blocked: 0, source: 'attack' });
    expect(state.enemies[0]).toMatchObject({ hp: 29, confused: false, intentIndex: 1 });
  });

  it('waits through a skipped action, and is cast on a Stainer without being refused', () => {
    const s = patchEnemy(start(), { confused: true, silenced: true });
    const { state } = endTurn(s);
    expect(state.enemies[0]!.confused).toBe(true);

    const cfg = { ...config, enemies: [STAINER] };
    expect(cast(withPool(start(cfg), ['navy', 'pink']), 'confuse', 0, cfg).state.enemies[0]!.confused).toBe(true);
  });

  it("isn't absorbed by Scrape: the guard comes back", () => {
    const scrape = { ...TWO, pet: testPet('scrape', { usesPerFight: 1, dropsEaten: 0 }) };
    let s = act(start(scrape), { type: 'armPet', target: 0 }, scrape).state;
    s = patchEnemy(s, { confused: true });
    const { state, events } = endTurn(s, scrape);
    expect(events).toContainEqual({ type: 'petGuardBack', enemy: 0 });
    expect(state.petUses).toBe(1);
  });
});

describe('Pandemic', () => {
  it("gives every other living enemy the target's Poison; Pandemic+ adds 2 first", () => {
    const three = { ...config, enemies: [DUMMY, BRUTE, CYCLER] };
    let s = patchEnemy(withPool(start(three), ['teal']), { statuses: { poison: 3, burn: 0 } });
    s = patchEnemy(s, { statuses: { poison: 1, burn: 0 } }, 1);
    s = patchEnemy(s, { hp: 0 }, 2);
    const { state } = cast(s, 'pandemic', 0, three);
    expect(state.enemies.map((e) => e.statuses.poison)).toEqual([3, 4, 0]);

    const plus = { ...three, attacks: [{ ...TERTIARY_ATTACKS.pandemic, effects: TERTIARY_ATTACKS.pandemic.upgrade.effects }] };
    expect(cast(s, 'pandemic', 0, plus).state.enemies.map((e) => e.statuses.poison)).toEqual([5, 6, 0]);
  });

  it('passes a Scared enemy by, and does nothing when the target has no Poison', () => {
    let s = patchEnemy(withPool(start(TWO), ['teal']), { statuses: { poison: 2, burn: 0 } });
    s = patchEnemy(s, { scared: 1 }, 1);
    expect(cast(s, 'pandemic', 0, TWO).state.enemies[1]!.statuses.poison).toBe(0);
    const none = cast(withPool(start(TWO), ['teal']), 'pandemic', 0, TWO);
    expect(none.events).toEqual([{ type: 'triggered', attackId: 'pandemic', target: 0 }]);
  });
});

describe('Pyroclasm', () => {
  it('puts 2 Burn stacks on every enemy (3 for Pyroclasm+)', () => {
    const s = withPool(start(TWO), ['amber']);
    expect(cast(s, 'pyroclasm', 0, TWO).state.enemies.map((e) => e.statuses.burn)).toEqual([2, 2]);
    const plus = { ...TWO, attacks: [{ ...TERTIARY_ATTACKS.pyroclasm, effects: TERTIARY_ATTACKS.pyroclasm.upgrade.effects }] };
    expect(cast(s, 'pyroclasm', 0, plus).state.enemies.map((e) => e.statuses.burn)).toEqual([3, 3]);
  });
});

describe('Steam Forge', () => {
  it("deals its damage, then turns the target's Burn into Block (3 per stack) and removes it", () => {
    const s = patchEnemy(withPool(start(), ['amber', 'blue']), { statuses: { poison: 0, burn: 2 } });
    const { state, events } = cast(s, 'steamForge');
    expect(state.enemies[0]).toMatchObject({ hp: 24, statuses: { poison: 0, burn: 0 } });
    expect(state.player.block).toBe(6);
    expect(events).toContainEqual({ type: 'burnForged', enemy: 0, stacks: 2 });
    expect(events).toContainEqual({ type: 'blockGained', target: 'player', amount: 6 });
  });

  it('gives no Block when the damage kills the target, or it has no Burn', () => {
    const dying = patchEnemy(withPool(start(TWO), ['amber', 'blue']), { hp: 5, statuses: { poison: 0, burn: 3 } });
    expect(cast(dying, 'steamForge', 0, TWO).state.player.block).toBe(0);
    expect(cast(withPool(start(), ['amber', 'blue']), 'steamForge').state.player.block).toBe(0);
  });

  it('a charged Hum multiplies the Block per stack too', () => {
    const hum = { ...config, pet: testPet('hum', { meterSize: 1, spellMultiplier: 2, stingHp: 1 }) };
    const s = patchEnemy(withState(withPool(start(hum), ['amber', 'blue']), { petMeter: 1 }), { statuses: { poison: 0, burn: 1 } });
    expect(cast(s, 'steamForge', 0, hum).state.player.block).toBe(6);
  });
});

describe('Scapegoat', () => {
  it('needs 2 living enemies', () => {
    expect(refusal(withPool(start(), ['silver', 'red']), 'scapegoat')).toBe('scapegoat_alone');
    const one = patchEnemy(withPool(start(TWO), ['silver', 'red']), { hp: 0 }, 1);
    expect(refusal(one, 'scapegoat', 0, TWO)).toBe('scapegoat_alone');
  });

  it("takes the other enemies' Attacks (through its Block); its own action still reaches you; the mark clears", () => {
    let s = cast(withPool(start(TWO), ['silver', 'red']), 'scapegoat', 0, TWO).state;
    s = patchEnemy(s, { block: 3 });
    const { state, events } = endTurn(s, TWO);
    expect(events).toContainEqual({ type: 'redirected', enemy: 1, to: 0 });
    expect(events).toContainEqual({ type: 'damaged', target: 'enemy', enemy: 0, amount: 7, blocked: 0, source: 'attack' });
    // The Dummy's own Attack (6) hit you; its block reset as it acted, so the Brute's 7 all landed.
    expect(state.player.hp).toBe(14);
    expect(state.enemies[0]!.hp).toBe(23);
    expect(state.enemies.every((e) => !e.scapegoat)).toBe(true);
  });

  it("takes Poison and Burn too, a kill pays its Bounty, and the rest come back to you once it's down", () => {
    const venom: EnemyDefinition = { id: 'venom', maxHp: 30, intents: [{ type: 'poison', stacks: 2 }] };
    const three = { ...config, enemies: [BRUTE, venom, BRUTE] };
    let s = patchEnemy(start(three), { scapegoat: true, hp: 5, bounty: 1 }, 1);
    const { state, events } = endTurn(s, three);
    expect(events).toContainEqual({ type: 'goldGained', amount: 3, source: 'bounty', enemy: 1 });
    expect(state.enemies[1]!.hp).toBe(0);
    // The first Brute killed it; the second Brute's Attack reached you.
    expect(state.player.hp).toBe(13);
    expect(state.player.statuses.poison).toBe(0);

    s = patchEnemy(start(three), { scapegoat: true }, 0);
    const poisoned = endTurn(s, three).state;
    expect(poisoned.enemies[0]!.statuses.poison).toBe(2);
    expect(poisoned.player.statuses.poison).toBe(0);
  });

  it('marks one enemy at a time, and Scapegoat+ curses it too', () => {
    let s = withPool(start(TWO), ['silver', 'red', 'silver', 'red']);
    s = cast(s, 'scapegoat', 0, TWO).state;
    s = cast(s, 'scapegoat', 1, TWO).state;
    expect(s.enemies.map((e) => e.scapegoat)).toEqual([false, true]);
    const plus = { ...TWO, attacks: [{ ...TERTIARY_ATTACKS.scapegoat, effects: TERTIARY_ATTACKS.scapegoat.upgrade.effects }] };
    expect(cast(withPool(start(plus), ['silver', 'red']), 'scapegoat', 1, plus).state.enemies[1]).toMatchObject({ scapegoat: true, cursed: true });
  });
});

describe('Milestone 18 spells in a run', () => {
  it('join only once their Tertiary color is open (Confuse needs none)', () => {
    const ids = (open: Parameters<typeof runConfigFor>[5]) =>
      runConfigFor('apprentice', 1, BASE_COLORS, [], null, open).battle.attacks.map((a) => a.id);
    const closed = ids([]);
    for (const id of ['slow', 'scare', 'pandemic', 'pyroclasm', 'steamForge', 'scapegoat']) expect(closed).not.toContain(id);
    expect(closed).toContain('confuse');
    expect(ids(['amber'])).toEqual(expect.arrayContaining(['pyroclasm', 'steamForge']));
    expect(ids(['amber'])).not.toContain('slow');
  });

  it('the bot plays full runs with every paint on its dice without a refused action', () => {
    const rainbow = { id: 'rainbow', faces: ['red', 'blue', 'green', 'white', 'black', 'gold'] as Color[] };
    const cfg = { ...defaultRunConfig(), startingDice: [rainbow, rainbow, rainbow] };
    for (let seed = 1; seed <= 4; seed++) {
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

  /** The bot's next action in a fight against `enemies` with this pool and these spells. */
  function botMove(enemies: EnemyDefinition[], pool: Color[], attacks = Object.values(TERTIARY_ATTACKS)) {
    const defaults = defaultRunConfig();
    const cfg = { ...defaults, battle: { ...defaults.battle, attacks }, map: null, encounters: [{ kind: 'normal' as const, act: 1, groups: [enemies] }] };
    const { state } = createRun(cfg, noopRng);
    return botAction({ ...state, battle: { ...state.battle!, pool } }, cfg);
  }

  it('the bot casts the new spells where they help, and never where they would be refused', () => {
    expect(botMove([CYCLER], ['yellow'])).toEqual({ type: 'battle', action: { type: 'trigger', attackId: 'slow', target: 0 } });
    expect(botMove([STAINER], ['yellow'])).toEqual({ type: 'battle', action: { type: 'endTurn' } });
    // Alone, Scapegoat is refused (Spike Chestplate, which Silver also pays for, is left out here).
    expect(botMove([CYCLER], ['silver', 'red'], [TERTIARY_ATTACKS.scapegoat])).toEqual({ type: 'battle', action: { type: 'endTurn' } });
    expect(botMove([CYCLER, BRUTE], ['silver', 'red'])).toEqual({
      type: 'battle',
      action: { type: 'trigger', attackId: 'scapegoat', target: 0 },
    });
    expect(botMove([STAINER], ['navy', 'pink'])).toEqual({ type: 'battle', action: { type: 'trigger', attackId: 'confuse', target: 0 } });
  });
});

describe('skipResistance (the spell card notes, 18.2 Stage 4)', () => {
  it("names why Slow+'s Slow is resisted: Slow Immunity, or a Stain coming", () => {
    const fresh = start();
    const slowPlus = { ...TERTIARY_ATTACKS.slow, effects: TERTIARY_ATTACKS.slow.upgrade.effects };
    const immune = patchEnemy(fresh, { slowImmune: true });
    expect(skipResistance('slow', slowPlus, immune.enemies, 0, [{ type: 'attack', amount: 6 }])).toBe('immune');
    expect(skipResistance('slow', slowPlus, fresh.enemies, 0, [{ type: 'stain' }])).toBe('stain');
    expect(skipResistance('slow', slowPlus, fresh.enemies, 0, [{ type: 'attack', amount: 6 }])).toBeNull();
    // A spell without that skip effect has nothing to resist.
    expect(skipResistance('scare', slowPlus, immune.enemies, 0, [{ type: 'stain' }])).toBeNull();
  });
});
