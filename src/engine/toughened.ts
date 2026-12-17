import type { EnemyDefinition, EnemyIntent } from './types';

/**
 * A tougher version of an enemy for later acts, Floors, and Endless fights: same id (so the same sprite)
 * and name, more HP, and harder-hitting intents. Poison stacks, Block, and
 * Heal scale like damage; Burn and Stain stay as they are (a Floor sets Stain's face count, `floorEncounters`).
 */
export function toughened(enemy: EnemyDefinition, hpScale: number, powerScale: number): EnemyDefinition {
  const scale = (n: number) => Math.round(n * powerScale);
  const intents = enemy.intents.map((intent): EnemyIntent => {
    switch (intent.type) {
      case 'attack':
        return { ...intent, amount: scale(intent.amount) };
      case 'block':
      case 'heal':
        return { ...intent, amount: scale(intent.amount) };
      case 'poison':
        return { ...intent, stacks: scale(intent.stacks) };
      // Burn, Stain, and the Milestone 18 intents have no amount to scale (a Scramble's drops are a count).
      case 'burn':
      case 'stain':
      case 'drag':
      case 'hide':
      case 'scramble':
      case 'thorns':
        return intent;
    }
  });
  return { ...enemy, maxHp: Math.round(enemy.maxHp * hpScale), intents };
}
