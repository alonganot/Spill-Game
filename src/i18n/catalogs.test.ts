import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENT_ORDER } from '../data/achievements';
import { ATTACKS, GOLD_ATTACKS, PALETTE_ATTACKS, TERTIARY_ATTACKS, SCALING_ATTACKS } from '../data/attacks';
import { CHARACTER_ORDER } from '../data/characters';
import { BASE_COLORS, HAZARD_COLORS, SECONDARY_COLORS, TERTIARY_COLORS, WILD_COLORS } from '../data/colors';
import { DAILY_MODIFIERS } from '../data/daily';
import { DICE } from '../data/dice';
import { EVENT_FIGURE_ORDER } from '../data/eventFigures';
import { EVENTS, SPILLMASTER } from '../data/events';
import { ENEMIES } from '../data/enemies';
import { FLOOR_ORDER, MEDAL_FLOORS } from '../data/floors';
import { MASTERY_STATS } from '../data/mastery';
import { PET_ORDER, PETS } from '../data/pets';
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

/** Each language's old gold unit after an amount (`5g`, `5 o`, `5 з.`, `5金`): `{coin}` replaces it. */
const GOLD_UNIT: Record<Locale, RegExp> = {
  en: /(\d|\})g\b/,
  es: /(\d|\}) o\b/,
  'pt-BR': /(\d|\}) o\b/,
  ru: /(\d|\}) з\./,
  'zh-Hans': /(\d|\})金(?!币)/,
};

/** The keys of `catalog` with a gold unit after an amount, in any plural form. A joined list's "or" (`{list} o {last}`) isn't one. */
function keysWithGoldUnit(locale: Locale, catalog: Readonly<Record<string, Message>>): string[] {
  const texts = (m: Message): string[] => (isPlural(m) ? PLURAL_CATEGORIES.flatMap((c) => m[c] ?? []) : [m]);
  return Object.entries(catalog)
    .filter(([key, m]) => key !== 'list.or' && texts(m).some((text) => GOLD_UNIT[locale].test(text)))
    .map(([key]) => key);
}

describe('the English catalog', () => {
  it('has a name for every id the game shows by name', () => {
    const keys = [
      ...[...BASE_COLORS, ...SECONDARY_COLORS, ...TERTIARY_COLORS, ...HAZARD_COLORS, ...WILD_COLORS].map((c) => `color.${c}`),
      ...[ATTACKS, PALETTE_ATTACKS, GOLD_ATTACKS, TERTIARY_ATTACKS, SCALING_ATTACKS].flatMap((group) => Object.keys(group)).map((id) => `spell.${id}.name`),
      ...[...Object.keys(ENEMIES), TUTORIAL_ENEMY.id, TUTORIAL_BLOB.id].map((id) => `enemy.${id}.name`),
      ...[...Object.keys(DICE), ...VAULT_DIE_ORDER].map((id) => `die.${id}.name`),
      ...VAULT_DIE_ORDER.map((id) => `die.${id}.description`),
      ...CHARACTER_ORDER.flatMap((id) => [`character.${id}.name`, `character.${id}.description`]),
      ...DAILY_MODIFIERS.flatMap((id) => [`modifier.${id}.name`, `modifier.${id}.description`]),
      ...FLOOR_ORDER.map((id) => `floor.${id}.description`),
      ...MEDAL_FLOORS.map((id) => `medal.${id}`),
      ...ACHIEVEMENT_ORDER.flatMap((id) => [`achievement.${id}.name`, `achievement.${id}.description`]),
      ...ACHIEVEMENT_CATEGORIES.map((c) => `achievementCategory.${c}`),
      ...PET_ORDER.flatMap((id) => [`pet.${id}.name`, `pet.${id}.description`, `pet.${id}.cost`, `petKind.${PETS[id].kind}`]),
      ...Object.values(MASTERY_STATS).flatMap(({ stat }) => [`mastery.${stat}.name`, `mastery.${stat}.effect`]),
      // Every battle error the pets add has its own message.
      'error.pet_unavailable',
      'error.not_guardable',
      // Hush on an enemy about to Stain has its own message too (Issue #47).
      'error.silence_stain',
      // So does every refusal of the Milestone 18 spells.
      ...['slow_immune', 'slow_stain', 'scare_immune', 'scare_stain', 'untouchable', 'scapegoat_alone', 'echo_nothing'].map((e) => `error.${e}`),
      // Every Mystery Event: its title and scene, each choice but Leave (which gets a goodbye), and each way a choice can turn out.
      ...[...EVENTS, SPILLMASTER].flatMap((e) => [
        `event.${e.id}.title`,
        `event.${e.id}.scene`,
        ...e.choices.filter((c) => c.id !== 'leave').flatMap((c) => [`event.${e.id}.choice.${c.id}`, ...c.outcomes.map((o) => `event.${e.id}.result.${o.id}`)]),
        ...(e.choices.some((c) => c.id === 'leave') ? [`event.${e.id}.bye`] : []),
      ]),
      // And who says it all.
      ...EVENT_FIGURE_ORDER.map((id) => `eventFigure.${id}`),
      // And every reason an event's choice is blocked.
      ...['not_enough_hp', 'not_enough_max_hp', 'no_upgradable_spell', 'no_paint', 'no_dirty_face'].map((e) => `error.${e}`),
    ];
    const missing = keys.filter((key) => !(key in english));
    expect(missing).toEqual([]);
  });

  it('writes a gold amount with the {coin} mark, never a "g" unit (the UI draws the coin)', () => {
    expect(keysWithGoldUnit('en', english)).toEqual([]);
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

  it('writes a gold amount with the {coin} mark, never its old gold unit', () => {
    expect(keysWithGoldUnit(locale as Locale, catalog)).toEqual([]);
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
