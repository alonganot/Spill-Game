import { describe, expect, it } from 'vitest';
import { clampConvert } from './ConvertDialog';

describe('clampConvert', () => {
  it('keeps a whole amount within the balance', () => {
    expect(clampConvert(40, 100)).toBe(40);
    expect(clampConvert(140, 100)).toBe(100);
    expect(clampConvert(-5, 100)).toBe(0);
    expect(clampConvert(12.9, 100)).toBe(12);
  });

  it('turns an empty or broken field into nothing', () => {
    expect(clampConvert(Number(''), 100)).toBe(0);
    expect(clampConvert(Number.NaN, 100)).toBe(0);
    expect(clampConvert(Infinity, 100)).toBe(0);
  });

  it('gives nothing with no Essence', () => {
    expect(clampConvert(10, 0)).toBe(0);
  });
});
