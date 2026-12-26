import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../engine/rng';
import { applyRunAction, createRun, drawStages } from '../engine/run';
import { botAction } from '../engine/testBot';
import { FLOOR_ENCOUNTERS, floorBoss } from './encounters';
import { ENEMIES } from './enemies';
import { arenaFor, FLOOR_ORDER, unlockedColorsFor, unlockedTertiariesFor, type FloorId } from './floors';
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

/** The enemies each Floor brings (RULES.md §4, docs/history/PLAN-v1.md Milestone 10.7, PLAN-phase2.md Milestone 18.3). */
const NEW_ON: Record<FloorId, readonly string[]> = {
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
  6: ['dustScarab', 'sandWisp', 'sandstormDjinn', 'pharaohOfSands'],
  7: ['magmaCrab', 'emberMite', 'moltenSentinel', 'ignisCrucibleKing'],
  8: ['hourglassMite', 'aetherJelly', 'chronoWeaver', 'aetherArchon'],
  9: ['brassAutomaton', 'coinMimic', 'gildedBastion', 'ironSovereign'],
  10: ['quicksilverOoze', 'prismShade', 'grandAlchemist', 'chromaLeviathan'],
};

/** Arena 2's elite of each Floor (the issue's names): the third enemy it brings. */
const ARENA_2 = FLOOR_ORDER.filter((f) => arenaFor(f) === 2);
const eliteOf = (floor: FloorId) => NEW_ON[floor][2]!;

const intents = (id: string) => ENEMIES[id as keyof typeof ENEMIES].intents;
const hp = (id: string) => ENEMIES[id as keyof typeof ENEMIES].maxHp;
const NEW_INTENTS = ['drag', 'hide', 'scramble', 'thorns'] as const;
const usesNewIntent = (id: string) => intents(id).some((i) => (NEW_INTENTS as readonly string[]).includes(i.type));

describe('Floor rosters', () => {
  it('lists every enemy exactly once', () => {
    const all = FLOOR_ORDER.flatMap((f) => NEW_ON[f]);
    expect(new Set(all).size).toBe(all.length);
    expect([...all].sort()).toEqual(Object.keys(ENEMIES).sort());
  });

  it.each(FLOOR_ORDER)('Floor %i uses its own new enemies plus earlier Floors’ only', (floor) => {
    const allowed = new Set(FLOOR_ORDER.filter((f) => f <= floor).flatMap((f) => NEW_ON[f]));
    for (const id of idsOn(floor)) expect(allowed.has(id), `${id} on Floor ${floor}`).toBe(true);
    // Every enemy the Floor brings shows up on it.
    for (const id of NEW_ON[floor]) expect(idsOn(floor).has(id), `${id} on Floor ${floor}`).toBe(true);
  });

  it('every Floor has its own final boss, which appears on no other Floor', () => {
    const bosses = FLOOR_ORDER.map((f) => bossOf(f).id);
    expect(bosses).toEqual(FLOOR_ORDER.map((f) => NEW_ON[f].at(-1)));
    for (const floor of FLOOR_ORDER) {
      expect(floorBoss(floor).id).toBe(bossOf(floor).id);
      for (const other of FLOOR_ORDER) if (other !== floor) expect(idsOn(other).has(bossOf(floor).id)).toBe(false);
    }
  });

  it('has a choice in every slot but the last, on every Floor', () => {
    for (const floor of FLOOR_ORDER) {
      for (const slot of FLOOR_ENCOUNTERS[floor].slice(0, -1)) expect(slot.groups.length).toBeGreaterThanOrEqual(2);
    }
  });

  it.each(ARENA_2)('Floor %i’s own elite waits for fight 8, and fight 3 keeps to an Arena 1 elite', (floor) => {
    const table = FLOOR_ENCOUNTERS[floor];
    table.slice(0, 7).forEach((slot, i) => {
      for (const group of slot.groups) expect(group.map((e) => e.id), `fight ${i + 1}`).not.toContain(eliteOf(floor));
    });
    const arena1 = new Set(FLOOR_ORDER.filter((f) => arenaFor(f) === 1).flatMap((f) => NEW_ON[f]));
    for (const [enemy] of table[2]!.groups) expect(arena1.has(enemy!.id), enemy!.id).toBe(true);
  });

  it('Arena 2 enemies use the new intents; Arena 1 enemies never do', () => {
    for (const floor of FLOOR_ORDER) {
      for (const id of NEW_ON[floor]) expect(usesNewIntent(id), id).toBe(arenaFor(floor) === 2);
    }
    // Each new intent appears on some Arena 2 Floor's regulars, and the summit boss uses all four.
    const regulars = ARENA_2.flatMap((f) => NEW_ON[f].slice(0, 2));
    for (const type of NEW_INTENTS) expect(regulars.some((id) => intents(id).some((i) => i.type === type)), type).toBe(true);
    for (const type of NEW_INTENTS) expect(intents('chromaLeviathan'), type).toContainEqual(expect.objectContaining({ type }));
  });

  it('every Arena 2 elite and boss Stains, never as its first action (Issue #47)', () => {
    for (const floor of ARENA_2) {
      for (const id of NEW_ON[floor].slice(2)) {
        const types = intents(id).map((i) => i.type);
        expect(types, id).toContain('stain');
        expect(types[0], id).not.toBe('stain');
      }
    }
  });

  it('gives every Floor boss a distinct strength', () => {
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
    // Floor 6: Hides and Scrambles.
    for (const type of ['hide', 'scramble']) expect(intents('pharaohOfSands')).toContainEqual(expect.objectContaining({ type }));
    // Floor 7: Burns twice in a cycle, behind Thorns.
    expect(intents('ignisCrucibleKing').filter((i) => i.type === 'burn')).toHaveLength(2);
    expect(intents('ignisCrucibleKing')).toContainEqual({ type: 'thorns' });
    // Floor 8: Drags and heals the whole group.
    expect(intents('aetherArchon')).toContainEqual({ type: 'drag' });
    expect(intents('aetherArchon')).toContainEqual(expect.objectContaining({ type: 'heal', target: 'all' }));
    // Floor 9: the tankiest of Arena 2, with Thorns.
    for (const id of ['pharaohOfSands', 'ignisCrucibleKing', 'aetherArchon']) expect(hp('ironSovereign')).toBeGreaterThan(hp(id));
    expect(Math.max(...intents('ironSovereign').map((i) => (i.type === 'block' ? i.amount : 0)))).toBeGreaterThanOrEqual(16);
    expect(intents('ironSovereign')).toContainEqual({ type: 'thorns' });
    // Floor 10: the biggest of all (every new intent is checked above).
    for (const id of FLOOR_ORDER.map((f) => bossOf(f).id)) if (id !== 'chromaLeviathan') expect(hp('chromaLeviathan')).toBeGreaterThan(hp(id));
  });

  it('Arena 2 bosses grow Floor by Floor', () => {
    const bosses = ARENA_2.map((f) => hp(bossOf(f).id));
    for (let i = 1; i < bosses.length; i++) expect(bosses[i]!).toBeGreaterThan(bosses[i - 1]!);
    expect(bosses[0]!).toBeGreaterThan(hp('theErasure'));
  });
});

