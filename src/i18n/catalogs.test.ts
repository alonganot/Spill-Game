import { describe, expect, it } from 'vitest';
import { ATTACKS, GOLD_ATTACKS, PALETTE_ATTACKS } from '../data/attacks';
import { CHARACTER_ORDER } from '../data/characters';
import { BASE_COLORS, SECONDARY_COLORS } from '../data/colors';
import { DICE } from '../data/dice';
import { ENEMIES } from '../data/enemies';
import { FLOOR_ORDER } from '../data/floors';
import { TUTORIAL_BLOB, TUTORIAL_ENEMY } from '../data/tutorial';
import { VAULT_DIE_ORDER } from '../data/vault';
import { en } from './catalogs/en';
import { es } from './catalogs/es';
import { ptBR } from './catalogs/pt-BR';
import { ru } from './catalogs/ru';
import { zhHans } from './catalogs/zh-Hans';
import { LOCALES, type Locale } from './locales';
import { PLURAL_CATEGORIES, isPlural, paramsOf, type Message } from './message';

const TRANSLATIONS: Record<Exclude<Locale, 'en'>, Readonly<Record<string, Message>>> = {
  es,
  'pt-BR': ptBR,
  ru,
  'zh-Hans': zhHans,
};

const english: Readonly<Record<string, Message>> = en;

describe('the English catalog', () => {
  it('has a name for every id the game shows by name', () => {
    const keys = [
      ...[...BASE_COLORS, ...SECONDARY_COLORS].map((c) => `color.${c}`),
      ...[...Object.keys(ATTACKS), ...Object.keys(PALETTE_ATTACKS), ...Object.keys(GOLD_ATTACKS)].map((id) => `spell.${id}.name`),
      ...[...Object.keys(ENEMIES), TUTORIAL_ENEMY.id, TUTORIAL_BLOB.id].map((id) => `enemy.${id}.name`),
      ...[...Object.keys(DICE), ...VAULT_DIE_ORDER].map((id) => `die.${id}.name`),
      ...VAULT_DIE_ORDER.map((id) => `die.${id}.description`),
      ...CHARACTER_ORDER.flatMap((id) => [`character.${id}.name`, `character.${id}.description`]),
      ...FLOOR_ORDER.flatMap((id) => [`floor.${id}.description`, `medal.${id}`]),
    ];
    const missing = keys.filter((key) => !(key in english));
    expect(missing).toEqual([]);
  });

  it('writes a gold amount with the {coin} mark, never a "g" unit (the UI draws the coin)', () => {
    const texts = Object.entries(english).flatMap(([key, m]) => (isPlural(m) ? PLURAL_CATEGORIES.flatMap((c) => (m[c] ? [[key, m[c]] as const] : [])) : [[key, m] as const]));
    const withUnit = texts.filter(([, text]) => /(\d|\})g\b/.test(text)).map(([key]) => key);
    expect(withUnit).toEqual([]);
  });

  it('writes English plurals as one and other', () => {
    for (const [key, message] of Object.entries(english)) {
      if (isPlural(message)) expect(message.one !== undefined && message.other !== undefined, key).toBe(true);
    }
  });
});

describe.each(Object.entries(TRANSLATIONS))('the %s catalog', (locale, catalog) => {
  it('has exactly the English keys', () => {
    expect(Object.keys(catalog).sort()).toEqual(Object.keys(english).sort());
  });

  it('uses the same {params} as English in every message', () => {
    const mismatched = Object.keys(english).filter((key) => {
      const message = catalog[key];
      return message === undefined || paramsOf(message).join() !== paramsOf(english[key]!).join();
    });
    expect(mismatched).toEqual([]);
  });

  it("has every plural form the language needs, and plurals only where English has them", () => {
    const needed = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
    for (const [key, source] of Object.entries(english)) {
      const message = catalog[key]!;
      expect(isPlural(message), key).toBe(isPlural(source));
      if (!isPlural(message)) continue;
      for (const category of needed) expect(message[category], `${key}: ${category}`).toBeDefined();
      for (const category of PLURAL_CATEGORIES) {
        if (!needed.includes(category)) expect(message[category], `${key}: unused ${category}`).toBeUndefined();
      }
    }
  });

  it('leaves no message empty', () => {
    const empty = Object.entries(catalog).filter(([, m]) => (isPlural(m) ? PLURAL_CATEGORIES.some((c) => m[c] === '') : m === ''));
    expect(empty.map(([key]) => key)).toEqual([]);
  });
});

describe('LOCALES', () => {
  it('lists English and every translation once', () => {
    expect(LOCALES.map((l) => l.id).sort()).toEqual(['en', ...Object.keys(TRANSLATIONS)].sort());
  });
});
