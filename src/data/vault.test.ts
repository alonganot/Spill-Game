import { describe, expect, it } from 'vitest';
import { SECONDARY_COLORS } from './colors';
import { DICE, SHOP_DICE } from './dice';
import { dieAvailable } from './run';
import { diePaints, isVaultDieId, VAULT_DICE, VAULT_DIE_ORDER, VAULT_MIN_FLOOR, vaultDieFloor } from './vault';

describe('vault dice', () => {
  it('lists every vault die once, each with six faces', () => {
    expect(new Set(VAULT_DIE_ORDER).size).toBe(VAULT_DIE_ORDER.length);
    expect(Object.keys(VAULT_DICE).sort()).toEqual([...VAULT_DIE_ORDER].sort());
    for (const id of VAULT_DIE_ORDER) {
      const def = VAULT_DICE[id];
      expect(def.die.id).toBe(id);
      expect(def.die.faces).toHaveLength(6);
      expect(def.description.length).toBeGreaterThan(0);
    }
  });

  it('has the costs and prices from docs/history/PLAN-v1.md (Milestone 10.8)', () => {
    const table = VAULT_DIE_ORDER.map((id) => [id, VAULT_DICE[id].unlockCost, VAULT_DICE[id].price]);
    expect(table).toEqual([
      ['alchemist', 300, 60],
      ['storm', 300, 60],
      ['magma', 300, 60],
      ['rose', 750, 70],
      ['void', 750, 70],
      ['golden', 1000, 70],
    ]);
    expect(VAULT_DICE.golden.die.faces).toEqual(Array(6).fill('gold'));
  });

  it('every die but Golden rolls at least one secondary color', () => {
    for (const id of VAULT_DIE_ORDER.filter((d) => d !== 'golden')) {
      expect(VAULT_DICE[id].die.faces.some((f) => (SECONDARY_COLORS as readonly string[]).includes(f))).toBe(true);
    }
  });

  it('is never in the regular shop pool or the dice table', () => {
    const shopIds = SHOP_DICE.map((o) => o.die.id);
    const diceIds = Object.keys(DICE);
    for (const id of VAULT_DIE_ORDER) {
      expect(shopIds).not.toContain(id);
      expect(diceIds).not.toContain(id);
    }
  });

  it('works out the paints a die needs from its mixed faces', () => {
    expect(diePaints(VAULT_DICE.alchemist.die)).toEqual(['red', 'blue', 'green']);
    expect(diePaints(VAULT_DICE.rose.die)).toEqual(['red', 'blue', 'white']);
    expect(diePaints(VAULT_DICE.void.die)).toEqual(['red', 'green', 'white', 'black']);
    expect(diePaints(VAULT_DICE.golden.die)).toEqual(['gold']);
    expect(diePaints(DICE.cleric)).toEqual(['red', 'blue', 'white']);
  });

  it('gates each die behind Floor 1 and the Floor opening its paints', () => {
    expect(VAULT_MIN_FLOOR).toBe(1);
    expect(VAULT_DIE_ORDER.map(vaultDieFloor)).toEqual([1, 1, 1, 2, 3, 4]);
  });

  it('a die is available only once every paint it needs is unlocked', () => {
    expect(dieAvailable(VAULT_DICE.storm.die, ['red', 'blue', 'green'])).toBe(true);
    expect(dieAvailable(VAULT_DICE.rose.die, ['red', 'blue', 'green'])).toBe(false);
    expect(dieAvailable(VAULT_DICE.rose.die, ['red', 'blue', 'green', 'white'])).toBe(true);
    expect(dieAvailable(VAULT_DICE.void.die, ['red', 'blue', 'green', 'black'])).toBe(false);
    expect(dieAvailable(VAULT_DICE.golden.die, ['red', 'blue', 'green', 'white', 'black'])).toBe(false);
    expect(dieAvailable(VAULT_DICE.golden.die, ['red', 'blue', 'green', 'gold'])).toBe(true);
  });

  it('guards vault die ids', () => {
    expect(isVaultDieId('alchemist')).toBe(true);
    expect(isVaultDieId('standard')).toBe(false);
    expect(isVaultDieId(3)).toBe(false);
  });
});
