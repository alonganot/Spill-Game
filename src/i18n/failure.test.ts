import { describe, expect, it, vi } from 'vitest';
import { getLocale, getLocaleFailure, setLocale, t } from './index';

// Russian's catalog fails to load (a missing chunk, a dropped request).
vi.mock('./catalogs/ru', () => {
  throw new Error('offline');
});

describe('a catalog that fails to load', () => {
  it('keeps the current text, records the failure, and clears it on the next switch', async () => {
    await expect(setLocale('ru')).rejects.toThrow();
    expect(getLocale()).toBe('en');
    expect(getLocaleFailure()).toBe('ru');
    expect(t('log.playerHealed', { amount: 3 })).toBe('You heal 3');

    await setLocale('en');
    expect(getLocaleFailure()).toBeNull();
  });
});
