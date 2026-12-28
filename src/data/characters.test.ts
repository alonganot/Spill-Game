import { describe, expect, it } from 'vitest';
import { createRun } from '../engine/run';
import { createSeededRng } from '../engine/rng';
import { PLAYER_MAX_HP } from './balance';
import { CHARACTER_ORDER, characterFloor, CHARACTERS, DEFAULT_CHARACTER, isCharacterId } from './characters';
import { DICE, SHOP_DICE } from './dice';
import { ECONOMY, ESSENCE, INTEREST_GOLD_STEP, MAX_INTEREST_GOLD } from './economy';
import { BASE_PALETTE } from './floors';
import { defaultRunConfig, runConfigFor, STARTING_DICE_CAP } from './run';
import { VAULT_DICE } from './vault';

describe('characters', () => {
  it('lists every character once, starter first', () => {
    expect(new Set(CHARACTER_ORDER).size).toBe(CHARACTER_ORDER.length);
    expect(Object.keys(CHARACTERS).sort()).toEqual([...CHARACTER_ORDER].sort());
    expect(CHARACTER_ORDER[0]).toBe(DEFAULT_CHARACTER);
    const tiers = CHARACTER_ORDER.map((id) => CHARACTERS[id].tier);
    expect(tiers).toEqual([...tiers].sort());
  });

  it.each(CHARACTER_ORDER)('%s: dice, HP, and cost are well formed', (id) => {
    const c = CHARACTERS[id];
    expect(c.id).toBe(id);
    expect(c.maxHp).toBeGreaterThan(0);
    expect(c.dice.length).toBeGreaterThan(0);
    expect(c.dice.length).toBeLessThanOrEqual(STARTING_DICE_CAP);
    for (const die of c.dice) expect(die.faces).toHaveLength(6);
    expect(c.unlockCost > 0).toBe(c.tier > 0);
  });

  it('has the RULES.md numbers', () => {
    expect(CHARACTER_ORDER.map((id) => [id, CHARACTERS[id].tier, CHARACTERS[id].unlockCost])).toEqual([
      ['apprentice', 0, 0],
      ['warrior', 1, 500],
      ['tank', 1, 500],
      ['venom', 1, 500],
      ['pyro', 1, 1000],
      ['demon', 2, 2000],
      ['healer', 2, 2000],
      ['support', 2, 2500],
      ['plaguemancer', 2, 2500],
      ['spillmaster', 3, 20000],
    ]);
    expect(CHARACTERS.apprentice.dice).toEqual([DICE.standard, DICE.standard]);
    expect(CHARACTERS.warrior.dice).toEqual([DICE.ember, DICE.ember]);
    expect(CHARACTERS.tank).toMatchObject({ dice: [DICE.lagoon, DICE.standard], maxHp: 42 });
    expect(CHARACTERS.venom).toMatchObject({ dice: [DICE.moss, DICE.tide], maxHp: 40 });
    expect(CHARACTERS.demon).toMatchObject({ dice: [DICE.standard, DICE.shade], maxHp: 40 });
    expect(CHARACTERS.healer).toMatchObject({ dice: [DICE.standard, DICE.halo], maxHp: 28 });
    expect(DICE.shade.faces).toEqual(['black', 'black', 'black', 'black', 'red', 'green']);
    expect(DICE.halo.faces).toEqual(['white', 'white', 'white', 'white', 'red', 'blue']);
    expect(ESSENCE).toEqual({ goldDivisor: 5, perStep: 3, victoryBonus: 30 });
  });

  it('Pyro, Support, and Plaguemancer start with a Standard die and a vault die (Issue #17)', () => {
    expect(CHARACTERS.pyro).toMatchObject({ dice: [DICE.standard, VAULT_DICE.magma.die], maxHp: 40 });
    expect(CHARACTERS.support).toMatchObject({ dice: [DICE.standard, VAULT_DICE.rose.die], maxHp: 35 });
    expect(CHARACTERS.plaguemancer).toMatchObject({ dice: [DICE.standard, VAULT_DICE.void.die], maxHp: 35 });
  });

  it('the Spillmaster starts with a Monochrome and a Gilded Prism die: 12 faces of White, Black, Gold, and Rainbow', () => {
    expect(CHARACTERS.spillmaster).toMatchObject({ dice: [DICE.monochrome, DICE.gildedPrism], maxHp: 50 });
    expect(CHARACTERS.spillmaster.dice.flatMap((d) => d.faces)).toEqual([
      ...['white', 'white', 'white', 'black', 'black', 'black'],
      ...['gold', 'gold', 'gold', 'rainbow', 'rainbow', 'rainbow'],
    ]);
  });

  it('gates each character behind the Floor its paint (or its own gate) needs', () => {
    expect(Object.fromEntries(CHARACTER_ORDER.map((id) => [id, characterFloor(CHARACTERS[id])]))).toEqual({
      apprentice: 0,
      warrior: 0,
      tank: 0,
      venom: 0,
      pyro: 1,
      demon: 3,
      healer: 2,
      support: 2,
      plaguemancer: 3,
      spillmaster: 10,
    });
  });

  // Base paints only, as a player would have: the character's own die still brings its spells into the run.
  it.each([
    ['pyro', ['wildfire', 'steamBurst', 'splash']],
    ['support', ['mend', 'frostbite', 'purify']],
    ['plaguemancer', ['soulSiphon', 'plagueBurst', 'eclipse']],
  ] as const)('%s: its starting die brings its secondary spells into a base-paint run', (id, spells) => {
    const ids = runConfigFor(id, 1, BASE_PALETTE).battle.attacks.map((a) => a.id);
    for (const spell of spells) expect(ids).toContain(spell);
  });

  it('keeps the Shade, Halo, and Gilded Prism dice out of the shop', () => {
    const sold = SHOP_DICE.map((d) => d.die.id);
    expect(sold).not.toContain('shade');
    expect(sold).not.toContain('halo');
    expect(sold).not.toContain('gildedPrism');
  });

  it('isCharacterId accepts only real ids', () => {
    for (const id of CHARACTER_ORDER) expect(isCharacterId(id)).toBe(true);
    for (const bad of ['', 'wizard', 'toString', 1, null, undefined]) expect(isCharacterId(bad)).toBe(false);
  });
});

