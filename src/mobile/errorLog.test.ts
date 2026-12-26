import { afterEach, describe, expect, it, vi } from 'vitest';
import { addError, describeError, errorLogOn, MAX_ERRORS, parseErrorLog, type LoggedError } from './errorLog';

const platform = vi.hoisted(() => ({ app: false }));
vi.mock('./platform', () => ({ isMobileApp: () => platform.app }));

afterEach(() => {
  platform.app = false;
  vi.unstubAllEnvs();
});

describe('errorLogOn', () => {
  it('needs both the app and a test build', () => {
    expect(errorLogOn()).toBe(false);
    platform.app = true;
    expect(errorLogOn()).toBe(false);
    vi.stubEnv('VITE_ERROR_LOG', '1');
    expect(errorLogOn()).toBe(true);
    platform.app = false;
    expect(errorLogOn()).toBe(false);
  });
});

describe('addError', () => {
  it('keeps the last errors', () => {
    let log: LoggedError[] = [];
    for (let i = 0; i < MAX_ERRORS + 5; i++) log = addError(log, `error ${i}`, 'now');
    expect(log).toHaveLength(MAX_ERRORS);
    expect(log[0]!.text).toBe('error 5');
  });

  it('counts a repeat instead of filling the log with it', () => {
    const log = addError(addError(addError([], 'a', '1'), 'b', '2'), 'b', '3');
    expect(log).toEqual([
      { at: '1', text: 'a', times: 1 },
      { at: '3', text: 'b', times: 2 },
    ]);
  });
});

describe('describeError', () => {
  it('has the message, with or without it in the stack', () => {
    const webkit = new TypeError('bad');
    webkit.stack = 'start@app.js:1';
    expect(describeError(webkit)).toBe('TypeError: bad\nstart@app.js:1');
    const v8 = new TypeError('bad');
    v8.stack = 'TypeError: bad\n    at start';
    expect(describeError(v8)).toBe('TypeError: bad\n    at start');
  });

  it('never throws', () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    for (const value of [undefined, null, 3, 'x', { a: 1 }, loop]) expect(typeof describeError(value)).toBe('string');
  });
});

describe('parseErrorLog', () => {
  it('reads a kept log, and drops anything else', () => {
    const entry = { at: '1', text: 'a', times: 1 };
    expect(parseErrorLog(JSON.stringify([entry, 3, { at: '1' }]))).toEqual([entry]);
    for (const text of [null, 'not json', '{}', 'null']) expect(parseErrorLog(text)).toEqual([]);
  });
});
