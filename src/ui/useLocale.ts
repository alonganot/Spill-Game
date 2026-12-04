import { useEffect, useSyncExternalStore } from 'react';
import {
  getLocale,
  getLocaleFailure,
  langTag,
  matchLocale,
  setLocale,
  subscribeLocale,
  type DisplayLocale,
  type Locale,
} from '../i18n';
import { useSettings } from './settings';

/** The language the text is shown in. Components that cache text (`useMemo`) list it as a dependency. */
export function useLocale(): DisplayLocale {
  return useSyncExternalStore(subscribeLocale, getLocale);
}

/** The language that failed to load (the text stayed in the one before), or null. */
export function useLocaleFailure(): Locale | null {
  return useSyncExternalStore(subscribeLocale, getLocaleFailure);
}

/** Load the language the settings ask for. A failure shows in Settings (`useLocaleFailure`). */
export function applyLocale(language: Locale | null): void {
  setLocale(resolveLocale(language)).catch((error: unknown) => {
    if (import.meta.env.DEV) console.warn('Could not load the language catalog', error);
  });
}

/** The system's language, when the game ships in it; else English. */
export function systemLocale(): Locale {
  return matchLocale(typeof navigator === 'undefined' ? [] : (navigator.languages ?? [navigator.language]));
}

/** The language the settings ask for: the picked one, or the system's ("System"). */
export function resolveLocale(language: Locale | null): Locale {
  return language ?? systemLocale();
}

/**
 * Keeps the text in the language the settings ask for, and `<html lang>` in step. Mounted once, in `App`.
 * The dev-only pseudo-locale (`en-XA`, DevTools) holds until the language setting changes.
 */
export function useLocaleSync(): DisplayLocale {
  const { language } = useSettings();
  const locale = useLocale();
  useEffect(() => {
    applyLocale(language);
  }, [language]);
  useEffect(() => {
    document.documentElement.lang = langTag(locale);
  }, [locale]);
  return locale;
}
