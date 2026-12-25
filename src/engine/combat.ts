import type { Combatant } from './types';

/** Damage hits block first, then armor (only you ever have any), then HP. */
export function takeDamage<C extends Combatant>(
  target: C,
  amount: number,
): { combatant: C; blocked: number; armored: number; dealt: number } {
  const blocked = Math.min(target.block, amount);
  const armored = Math.min(target.armor, amount - blocked);
  const dealt = Math.min(target.hp, amount - blocked - armored);
  return {
    combatant: { ...target, block: target.block - blocked, armor: target.armor - armored, hp: target.hp - dealt },
    blocked,
    armored,
    dealt,
  };
}

/** Status damage ignores block and armor. */
export function loseHp<C extends Combatant>(target: C, amount: number): { combatant: C; dealt: number } {
  const dealt = Math.min(target.hp, amount);
  return { combatant: { ...target, hp: target.hp - dealt }, dealt };
}

export function gainBlock<C extends Combatant>(target: C, amount: number): C {
  return { ...target, block: target.block + amount };
}

export function isDefeated(c: Combatant): boolean {
  return c.hp <= 0;
}

/** Starting HP is clamped to [1, maxHp] so a combatant never starts a battle already defeated. */
export function createCombatant(maxHp: number, hp: number = maxHp): Combatant {
  return { hp: Math.max(1, Math.min(hp, maxHp)), maxHp, block: 0, armor: 0, statuses: { poison: 0, burn: 0 } };
}

/** The Boss of a Boss fight (or the Elite of an Elite one), by index: its toughest enemy (the others are its escort). */
export function bossIndex(enemies: readonly { maxHp: number }[]): number {
  return enemies.reduce((best, e, i) => (e.maxHp > enemies[best]!.maxHp ? i : best), 0);
}
