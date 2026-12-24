import { isDefeated, loseHp } from './combat';
import type { BattleEvent, Combatant, EnemyState, StatusConfig, Target } from './types';

/**
 * Whether an enemy is untouchable (RULES.md §2): while Scared or Hidden, spells can't be aimed at it,
 * area spells pass it by, and nothing new lands on it. Its own Poison and Burn still tick.
 */
export function isUntouchable(enemy: EnemyState): boolean {
  return enemy.scared > 0 || enemy.hidden;
}

/**
 * Resolves end-of-turn statuses on one combatant:
 * Poison deals damage equal to its stacks, then decays.
 * Burn deals `burnDamage` per stack, `burnTicks` times (an Ignited enemy's `1 + ignite`), then every stack is
 * cleared. Each is a whole tick with its own event, and none comes once the combatant is down (Poison's kill included).
 * For an enemy, pass its index so the events say which one was hit.
 * `bonus` is added to each tick (a Cursed enemy takes `curseBonus` more).
 */
export function resolveStatuses<C extends Combatant>(
  combatant: C,
  target: Target,
  config: StatusConfig,
  enemy?: number,
  bonus = 0,
  burnTicks = 1,
): { combatant: C; events: BattleEvent[] } {
  let current = combatant;
  const who = enemy === undefined ? {} : { enemy };
  const events: BattleEvent[] = [];

  if (current.statuses.poison > 0) {
    const stacks = current.statuses.poison;
    const { combatant: hit, dealt } = loseHp(current, stacks + bonus);
    current = {
      ...current,
      ...hit,
      statuses: { ...hit.statuses, poison: Math.max(0, stacks - config.poisonDecay) },
    };
    events.push({ type: 'damaged', target, ...who, amount: dealt, blocked: 0, source: 'poison' });
  }

  if (current.statuses.burn > 0) {
    const amount = config.burnDamage * current.statuses.burn + bonus;
    for (let tick = 0; tick < burnTicks && !isDefeated(current); tick++) {
      const { combatant: hit, dealt } = loseHp(current, amount);
      current = hit;
      events.push({ type: 'damaged', target, ...who, amount: dealt, blocked: 0, source: 'burn' });
    }
    current = { ...current, statuses: { ...current.statuses, burn: 0 } };
  }

  return { combatant: current, events };
}
