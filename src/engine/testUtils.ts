import { MIX_RECIPES } from '../data/colors';
import { PETS } from '../data/pets';
import type { BattleConfig, Color, BattleState, DieDefinition, EnemyDefinition, EnemyState, PetId, PetNumbers, Rng, RunPetConfig } from './types';

/** RNG that returns the given values in order, then repeats. */
export function sequenceRng(values: readonly number[]): Rng {
  let i = 0;
  return () => values[i++ % values.length]!;
}

/** A die that always rolls the given color. */
export function fixedDie(color: Color): DieDefinition {
  return { id: `fixed-${color}`, faces: [color] };
}

export const noopRng: Rng = () => 0;

export const DUMMY: EnemyDefinition = { id: 'dummy', maxHp: 30, intents: [{ type: 'attack', amount: 6 }] };

/** Small, readable config for tests. Numbers are independent of balance data. */
export function testConfig(overrides: Partial<BattleConfig> = {}): BattleConfig {
  return {
    maxPoolSize: 6,
    playerMaxHp: 20,
    dice: [fixedDie('red'), fixedDie('blue'), fixedDie('green')],
    recipes: MIX_RECIPES,
    attacks: [
      { id: 'hit', cost: { red: 1 }, effects: [{ type: 'damage', amount: 5 }] },
      { id: 'guard', cost: { blue: 1 }, effects: [{ type: 'block', amount: 4 }] },
      { id: 'venom', cost: { green: 1 }, effects: [{ type: 'poison', stacks: 3 }] },
      { id: 'scorch', cost: { red: 2 }, effects: [{ type: 'burn' }] },
      { id: 'blast', cost: { purple: 1 }, effects: [{ type: 'damage', amount: 8 }] },
      {
        id: 'combo',
        cost: { purple: 1, cyan: 1, orange: 1 },
        effects: [{ type: 'damage', amount: 30 }],
      },
    ],
    status: { burnDamage: 4, poisonDecay: 1, curseBonus: 3, bleedBonus: 1, chillMultiplier: 0.5, bountyGold: 3, confusedStainDamage: 1, scapegoatMinEnemies: 2, ampMultiplier: 2, thornsShare: 0.5, furyFromTurn: 30, furyDamagePerTurn: 1 },
    enemies: [DUMMY],
    ...overrides,
  };
}

/** Overwrite parts of a state, e.g. to set a specific pool. */
export function withState(state: BattleState, patch: Partial<BattleState>): BattleState {
  return { ...state, ...patch };
}

/** Overwrite parts of one enemy (the first by default). */
export function patchEnemy(state: BattleState, patch: Partial<EnemyState>, index = 0): BattleState {
  return { ...state, enemies: state.enemies.map((e, i) => (i === index ? { ...e, ...patch } : e)) };
}

/** A run's pet with test numbers (independent of `PET_NUMBERS`). */
export function testPet<K extends PetId>(id: K, numbers: PetNumbers[K]): RunPetConfig {
  return { id, kind: PETS[id].kind, numbers } as RunPetConfig;
}

/** An RNG that counts its draws (always returning 0). */
export function countingRng(): Rng & { draws: () => number } {
  let n = 0;
  return Object.assign(() => {
    n++;
    return 0;
  }, { draws: () => n });
}
