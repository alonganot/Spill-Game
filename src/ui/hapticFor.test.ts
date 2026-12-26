import { expect, it } from 'vitest';
import { BIG_HIT } from '../audio/sfxPresets';
import type { BattleEvent } from '../engine';
import { hapticFor } from './hapticFor';

const hit = (amount: number, source: 'attack' | 'burn' = 'attack'): BattleEvent => ({ type: 'damaged', target: 'player', amount, blocked: 0, source });

it('taps lightly on a cast and hard on a heavy hit, and stays still otherwise', () => {
  expect(hapticFor({ type: 'triggered', attackId: 'ember', target: 0 })).toBe('light');
  expect(hapticFor(hit(BIG_HIT))).toBe('heavy');
  expect(hapticFor(hit(BIG_HIT - 1))).toBeNull();
  expect(hapticFor(hit(BIG_HIT, 'burn'))).toBeNull();
});
