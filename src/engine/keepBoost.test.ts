import { describe, expect, it } from 'vitest';
import { STARTING_ATTACKS } from '../data/attacks';
import { BRUSH_NUMBERS } from '../data/brushes';
import { applyAction, createBattle } from './battle';
import { spellBoost } from './pets';
import { previewPlayerDamage } from './preview';
import { DUMMY, noopRng, testConfig, testPet, withState } from './testUtils';
import type { AttackDefinition, BattleConfig, BattleState, Color } from './types';
import { upgradeAttack } from './upgrades';

// Milestone 32 (issue #88): a spell with no number to double keeps Amped and a charged Hum (RULES.md §2).
// The test config: player 20 HP, Dummy 30 HP, ampMultiplier 2.

const KEPT = ['hex', 'hush', 'slow', 'scare', 'confuse', 'pandemic', 'reroll', 'spikeChestplate', 'scapegoat', 'ampUp'];
const KEPT_PLUS = ['hex', 'hush', 'scare', 'scapegoat'];

const hum = testPet('hum', { meterSize: 1, spellMultiplier: 2, stingHp: 1 });
const base = testConfig({ enemies: [DUMMY, DUMMY], maxPoolSize: 10, attacks: STARTING_ATTACKS });
const withHum: BattleConfig = { ...base, pet: hum, petColor: 'purple' };
/** The config with one spell in its `+` form. */
const plus = (id: string, cfg: BattleConfig = base): BattleConfig => ({ ...cfg, attacks: cfg.attacks.map((a) => (a.id === id ? upgradeAttack(a) : a)) });

const colorsOf = (attack: AttackDefinition): Color[] => Object.entries(attack.cost).flatMap(([c, n]) => Array<Color>(n ?? 0).fill(c as Color));
const spell = (id: string) => STARTING_ATTACKS.find((a) => a.id === id)!;

/** A fight holding just the paint for these spells. */
function start(cfg: BattleConfig, ids: string[], patch: Partial<BattleState> = {}): BattleState {
  return withState(createBattle(cfg, noopRng).state, { pool: ids.flatMap((id) => colorsOf(spell(id))), ...patch });
}
function cast(state: BattleState, attackId: string, cfg: BattleConfig) {
  const result = applyAction(state, { type: 'trigger', attackId, target: 0 }, cfg, noopRng);
  if (!result.ok) throw new Error(`Action failed: ${result.error}`);
  return result;
}

const SPELLS = STARTING_ATTACKS.filter((a) => a.id !== 'echoCast');
const FORMS = SPELLS.flatMap((a) => [
  { id: a.id, up: false, kept: KEPT.includes(a.id) },
  { id: a.id, up: true, kept: KEPT_PLUS.includes(a.id) },
]);

describe('which spells use up Amped and a charged Hum', () => {
  it.each(FORMS)('$id (+: $up) keeps them: $kept', ({ id, up, kept }) => {
    const cfg = up ? plus(id, withHum) : withHum;
    const before = start(cfg, [id], { amped: true, petMeter: 1 });
    const { state, events } = cast(before, id, cfg);
    const fired = events.some((e) => e.type === 'petActed' && e.pet === 'hum');
    const ended = events.some((e) => e.type === 'statusEnded' && e.status === 'amped');
    const stung = events.some((e) => e.type === 'damaged' && e.source === 'pet');
    expect({ fired, ended, stung }).toEqual({ fired: !kept, ended: !kept, stung: !kept });
    expect(state.petMeter).toBe(kept ? 1 : 0);
    // Amp up+ uses Amped up, then Amps you again.
    expect(state.amped).toBe(kept || id === 'ampUp');
    if (kept) expect(state.player.hp).toBe(before.player.hp);
  });

  it('spellBoost gives all of the boost, or none of it', () => {
    const boosted = { amped: true, petMeter: 1 };
    expect(spellBoost(boosted, withHum, spell('ember').effects)).toEqual({ hum: true, amped: true, multiplier: 4 });
    expect(spellBoost(boosted, withHum, spell('hex').effects)).toEqual({ hum: false, amped: false, multiplier: 1 });
    expect(spellBoost({ amped: false, petMeter: 1 }, withHum, spell('ember').effects)).toEqual({ hum: true, amped: false, multiplier: 2 });
    // Amp Power raises Amped alone (RULES.md §4, Paint Mastery).
    const power = { ...withHum, status: { ...withHum.status, ampMultiplier: 3 } };
    expect(spellBoost(boosted, power, spell('ember').effects).multiplier).toBe(6);
    expect(spellBoost({ amped: false, petMeter: 0 }, withHum, spell('ember').effects).multiplier).toBe(1);
  });
});

