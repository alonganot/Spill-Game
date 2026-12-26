import { describe, expect, it } from 'vitest';
import { EVENTS } from '../data/events';
import { runConfigFor } from '../data/run';
import { drawEvent, eventChoiceBlock, eventDefinition, isLeaveChoice } from './events';
import { paintTier } from './paint';
import { createSeededRng } from './rng';
import { applyRunAction, createRun } from './run';
import { upgradableSpells } from './upgrades';
import type { EventResult, FaceTarget, MapNodeKind, Rng, RunAction, RunState } from './types';

const cfg = runConfigFor('apprentice');
const PAINT = 'purple';
const FACE: FaceTarget = { dieIndex: 0, faceIndex: 0 };
const fixed = (value: number): Rng => () => value;
const spell = () => upgradableSpells({ upgradedSpells: [] }, cfg)[0]!.id;

/** A fresh map run standing at event `id` (its paint Purple), with `patch` applied. */
function at(id: string, patch: Partial<RunState> = {}): RunState {
  const run = createRun(cfg, createSeededRng(1), 1).state;
  return {
    ...run,
    gold: 50,
    ...patch,
    phase: 'event',
    route: { ...run.route!, event: { id, paint: PAINT, result: null }, seenEvents: [id] },
  };
}

function choiceIndex(eventId: string, choiceId: string): number {
  const index = EVENTS.find((e) => e.id === eventId)!.choices.findIndex((c) => c.id === choiceId);
  if (index < 0) throw new Error(`No choice ${eventId}.${choiceId}`);
  return index;
}

function take(run: RunState, choiceId: string, rng: Rng = fixed(0.1), pick: Partial<RunAction & { type: 'chooseEvent' }> = {}) {
  const index = choiceIndex(run.route!.event!.id, choiceId);
  const result = applyRunAction(run, { type: 'chooseEvent', index, face: FACE, attackId: spell(), ...pick }, cfg, rng);
  if (!result.ok) throw new Error(`${choiceId} failed: ${result.error}`);
  return result.state;
}

const resultOf = (run: RunState): EventResult => run.route!.event!.result!;
const dirtyFaces = (run: RunState) => run.dice.flatMap((d) => d.faces).filter((f) => f === 'dirty').length;
/** A run with face 1 of die 0 Dirty (Red before the Stain). */
const stained = (id: string, patch: Partial<RunState> = {}): RunState => {
  const run = at(id, patch);
  const dice = run.dice.map((d, i) => (i === 0 ? { ...d, faces: d.faces.map((f, j) => (j === 1 ? 'dirty' : f)) } : d));
  return { ...run, dice, stains: [{ dieIndex: 0, faceIndex: 1, from: 'red' }] };
};

