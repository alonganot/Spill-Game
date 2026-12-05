import { afterEach, describe, expect, it } from 'vitest';
import {
  announceAchievements,
  currentAchievementToast,
  dismissAchievementToast,
  holdAchievementToasts,
  resetAchievementToasts,
  showAchievementToast,
} from './achievementToasts';

describe('achievement toast queue', () => {
  afterEach(resetAchievementToasts);

  it('shows one at a time, in order, without repeats', () => {
    announceAchievements(['fortress', 'by_a_thread']);
    announceAchievements(['fortress']);
    expect(currentAchievementToast()).toBe('fortress');
    dismissAchievementToast();
    expect(currentAchievementToast()).toBe('by_a_thread');
    dismissAchievementToast();
    expect(currentAchievementToast()).toBeNull();
  });

  it('holds a toast not yet shown while the beats play', () => {
    holdAchievementToasts(true);
    announceAchievements(['fortress']);
    expect(currentAchievementToast()).toBeNull();
    holdAchievementToasts(false);
    expect(currentAchievementToast()).toBe('fortress');
  });

  it('keeps a toast already on screen through a hold, and holds only the next one', () => {
    announceAchievements(['fortress', 'by_a_thread']);
    showAchievementToast();
    holdAchievementToasts(true);
    expect(currentAchievementToast()).toBe('fortress');
    dismissAchievementToast();
    expect(currentAchievementToast()).toBeNull();
    holdAchievementToasts(false);
    expect(currentAchievementToast()).toBe('by_a_thread');
  });
});
