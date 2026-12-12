import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../engine/rng';
import { createRun, drawStages } from '../engine/run';
import { FLOOR_ENCOUNTERS } from './encounters';
import { ENEMIES } from './enemies';
import { arenaFor, FLOOR_ORDER, type FloorId } from './floors';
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

/** Every enemy id in a Floor's table. */
const idsOn = (floor: FloorId) =>
  new Set(FLOOR_ENCOUNTERS[floor].flatMap((slot) => slot.groups.flatMap((g) => g.map((e) => e.id))));

/** The Floor's final boss: the one enemy in fight 15 that isn't a minion seen elsewhere on the Floor. */
const bossOf = (floor: FloorId) => {
  const group = FLOOR_ENCOUNTERS[floor].at(-1)!.groups[0]!;
  return group.reduce((big, e) => (e.maxHp > big.maxHp ? e : big));
};

/** Arena 1's Floors: the ones with their own rosters until 18.3 gives Floors 6-10 theirs. */
const ARENA_1 = FLOOR_ORDER.filter((f) => arenaFor(f) === 1);

/** The enemies each Arena 1 Floor brings (RULES.md §4, docs/history/PLAN-v1.md Milestone 10.7). */
const NEW_ON: Partial<Record<FloorId, readonly string[]>> = {
  1: [
    'puddleSlime',
    'thornSprite',
    'drip',
    'inkBlob',
    'rustGolem',
    'moldPuff',
    'cinderImp',
    'gnatSwarm',
    'varnishShell',
    'smearKnight',
    'grandSmudge',
    'theBlot',
  ],
  2: ['turpBat', 'lacquerBeetle', 'glazeGolem', 'varnishColossus'],
  3: ['sporeMoth', 'emberNewt', 'mildewKnight', 'mildewQueen'],
  4: ['leechDrip', 'thinnerSlug', 'solventWraith', 'solventLeech'],
  5: ['shardGolem', 'crackleHound', 'voidPainter', 'theErasure'],
};

describe('Floor rosters', () => {
  it('lists every enemy exactly once', () => {
    const all = ARENA_1.flatMap((f) => NEW_ON[f]!);
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual(Object.keys(ENEMIES).sort());
  });

  it.each(ARENA_1)('Floor %i uses its own new enemies plus earlier Floors’ only', (floor) => {
    const allowed = new Set(ARENA_1.filter((f) => f <= floor).flatMap((f) => NEW_ON[f]!));
    for (const id of idsOn(floor)) expect(allowed.has(id), `${id} on Floor ${floor}`).toBe(true);
    // Every enemy the Floor brings shows up on it.
    for (const id of NEW_ON[floor]!) expect(idsOn(floor).has(id), `${id} on Floor ${floor}`).toBe(true);
  });

  it('Floors 6-10 reuse Floor 5’s table until Arena 2 has its own enemies (18.3)', () => {
    for (const floor of FLOOR_ORDER.filter((f) => arenaFor(f) === 2)) expect(FLOOR_ENCOUNTERS[floor]).toBe(FLOOR_ENCOUNTERS[5]);
  });

  it('every Arena 1 Floor has its own final boss, which appears on no other Arena 1 Floor', () => {
    const bosses = ARENA_1.map((f) => bossOf(f).id);
    expect(bosses).toEqual(['theBlot', 'varnishColossus', 'mildewQueen', 'solventLeech', 'theErasure']);
    for (const floor of ARENA_1) {
      for (const other of ARENA_1) if (other !== floor) expect(idsOn(other).has(bossOf(floor).id)).toBe(false);
    }
  });

  it('has a choice in every slot but the last, on every Floor', () => {
    for (const floor of FLOOR_ORDER) {
      for (const slot of FLOOR_ENCOUNTERS[floor].slice(0, -1)) expect(slot.groups.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('gives every Floor boss a distinct strength', () => {
    const intents = (id: string) => ENEMIES[id as keyof typeof ENEMIES].intents;
    const hp = (id: string) => ENEMIES[id as keyof typeof ENEMIES].maxHp;
    // Floor 2: the tankiest, with the biggest Block.
    expect(hp('varnishColossus')).toBeGreaterThan(hp('theBlot'));
    expect(Math.max(...intents('varnishColossus').map((i) => (i.type === 'block' ? i.amount : 0)))).toBeGreaterThanOrEqual(16);
    // Floor 3: heavy Poison.
    const poison = intents('mildewQueen').reduce((n, i) => n + (i.type === 'poison' ? i.stacks : 0), 0);
    expect(poison).toBeGreaterThanOrEqual(9);
    // Floors 4 and 5: heal their weakest.
    for (const id of ['solventLeech', 'theErasure']) {
      expect(intents(id)).toContainEqual(expect.objectContaining({ type: 'heal', target: 'lowest' }));
    }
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
    const one = [{ id: 'x', maxHp: 1, intents: [] }];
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
