import { describe, expect, it } from 'vitest';
import { clickSfx } from './useAudio';

describe('clickSfx', () => {
  it('clicks an ordinary button, and nothing for a disabled one', () => {
    expect(clickSfx({ disabled: false, className: 'btn btn-menu', text: 'Vault' })).toBe('click');
    expect(clickSfx({ disabled: true, className: 'btn btn-menu' })).toBeNull();
  });

  it('plays Back for back buttons', () => {
    expect(clickSfx({ disabled: false, ariaLabel: 'Back' })).toBe('back');
    expect(clickSfx({ disabled: false, text: ' ← Back' })).toBe('back');
  });

  it('leaves buy and reward buttons to their action', () => {
    expect(clickSfx({ disabled: false, className: 'btn btn-buy' })).toBeNull();
    expect(clickSfx({ disabled: false, className: 'choice ornate-frame' })).toBeNull();
  });

  it('follows data-sfx, ignoring unknown ids', () => {
    expect(clickSfx({ disabled: false, sfx: 'none' })).toBeNull();
    expect(clickSfx({ disabled: false, sfx: 'unlock' })).toBe('unlock');
    expect(clickSfx({ disabled: false, sfx: 'boom' })).toBe('click');
  });
});
