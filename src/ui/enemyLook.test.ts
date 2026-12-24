import { describe, expect, it } from 'vitest';
import { enemyFrame, enemyLook } from './enemyLook';

describe('enemyLook', () => {
  it('is wounded from 50% HP and critical from 25%', () => {
    expect(enemyLook(100, 100)).toBe('healthy');
    expect(enemyLook(51, 100)).toBe('healthy');
    expect(enemyLook(50, 100)).toBe('wounded');
    expect(enemyLook(26, 100)).toBe('wounded');
    expect(enemyLook(25, 100)).toBe('critical');
    expect(enemyLook(0, 100)).toBe('critical');
  });

  it('compares the exact share when the max HP does not divide evenly', () => {
    expect(enemyLook(8, 15)).toBe('healthy');
    expect(enemyLook(7, 15)).toBe('wounded');
    expect(enemyLook(4, 15)).toBe('wounded');
    expect(enemyLook(3, 15)).toBe('critical');
  });

  it('brings the healthier look back on a heal', () => {
    expect([12, 5, 9, 20].map((hp) => enemyLook(hp, 20))).toEqual(['healthy', 'critical', 'wounded', 'healthy']);
  });
});

describe('enemyFrame', () => {
  it('has an open and a shut frame for each look', () => {
    expect(enemyFrame('healthy', false)).toBe('idle');
    expect(enemyFrame('healthy', true)).toBe('blink');
    expect(enemyFrame('wounded', false)).toBe('wounded');
    expect(enemyFrame('wounded', true)).toBe('woundedBlink');
    expect(enemyFrame('critical', false)).toBe('critical');
    expect(enemyFrame('critical', true)).toBe('criticalBlink');
  });
});
