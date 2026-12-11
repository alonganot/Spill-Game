import type {
  AttackDefinition,
  BaseColor,
  Color,
  DieDefinition,
  EncounterSlot,
  EnemyDefinition,
  EnemyIntent,
  MixRecipe,
  RunConfig,
} from '../engine/types';
import { STARTING_ATTACKS } from './attacks';
import { CHARACTERS, type CharacterId } from './characters';
import { MAX_POOL_SIZE, PLAYER_MAX_HP, STATUS_CONFIG } from './balance';
import { BASE_COLORS, MIX_RECIPES, paintTiersFor, SECONDARY_COLORS } from './colors';
import { SHOP_DICE, STARTING_DICE } from './dice';
import { ECONOMY } from './economy';
import { FLOOR_ENCOUNTERS } from './encounters';
import { toughened } from './enemies';
import { diePaints, VAULT_DICE, VAULT_DIE_ORDER, type VaultDieId } from './vault';
import { DEFAULT_FLOOR, FLOORS, type FloorId } from './floors';
import { runPetConfig, type PetId } from './pets';

export const STARTING_GOLD = 0;
export const STARTING_DICE_CAP = 3;
export const MAX_DICE_CAP = 6;

export function defaultRunConfig(): RunConfig {
  return {
    battle: {
      maxPoolSize: MAX_POOL_SIZE,
      playerMaxHp: PLAYER_MAX_HP,
      recipes: MIX_RECIPES,
      attacks: STARTING_ATTACKS,
      status: STATUS_CONFIG,
    },
    encounters: FLOOR_ENCOUNTERS[DEFAULT_FLOOR],
    startingDice: STARTING_DICE,
    startingGold: STARTING_GOLD,
    startingDiceCap: STARTING_DICE_CAP,
    maxDiceCap: MAX_DICE_CAP,
    shopDice: SHOP_DICE,
    economy: ECONOMY,
    floor: DEFAULT_FLOOR,
    essenceMultiplier: FLOORS[DEFAULT_FLOOR].essenceMultiplier,
    repaintColors: BASE_COLORS,
    paintTiers: paintTiersFor(BASE_COLORS),
    pet: null,
    secondaryColors: SECONDARY_COLORS,
  };
}

/**
 * A Floor's encounter table with its enemy scaling applied to every group, and its Stain count
 * on every Stain intent (Floor 1 is unchanged).
 */
export function floorEncounters(floor: FloorId): readonly EncounterSlot[] {
  const table = FLOOR_ENCOUNTERS[floor];
  const { enemyHpScale: hp, enemyPowerScale: power, stainFaces } = FLOORS[floor];
  if (hp === 1 && power === 1 && stainFaces === 1) return table;
  return table.map((slot) => ({
    ...slot,
    groups: slot.groups.map((g) => g.map((e) => withStainFaces(toughened(e, hp, power), stainFaces))),
  }));
}

/** This enemy with every Stain intent turning `faces` faces Dirty (the same enemy at 1, the default). */
export function withStainFaces(enemy: EnemyDefinition, faces: number): EnemyDefinition {
  if (faces === 1 || !enemy.intents.some((i) => i.type === 'stain')) return enemy;
  return { ...enemy, intents: enemy.intents.map((i): EnemyIntent => (i.type === 'stain' ? { ...i, faces } : i)) };
}

/** Whether `recipe` can be mixed with only `colors` in the dice. */
function recipeAvailable(recipe: MixRecipe, colors: readonly Color[]): boolean {
  return recipe.inputs.every((c) => colors.includes(c));
}

/** Whether every paint a die needs (its base faces, and the inputs of its mixed faces) is in `colors`. */
export function dieAvailable(die: DieDefinition, colors: readonly BaseColor[]): boolean {
  return diePaints(die).every((c) => colors.includes(c));
}

/** Whether every color a spell costs can be rolled, or mixed from colors that can, with only `colors` unlocked. */
export function spellAvailable(attack: AttackDefinition, recipes: readonly MixRecipe[], colors: readonly Color[]): boolean {
  return (Object.keys(attack.cost) as Color[]).every(
    (c) => colors.includes(c) || recipes.some((r) => r.output === c && recipeAvailable(r, colors)),
  );
}

/**
 * The run config for a character on a Floor with the given paints unlocked
 * (RULES.md §4): the character's starting dice and max HP, the Floor's enemy
 * scaling and Essence multiplier, and only the shop dice, repaint colors, mixes,
 * and spells those paints allow. The character's own dice count as unlocked, so
 * its spells are always there. Vault dice unlocked with Essence (`unlockedDice`)
 * join the shop's dice once their paints are unlocked too. The run's pet (if any) rides along.
 * The defaults (Floor 1, every color, no vault dice, no pet) are the base game.
 */
export function runConfigFor(
  characterId: CharacterId,
  floor: FloorId = DEFAULT_FLOOR,
  unlockedColors: readonly BaseColor[] = BASE_COLORS,
  unlockedDice: readonly VaultDieId[] = [],
  pet: PetId | null = null,
): RunConfig {
  const character = CHARACTERS[characterId];
  const config = defaultRunConfig();
  const own = new Set<BaseColor>([...unlockedColors, ...character.dice.flatMap((d) => diePaints(d))]);
  const colors = BASE_COLORS.filter((c) => own.has(c));
  const repaintColors = BASE_COLORS.filter((c) => unlockedColors.includes(c));
  const recipes = config.battle.recipes.filter((r) => recipeAvailable(r, colors));
  return {
    ...config,
    battle: {
      ...config.battle,
      playerMaxHp: character.maxHp,
      recipes,
      attacks: config.battle.attacks.filter((a) => spellAvailable(a, recipes, colors)),
    },
    startingDice: character.dice,
    encounters: floorEncounters(floor),
    shopDice: [
      ...config.shopDice,
      ...VAULT_DIE_ORDER.filter((id) => unlockedDice.includes(id)).map((id) => ({
        die: VAULT_DICE[id].die,
        price: VAULT_DICE[id].price,
      })),
    ].filter((offer) => dieAvailable(offer.die, repaintColors)),
    floor,
    essenceMultiplier: FLOORS[floor].essenceMultiplier,
    repaintColors,
    paintTiers: paintTiersFor(repaintColors),
    pet: runPetConfig(pet),
  };
}
