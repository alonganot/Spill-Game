import { describe, expect, it } from 'vitest';
import { MIX_RECIPES } from '../data/colors';
import { canAfford, mixColors, payment, spendColors, type Color, type ColorCost } from '../engine';
import {
  bowlResult,
  carryStaging,
  costSlots,
  fillSlots,
  EMPTY_STAGING,
  keepSpells,
  missingColors,
  place,
  prune,
  rainbowCovers,
  remove,
  samePlaces,
  slotSource,
  spellReady,
  stagedIndices,
  type Staging,
} from './staging';

const pool: Color[] = ['red', 'blue', 'green', 'red', 'purple'];
const costs: Record<string, ColorCost> = {
  ember: { red: 1 },
  inferno: { red: 2 },
  steam: { purple: 1, blue: 1 },
};

function placeOk(staging: Staging, chip: number, target: Parameters<typeof place>[2]): Staging {
  const result = place(staging, chip, target, pool, costs);
  if (!result.ok) throw new Error(`place failed: ${result.reason}`);
  return result.staging;
}

describe('the mixing bowl', () => {
  it('takes two chips and no more', () => {
    let s = placeOk(EMPTY_STAGING, 0, { kind: 'bowl' });
    s = placeOk(s, 1, { kind: 'bowl' });
    expect(s.bowl).toEqual([0, 1]);
    expect(place(s, 2, { kind: 'bowl' }, pool, costs)).toEqual({ ok: false, reason: 'full' });
  });

  it('finds the recipe in either order', () => {
    const ab = placeOk(placeOk(EMPTY_STAGING, 0, { kind: 'bowl' }), 1, { kind: 'bowl' });
    const ba = placeOk(placeOk(EMPTY_STAGING, 1, { kind: 'bowl' }), 0, { kind: 'bowl' });
    for (const s of [ab, ba]) {
      const result = bowlResult(s, pool, MIX_RECIPES);
      expect(result.kind).toBe('mix');
      if (result.kind === 'mix') expect(result.outputs).toEqual(['purple']);
    }
  });

  it('waits for a second color, and says when two colors do not mix', () => {
    const one = placeOk(EMPTY_STAGING, 0, { kind: 'bowl' });
    expect(bowlResult(one, pool, MIX_RECIPES).kind).toBe('waiting');
    const twoReds = placeOk(one, 3, { kind: 'bowl' });
    expect(bowlResult(twoReds, pool, MIX_RECIPES).kind).toBe('no-mix');
  });
});

describe('where a tapped slot takes its paint from', () => {
  it('takes a matching drop from the bowl before the pool', () => {
    const bowl: Staging = { bowl: [3], spells: {} }; // the second red
    expect(slotSource(bowl, pool, 'red', MIX_RECIPES)).toEqual({ kind: 'chip', chip: 3 });
    expect(slotSource(EMPTY_STAGING, pool, 'red', MIX_RECIPES)).toEqual({ kind: 'chip', chip: 0 });
  });

  it("takes the bowl's mix when it makes that color", () => {
    const redBlue: Staging = { bowl: [0, 1], spells: {} };
    expect(slotSource(redBlue, pool, 'purple', MIX_RECIPES)).toEqual({ kind: 'mixed' });
  });

  it("leaves a ready mix alone when the pool has a spare of the slot's color", () => {
    // Red + Blue is ready in the bowl; the pool's second red (index 3) is free.
    const redBlue: Staging = { bowl: [0, 1], spells: {} };
    expect(slotSource(redBlue, pool, 'red', MIX_RECIPES)).toEqual({ kind: 'chip', chip: 3 });
    // With that red already on a spell, the bowl's red is the only one left.
    const spareTaken: Staging = { bowl: [0, 1], spells: { ember: [3] } };
    expect(slotSource(spareTaken, pool, 'red', MIX_RECIPES)).toEqual({ kind: 'chip', chip: 0 });
  });

  it('skips chips staged on spells, and finds nothing when the color is missing', () => {
    const onSpell: Staging = { bowl: [], spells: { ember: [0] } };
    expect(slotSource(onSpell, pool, 'red', MIX_RECIPES)).toEqual({ kind: 'chip', chip: 3 });
    expect(slotSource(EMPTY_STAGING, pool, 'orange', MIX_RECIPES)).toBeNull();
  });
});

