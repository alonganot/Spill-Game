import { describe, expect, it } from 'vitest';
import { STANDARD_DIE } from '../data/dice';
import { rollDice, rollDie, rollFace, rollFaces } from './dice';
import { createSeededRng } from './rng';
import { sequenceRng } from './testUtils';

describe('rollDie', () => {
  it('maps the RNG value to a face', () => {
    expect(rollDie(STANDARD_DIE, () => 0)).toBe('red');
    expect(rollDie(STANDARD_DIE, () => 0.4)).toBe('blue');
    expect(rollDie(STANDARD_DIE, () => 0.99)).toBe('green');
  });

  it('never goes out of bounds', () => {
    expect(rollDie(STANDARD_DIE, () => 0.9999999999)).toBe('green');
  });

  it('throws for a die with no faces', () => {
    expect(() => rollDie({ id: 'empty', name: 'Empty', faces: [] }, () => 0)).toThrow();
  });
});

describe('rollFace', () => {
  const twoReds = { id: 'two-reds', name: 'Two Reds', faces: ['red', 'red', 'blue', 'blue', 'green', 'green'] } as const;

  it('reports which face landed, even when another face has the same color', () => {
    expect(rollFace(twoReds, () => 0)).toBe(0);
    expect(rollFace(twoReds, () => 0.2)).toBe(1);
    expect(rollFace(twoReds, () => 0.9999999999)).toBe(5);
  });

  it('throws for a die with no faces', () => {
    expect(() => rollFace({ id: 'empty', name: 'Empty', faces: [] }, () => 0)).toThrow();
  });
});

describe('rollFaces', () => {
  it('rolls each die once, in order, using the same RNG draws as rollDice', () => {
    const dice = [STANDARD_DIE, STANDARD_DIE, STANDARD_DIE];
    const faces = rollFaces(dice, sequenceRng([0, 0.5, 0.9]));
    expect(faces.map((f) => STANDARD_DIE.faces[f])).toEqual(rollDice(dice, sequenceRng([0, 0.5, 0.9])));
  });
});

describe('rollDice', () => {
  it('rolls each die once, in order', () => {
    expect(rollDice([STANDARD_DIE, STANDARD_DIE, STANDARD_DIE], sequenceRng([0, 0.5, 0.9]))).toEqual([
      'red',
      'blue',
      'green',
    ]);
  });

  it('is deterministic for the same seed', () => {
    const dice = Array.from({ length: 10 }, () => STANDARD_DIE);
    expect(rollDice(dice, createSeededRng(42))).toEqual(rollDice(dice, createSeededRng(42)));
  });
});
