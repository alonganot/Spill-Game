import { BIG_HIT } from '../audio/sfxPresets';
import type { BattleEvent } from '../engine';

/*
 * Impact (Milestone 26, DESIGN.md §9): which `damaged` beats land hard. Pure, so the rules are tested apart from
 * the screen. Every effect fits inside the beat (450ms, its shake 350ms), so playback timing never changes.
 */

/** How long the arena's animations hold on a hit's first frame, in ms. The longest that applies wins. */
export const HIT_STOP_MS = { heavy: 30, amped: 40, defeat: 50 } as const;

/** A hit (never a Poison or Burn tick) that takes `BIG_HIT` or more HP, the same line the heavier sound uses. */
export function isHeavyHit(event: BattleEvent): boolean {
  return event.type === 'damaged' && event.amount >= BIG_HIT && (event.source === 'attack' || event.source === 'pet');
}

/** Whether `event` takes its enemy to 0 HP, from any source (it also breaks into pixels, Fighters.tsx). `enemyHp` is every enemy's HP as the beat shows it. */
export function defeats(event: BattleEvent, enemyHp: readonly number[]): boolean {
  // `amount` is HP really lost, so an enemy that was already down never counts again.
  return event.type === 'damaged' && event.target === 'enemy' && event.amount > 0 && enemyHp[event.enemy ?? 0] === 0;
}

/** Whether `event` takes HP from an enemy. */
function hurtsEnemy(event: BattleEvent): boolean {
  return event.type === 'damaged' && event.target === 'enemy' && event.amount > 0;
}

/** Whether beat `index` is the first damage an Amped spell deals to an enemy. */
function isAmpedHit(events: readonly BattleEvent[], index: number): boolean {
  if (!hurtsEnemy(events[index]!)) return false;
  const amped = events.findIndex((e) => e.type === 'statusEnded' && e.status === 'amped');
  return amped >= 0 && amped < index && !events.slice(amped, index).some(hurtsEnemy);
}

/** How long beat `index` of an action's `events` freezes the arena, in ms; 0 for none (always, under reduced motion). */
export function hitStopMs(events: readonly BattleEvent[], index: number, enemyHp: readonly number[], reducedMotion: boolean): number {
  const event = events[index];
  if (!event || reducedMotion) return 0;
  return Math.max(
    isHeavyHit(event) ? HIT_STOP_MS.heavy : 0,
    isAmpedHit(events, index) ? HIT_STOP_MS.amped : 0,
    defeats(event, enemyHp) ? HIT_STOP_MS.defeat : 0,
  );
}

/** The Boss of a Boss fight, by index: its toughest enemy (the others are its escort). */
export function bossIndex(enemies: readonly { maxHp: number }[]): number {
  return enemies.reduce((best, e, i) => (e.maxHp > enemies[best]!.maxHp ? i : best), 0);
}

/** Whether a beat shakes the arena: a heavy hit on you, or the Boss's defeat (`boss` is its index; null outside a Boss fight). */
export function shakesArena(event: BattleEvent | null, enemyHp: readonly number[], boss: number | null): boolean {
  if (event?.type !== 'damaged') return false;
  return event.target === 'player' ? isHeavyHit(event) : event.enemy === boss && defeats(event, enemyHp);
}