describe('spell slots', () => {
  it('only takes colors the spell still needs', () => {
    expect(place(EMPTY_STAGING, 1, { kind: 'spell', attackId: 'ember' }, pool, costs)).toEqual({
      ok: false,
      reason: 'not-needed',
    });
    const one = placeOk(EMPTY_STAGING, 0, { kind: 'spell', attackId: 'ember' });
    expect(place(one, 3, { kind: 'spell', attackId: 'ember' }, pool, costs)).toEqual({ ok: false, reason: 'full' });
  });

  it('is ready once every slot is filled, and its colors then pay the cost', () => {
    let s = placeOk(EMPTY_STAGING, 4, { kind: 'spell', attackId: 'steam' });
    expect(spellReady(s, 'steam', costs.steam!, pool)).toBe(false);
    s = placeOk(s, 1, { kind: 'spell', attackId: 'steam' });
    expect(spellReady(s, 'steam', costs.steam!, pool)).toBe(true);
    const colors = s.spells.steam!.map((i) => pool[i]!);
    expect(canAfford(colors, costs.steam!)).toBe(true);
    expect(colors).toHaveLength(costSlots(costs.steam!).length);
  });

  it('lists what a spell is still missing', () => {
    expect(missingColors({ red: 2, blue: 1 }, ['red'])).toEqual(['red', 'blue']);
    expect(missingColors({ red: 1 }, ['red'])).toEqual([]);
  });
});

describe('moving chips', () => {
  it('keeps each chip in one place: placing it again moves it', () => {
    let s = placeOk(EMPTY_STAGING, 0, { kind: 'bowl' });
    s = placeOk(s, 0, { kind: 'spell', attackId: 'inferno' });
    expect(s.bowl).toEqual([]);
    expect(s.spells.inferno).toEqual([0]);
    expect([...stagedIndices(s)]).toEqual([0]);
  });

  it('frees a chip on remove, and drops empty spells', () => {
    const s = remove(placeOk(EMPTY_STAGING, 0, { kind: 'spell', attackId: 'ember' }), 0);
    expect(s).toEqual(EMPTY_STAGING);
  });

  it('drops chips that no longer exist in a smaller pool', () => {
    let s = placeOk(EMPTY_STAGING, 4, { kind: 'bowl' });
    s = placeOk(s, 0, { kind: 'spell', attackId: 'ember' });
    expect(prune(s, ['red', 'blue'])).toEqual({ bowl: [], spells: { ember: [0] } });
  });

  it('rejects unknown chips and spells', () => {
    expect(place(EMPTY_STAGING, 99, { kind: 'bowl' }, pool, costs).ok).toBe(false);
    expect(place(EMPTY_STAGING, 0, { kind: 'spell', attackId: 'nope' }, pool, costs).ok).toBe(false);
  });

  it('refuses Dirty paint in the bowl and on every spell, and leaves the staging as it was', () => {
    const dirtyPool: Color[] = ['red', 'dirty', 'blue'];
    const s: Staging = { bowl: [0], spells: {} };
    expect(place(s, 1, { kind: 'bowl' }, dirtyPool, costs)).toEqual({ ok: false, reason: 'dirty' });
    expect(place(s, 1, { kind: 'spell', attackId: 'ember' }, dirtyPool, costs)).toEqual({ ok: false, reason: 'dirty' });
    // A spell that (somehow) asked for Dirty still can't take it.
    expect(place(EMPTY_STAGING, 1, { kind: 'spell', attackId: 'grime' }, dirtyPool, { grime: { dirty: 1 } })).toEqual({
      ok: false,
      reason: 'dirty',
    });
  });
});

describe('spells that drop out of reach', () => {
  it('drops only the spells not kept, and leaves the bowl alone', () => {
    const s: Staging = { bowl: [2], spells: { ember: [0], inferno: [3] } };
    expect(keepSpells(s, new Set(['ember']))).toEqual({ bowl: [2], spells: { ember: [0] } });
  });

  it('returns the same staging when every spell is kept', () => {
    const s: Staging = { bowl: [], spells: { ember: [0] } };
    expect(keepSpells(s, new Set(['ember', 'steam']))).toBe(s);
  });

  it('gives a chip back to the pool once a mix leaves its spell unaffordable', () => {
    // One red on Inferno (needs 2 red); mix the other red with blue onto Steam.
    const before: Color[] = ['red', 'red', 'blue'];
    const staged: Staging = { bowl: [1, 2], spells: { inferno: [0] } };
    const mixed = mixColors(before, MIX_RECIPES, 'red', 'blue');
    if (!mixed.ok) throw new Error('mix failed');
    const carried = carryStaging(staged, before, ['red', 'blue'], mixed.pool, { kind: 'bowl' });
    const withSteam: Staging = { ...carried, spells: { ...carried.spells, steam: [mixed.pool.length - 1] } };
    expect(withSteam.spells.inferno).toHaveLength(1);
    // Inferno can't be paid any more, so it's out of reach and its red comes back.
    const reachable = new Set(Object.keys(costs).filter((id) => canAfford(mixed.pool, costs[id]!) || id === 'steam'));
    const released = keepSpells(withSteam, reachable);
    expect(released.spells.inferno).toBeUndefined();
    expect([...stagedIndices(released)]).toEqual([mixed.pool.length - 1]);
  });
});

