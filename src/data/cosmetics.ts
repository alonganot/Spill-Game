import { CHARACTER_ORDER, isCharacterId, type CharacterId } from './characters';
import { isPetId, PET_ORDER, type PetId } from './pets';

/**
 * Chroma and cosmetics (RULES.md §4, Chroma & Cosmetics): a cosmetic-only currency that buys skins and dice
 * finishes. Nothing here changes gameplay, and none of it counts toward Completion.
 */
export const CHROMA = {
  /** Chroma a run pays for each Essence it pays (the same payout, under the same run key). */
  perRunEssence: 10,
  /** Chroma the Vault gives for each Essence converted (one way). */
  perConvertedEssence: 10,
} as const;

/** A skin's tier: 1 Recolor, 2 Empowered, 3 Full Transformation. */
export type SkinTier = 1 | 2 | 3;
export const SKIN_TIERS: readonly SkinTier[] = [1, 2, 3];

/** The light effect a skin adds (static under reduced motion): none for a Recolor. */
export type SkinVfx = 'none' | 'shimmer' | 'aura';

/** What wears a skin: a character or a pet (their ids never overlap). */
export type SkinOwner = CharacterId | PetId;

/** A skin's id: its owner and tier, e.g. `warrior.2`. */
export type SkinId = `${SkinOwner}.${SkinTier}`;

export interface SkinDef {
  id: SkinId;
  kind: 'character' | 'pet';
  owner: SkinOwner;
  tier: SkinTier;
  /** Chroma to buy it. */
  price: number;
  vfx: SkinVfx;
}

/** Chroma prices by tier (decided 2026-12-21). */
export const SKIN_PRICES: Readonly<Record<SkinDef['kind'], Readonly<Record<SkinTier, number>>>> = {
  character: { 1: 2000, 2: 6000, 3: 15000 },
  pet: { 1: 1500, 2: 4500, 3: 10000 },
};

const TIER_VFX: Readonly<Record<SkinTier, SkinVfx>> = { 1: 'none', 2: 'shimmer', 3: 'aura' };

function skinsFor(kind: SkinDef['kind'], owners: readonly SkinOwner[]): SkinDef[] {
  return owners.flatMap((owner) =>
    SKIN_TIERS.map((tier) => ({ id: skinId(owner, tier), kind, owner, tier, price: SKIN_PRICES[kind][tier], vfx: TIER_VFX[tier] })),
  );
}

/** Every skin: 3 for each character, then 3 for each pet, in the Vault's order. */
export const SKIN_ORDER: readonly SkinDef[] = [...skinsFor('character', CHARACTER_ORDER), ...skinsFor('pet', PET_ORDER)];

export const SKINS: Readonly<Record<SkinId, SkinDef>> = Object.fromEntries(SKIN_ORDER.map((s) => [s.id, s])) as Record<SkinId, SkinDef>;

export function skinId(owner: SkinOwner, tier: SkinTier): SkinId {
  return `${owner}.${tier}`;
}

export function isSkinId(value: unknown): value is SkinId {
  return typeof value === 'string' && Object.hasOwn(SKINS, value);
}

export function isSkinOwner(value: unknown): value is SkinOwner {
  return isCharacterId(value) || isPetId(value);
}

/** A dice finish, worn by every die. */
export type FinishId = 'arcane' | 'wood' | 'stone' | 'gold';

/** A finish's die colors (`--die-edge`, `--die-face`, `--die-shade`); null keeps the Arena's own. */
export interface DieTokens {
  edge: string;
  face: string;
  shade: string;
}

export interface FinishDef {
  id: FinishId;
  /** Chroma to buy it; 0 for the default, owned from the start. */
  price: number;
  tokens: DieTokens | null;
}

export const FINISHES: Readonly<Record<FinishId, FinishDef>> = {
  arcane: { id: 'arcane', price: 0, tokens: null },
  wood: { id: 'wood', price: 3000, tokens: { edge: '#a8743f', face: '#4a2e18', shade: '#331f0f' } },
  stone: { id: 'stone', price: 5000, tokens: { edge: '#8e8c86', face: '#3a3a40', shade: '#26262b' } },
  gold: { id: 'gold', price: 8000, tokens: { edge: '#e2b84a', face: '#4a3610', shade: '#302208' } },
};

export const FINISH_ORDER: readonly FinishId[] = ['arcane', 'wood', 'stone', 'gold'];

/** The finish everyone owns and wears until they pick another. */
export const DEFAULT_FINISH: FinishId = 'arcane';

export function isFinishId(value: unknown): value is FinishId {
  return typeof value === 'string' && (FINISH_ORDER as readonly string[]).includes(value);
}
