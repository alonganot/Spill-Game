import type { Color, Effect, EnemyIntent, PetId, PetNumbers, Rng, RunPetConfig, StatusConfig } from './types';

// Pet rules shared by the fight and the run (RULES.md §4, Pets). Every number comes from the
// run config's pet (`PET_NUMBERS` in `src/data/pets.ts`).

/** Pet `id`'s numbers when it is the run's pet, else null. */
export function petNumbers<K extends PetId>(pet: RunPetConfig | null | undefined, id: K): PetNumbers[K] | null {
  return pet?.id === id ? (pet.numbers as PetNumbers[K]) : null;
}

/** The pool's size with this pet (Prism Beetle and Tock hold fewer drops); never below 1. */
export function petPoolSize(maxPoolSize: number, pet: RunPetConfig | null | undefined): number {
  const change = petNumbers(pet, 'prism_beetle')?.poolSizeChange ?? petNumbers(pet, 'tock')?.poolSizeChange ?? 0;
  return Math.max(1, maxPoolSize + change);
}

/** The Poison you start each fight with (Smear's and Snare's drawback), or 0 with any other pet. */
export function startingSelfPoison(pet: RunPetConfig | null | undefined): number {
  return petNumbers(pet, 'smear')?.startingSelfPoison ?? petNumbers(pet, 'snare')?.startingSelfPoison ?? 0;
}

/** The status rules for enemies' ticks: Cinder makes each enemy Burn stack deal less (never below 0). */
export function enemyStatusConfig(status: StatusConfig, pet: RunPetConfig | null | undefined): StatusConfig {
  const cinder = petNumbers(pet, 'cinder');
  if (!cinder) return status;
  return { ...status, burnDamage: Math.max(0, status.burnDamage - cinder.burnTickReduction) };
}

/**
 * A spell's effects as a charged Hum casts them (RULES.md §4, Pets): every number times
 * `multiplier`. Damage, Block (its clean amount too), Heal, a limited Cleanse, Poison, Bounty, Bleed,
 * Ignite, and gold are multiplied; each Burn stack is repeated; a Poison multiplier adds `multiplier` times the
 * stacks it would; Steam Forge's Block per Burn stack is multiplied. Curse, Silence, Chill, an unlimited
 * Cleanse, the Milestone 18 statuses (Slow, Scare, Confuse, Scapegoat, Amped, Spikes), Pandemic, Reroll, Echo
 * Cast, and the counts of Tidal Recycle's drops and Sanctuary's faces stay as they are. Amped and a charged
 * Hum on one spell pass their product here (×4, RULES.md §2).
 */
export function multiplySpellEffects(effects: readonly Effect[], by: number): Effect[] {
  // Numbers stay whole: a tuned multiplier is rounded, and never below 1.
  const multiplier = Math.max(1, Math.round(by));
  return effects.flatMap((effect): Effect[] => {
    switch (effect.type) {
      case 'damage':
      case 'heal':
      case 'gold':
        return [{ ...effect, amount: effect.amount * multiplier }];
      case 'block':
        return [
          effect.cleanAmount === undefined
            ? { ...effect, amount: effect.amount * multiplier }
            : { ...effect, amount: effect.amount * multiplier, cleanAmount: effect.cleanAmount * multiplier },
        ];
      case 'poison':
      case 'bounty':
      case 'bleed':
      case 'ignite':
        return [{ ...effect, stacks: effect.stacks * multiplier }];
      case 'cleanse':
        return effect.stacks === undefined ? [effect] : [{ ...effect, stacks: effect.stacks * multiplier }];
      case 'burn':
        return Array<Effect>(multiplier).fill(effect);
      case 'multiplyPoison':
        return [{ ...effect, factor: 1 + (effect.factor - 1) * multiplier }];
      case 'burnToBlock':
        return [{ ...effect, perStack: effect.perStack * multiplier }];
      case 'curse':
      case 'silence':
      case 'chill':
      case 'slow':
      case 'scare':
      case 'confuse':
      case 'spreadPoison':
      case 'scapegoat':
      // Counts of things, not amounts: Tidal Recycle's drops and Sanctuary's faces stay as they are.
      case 'amp':
      case 'recycle':
      case 'reroll':
      case 'echo':
      case 'spikes':
      case 'cleanDice':
        return [effect];
    }
  });
}

/**
 * Whether Scrape can be armed against this intent: an Attack, Poison, Burn, Stain, Drag, or Scramble
 * (not a Block or Heal, nor a Hide or Thorns, which are about the enemy itself).
 */
export function isGuardable(intent: EnemyIntent | undefined): boolean {
  if (intent === undefined) return false;
  switch (intent.type) {
    case 'block':
    case 'heal':
    case 'hide':
    case 'thorns':
      return false;
    default:
      return true;
  }
}

/**
 * Scrape eats `count` random drops from the pool, never Dirty ones: one RNG draw per drop, evenly
 * among the clean drops left. Null (and no draw) when the pool has fewer than `count` clean drops.
 */
export function eatDrops(pool: readonly Color[], count: number, rng: Rng): { pool: Color[]; eaten: Color[] } | null {
  if (pool.filter((c) => c !== 'dirty').length < count) return null;
  const left = [...pool];
  const eaten: Color[] = [];
  for (let k = 0; k < count; k++) {
    const clean = left.flatMap((c, i) => (c === 'dirty' ? [] : [i]));
    const at = clean[Math.min(Math.floor(rng() * clean.length), clean.length - 1)]!;
    eaten.push(left[at]!);
    left.splice(at, 1);
  }
  return { pool: left, eaten };
}
