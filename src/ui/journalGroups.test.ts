import { describe, expect, it } from 'vitest';
import { ATTACKS, STARTING_ATTACKS, TERTIARY_ATTACKS } from '../data/attacks';
import { FLOOR_ENCOUNTERS, floorBoss } from '../data/encounters';
import { ENEMIES } from '../data/enemies';
import { FLOOR_ORDER } from '../data/floors';
import { TUTORIAL_BLOB, TUTORIAL_ENEMY } from '../data/tutorial';
import { enemiesByFloor, spellsByFloor, spellUnlockFloor } from './journalGroups';

describe('enemiesByFloor', () => {
  const groups = enemiesByFloor();
  const ids = groups.flatMap((g) => g.enemies.map((e) => e.id));

  it('lists every enemy of the encounter tables exactly once, and no tutorial enemy', () => {
    const inTables = new Set(FLOOR_ORDER.flatMap((f) => FLOOR_ENCOUNTERS[f].flatMap((s) => s.groups.flatMap((g) => g.map((e) => e.id)))));
    expect([...ids].sort()).toEqual([...inTables].sort());
    expect(ids).not.toContain(TUTORIAL_ENEMY.id);
    expect(ids).not.toContain(TUTORIAL_BLOB.id);
  });

  it('puts each enemy under the first Floor it appears on', () => {
    for (const { floor, enemies } of groups) {
      for (const { id } of enemies) {
        const first = FLOOR_ORDER.find((f) => FLOOR_ENCOUNTERS[f].some((s) => s.groups.some((g) => g.some((e) => e.id === id))));
        expect(floor, id).toBe(first);
      }
    }
    for (const floor of FLOOR_ORDER) expect(groups.find((g) => g.floor === floor)!.enemies.map((e) => e.id)).toContain(floorBoss(floor).id);
  });

  it("gives the base numbers, not Act 3's", () => {
    for (const enemy of groups.flatMap((g) => g.enemies)) expect(enemy).toBe(ENEMIES[enemy.id as keyof typeof ENEMIES]);
  });
});

describe('spells by Floor', () => {
  it('needs the latest Floor of the paints a spell costs', () => {
    expect(spellUnlockFloor(ATTACKS.ember)).toBe(0);
    expect(spellUnlockFloor(ATTACKS.steamBurst)).toBe(0);
    // Violet (Floor 8) and White (Floor 2).
    expect(spellUnlockFloor(TERTIARY_ATTACKS.echoCast)).toBe(8);
  });

  it('lists every spell once, in the order their Floors open', () => {
    const spells = spellsByFloor();
    expect(new Set(spells)).toEqual(new Set(STARTING_ATTACKS));
    expect(spells).toHaveLength(STARTING_ATTACKS.length);
    const floors = spells.map(spellUnlockFloor);
    expect(floors).toEqual([...floors].sort((a, b) => a - b));
  });
});