// A run without a map draws all its fights as it starts; a map run's nodes draw theirs (src/engine/mapRun.test.ts).
describe('drawn fights (a run without a map)', () => {
  const cfg = { ...runConfigFor('apprentice'), map: null };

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
    const stages = createRun({ ...runConfigFor('apprentice', 4), map: null }, createSeededRng(3)).state.stages;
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

describe('Arena 2 in play', () => {
  /** Plays `cfg` to the end with the bot, failing on any refused action; returns the intent types enemies acted on. */
  function play(cfg: ReturnType<typeof runConfigFor>, seed: number) {
    const met = new Set<string>();
    const rng = createSeededRng(seed);
    let { state: run } = createRun(cfg, rng);
    for (let guard = 0; guard < 6000 && run.phase !== 'victory' && run.phase !== 'defeat'; guard++) {
      const action = botAction(run, cfg);
      const result = applyRunAction(run, action, cfg, rng);
      expect(result.ok, `${JSON.stringify(action)} ${result.ok ? '' : result.error}`).toBe(true);
      if (!result.ok) break;
      for (const e of result.events) if (e.type === 'enemyIntent') met.add(e.intent.type);
      run = result.state;
    }
    expect(['victory', 'defeat']).toContain(run.phase);
    return met;
  }

  // Every paint the Floor opens with, and HP to spare, so the bot meets the Floor's enemies (a long run
  // can still end in defeat once Stains leave no clean face).
  const configFor = (floor: FloorId) => {
    const real = runConfigFor('apprentice', floor, unlockedColorsFor(floor - 1), [], null, unlockedTertiariesFor(floor - 1));
    return { ...real, battle: { ...real.battle, playerMaxHp: 5000 } };
  };

  it.each(ARENA_2)('the bot plays Floor %i without a refused action', (floor) => {
    play(configFor(floor), floor);
  }, 30_000);

  /** The Floor's run with only fight `slot + 1` in it, as its first group. */
  const only = (floor: FloorId, slot: number) => {
    const cfg = configFor(floor);
    const fight = cfg.encounters[slot]!;
    return { ...cfg, map: null, encounters: [{ ...fight, groups: [fight.groups[0]!] }] };
  };

  // Its own elite (fight 8's first group) and regulars (fight 9's), each fought on its own. With the
  // starting dice only, the bot may well lose (Stains leave no clean face): only the intents count.
  it.each(ARENA_2)('the bot meets the new intents of Floor %i’s regulars and elite', (floor) => {
    const fights = [only(floor, 7), only(floor, 8)];
    const ids = fights.flatMap((cfg) => cfg.encounters[0]!.groups[0]!.map((e) => e.id));
    expect(ids).toEqual(expect.arrayContaining(NEW_ON[floor].slice(0, 3)));
    const met = new Set(fights.flatMap((cfg) => [...play(cfg, floor)]));
    const own = new Set(NEW_ON[floor].slice(0, 3).flatMap((id) => intents(id).map((i) => i.type)));
    for (const type of NEW_INTENTS) if (own.has(type)) expect(met.has(type), type).toBe(true);
  }, 30_000);

  it.each(ARENA_2)('the bot plays Floor %i’s boss fight, meeting its new intents', (floor) => {
    const met = play(only(floor, 14), floor);
    for (const type of NEW_INTENTS) if (intents(bossOf(floor).id).some((i) => i.type === type)) expect(met.has(type), type).toBe(true);
  }, 30_000);
});
