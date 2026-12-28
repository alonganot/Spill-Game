import { CHARACTER_ORDER, isCharacterId, type CharacterId } from './characters';
import { DICE } from './dice';
import { isPetId, PET_ORDER, type PetId } from './pets';
import { VAULT_DIE_ORDER, type VaultDieId } from './vault';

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

/**
 * The kinds of light effect a skin can add (DESIGN.md §8): each Empowered and Full Transformation skin has one that
 * suits it, drawn from small pixel particles around the sprite, never over it.
 */
export type VfxKind =
  | 'sparkle'
  | 'stars'
  | 'embers'
  | 'frost'
  | 'thunder'
  | 'hearts'
  | 'lasers'
  | 'shadow'
  | 'toxic'
  | 'bubbles'
  | 'coins'
  | 'feathers'
  | 'blood';

/** A skin's effect (static under reduced motion): its kind, and whether it's a Full Transformation's stronger one. */
export interface SkinVfxSpec {
  kind: VfxKind;
  strong: boolean;
}

/** A skin's effect, or null for none (a Recolor, or the default look). */
export type SkinVfx = SkinVfxSpec | null;

/** A character with skins: every one today. A new one without art yet is left out here (and so out of `SKIN_VFX`). */
export type SkinnedCharacterId = CharacterId;

/** What wears a skin: a character or a pet (their ids never overlap). */
export type SkinOwner = SkinnedCharacterId | PetId;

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

/** Each owner's Empowered (tier 2) and Full Transformation (tier 3) effect, picked to suit the skin's look. */
export const SKIN_VFX: Readonly<Record<SkinOwner, readonly [VfxKind, VfxKind]>> = {
  apprentice: ['stars', 'embers'], // Starlit Scholar, Crimson Archmage
  warrior: ['sparkle', 'blood'], // Golden Champion, Blood Knight
  tank: ['sparkle', 'lasers'], // Royal Bastion, Iron Fortress
  venom: ['coins', 'shadow'], // Gilded Viper, Shadow Asp
  demon: ['embers', 'shadow'], // Infernal Lord, Abyssal Horror
  healer: ['hearts', 'feathers'], // Dawn Cleric, Celestial Saint
  pyro: ['embers', 'embers'], // Ember Royal, Ashen Inferno
  support: ['sparkle', 'thunder'], // Golden Banner, Storm Oracle
  plaguemancer: ['toxic', 'coins'], // Rot Baron, Gilded Pestilence
  spillmaster: ['sparkle', 'stars'], // Gilded Magus, Emerald Trickster: quiet ones, over his aura
  scrape: ['frost', 'embers'], // Frost Sentinel, Molten Scrape
  quill: ['feathers', 'embers'], // Royal Quill, Ember Quill
  hum: ['hearts', 'thunder'], // Honey Hum, Storm Hum
  smear: ['bubbles', 'embers'], // Lagoon Smear, Lava Smear
  cinder: ['embers', 'shadow'], // Blaze Cinder, Void Cinder
  gilt: ['coins', 'stars'], // Golden Gilt, Midnight Gilt
  prism_beetle: ['sparkle', 'stars'], // Amber Beetle, Aurora Beetle
  suds: ['bubbles', 'toxic'], // Minty Suds, Forest Suds
  tock: ['sparkle', 'lasers'], // Brass Tock, Neon Tock
  snare: ['sparkle', 'blood'], // Royal Snare, Lava Snare
};

/** A skin's effect: none for a Recolor, its owner's kind for the higher tiers (stronger for a Full Transformation). */
function tierVfx(owner: SkinOwner, tier: SkinTier): SkinVfx {
  if (tier === 1) return null;
  return { kind: SKIN_VFX[owner][tier - 2]!, strong: tier === 3 };
}

function skinsFor(kind: SkinDef['kind'], owners: readonly SkinOwner[]): SkinDef[] {
  return owners.flatMap((owner) =>
    SKIN_TIERS.map((tier) => ({ id: skinId(owner, tier), kind, owner, tier, price: SKIN_PRICES[kind][tier], vfx: tierVfx(owner, tier) })),
  );
}

/** Whether a character has skins to wear (and so a Wardrobe in the Vault). */
export function hasSkins(id: CharacterId): id is SkinnedCharacterId {
  return Object.hasOwn(SKIN_VFX, id);
}

/** Every skin: 3 for each character that has them, then 3 for each pet, in the Vault's order. */
export const SKIN_ORDER: readonly SkinDef[] = [...skinsFor('character', CHARACTER_ORDER.filter(hasSkins)), ...skinsFor('pet', PET_ORDER)];

export const SKINS: Readonly<Record<SkinId, SkinDef>> = Object.fromEntries(SKIN_ORDER.map((s) => [s.id, s])) as Record<SkinId, SkinDef>;

export function skinId(owner: SkinOwner, tier: SkinTier): SkinId {
  return `${owner}.${tier}`;
}

export function isSkinId(value: unknown): value is SkinId {
  return typeof value === 'string' && Object.hasOwn(SKINS, value);
}