describe('a kept boost', () => {
  it('waits for the next spell with a number: Hex, then Ember ×2', () => {
    const hexed = cast(start(base, ['hex', 'ember'], { amped: true }), 'hex', base).state;
    expect(hexed.amped).toBe(true);
    const { state } = cast(hexed, 'ember', base);
    // 4 × 2, and Curse adds its bonus after.
    expect(state.enemies[0]!.hp).toBe(30 - 8 - base.status.curseBonus);
    expect(state.amped).toBe(false);
  });

  it('Hum alone: no sting and a full meter, then it fires and stings on the next', () => {
    const slowed = cast(start(withHum, ['slow', 'ember'], { petMeter: 1 }), 'slow', withHum).state;
    expect(slowed).toMatchObject({ petMeter: 1, player: { hp: 20 } });
    const { state } = cast(slowed, 'ember', withHum);
    expect(state).toMatchObject({ petMeter: 0, player: { hp: 19 } });
    expect(state.enemies[0]!.hp).toBe(22);
  });

  it('a spell without a number still feeds an empty Hum', () => {
    const cfg = { ...withHum, petColor: 'black' as const };
    expect(cast(start(cfg, ['hex']), 'hex', cfg).state.petMeter).toBe(1);
  });

  it("shows no sting in the damage preview", () => {
    const state = start(withHum, ['hex', 'ember'], { petMeter: 1 });
    expect(previewPlayerDamage(state, withHum, { id: 'hex', target: 0 }).directDamage).toBe(0);
    expect(previewPlayerDamage(state, withHum, { id: 'ember', target: 0 }).directDamage).toBe(1);
  });
});

describe('Amp up', () => {
  it('keeps a charged Hum, so the next spell gets both (×4)', () => {
    const amped = cast(start(withHum, ['ampUp', 'ember'], { petMeter: 1 }), 'ampUp', withHum).state;
    expect(amped).toMatchObject({ amped: true, petMeter: 1, player: { hp: 20 } });
    expect(cast(amped, 'ember', withHum).state.enemies[0]!.hp).toBe(30 - 16);
  });

  it('Amp up+ doubles its Block with the Amped it uses up, then Amps you again', () => {
    const cfg = plus('ampUp');
    const { state, events } = cast(start(cfg, ['ampUp'], { amped: true }), 'ampUp', cfg);
    expect(state).toMatchObject({ amped: true, player: { block: 8 } });
    expect(events.map((e) => e.type)).toEqual(['triggered', 'statusEnded', 'blockGained', 'statusApplied']);
  });
});

describe('Echo Cast follows the spell it copies', () => {
  it.each([
    { copied: 'hex', up: false, kept: true },
    { copied: 'ember', up: false, kept: false },
    // Echo Cast+ casts the `+` form, which decides.
    { copied: 'slow', up: true, kept: false },
    { copied: 'hex', up: true, kept: true },
  ])('copying $copied (Echo Cast+: $up) keeps them: $kept', ({ copied, up, kept }) => {
    const cfg = up ? plus('echoCast', withHum) : withHum;
    const { state } = cast(start(cfg, ['echoCast'], { amped: true, petMeter: 1, lastCast: copied }), 'echoCast', cfg);
    expect(state).toMatchObject({ amped: kept, petMeter: kept ? 1 : 0 });
  });
});

describe('Fresh Bristles', () => {
  it("isn't wasted on a first spell with no number", () => {
    const cfg: BattleConfig = { ...base, brushes: { owned: ['fresh_bristles'], numbers: BRUSH_NUMBERS } };
    const first = cast(start(cfg, ['ampUp', 'ember']), 'ampUp', cfg).state;
    expect(first.amped).toBe(true);
    expect(cast(first, 'ember', cfg).state.enemies[0]!.hp).toBe(22);
  });
});
