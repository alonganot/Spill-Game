import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../engine/rng';
import { createRun, drawStages } from '../engine/run';
import { FLOOR_ENCOUNTERS } from './encounters';
import { ENEMIES } from './enemies';
import { FLOOR_ORDER } from './floors';
import { floorEncounters, runConfigFor } from './run';
import { enemySprite } from './sprites';

const fightKey = (enemies: readonly { id: string }[]) => enemies.map((e) => e.id).join('+');

describe.each(FLOOR_ORDER)('Floor %i encounter table', (floor) => {
  const table = FLOOR_ENCOUNTERS[floor];

  it('has 15 fights in 3 acts of 5, with elites at 3/8/13 and bosses at 5/10/15', () => {
    expect(table).toHaveLength(15);
    table.forEach((slot, i) => {
      expect(slot.act, `fight ${i + 1}`).toBe(Math.floor(i / 5) + 1);
      const expected = i % 5 === 4 ? 'boss' : i % 5 === 2 ? 'elite' : 'normal';
      expect(slot.kind, `fight ${i + 1}`).toBe(expected);
    });
  });

  it('has one enemy in fights 1-3 and 2-3 from fight 4, in every group', () => {
    table.forEach((slot, i) => {
      expect(slot.groups.length, `fight ${i + 1}`).toBeGreaterThan(0);
      for (const group of slot.groups) {
        if (i < 3) expect(group, `fight ${i + 1}`).toHaveLength(1);
        else expect(group.length, `fight ${i + 1}`).toBeGreaterThanOrEqual(2);
        expect(group.length).toBeLessThanOrEqual(3);
      }
    });
  });

  it('gives fight 15 a single group: the Floor boss', () => {
    expect(table.at(-1)!.groups).toHaveLength(1);
  });

  it('has no repeated groups in a slot, and a sprite for every enemy', () => {
    for (const slot of table) {
      expect(new Set(slot.groups.map(fightKey)).size).toBe(slot.groups.length);
      for (const group of slot.groups) for (const enemy of group) expect(enemySprite(enemy.id), enemy.id).toBeDefined();
    }
  });
});

describe('Floor 1 fights', () => {
  it('uses only the original enemies and ends with The Blot', () => {
    const ids = new Set(Object.keys(ENEMIES));
    for (const slot of FLOOR_ENCOUNTERS[1]) for (const g of slot.groups) for (const e of g) expect(ids.has(e.id)).toBe(true);
    expect(FLOOR_ENCOUNTERS[1].at(-1)!.groups[0]!.map((e) => e.id)).toContain('theBlot');
  });

  it('has a choice in every slot but the last', () => {
    for (const slot of FLOOR_ENCOUNTERS[1].slice(0, -1)) expect(slot.groups.length).toBeGreaterThanOrEqual(2);
  });
});

describe('drawn fights', () => {
  const cfg = runConfigFor('apprentice');

  it('the same seed meets the same fights', () => {
    const a = createRun(cfg, createSeededRng(7)).state.stages;
    const b = createRun(cfg, createSeededRng(7)).state.stages;
    expect(a).toEqual(b);
  });

  it('different seeds meet different fights, and every group gets drawn', () => {
    const runs = new Set<string>();
    const seen = FLOOR_ENCOUNTERS[1].map(() => new Set<string>());
    for (let seed = 1; seed <= 200; seed++) {
      const stages = createRun(cfg, createSeededRng(seed)).state.stages;
      runs.add(stages.map((s) => fightKey(s.enemies)).join('|'));
      stages.forEach((s, i) => seen[i]!.add(fightKey(s.enemies)));
    }
    expect(runs.size).toBeGreaterThan(150);
    FLOOR_ENCOUNTERS[1].forEach((slot, i) => expect(seen[i]!.size, `fight ${i + 1}`).toBe(slot.groups.length));
  });

  it("draws from the Floor's scaled groups, keeping each slot's kind and act", () => {
    const table = floorEncounters(4);
    const stages = createRun(runConfigFor('apprentice', 4), createSeededRng(3)).state.stages;
    stages.forEach((stage, i) => {
      expect(stage.kind).toBe(table[i]!.kind);
      expect(stage.act).toBe(table[i]!.act);
      expect(table[i]!.groups).toContainEqual(stage.enemies);
    });
  });

  it('a slot with one group draws nothing from the rng', () => {
    let calls = 0;
    const rng = () => {
      calls++;
      return 0.99;
    };
    const one = [{ id: 'x', name: 'X', maxHp: 1, intents: [] }];
    const two = [one, [{ ...one[0]!, id: 'y' }]];
    const stages = drawStages(
      [
        { kind: 'normal', act: 1, groups: [one] },
        { kind: 'boss', act: 1, groups: two },
      ],
      rng,
    );
    expect(calls).toBe(1);
    expect(stages.map((s) => s.enemies[0]!.id)).toEqual(['x', 'y']);
  });

  it('refuses a slot with no groups', () => {
    expect(() => drawStages([{ kind: 'normal', act: 1, groups: [] }], () => 0)).toThrow();
  });
});
