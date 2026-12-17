import { describe, expect, it } from 'vitest';
import { DAILY_MODIFIERS } from '../data/daily';
import { achievementDescription, modifierDescription } from './names';

describe('achievementDescription', () => {
  it('names Floor 5 for Master of the Spectrum, the Floor it is earned on (Arena 1’s top)', () => {
    expect(achievementDescription('master_of_the_spectrum')).toContain('Floor 5');
  });
});

describe('modifierDescription', () => {
  it('fills in the numbers from the data', () => {
    expect(modifierDescription('thinCanvas')).toBe('Max HP −50%. Standard dice +1. Dice slots +1.');
    expect(modifierDescription('brittle')).toBe('Enemies have 35% less HP, but their Attack and Poison are 35% stronger.');
    expect(modifierDescription('thickPaint')).toBe('Enemies have 30% more HP, but their Attack and Poison are 20% weaker.');
    expect(modifierDescription('boomTown')).toBe('Gold from fights and rewards\u00a0×2. Shop prices\u00a0×1.5.');
  });

  it('leaves no number out (only the coin mark stays)', () => {
    for (const id of DAILY_MODIFIERS) expect(modifierDescription(id).replace('{coin}', ''), id).not.toMatch(/[{}]|NaN|undefined/);
  });
});