describe('runConfigFor', () => {
  it('matches the default config for the Apprentice', () => {
    expect(runConfigFor('apprentice')).toEqual(defaultRunConfig());
    expect(CHARACTERS.apprentice.maxHp).toBe(PLAYER_MAX_HP);
  });

  it.each(CHARACTER_ORDER)("%s: a run starts with the character's dice and HP", (id) => {
    const { state } = createRun(runConfigFor(id), createSeededRng(1));
    expect(state.dice).toEqual(CHARACTERS[id].dice);
    expect(state.maxHp).toBe(CHARACTERS[id].maxHp);
    expect(state.hp).toBe(CHARACTERS[id].maxHp);
    expect(state.diceCap).toBe(STARTING_DICE_CAP);
  });

  it('changes only the dice and max HP', () => {
    const base = defaultRunConfig();
    const tank = runConfigFor('tank');
    expect({ ...tank, startingDice: base.startingDice, battle: { ...tank.battle, playerMaxHp: base.battle.playerMaxHp } }).toEqual(base);
  });
});

describe('gold interest data', () => {
  it('matches RULES.md: +1g per 5g held, at most +5g, in every run config', () => {
    expect([INTEREST_GOLD_STEP, MAX_INTEREST_GOLD]).toEqual([5, 5]);
    expect(ECONOMY.interest).toEqual({ step: 5, max: 5 });
    expect(defaultRunConfig().economy.interest).toEqual({ step: 5, max: 5 });
  });
});
