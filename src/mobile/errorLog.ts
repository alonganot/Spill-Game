/**
 * The last errors, kept so a tester can copy them from Settings: the web view's debugger needs
 * a Mac. Only in the app, and only in builds made with `VITE_ERROR_LOG=1` (the test builds).
 */
import { isMobileApp } from './platform';

export interface LoggedError {
  /** When it last happened, as an ISO date. */
  at: string;
  text: string;
  /** How many times it came in a row. */
  times: number;
}

export const ERROR_LOG_KEY = 'spill.errorLog.v1';
export const MAX_ERRORS = 50;
/** Longer texts (deep stacks) are cut. */
const MAX_TEXT = 1500;

let entries: readonly LoggedError[] = [];

export function errorLogOn(): boolean {
  return import.meta.env.VITE_ERROR_LOG === '1' && isMobileApp();
}

/** Anything thrown or logged, as text. */
export function describeError(value: unknown): string {
  try {
    if (value instanceof Error) {
      const title = `${value.name}: ${value.message}`;
      // WebKit's stack leaves the message out; V8's starts with it.
      return value.stack?.startsWith(title) ? value.stack : [title, value.stack].filter(Boolean).join('\n');
    }
    if (typeof value === 'object' && value !== null) return JSON.stringify(value);
    return String(value);
  } catch {
    return 'An error that could not be read';
  }
}

/** Adds an error, newest last, keeping the last `MAX_ERRORS`. A repeat of the newest only counts it again. */
export function addError(log: readonly LoggedError[], text: string, at: string): LoggedError[] {
  const cut = text.slice(0, MAX_TEXT);
  const last = log.at(-1);
  if (last?.text === cut) return [...log.slice(0, -1), { at, text: cut, times: last.times + 1 }];
  return [...log, { at, text: cut, times: 1 }].slice(-MAX_ERRORS);
}

/** The log kept from earlier launches; empty if it's missing or damaged. */
export function parseErrorLog(text: string | null): LoggedError[] {
  try {
    const data: unknown = JSON.parse(text ?? '[]');
    if (!Array.isArray(data)) return [];
    return data
      .filter(
        (e): e is LoggedError =>
          typeof e === 'object' && e !== null && typeof e.at === 'string' && typeof e.text === 'string' && typeof e.times === 'number',
      )
      .slice(-MAX_ERRORS);
  } catch {
    return [];
  }
}

function record(...values: unknown[]): void {
  entries = addError(entries, values.map(describeError).join(' '), new Date().toISOString());
  try {
    localStorage.setItem(ERROR_LOG_KEY, JSON.stringify(entries));
  } catch {
    // Kept until the app closes.
  }
}

/** Starts logging uncaught errors, rejected promises, and everything sent to `console.error`. */
export function installErrorLog(): void {
  if (!errorLogOn()) return;
  try {
    entries = parseErrorLog(localStorage.getItem(ERROR_LOG_KEY));
  } catch {
    // Start empty.
  }
  window.addEventListener('error', (e) => record(e.error ?? e.message));
  window.addEventListener('unhandledrejection', (e) => record('Unhandled rejection:', e.reason));
  const log = console.error;
  console.error = (...values: unknown[]) => {
    log.apply(console, values);
    record(...values);
  };
}

export function errorCount(): number {
  return entries.length;
}

/** The whole log as text to copy, newest last, with the game's version and the device's browser. */
export function errorLogText(version: string): string {
  const lines = entries.map((e) => `[${e.at}]${e.times > 1 ? ` (${e.times} times)` : ''} ${e.text}`);
  return [`Spill ${version}`, navigator.userAgent, ...lines].join('\n\n');
}