describe('carrying staging over a Cast or Mix', () => {
  const cast = (staging: Staging, before: Color[], attackId: string, cost: ColorCost) =>
    carryStaging(staging, before, payment(before, cost)!, spendColors(before, cost)!, { kind: 'spell', attackId });

  it('keeps other spells and the bowl, following their chips to new indices', () => {
    const before: Color[] = ['red', 'blue', 'green', 'red', 'purple'];
    const staged: Staging = { bowl: [2], spells: { ember: [0], steam: [4, 1] } };
    // Casting Ember spends the first red (index 0); everything after shifts down by one.
    expect(cast(staged, before, 'ember', { red: 1 })).toEqual({ bowl: [1], spells: { steam: [3, 0] } });
  });

  it('moves a chip the engine spent from under another spell to a free chip of the same color', () => {
    const before: Color[] = ['red', 'red', 'blue'];
    // Inferno-to-be holds chip 0; Ember holds chip 1. Casting Ember spends chip 0 (the first red).
    const staged: Staging = { bowl: [], spells: { inferno: [0], ember: [1] } };
    const after = cast(staged, before, 'ember', { red: 1 });
    expect(after).toEqual({ bowl: [], spells: { inferno: [0] } });
    expect(['red', 'blue'][after.spells.inferno![0]!]).toBe('red');
  });

  it('drops a chip whose color is gone', () => {
    const before: Color[] = ['red', 'blue'];
    const staged: Staging = { bowl: [], spells: { inferno: [0], steam: [1] } };
    // Casting something that costs the only red takes Inferno's chip with it.
    expect(cast(staged, before, 'steam', { red: 1, blue: 1 })).toEqual({ bowl: [], spells: {} });
  });

  it('after a Mix, empties the bowl and keeps spell slots; the new color is last in the pool', () => {
    const before: Color[] = ['green', 'red', 'blue', 'red'];
    const staged: Staging = { bowl: [1, 2], spells: { ember: [3] } };
    const mixed = mixColors(before, MIX_RECIPES, 'red', 'blue');
    if (!mixed.ok) throw new Error('mix failed');
    expect(mixed.pool).toEqual(['green', 'red', 'purple']);
    // The engine spends the first red (index 1, the bowl's own) so Ember's red keeps going.
    expect(carryStaging(staged, before, ['red', 'blue'], mixed.pool, { kind: 'bowl' })).toEqual({
      bowl: [],
      spells: { ember: [1] },
    });
  });

  it('stays good when drops join the end of the pool (Prism Beetle), not when any place changes', () => {
    expect(samePlaces(['red', 'purple'], ['red', 'purple'])).toBe(true);
    expect(samePlaces(['red', 'purple'], ['red', 'purple', 'purple'])).toBe(true);
    expect(samePlaces(['red', 'purple'], ['red'])).toBe(false);
    expect(samePlaces(['red', 'purple'], ['blue', 'purple', 'red'])).toBe(false);
  });

  it('never stages two places on one chip', () => {
    const before: Color[] = ['red', 'red', 'red'];
    const staged: Staging = { bowl: [2], spells: { inferno: [0, 1] } };
    const after = cast(staged, before, 'inferno', { red: 2 });
    expect(after).toEqual({ bowl: [0], spells: {} });
    expect(stagedIndices(after).size).toBe(1);
  });
});

