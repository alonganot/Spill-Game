import { describe, expect, it } from 'vitest';
import { achievementDescription } from './names';

describe('achievementDescription', () => {
  it('names Floor 5 for Master of the Spectrum, the Floor it is earned on (Arena 1’s top)', () => {
    expect(achievementDescription('master_of_the_spectrum')).toContain('Floor 5');
  });
});
