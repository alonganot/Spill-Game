/** The languages the game ships in. English is the source; the others are translations of it. */
export type Locale = 'en' | 'es' | 'pt-BR' | 'ru' | 'zh-Hans';

/** A locale the text can be shown in: a shipped language, or the dev-only stretched English (`en-XA`). */
export type DisplayLocale = Locale | 'en-XA';

/** Picker order, each language named in its own script. */
export const LOCALES: readonly { id: Locale; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'es', name: 'Español' },
  { id: 'pt-BR', name: 'Português (Brasil)' },
  { id: 'ru', name: 'Русский' },
  { id: 'zh-Hans', name: '简体中文' },
];

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && LOCALES.some((l) => l.id === value);
}

/** The shipped language for one BCP 47 tag, or null when none fits. */
function matchTag(tag: string): Locale | null {
  const parts = tag.toLowerCase().split(/[-_]/);
  switch (parts[0]) {
    case 'en':
      return 'en';
    case 'es':
      return 'es';
    case 'pt':
      // European Portuguese reads Brazilian fine; there is only one Portuguese.
      return 'pt-BR';
    case 'ru':
      return 'ru';
    case 'zh':
      // Traditional Chinese (Taiwan, Hong Kong, Macau, or `Hant`) is a different script: fall back to English.
      if (parts.includes('hant') || parts.includes('tw') || parts.includes('hk') || parts.includes('mo')) return null;
      return 'zh-Hans';
    default:
      return null;
  }
}

/** The first of the system's preferred languages that the game ships in, else English. */
export function matchLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const match = matchTag(tag);
    if (match) return match;
  }
  return 'en';
}
