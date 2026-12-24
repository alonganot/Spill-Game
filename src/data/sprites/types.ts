import { ENEMIES } from '../enemies';

/**
 * Pixel-art sprites drawn in code. Each frame is a list of rows; each char is
 * one pixel, looked up in the palette. `.` is transparent.
 */
export interface SpriteSheet<Frame extends string = string> {
  palette: Readonly<Record<string, string>>;
  frames: Readonly<Record<Frame, readonly string[]>>;
}

export const TRANSPARENT = '.';

export type EnemyFrame = 'idle' | 'blink';
/** The hurt looks and their blinks (`enemyWounds.ts`). */
export type EnemyWoundFrame = 'wounded' | 'woundedBlink' | 'critical' | 'criticalBlink';
/** An enemy's sheet: the healthy look and both hurt ones. */
export type EnemySheet = SpriteSheet<EnemyFrame | EnemyWoundFrame>;
export type HeroFrame = 'idle' | 'cast' | 'hit';
export type EnemyId = keyof typeof ENEMIES;