/** Every choice of every event, each checked on its own (a gamble once per outcome). */
const CHOICES: Record<string, () => void> = {
  'spilled_vat.dip': () => {
    const after = take(at('spilled_vat'), 'dip');
    expect(after.dice[0]!.faces[0]).toBe(PAINT);
    expect(dirtyFaces(after)).toBe(1);
    expect(resultOf(after).dirtied).toHaveLength(1);
    expect(resultOf(after).dirtied[0]).not.toEqual(FACE);
    expect(after.stains).toHaveLength(1);
  },
  'wandering_tutor.lesson': () => {
    const after = take(at('wandering_tutor'), 'lesson');
    expect(after.gold).toBe(20);
    expect(after.upgradedSpells).toEqual([spell()]);
    expect(eventChoiceBlock(at('wandering_tutor', { gold: 29 }), cfg, choiceIndex('wandering_tutor', 'lesson'))).toBe('not_enough_gold');
  },
  'wandering_tutor.drill': () => {
    const before = at('wandering_tutor');
    const after = take(before, 'drill');
    expect(after.hp).toBe(before.hp - 8);
    expect(after.upgradedSpells).toHaveLength(1);
    expect(resultOf(after).upgraded).toBe(after.upgradedSpells[0]);
    expect(eventChoiceBlock(at('wandering_tutor', { hp: 8 }), cfg, choiceIndex('wandering_tutor', 'drill'))).toBe('not_enough_hp');
  },
  'coin_puddle.wade': () => {
    const before = at('coin_puddle');
    const after = take(before, 'wade');
    expect([after.gold, after.hp]).toEqual([80, before.hp - 6]);
  },
  'cursed_easel.touch': () => {
    const blessed = take(at('cursed_easel'), 'touch', fixed(0.1));
    expect(blessed.upgradedSpells).toHaveLength(1);
    expect(dirtyFaces(blessed)).toBe(0);
    const cursed = take(at('cursed_easel'), 'touch', fixed(0.9));
    expect(resultOf(cursed).outcome).toBe(1);
    expect(cursed.upgradedSpells).toHaveLength(0);
    expect(dirtyFaces(cursed)).toBe(1);
  },
  'moon_spring.drink': () => {
    const after = take(at('moon_spring', { hp: 10 }), 'drink');
    expect(after.hp).toBe(10 + Math.ceil(after.maxHp * 0.25));
    expect(take(at('moon_spring', { hp: 39 }), 'drink').hp).toBe(40);
  },
  'moon_spring.bathe': () => {
    const after = take(stained('moon_spring'), 'bathe');
    expect(after.dice[0]!.faces[1]).toBe('red');
    expect(after.stains).toEqual([]);
    expect(resultOf(after).cleaned).toEqual([{ dieIndex: 0, faceIndex: 1 }]);
    expect(eventChoiceBlock(at('moon_spring'), cfg, choiceIndex('moon_spring', 'bathe'))).toBe('no_dirty_face');
  },
  'paint_peddler.buy': () => {
    const after = take(at('paint_peddler'), 'buy');
    expect(after.gold).toBe(30);
    expect(after.dice[0]!.faces[0]).toBe(PAINT);
    expect(eventChoiceBlock(at('paint_peddler', { gold: 19 }), cfg, choiceIndex('paint_peddler', 'buy'))).toBe('not_enough_gold');
  },
  'paint_peddler.sell': () => {
    const after = take(at('paint_peddler'), 'sell');
    expect(after.gold).toBe(75);
    expect(dirtyFaces(after)).toBe(1);
  },
  'blood_pigment.sign': () => {
    const after = take(at('blood_pigment'), 'sign');
    expect([after.maxHp, after.hp]).toEqual([35, 35]);
    expect(after.upgradedSpells).toEqual([spell()]);
    expect(resultOf(after)).toMatchObject({ maxHp: -5, hp: -5 });
    expect(eventChoiceBlock(at('blood_pigment', { maxHp: 5, hp: 5 }), cfg, choiceIndex('blood_pigment', 'sign'))).toBe('not_enough_max_hp');
  },
  'dice_imp.bet': () => {
    expect(take(at('dice_imp'), 'bet', fixed(0.1)).gold).toBe(75);
    const lost = take(at('dice_imp'), 'bet', fixed(0.9));
    expect(lost.gold).toBe(30);
    expect(resultOf(lost)).toMatchObject({ outcome: 1, gold: -20 });
    expect(eventChoiceBlock(at('dice_imp', { gold: 19 }), cfg, choiceIndex('dice_imp', 'bet'))).toBe('not_enough_gold');
  },
  'shooting_star.wish': () => {
    expect(take(at('shooting_star', { hp: 5 }), 'wish', fixed(0.1)).hp).toBe(40);
    expect(take(at('shooting_star'), 'wish', fixed(0.5)).gold).toBe(90);
    expect(take(at('shooting_star', { hp: 30 }), 'wish', fixed(0.9)).hp).toBe(20);
    // A wish gone wrong never knocks you out.
    expect(take(at('shooting_star', { hp: 5 }), 'wish', fixed(0.9)).hp).toBe(1);
  },
  'abandoned_workshop.search': () => {
    expect(take(at('abandoned_workshop'), 'search').gold).toBe(70);
  },
  'abandoned_workshop.rummage': () => {
    expect(take(at('abandoned_workshop'), 'rummage', fixed(0.1)).upgradedSpells).toHaveLength(1);
    // Weights 3 / 1 / 2: 0.55 of the total lands on the Brush.
    const found = take(at('abandoned_workshop'), 'rummage', fixed(0.55));
    expect([resultOf(found).outcome, found.brushes.length, resultOf(found).brush]).toEqual([1, 1, found.brushes[0]]);
    const trapped = take(at('abandoned_workshop', { hp: 4 }), 'rummage', fixed(0.9));
    expect([resultOf(trapped).outcome, trapped.hp]).toEqual([2, 1]);
    const all = at('abandoned_workshop', { brushes: [...cfg.brushes!.pool] });
    expect(eventChoiceBlock(all, cfg, choiceIndex('abandoned_workshop', 'rummage'))).toBe('no_brush_left');
  },
  'ink_well.drink': () => {
    const after = take(at('ink_well', { hp: 20 }), 'drink');
    expect([after.maxHp, after.hp]).toEqual([46, 26]);
    expect(dirtyFaces(after)).toBe(1);
  },
  'lost_brush.pull': () => {
    const after = take(at('lost_brush'), 'pull');
    expect(after.brushes).toHaveLength(1);
    expect(resultOf(after).brush).toBe(after.brushes[0]);
    expect(dirtyFaces(after)).toBe(1);
    // Hake Brush raises max HP and HP as it comes, and the result counts it.
    const hake = take(at('lost_brush', { hp: 30, brushes: cfg.brushes!.pool.filter((b) => b !== 'hake_brush') }), 'pull');
    expect([hake.maxHp, hake.hp, resultOf(hake).maxHp, resultOf(hake).hp]).toEqual([50, 40, 10, 10]);
    const all = at('lost_brush', { brushes: [...cfg.brushes!.pool] });
    expect(eventChoiceBlock(all, cfg, choiceIndex('lost_brush', 'pull'))).toBe('no_brush_left');
  },
  'mirror_pool.reach': () => {
    const before = at('mirror_pool');
    const after = take(before, 'reach');
    expect(after.hp).toBe(before.hp - 7);
    expect(after.dice[0]!.faces[0]).toBe(PAINT);
    expect(eventChoiceBlock(at('mirror_pool', { hp: 7 }), cfg, choiceIndex('mirror_pool', 'reach'))).toBe('not_enough_hp');
  },
};

