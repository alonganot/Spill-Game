import { describe, expect, it } from 'vitest';
import { enemySprite } from '../data/sprites';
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
  const slime = enemySprite('puddleSlime')!;

  it('has an open and a shut frame for each look', () => {
    expect(enemyFrame(slime, 'healthy', false)).toBe('idle');
    expect(enemyFrame(slime, 'healthy', true)).toBe('blink');
    expect(enemyFrame(slime, 'wounded', false)).toBe('wounded');
    expect(enemyFrame(slime, 'wounded', true)).toBe('woundedBlink');
    expect(enemyFrame(slime, 'critical', false)).toBe('critical');
    expect(enemyFrame(slime, 'critical', true)).toBe('criticalBlink');
  });

  it('keeps the usual look for a sheet without the hurt ones', () => {
    const { palette, frames } = slime;
    const plain = { palette, frames: { idle: frames.idle, blink: frames.blink } };
    expect(enemyFrame(plain, 'wounded', false)).toBe('idle');
    expect(enemyFrame(plain, 'critical', true)).toBe('blink');
  });
});
