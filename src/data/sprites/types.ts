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
/** An enemy's sheet: always the healthy look, and the hurt ones where they're drawn. */
export interface EnemySheet extends SpriteSheet<EnemyFrame> {
  frames: SpriteSheet<EnemyFrame>['frames'] & Partial<SpriteSheet<EnemyWoundFrame>['frames']>;
}
export type HeroFrame = 'idle' | 'cast' | 'hit';
export type EnemyId = keyof typeof ENEMIES;
