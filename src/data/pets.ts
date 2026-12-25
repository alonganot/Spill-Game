import type { AchievementId, PetId, PetKind, PetNumbers, RunPetConfig } from '../engine/types';
import type { UnlockablePaint } from './floors';

export type { PetId, PetKind } from '../engine/types';

/**
 * Pets (RULES.md §4, Pets): one per run, or none. Each is made available by an achievement,
 * then bought with Essence in the Vault; a pet whose effect needs a paint also needs that paint
 * unlocked. The numbers were tuned in Milestone 17's balance stage; Milestone 22.4 buffed Scrape, Quill, Hum, and
 * Smear for the 27-step run, where they had stopped helping.
 */
export interface PetDef {
  id: PetId;
  kind: PetKind;
  /** The achievement that makes it available in the Vault. */
  unlockAchievement: AchievementId;
  /** Essence to buy it once available. */
  unlockCost: number;
  /** Can't be bought until this paint is unlocked: a locked base paint (Cinder: Gold, for Bounty) or a Tertiary color (Snare: Yellow). */
  requiredColor?: UnlockablePaint;
}

export const PETS: Readonly<Record<PetId, PetDef>> = {
  scrape: { id: 'scrape', kind: 'tap', unlockAchievement: 'untouchable', unlockCost: 750 },
  quill: { id: 'quill', kind: 'passive', unlockAchievement: 'tower_climber', unlockCost: 500 },
  hum: { id: 'hum', kind: 'fed', unlockAchievement: 'palette_overflow', unlockCost: 750 },
  smear: { id: 'smear', kind: 'everyTurn', unlockAchievement: 'toxic_overload', unlockCost: 750 },
  cinder: { id: 'cinder', kind: 'passive', unlockAchievement: 'pyro_chain', unlockCost: 1000, requiredColor: 'gold' },
  gilt: { id: 'gilt', kind: 'passive', unlockAchievement: 'penny_pincher', unlockCost: 750 },
  prism_beetle: { id: 'prism_beetle', kind: 'passive', unlockAchievement: 'tertiary_master', unlockCost: 1000 },
  suds: { id: 'suds', kind: 'passive', unlockAchievement: 'jade_purifier', unlockCost: 750 },
  tock: { id: 'tock', kind: 'everyTurn', unlockAchievement: 'fortress', unlockCost: 1000 },
  snare: { id: 'snare', kind: 'passive', unlockAchievement: 'master_of_the_spectrum', unlockCost: 1000, requiredColor: 'yellow' },
};

/** Display order (the Vault, the New run picker). */
export const PET_ORDER: readonly PetId[] = ['scrape', 'quill', 'hum', 'smear', 'cinder', 'gilt', 'prism_beetle', 'suds', 'tock', 'snare'];

/**
 * Each pet's effect and cost numbers (RULES.md §4, Pets), read by the engine through the run config
 * (`runPetConfig`). Quill's cost (Rewards offer no Free Spell Upgrade) has no number.
 */
export const PET_NUMBERS: Readonly<PetNumbers> = {
  /** A few times per fight, guards one enemy action; arming eats random drops (2 uses until Milestone 22.4). */
  scrape: { usesPerFight: 3, dropsEaten: 1 },
  /** A free spell upgrade after every few fights won (after each elite win until Milestone 22.4). */
  quill: { winsPerUpgrade: 2 },
  /** Fed by its favorite color (a primary or a Secondary one since Milestone 22.4): full, it multiplies the next spell, then stings you. */
  hum: { meterSize: 1, spellMultiplier: 2, stingHp: 1 },
  /** Poison on a random enemy each turn (1 until Milestone 22.4); you start each fight Poisoned. */
  smear: { poisonPerTurn: 2, startingSelfPoison: 1 },
  /** Bounty when Burn ignites an enemy (one not Burning); enemy Burn ticks weaker per stack. */
  cinder: { bountyPerBurn: 1, burnTickReduction: 2 },
  /** Gold per enemy defeated and per Bounty stack; no leftover paint bonus. */
  gilt: { goldPerKill: 1, goldPerBounty: 1 },
  /** The first mix each fight makes extra drops; the pool holds fewer. */
  prism_beetle: { firstMixDrops: 2, poolSizeChange: -2 },
  /** After each won fight, cleans Dirty faces for a fee each (Milestone 21). */
  suds: { facesPerWin: 1, goldPerFace: 2 },
  /** Slows a random enemy every few turns; the pool holds fewer. */
  tock: { everyTurns: 3, poolSizeChange: -2 },
  /** Hurts an enemy each time it skips an action; you start each fight Poisoned. */
  snare: { damagePerSkip: 6, startingSelfPoison: 1 },
};

export function isPetId(value: unknown): value is PetId {
  return typeof value === 'string' && Object.hasOwn(PETS, value);
}

/** The run config's pet for a picked pet (or none), with its numbers. */
export function runPetConfig(id: PetId | null): RunPetConfig | null {
  // Each id gets its own numbers; TypeScript can't follow that through a generic id.
  return id === null ? null : ({ id, kind: PETS[id].kind, numbers: PET_NUMBERS[id] } as RunPetConfig);
}
