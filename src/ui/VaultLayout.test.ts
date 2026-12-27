import { describe, expect, it } from 'vitest';
import { fittedSize } from './VaultLayout';

describe('fittedSize', () => {
  it('draws the biggest whole-pixel sprite the stage holds, by its width or its height', () => {
    expect(fittedSize(154, 240)).toBe(132);
    expect(fittedSize(580, 160)).toBe(110);
  });

  it('stays between 3 and 12 pixels a pixel', () => {
    expect(fittedSize(60, 60)).toBe(66);
    expect(fittedSize(900, 900)).toBe(264);
  });
});