describe('Mystery Events: every choice', () => {
  it('the test paint is one a run can paint', () => {
    expect(paintTier(PAINT, cfg)).toBe('secondary');
  });

  it('covers every choice of every event (Leave is checked below)', () => {
    const all = EVENTS.flatMap((e) => e.choices.filter((c) => !isLeaveChoice(c)).map((c) => `${e.id}.${c.id}`));
    expect(Object.keys(CHOICES).sort()).toEqual(all.sort());
  });

  for (const [key, check] of Object.entries(CHOICES)) it(key, check);

  it.each(EVENTS.filter((e) => e.choices.some(isLeaveChoice)).map((e) => e.id))('%s: Leave goes straight back to the map, changing nothing else', (id) => {
    const before = at(id);
    const after = take(before, 'leave');
    expect(after.phase).toBe('map');
    expect(after.route).toMatchObject({ event: null, steps: before.route!.steps + 1 });
    expect([after.gold, after.hp, after.maxHp, after.dice, after.upgradedSpells]).toEqual([before.gold, before.hp, before.maxHp, before.dice, before.upgradedSpells]);
  });
});

describe('Mystery Events: taking and leaving', () => {
  it('a taken choice shows its result until the event is left, which clears the step', () => {
    const taken = take(at('coin_puddle'), 'wade');
    expect(taken.phase).toBe('event');
    expect(resultOf(taken)).toMatchObject({ choice: 0, outcome: 0, gold: 30, hp: -6 });
    expect(applyRunAction(taken, { type: 'chooseEvent', index: 0 }, cfg, fixed(0.1))).toMatchObject({ ok: false, error: 'wrong_phase' });
    const left = applyRunAction(taken, { type: 'leaveEvent' }, cfg, fixed(0.1));
    expect(left.ok && left.state.phase).toBe('map');
    expect(left.state.route).toMatchObject({ event: null, steps: taken.route!.steps + 1 });
  });

  it('an event is left only once a choice is taken', () => {
    expect(applyRunAction(at('coin_puddle'), { type: 'leaveEvent' }, cfg, fixed(0.1))).toMatchObject({ ok: false, error: 'wrong_phase' });
  });

  it('a blocked choice is refused with its reason, and changes nothing', () => {
    const run = at('coin_puddle', { hp: 6 });
    expect(applyRunAction(run, { type: 'chooseEvent', index: 0 }, cfg, fixed(0.1))).toMatchObject({ ok: false, error: 'not_enough_hp', state: run });
  });

  it('an upgrade with no spell left, or a paint with no paint, is blocked', () => {
    const all = upgradableSpells({ upgradedSpells: [] }, cfg).map((a) => a.id);
    expect(eventChoiceBlock(at('cursed_easel', { upgradedSpells: all }), cfg, 0)).toBe('no_upgradable_spell');
    const noPaint = at('mirror_pool');
    noPaint.route!.event = { ...noPaint.route!.event!, paint: null };
    expect(eventChoiceBlock(noPaint, cfg, 0)).toBe('no_paint');
  });

  it('a chosen upgrade needs a spell that can still be upgraded, and a paint needs a face it changes', () => {
    const run = at('wandering_tutor', { upgradedSpells: [spell()] });
    expect(applyRunAction(run, { type: 'chooseEvent', index: 0, attackId: spell() }, cfg, fixed(0.1))).toMatchObject({ ok: false, error: 'not_upgradable' });
    expect(applyRunAction(at('mirror_pool'), { type: 'chooseEvent', index: 0 }, cfg, fixed(0.1))).toMatchObject({ ok: false, error: 'invalid_target' });
  });

  it('a face turned Dirty keeps its color before the Stain, so Suds or a spring can clean it', () => {
    const after = take(at('paint_peddler'), 'sell');
    const [face] = resultOf(after).dirtied;
    const before = at('paint_peddler').dice[face!.dieIndex]!.faces[face!.faceIndex];
    expect(after.stains).toEqual([{ ...face, from: before }]);
  });
});

