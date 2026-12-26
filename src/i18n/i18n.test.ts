import { afterEach, describe, expect, it } from 'vitest';
import { fill, formatNumber, getLocale, joinAnd, joinList, joinOr, setLocale, t, tId } from './index';
import { matchLocale } from './locales';
import { pseudoMessage } from './pseudo';
import { plural } from './message';

afterEach(async () => {
  await setLocale('en');
});

describe('fill', () => {
  it('fills known params and leaves unknown ones as written', () => {
    expect(fill('{a} + {b} = {c}', { a: 1, b: 'two' })).toBe('1 + two = {c}');
  });
});

describe('t', () => {
  it('reads English and fills params', () => {
    expect(t('log.playerHealed', { amount: 3 })).toBe('You heal 3');
  });

  it('picks plural forms by count', () => {
    expect(t('battle.unusedPaint', { count: 1, per: 2 })).toBe('Unused paint (1 drop × 2{coin})');
    expect(t('battle.unusedPaint', { count: 3, per: 2 })).toBe('Unused paint (3 drops × 2{coin})');
  });

  it('shows a missing id key as the key itself', () => {
    expect(tId('enemy.nobody.name')).toBe('enemy.nobody.name');
  });
});

describe('setLocale', () => {
  it('switches the text and tells subscribers', async () => {
    await setLocale('en-XA');
    expect(getLocale()).toBe('en-XA');
    expect(t('battle.endTurn')).toMatch(/^\[.*\]$/);
    await setLocale('en');
    expect(t('battle.endTurn')).toBe('End turn');
  });
});

describe('lists and numbers', () => {
  it('joins with the language separator and "and"', () => {
    expect(joinList(['Red', 'Blue'])).toBe('Red, Blue');
    expect(joinAnd(['A'])).toBe('A');
    expect(joinAnd(['A', 'B', 'C'])).toBe('A, B and C');
    expect(joinOr(['A'])).toBe('A');
    expect(joinOr(['A', 'B', 'C'])).toBe('A, B or C');
  });

  it('formats numbers for the language', () => {
    expect(formatNumber(1250)).toBe('1,250');
  });
});

describe('matchLocale', () => {
  it.each([
    [['en-US'], 'en'],
    [['es-MX'], 'es'],
    [['pt-PT'], 'pt-BR'],
    [['pt-BR'], 'pt-BR'],
    [['ru-RU'], 'ru'],
    [['zh-CN'], 'zh-Hans'],
    [['zh'], 'zh-Hans'],
    [['zh-Hans-SG'], 'zh-Hans'],
    [['zh-TW'], 'en'],
    [['zh-Hant-HK'], 'en'],
    [['de-DE', 'ru'], 'ru'],
    [['he-IL'], 'en'],
    [[], 'en'],
  ] as const)('%j → %s', (tags, locale) => {
    expect(matchLocale(tags)).toBe(locale);
  });
});

describe('the pseudo-locale', () => {
  it('stretches and brackets text but keeps params', () => {
    const out = pseudoMessage('Deal {amount} damage');
    expect(out).toMatch(/^\[.*\{amount\}.*\]$/);
    expect((out as string).length).toBeGreaterThan('Deal {amount} damage'.length * 1.2);
  });

  it('keeps plural forms', () => {
    expect(pseudoMessage(plural({ one: '{count} mix', other: '{count} mixes' }))).toMatchObject({ plural: true });
  });
});
