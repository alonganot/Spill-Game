import { en } from './catalogs/en';
import { PARAM, isPlural, type Message, type PluralMessage } from './message';
import type { DisplayLocale, Locale } from './locales';
import { pseudoCatalog } from './pseudo';

export { LOCALES, isLocale, matchLocale, type DisplayLocale, type Locale } from './locales';
export { plural, type Message, type PluralMessage } from './message';

/** Every message id, from the English source catalog. */
export type MessageKey = keyof typeof en;

/** A translation: every English key, plural where English is plural. */
export type Catalog = { readonly [K in MessageKey]: (typeof en)[K] extends PluralMessage ? PluralMessage : string };

export type Params = Readonly<Record<string, string | number>>;

// Translations load on demand, so English players never download them.
const LOADERS: Record<Exclude<Locale, 'en'>, () => Promise<Catalog>> = {
  es: () => import('./catalogs/es').then((m) => m.es),
  'pt-BR': () => import('./catalogs/pt-BR').then((m) => m.ptBR),
  ru: () => import('./catalogs/ru').then((m) => m.ru),
  'zh-Hans': () => import('./catalogs/zh-Hans').then((m) => m.zhHans),
};

let locale: DisplayLocale = 'en';
let catalog: Readonly<Record<string, Message>> = en;
let rules = new Intl.PluralRules('en');
const listeners = new Set<() => void>();

export function getLocale(): DisplayLocale {
  return locale;
}

/** The language tag for `Intl` and `<html lang>`: the pseudo-locale is English underneath. */
export function langTag(value: DisplayLocale = locale): string {
  return value === 'en-XA' ? 'en' : value;
}

export function subscribeLocale(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let requested: DisplayLocale = 'en';
let failed: Locale | null = null;

/** The language whose catalog last failed to load (the text stays in the previous one), or null. */
export function getLocaleFailure(): Locale | null {
  return failed;
}

/**
 * Switch the text to `next`, loading its catalog first. A later call wins over one still loading.
 * A failed load keeps the current text, records the failure (`getLocaleFailure`), and rejects.
 */
export async function setLocale(next: DisplayLocale): Promise<void> {
  requested = next;
  if (next === locale) {
    setFailed(null);
    return;
  }
  let loaded: Readonly<Record<string, Message>>;
  try {
    loaded = next === 'en' ? en : next === 'en-XA' ? pseudoCatalog(en) : await LOADERS[next]();
  } catch (error) {
    if (requested === next && next !== 'en-XA') setFailed(next);
    throw error;
  }
  if (requested !== next) return;
  locale = next;
  catalog = loaded;
  rules = new Intl.PluralRules(langTag(next));
  failed = null;
  listeners.forEach((l) => l());
}

function setFailed(value: Locale | null) {
  if (failed === value) return;
  failed = value;
  listeners.forEach((l) => l());
}

/** Fill a template's `{name}` parameters; an unknown parameter stays as written. */
export function fill(template: string, params: Params = {}): string {
  return template.replace(PARAM, (match, name: string) => (name in params ? String(params[name]) : match));
}

/** The text of `key` in the current language, with `params` filled in. Plural messages pick their form by `count`. */
export function t(key: MessageKey, params?: Params): string {
  const message: Message | undefined = catalog[key] ?? en[key];
  if (message === undefined) return key;
  if (!isPlural(message)) return fill(message, params);
  const form = rules.select(Number(params?.count ?? 0));
  return fill(message[form] ?? message.other, params);
}

/** Like `t`, for a key built from an id (`spell.${id}.name`); the catalog test checks every id has one. */
export function tId(key: string, params?: Params): string {
  return t(key as MessageKey, params);
}

/** A number in the current language's style (`1,250` in English, `1 250` in Russian). */
export function formatNumber(value: number): string {
  return value.toLocaleString(langTag());
}

/** Join items into one list with the language's separator (`Red, Blue` / `红、蓝`). */
export function joinList(items: readonly string[]): string {
  return items.join(t('list.separator'));
}

/** Join items as "A, B and C" in the current language (one item stays as is). */
export function joinAnd(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return t('list.and', { list: joinList(items.slice(0, -1)), last: items.at(-1)! });
}

/** Join items as "A, B or C" in the current language (one item stays as is). */
export function joinOr(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return t('list.or', { list: joinList(items.slice(0, -1)), last: items.at(-1)! });
}