describe('Mystery Events: drawing one', () => {
  it('draws events the run has not met, then any but the last one met', () => {
    const rng = createSeededRng(5);
    const seen: string[] = [];
    for (let i = 0; i < EVENTS.length; i++) {
      const { id } = drawEvent(seen, cfg.startingDice, cfg, rng);
      expect(seen).not.toContain(id);
      seen.push(id);
    }
    for (let i = 0; i < 30; i++) expect(drawEvent(seen, cfg.startingDice, cfg, rng).id).not.toBe(seen[seen.length - 1]);
  });

  it('the same draws give the same event and paint', () => {
    const a = drawEvent([], cfg.startingDice, cfg, createSeededRng(9));
    expect(drawEvent([], cfg.startingDice, cfg, createSeededRng(9))).toEqual(a);
  });

  it('an event that paints draws a Secondary paint; one that does not draws none', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const event = drawEvent([], cfg.startingDice, cfg, createSeededRng(seed));
      if (event.id === 'spillmaster') continue; // Rainbow's: rainbowRun.test.ts
      const paints = eventDefinition(cfg, event.id).choices.some((c) => c.outcomes.some((o) => o.effects.some((e) => e.type === 'paint')));
      if (paints) expect(paintTier(event.paint!, cfg)).toBe('secondary');
      else expect(event.paint).toBeNull();
    }
  });

  it('an Event node draws an event and records it as met', () => {
    const run = createRun(cfg, createSeededRng(1), 1).state;
    const node = (row: number, kind: MapNodeKind) => ({ id: `a1r${row}n0`, row, index: 0, kind, next: [`a1r${row + 1}n0`] });
    const map = { act: 1, rows: [[node(1, 'fight')], [node(2, 'event')]] };
    const standing: RunState = { ...run, route: { ...run.route!, map, node: 'a1r1n0' } };
    const result = applyRunAction(standing, { type: 'chooseNode', nodeId: 'a1r2n0' }, cfg, createSeededRng(2));
    expect(result.ok && result.state.phase).toBe('event');
    expect(result.state.route!.seenEvents).toEqual([result.state.route!.event!.id]);
  });
});
