import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings } from './settings';

describe('parseSettings', () => {
  it('defaults to showing the Cast button, with sound on', () => {
    expect(DEFAULT_SETTINGS.autoCast).toBe(false);
    expect(DEFAULT_SETTINGS.muted).toBe(false);
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
  });

  it('reads a saved choice', () => {
    expect(parseSettings('{"autoCast":true}')).toEqual({ ...DEFAULT_SETTINGS, autoCast: true });
    expect(parseSettings('{"autoCast":false}')).toEqual({ ...DEFAULT_SETTINGS, autoCast: false });
  });

  it('reads volumes and mute, clamped to 0–1', () => {
    expect(parseSettings('{"masterVolume":0.5,"musicVolume":0,"sfxVolume":3,"muted":true}')).toEqual({
      ...DEFAULT_SETTINGS,
      masterVolume: 0.5,
      musicVolume: 0,
      sfxVolume: 1,
      muted: true,
    });
  });

  it('has vibration on until it is turned off', () => {
    expect(DEFAULT_SETTINGS.haptics).toBe(true);
    expect(parseSettings('{"haptics":false}').haptics).toBe(false);
  });

  it('keeps the other settings when one field is malformed', () => {
    expect(parseSettings('{"autoCast":true,"musicVolume":"loud"}')).toEqual({ ...DEFAULT_SETTINGS, autoCast: true });
  });

  it.each(['not json', '42', 'null', '{"autoCast":"yes"}', '{}'])('falls back to the default for %s', (text) => {
    expect(parseSettings(text)).toEqual(DEFAULT_SETTINGS);
  });
});
