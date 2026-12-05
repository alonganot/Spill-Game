import { describe, expect, it } from 'vitest';
// @ts-expect-error -- a plain .mjs script, without types
import { appBuildVdf, DEFAULT_BRANCH, SPACEWAR_APP_ID } from './steam-vdf.mjs';

const build = { appId: 3456780, depotId: 3456781, version: '7.2.0', branch: DEFAULT_BRANCH };

describe('appBuildVdf', () => {
  it('uploads the unpacked Steam build to the depot and makes it live on beta', () => {
    const vdf = appBuildVdf(build);
    expect(vdf).toContain('"AppID" "3456780"');
    expect(vdf).toContain('"Desc" "Spill v7.2.0"');
    expect(vdf).toContain('"ContentRoot" "../win-unpacked/"');
    expect(vdf).toContain('"SetLive" "beta"');
    expect(vdf).toMatch(/"3456781"\s*\{\s*"FileMapping"/);
    expect(vdf).toContain('"Recursive" "1"');
  });

  it('has balanced braces', () => {
    const vdf = appBuildVdf(build);
    expect(vdf.split('{').length).toBe(vdf.split('}').length);
  });

  it('escapes quotes and backslashes in the description', () => {
    expect(appBuildVdf({ ...build, version: '1"2\\3' })).toContain('"Desc" "Spill v1\\"2\\\\3"');
  });

  it('refuses Spacewar: nothing can be uploaded before Spill has its own App ID', () => {
    expect(() => appBuildVdf({ ...build, appId: SPACEWAR_APP_ID })).toThrow(/Spacewar/);
  });

  it('refuses ids that are not positive whole numbers', () => {
    for (const bad of [0, -1, 1.5, Number.NaN]) {
      expect(() => appBuildVdf({ ...build, appId: bad })).toThrow(/App ID/);
      expect(() => appBuildVdf({ ...build, depotId: bad })).toThrow(/depot ID/);
    }
  });

  it('never makes a build live on the default branch', () => {
    expect(() => appBuildVdf({ ...build, branch: 'default' })).toThrow(/never "default"/);
    expect(() => appBuildVdf({ ...build, branch: 'Default' })).toThrow();
    expect(() => appBuildVdf({ ...build, branch: 'beta"; "SetLive" "default' })).toThrow();
  });
});
