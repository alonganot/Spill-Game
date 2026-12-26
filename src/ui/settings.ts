import { useSyncExternalStore } from 'react';
import { isLocale, type Locale } from '../i18n/locales';
import { copySave } from '../mobile/saves';

/** Player preferences, kept across runs and reloads (not part of a run's save). */
export interface Settings {
  /** Cast a spell as soon as its slots are full, instead of showing a Cast button. */
  autoCast: boolean;
  /** Volumes, each 0–1 (DESIGN.md §11). */
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  /** Sound off: silences everything without moving the sliders. */
  muted: boolean;
  /** Vibration on casts and heavy hits; only the mobile app has it. */
  haptics: boolean;
  /** The language picked in Settings; null follows the system's language. */
  language: Locale | null;
}

export const SETTINGS_KEY = 'spill.settings.v1';
export const DEFAULT_SETTINGS: Settings = {
  autoCast: false,
  masterVolume: 0.8,
  musicVolume: 0.6,
  sfxVolume: 0.8,
  muted: false,
  haptics: true,
  language: null,
};

const bool = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback);
const volume = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;

/** Settings read back from storage; anything missing or malformed falls back to the default. */
export function parseSettings(text: string | null): Settings {
  if (text === null) return DEFAULT_SETTINGS;
  try {
    const data: unknown = JSON.parse(text);
    if (typeof data !== 'object' || data === null) return DEFAULT_SETTINGS;
    // Each field falls back on its own, so settings saved before a field existed keep the rest.
    const d = data as Record<string, unknown>;
    return {
      autoCast: bool(d.autoCast, DEFAULT_SETTINGS.autoCast),
      masterVolume: volume(d.masterVolume, DEFAULT_SETTINGS.masterVolume),
      musicVolume: volume(d.musicVolume, DEFAULT_SETTINGS.musicVolume),
      sfxVolume: volume(d.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
      muted: bool(d.muted, DEFAULT_SETTINGS.muted),
      haptics: bool(d.haptics, DEFAULT_SETTINGS.haptics),
      language: isLocale(d.language) ? d.language : DEFAULT_SETTINGS.language,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

// Storage access can throw (private mode, blocked site data); settings then
// just last until the page closes.
function load(): Settings {
  try {
    return parseSettings(localStorage.getItem(SETTINGS_KEY));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

let current: Settings | null = null;
const listeners = new Set<() => void>();

function snapshot(): Settings {
  current ??= load();
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current settings, outside React (e.g. to load the language before the first render). */
export function getSettings(): Settings {
  return snapshot();
}

/** Changes some settings, saves them, and updates every screen using them. */
export function updateSettings(change: Partial<Settings>): void {
  current = { ...snapshot(), ...change };
  const json = JSON.stringify(current);
  try {
    localStorage.setItem(SETTINGS_KEY, json);
  } catch {
    // Ignore: the change still applies until the page closes.
  }
  copySave('settings', SETTINGS_KEY, json);
  for (const listener of listeners) listener();
}

/** The current settings; re-renders when they change (e.g. from Settings opened mid-fight). */
export function useSettings(): Settings {
  return useSyncExternalStore(subscribe, snapshot, () => DEFAULT_SETTINGS);
}
