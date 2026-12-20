import { describe, expect, it } from 'vitest';
import { FLOOR_ENCOUNTERS } from './encounters';
import { FLOOR_ORDER } from './floors';
import { MAP_RULES, MAP_SLOTS } from './map';

const SLOTS_PER_ACT = 5;

describe('map rules', () => {
  it('keep row 1, the Rest/Event row, and the Boss row apart, and draw no Shop nodes', () => {
    const { rows, rowWidth, eliteFirstRow, restRows, firstRowWidth, weights } = MAP_RULES;
    expect(Object.keys(weights)).not.toContain('shop');
    expect(rows).toBeGreaterThanOrEqual(4);
    expect(firstRowWidth).toBeGreaterThanOrEqual(1);
    expect(rowWidth.min).toBeGreaterThanOrEqual(2);
    expect(rowWidth.max).toBeGreaterThanOrEqual(rowWidth.min);
    expect(eliteFirstRow).toBeGreaterThan(1);
    expect(restRows.first).toBeGreaterThan(1);
    // Row rows - 2 has no Rest, so none leads into the row before the Boss.
    expect(restRows.last).toBeLessThan(rows - 2);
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
