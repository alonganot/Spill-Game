import type { EnemyFrame, EnemyWoundFrame } from '../data/sprites';

export type EnemyLook = 'healthy' | 'wounded' | 'critical';

/** How hurt an enemy looks at this HP: wounded at 50% or less, critical at 25% or less (DESIGN.md §5). */
export function enemyLook(hp: number, maxHp: number): EnemyLook {
  if (hp * 4 <= maxHp) return 'critical';
  if (hp * 2 <= maxHp) return 'wounded';
  return 'healthy';
}

/** The frame to draw for a look, eyes open or shut. */
export function enemyFrame(look: EnemyLook, shut: boolean): EnemyFrame | EnemyWoundFrame {
  if (look === 'healthy') return shut ? 'blink' : 'idle';
  return shut ? `${look}Blink` : look;
}
