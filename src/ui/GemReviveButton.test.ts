import { describe, expect, it } from 'vitest';
import { isDeliberate } from './GemReviveButton';

describe('the Gem revive button', () => {
  it("ignores a tap that was meant to skip the enemies' turn", () => {
    expect(isDeliberate(null, 1000)).toBe(false);
    expect(isDeliberate(1000, 1000)).toBe(false);
    expect(isDeliberate(1000, 1499)).toBe(false);
    expect(isDeliberate(1000, 1500)).toBe(true);
  });
});
