import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createIdleTimer } from './idle';

describe('createIdleTimer', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('rests once nothing happens for long enough, and says so once', () => {
    const changes: boolean[] = [];
    const timer = createIdleTimer((idle) => changes.push(idle), 1000);
    timer.active();
    vi.advanceTimersByTime(999);
    expect(changes).toEqual([]);
    vi.advanceTimersByTime(5000);
    expect(changes).toEqual([true]);
  });

  it('counts again from each touch', () => {
    const changes: boolean[] = [];
    const timer = createIdleTimer((idle) => changes.push(idle), 1000);
    timer.active();
    vi.advanceTimersByTime(900);
    timer.active();
    vi.advanceTimersByTime(900);
    expect(changes).toEqual([]);
  });

  it('wakes on a touch, then rests again', () => {
    const changes: boolean[] = [];
    const timer = createIdleTimer((idle) => changes.push(idle), 1000);
    timer.active();
    vi.advanceTimersByTime(1000);
    timer.active();
    vi.advanceTimersByTime(1000);
    expect(changes).toEqual([true, false, true]);
  });

  it('rests at once when hidden, and stays so until something happens', () => {
    const changes: boolean[] = [];
    const timer = createIdleTimer((idle) => changes.push(idle), 1000);
    timer.active();
    timer.hidden();
    vi.advanceTimersByTime(5000);
    expect(changes).toEqual([true]);
    timer.active();
    expect(changes).toEqual([true, false]);
  });
});
