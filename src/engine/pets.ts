import type { PetId, PetNumbers, RunPetConfig, StatusConfig } from './types';

// Pet rules shared by the fight and the run (RULES.md §4, Pets). Every number comes from the
// run config's pet (`PET_NUMBERS` in `src/data/pets.ts`).

/** Pet `id`'s numbers when it is the run's pet, else null. */
export function petNumbers<K extends PetId>(pet: RunPetConfig | null | undefined, id: K): PetNumbers[K] | null {
  return pet?.id === id ? (pet.numbers as PetNumbers[K]) : null;
}

/** The pool's size with this pet (Prism Beetle holds fewer drops); never below 1. */
export function petPoolSize(maxPoolSize: number, pet: RunPetConfig | null | undefined): number {
  const change = petNumbers(pet, 'prism_beetle')?.poolSizeChange ?? 0;
  return Math.max(1, maxPoolSize + change);
}

/** The status rules for enemies' ticks: Cinder makes each enemy Burn stack deal less (never below 0). */
export function enemyStatusConfig(status: StatusConfig, pet: RunPetConfig | null | undefined): StatusConfig {
  const cinder = petNumbers(pet, 'cinder');
  if (!cinder) return status;
  return { ...status, burnDamage: Math.max(0, status.burnDamage - cinder.burnTickReduction) };
}
