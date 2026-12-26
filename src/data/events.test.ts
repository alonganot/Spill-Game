import { describe, expect, it } from 'vitest';
import { isLeaveChoice } from '../engine/events';
import { EVENTS as POOL, RAINBOW_EVENT_CHANCE, SPILLMASTER } from './events';
import { RUN_MAP } from './map';

/** Every event a run can meet: the pool, and the Spillmaster beside it. */
const EVENTS = [...POOL, SPILLMASTER];

describe('the Mystery Events table', () => {
  it('has 10-15 events, each with a unique id, and the run map draws from it', () => {
    expect(POOL.length).toBeGreaterThanOrEqual(10);
    expect(POOL.length).toBeLessThanOrEqual(15);
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    expect(RUN_MAP.events).toBe(POOL);
    expect(RUN_MAP.rareEvent).toEqual({ event: SPILLMASTER, chance: RAINBOW_EVENT_CHANCE });
  });

  it.each(EVENTS.map((e) => [e.id, e] as const))('%s: unique choice and outcome ids, positive weights', (_, event) => {
    expect(new Set(event.choices.map((c) => c.id)).size).toBe(event.choices.length);
    for (const choice of event.choices) {
      expect(choice.outcomes.length).toBeGreaterThan(0);
      expect(new Set(choice.outcomes.map((o) => o.id)).size).toBe(choice.outcomes.length);
      for (const o of choice.outcomes) expect(o.weight).toBeGreaterThan(0);
    }
  });

  it.each(EVENTS.map((e) => [e.id, e] as const))('%s: some choice costs nothing and can never be blocked, so no event is a trap', (_, event) => {
    const free = event.choices.filter((c) => {
      const { gold = 0, hp = 0, maxHp = 0 } = c.cost;
      const effects = c.outcomes.flatMap((o) => o.effects);
      return gold === 0 && hp === 0 && maxHp === 0 && !effects.some((e) => e.type === 'upgrade' || e.type === 'paint' || e.type === 'cleanAll');
    });
    expect(free.length).toBeGreaterThan(0);
  });

  it.each(EVENTS.map((e) => [e.id, e] as const))('%s: picking a face or a spell only in a sure choice (a gamble asks nothing first)', (_, event) => {
    for (const choice of event.choices) {
      if (choice.outcomes.length === 1) continue;
      const effects = choice.outcomes.flatMap((o) => o.effects);
      expect(effects.some((e) => e.type === 'paint' || (e.type === 'upgrade' && e.pick === 'choose'))).toBe(false);
    }
  });

  it('a Leave choice is free and does nothing; every event has at most one', () => {
    for (const event of EVENTS) expect(event.choices.filter(isLeaveChoice).length).toBeLessThanOrEqual(1);
  });

  it('costs are whole positive numbers', () => {
    for (const choice of EVENTS.flatMap((e) => e.choices)) {
      for (const value of Object.values(choice.cost)) {
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThan(0);
      }
    }
  });
});
