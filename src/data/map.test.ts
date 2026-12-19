import { describe, expect, it } from 'vitest';
import { FLOOR_ENCOUNTERS } from './encounters';
import { FLOOR_ORDER } from './floors';
import { MAP_RULES, MAP_SLOTS } from './map';

const SLOTS_PER_ACT = 5;

describe('map rules', () => {
  it('keep row 1, the Rest/Shop row, and the Boss row apart, with room for one Rest and one Shop', () => {
    const { rows, rowWidth, eliteFirstRow, restShopRows, firstRowWidth } = MAP_RULES;
    expect(rows).toBeGreaterThanOrEqual(4);
    expect(firstRowWidth).toBeGreaterThanOrEqual(1);
    expect(rowWidth.min).toBeGreaterThanOrEqual(2);
    expect(rowWidth.max).toBeGreaterThanOrEqual(rowWidth.min);
    expect(eliteFirstRow).toBeGreaterThan(1);
    expect(restShopRows.first).toBeGreaterThan(1);
    // Row rows - 2 has no Shop or Rest, so none leads into the row before the Boss.
    expect(restShopRows.last).toBeLessThan(rows - 2);
  });

  it('give every row a Fight can be on an encounter slot of the right kind', () => {
    expect(MAP_SLOTS.fightByRow).toHaveLength(MAP_RULES.rows - 2);
    for (const floor of FLOOR_ORDER) {
      FLOOR_ENCOUNTERS[floor].forEach((slot, i) => {
        if (i % SLOTS_PER_ACT === MAP_SLOTS.elite) expect(slot.kind, `Floor ${floor}, slot ${i}`).toBe('elite');
        if (i % SLOTS_PER_ACT === MAP_SLOTS.boss) expect(slot.kind, `Floor ${floor}, slot ${i}`).toBe('boss');
      });
      for (const act of [0, 1, 2]) {
        for (const slot of MAP_SLOTS.fightByRow) expect(FLOOR_ENCOUNTERS[floor][act * SLOTS_PER_ACT + slot]!.kind).toBe('normal');
      }
    }
  });
});