describe('Rainbow paint (Milestone 30)', () => {
  const slots = (staging: Staging, id: string, cost: ColorCost, from: Color[]) =>
    fillSlots(staging, id, cost, from).map((s) => (s.chip === undefined ? `${s.color}?` : from[s.chip]));

  it('offers every color a mix with it fits, four at most, and one color without a choice', () => {
    const makes = (a: Color, b: Color) => {
      const result = bowlResult({ bowl: [0, 1], spells: {} }, [a, b], MIX_RECIPES);
      return result.kind === 'mix' ? result.outputs : result.kind;
    };
    expect(makes('rainbow', 'red')).toEqual(['purple', 'orange', 'pink', 'crimson']);
    expect(makes('orange', 'rainbow')).toEqual(['yellow']);
    expect(makes('rainbow', 'rainbow')).toBe('no-mix');
    const paints = [...new Set(MIX_RECIPES.flatMap((r) => r.inputs))];
    // The bowl's grid is two by two.
    for (const paint of paints) {
      const made = makes('rainbow', paint);
      if (Array.isArray(made)) expect(made.length, paint).toBeLessThanOrEqual(4);
    }
  });

  it('takes a base slot, never a mixed color, and no more slots than are left', () => {
    const from: Color[] = ['rainbow', 'rainbow', 'blue'];
    const steam = { kind: 'spell', attackId: 'steam' } as const; // Purple + Blue
    const one = place(EMPTY_STAGING, 0, steam, from, costs);
    expect(one.ok).toBe(true);
    if (!one.ok) return;
    expect(place(one.staging, 1, steam, from, costs)).toEqual({ ok: false, reason: 'not-needed' });
    // Its base slot is the Rainbow's now.
    expect(place(one.staging, 2, steam, from, costs)).toEqual({ ok: false, reason: 'not-needed' });
    expect(slots(one.staging, 'steam', costs.steam!, from)).toEqual(['purple?', 'rainbow']);
    expect(spellReady({ bowl: [], spells: { ember: [0] } }, 'ember', costs.ember!, from)).toBe(true);
  });

  it('sits in the slot the pool has no drop for, and makes room for an exact one', () => {
    const cost: ColorCost = { red: 1, blue: 1 };
    const from: Color[] = ['red', 'rainbow', 'blue'];
    const on: Staging = { bowl: [], spells: { duo: [1] } };
    expect(slots(on, 'duo', cost, ['red', 'rainbow'])).toEqual(['red?', 'rainbow']);
    // Both are free: the first slot. A Blue on another spell is no longer free.
    expect(slots(on, 'duo', cost, from)).toEqual(['rainbow', 'blue?']);
    expect(slots({ bowl: [], spells: { duo: [1], other: [2] } }, 'duo', cost, from)).toEqual(['red?', 'rainbow']);
    const both = place(on, 0, { kind: 'spell', attackId: 'duo' }, from, { duo: cost });
    expect(both.ok && slots(both.staging, 'duo', cost, from)).toEqual(['red', 'rainbow']);
  });

  it('fills a tapped slot only when nothing else does', () => {
    const from: Color[] = ['rainbow', 'red', 'blue'];
    expect(slotSource(EMPTY_STAGING, from, 'red', MIX_RECIPES)).toEqual({ kind: 'chip', chip: 1 });
    expect(slotSource(EMPTY_STAGING, from, 'green', MIX_RECIPES)).toEqual({ kind: 'chip', chip: 0 });
    expect(slotSource({ bowl: [], spells: { ember: [1] } }, from, 'red', MIX_RECIPES)).toEqual({ kind: 'chip', chip: 0 });
    expect(slotSource(EMPTY_STAGING, from, 'purple', MIX_RECIPES)).toBeNull();
    // Rainbow + Blue in the bowl: a tapped slot picks its color from the four.
    expect(slotSource({ bowl: [0, 2], spells: {} }, from, 'navy', MIX_RECIPES)).toEqual({ kind: 'mixed' });
  });

  it('says which base colors it pays for', () => {
    expect(rainbowCovers(['red', 'rainbow'], { red: 2 })).toEqual(['red']);
    expect(rainbowCovers(['red', 'red', 'rainbow'], { red: 2 })).toEqual([]);
    expect(rainbowCovers(['rainbow'], { red: 2 })).toEqual([]);
  });

  it('follows the drops a Cast really spends', () => {
    const cast = (staging: Staging, before: Color[], attackId: string) =>
      carryStaging(staging, before, payment(before, costs[attackId]!)!, spendColors(before, costs[attackId]!)!, { kind: 'spell', attackId });
    // Ember is paid with Rainbow: Blue, staged elsewhere, stays put.
    expect(cast({ bowl: [1], spells: { ember: [0] } }, ['rainbow', 'blue'], 'ember')).toEqual({ bowl: [0], spells: {} });
    // Rainbow on Ember, but the exact Red pays: Rainbow takes that Red's slot on Inferno, never its place in the bowl.
    expect(cast({ bowl: [], spells: { ember: [1], inferno: [0] } }, ['red', 'rainbow'], 'ember')).toEqual({ bowl: [], spells: { inferno: [0] } });
    expect(cast({ bowl: [0], spells: { ember: [1] } }, ['red', 'rainbow'], 'ember')).toEqual({ bowl: [], spells: {} });
  });
});