export function isSkinOwner(value: unknown): value is SkinOwner {
  return (isCharacterId(value) && hasSkins(value)) || isPetId(value);
}

/** A dice finish (RULES.md §4, Chroma & Cosmetics): each die is bought and worn on its own. */
export type FinishId = 'arcane' | 'wood' | 'stone' | 'gold';

/** A finish bought with Chroma (Arcane Crystal, the default, is every die's from the start). */
export type PaidFinishId = Exclude<FinishId, 'arcane'>;

/**
 * A finish's die colors (`--die-edge`, `--die-face`, `--die-shade`) and its texture pixels (DESIGN.md §6.1):
 * `--die-glint` on the edge's top-left corner, `--die-notch` cut into the edge, `--die-grain` streaks and
 * `--die-rivet` studs on the face, and `--die-crack` lines in its corners. None of them touches the paint drop.
 */
export interface DieTokens {
  edge: string;
  face: string;
  shade: string;
  glint: string;
  notch: string;
  grain: string;
  rivet: string;
  crack: string;
}

export interface FinishDef {
  id: FinishId;
  /** Chroma to buy it for one die; 0 for the default, owned from the start. */
  price: number;
  /** Its die colors; null keeps the Arena's own. */
  tokens: DieTokens | null;
}

/**
 * The finishes (DESIGN.md §6.1). Each keeps the die dark, so every paint reads on it at least as well as Crimson
 * (the darkest-reading paint) does on Arena 1's die; its edge and texture say what it's made of.
 * `finishContrast.test.ts` checks every paint on every face.
 */
export const FINISHES: Readonly<Record<FinishId, FinishDef>> = {
  arcane: { id: 'arcane', price: 0, tokens: null },
  // Oak: a pale-grain edge with darker grain cut into it, streaks and knots on a walnut face, iron nail heads.
  wood: {
    id: 'wood',
    price: 3000,
    tokens: { edge: '#a8743f', face: '#33200f', shade: '#22140a', glint: '#d8a468', notch: '#6e4520', grain: '#4c3019', rivet: '#8c8a82', crack: '#1c1007' },
  },
  // Slate: a grey edge with chalky highlights and dark chips, a cracked face flecked with lighter stone.
  stone: {
    id: 'stone',
    price: 5000,
    tokens: { edge: '#9a978f', face: '#26262c', shade: '#18181c', glint: '#d6d2c8', notch: '#55534e', grain: '#3c3c45', rivet: '#44444d', crack: '#0b0b0e' },
  },
  // Gilded: a bright gold edge with a shine and engraved bands, ruby studs and gold-leaf flecks on a bronze face.
  gold: {
    id: 'gold',
    price: 8000,
    tokens: { edge: '#e2b84a', face: '#33250a', shade: '#211804', glint: '#fff1a8', notch: '#a3761a', grain: '#4a3712', rivet: '#e0453a', crack: '#8a6a1c' },
  },
};

export const FINISH_ORDER: readonly FinishId[] = ['arcane', 'wood', 'stone', 'gold'];

/** The finish every die owns and wears until another is picked. */
export const DEFAULT_FINISH: FinishId = 'arcane';

export function isFinishId(value: unknown): value is FinishId {
  return typeof value === 'string' && (FINISH_ORDER as readonly string[]).includes(value);
}

export function isPaidFinishId(value: unknown): value is PaidFinishId {
  return isFinishId(value) && value !== DEFAULT_FINISH;
}

/** A die that can wear a finish: one of the game's own dice (Tier 1) or a vault die (Tier 2). */
export type StarterDieId = keyof typeof DICE;
export type FinishDieId = StarterDieId | VaultDieId;

/** Tier 1: the dice every player has from the start (starting sets and the shop), in `DICE`'s order. */
export const STARTER_DIE_ORDER: readonly StarterDieId[] = Object.keys(DICE) as StarterDieId[];

/** Every die that can wear a finish, Tier 1 then Tier 2 (the vault dice). */
export const FINISH_DIE_ORDER: readonly FinishDieId[] = [...STARTER_DIE_ORDER, ...VAULT_DIE_ORDER];

export function isFinishDieId(value: unknown): value is FinishDieId {
  return typeof value === 'string' && (FINISH_DIE_ORDER as readonly string[]).includes(value);
}

/** A finish bought for one die, e.g. `standard.wood`. */
export type DieFinishKey = `${FinishDieId}.${PaidFinishId}`;

export function dieFinishKey(die: FinishDieId, finish: PaidFinishId): DieFinishKey {
  return `${die}.${finish}`;
}

export function isDieFinishKey(value: unknown): value is DieFinishKey {
  if (typeof value !== 'string') return false;
  const at = value.lastIndexOf('.');
  return isFinishDieId(value.slice(0, at)) && isPaidFinishId(value.slice(at + 1));
}

/** The finish a key buys, and for which die. */
export function parseDieFinishKey(key: DieFinishKey): { die: FinishDieId; finish: PaidFinishId } {
  const at = key.lastIndexOf('.');
  return { die: key.slice(0, at) as FinishDieId, finish: key.slice(at + 1) as PaidFinishId };
}
