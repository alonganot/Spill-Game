import { describe, expect, it } from 'vitest';
import { fittedSize } from './VaultLayout';

describe('fittedSize', () => {
  it('draws the biggest whole-pixel sprite the stage holds, by its width or its height', () => {
    expect(fittedSize(154, 240)).toBe(132);
    expect(fittedSize(580, 220)).toBe(176);
    // A low stage leaves less room around the item.
    expect(fittedSize(330, 110)).toBe(88);
  });

  it('stays between 2 and 12 pixels a pixel', () => {
    expect(fittedSize(60, 60)).toBe(44);
    expect(fittedSize(900, 900)).toBe(264);
  });
});
