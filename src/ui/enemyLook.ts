import type { EnemyFrame, EnemySheet, EnemyWoundFrame } from '../data/sprites';

export type EnemyLook = 'healthy' | 'wounded' | 'critical';

/** How hurt an enemy looks at this HP: wounded at 50% or less, critical at 25% or less (DESIGN.md §5). */
export function enemyLook(hp: number, maxHp: number): EnemyLook {
  if (hp * 4 <= maxHp) return 'critical';
  if (hp * 2 <= maxHp) return 'wounded';
  return 'healthy';
}

/** The frame to draw for a look, eyes open or shut. A sheet without that look keeps its healthy one. */
export function enemyFrame({ frames }: EnemySheet, look: EnemyLook, shut: boolean): EnemyFrame | EnemyWoundFrame {
  if (look !== 'healthy') {
    const frame = shut ? (`${look}Blink` as const) : look;
    if (frames[frame]) return frame;
  }
  return shut ? 'blink' : 'idle';
}
