import { describe, expect, it } from 'vitest';
import { EVENT_CAST, EVENT_FIGURE_ORDER } from './eventFigures';
import { EVENTS as POOL, SPILLMASTER } from './events';

const EVENTS = [...POOL, SPILLMASTER];

describe('the Mystery Event cast', () => {
  it('gives every event a figure, and no other id', () => {
    expect(Object.keys(EVENT_CAST).sort()).toEqual(EVENTS.map((e) => e.id).sort());
  });

  it('gives every outcome but Leave a reaction, and no other id', () => {
    for (const event of EVENTS) {
      const outcomes = event.choices.filter((c) => c.id !== 'leave').flatMap((c) => c.outcomes.map((o) => o.id));
      expect(Object.keys(EVENT_CAST[event.id]!.moods).sort(), event.id).toEqual([...new Set(outcomes)].sort());
    }
  });

  it('uses every figure', () => {
    expect(new Set(Object.values(EVENT_CAST).map((c) => c.figure))).toEqual(new Set(EVENT_FIGURE_ORDER));
  });
});
