import type {
  AttackDefinition,
  BaseColor,
  Color,
  DieDefinition,
  EncounterSlot,
  EndlessConfig,
  EnemyDefinition,
  EnemyIntent,
  MixRecipe,
  RunConfig,
  RunRevives,
  TertiaryColor,
} from '../engine/types';
import { STARTING_ATTACKS } from './attacks';
import { CHARACTERS, type CharacterId } from './characters';
import { MAX_POOL_SIZE, PLAYER_MAX_HP, STATUS_CONFIG } from './balance';
import { BASE_COLORS, isTertiaryColor, MIX_RECIPES, paintTiersFor, RAINBOW_REPAINT_CHANCE, SECONDARY_COLORS, TERTIARY_COLORS } from './colors';
import { SHOP_DICE, STARTING_DICE } from './dice';
import { ECONOMY } from './economy';
import { FLOOR_ENCOUNTERS } from './encounters';
import { ENDLESS_SCALING, endlessSlots } from './endless';
import { RUN_MAP } from './map';
import { toughened } from './enemies';
import { diePaints, VAULT_DICE, VAULT_DIE_ORDER, type VaultDieId } from './vault';
import { DEFAULT_FLOOR, FLOORS, type FloorId } from './floors';
import { runPetConfig, type PetId } from './pets';
import { runBrushConfig } from './brushes';
import { runMasteryConfig } from './mastery';

export const STARTING_GOLD = 0;
export const STARTING_DICE_CAP = 3;
export const MAX_DICE_CAP = 6;

/** A lost fight's revive for an ad watched to its reward (RULES.md §4, Reviving). */
export const AD_REVIVE = 'ad';
/** A lost fight's revive for Gems, `GEMS.perRevive` of them (RULES.md §4, Reviving). */
export const GEM_REVIVE = 'gem';
/** The ways to revive, each with the HP it gives and its uses per run. Whether one is offered is up to the UI: only the mobile app has ads and Gems. */
export const REVIVES: RunRevives = { [AD_REVIVE]: { hp: 5, uses: 1 }, [GEM_REVIVE]: { hp: 6, uses: 1 } };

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
    map: RUN_MAP,
    endless: endlessConfig(DEFAULT_FLOOR),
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
    rainbowRepaintChance: RAINBOW_REPAINT_CHANCE,
    pet: null,
    secondaryColors: SECONDARY_COLORS,
    brushes: runBrushConfig(),
    mastery: runMasteryConfig(),
    revives: REVIVES,
  };
}

/**
 * A Floor's encounter table with its enemy scaling applied to every group, and its Stain count
 * on every Stain intent (Floor 1 is unchanged).
 */
export function floorEncounters(floor: FloorId): readonly EncounterSlot[] {
  return scaledForFloor(FLOOR_ENCOUNTERS[floor], floor);
}

/** A Floor's Endless fights (RULES.md §4, Endless Mode), with the Floor's enemy scaling and Stain count under Endless's own climb. */
export function endlessConfig(floor: FloorId): EndlessConfig {
  return { slots: scaledForFloor(endlessSlots(floor), floor), ...ENDLESS_SCALING };
}

function scaledForFloor(table: readonly EncounterSlot[], floor: FloorId): readonly EncounterSlot[] {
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

/**
 * The run's mixes: those whose inputs can be rolled or mixed from `colors` (so a Tertiary needs its
 * Secondary input to be mixable first), with a Tertiary recipe only when its color is `open`.
 */
export function runRecipes(
  recipes: readonly MixRecipe[],
  colors: readonly Color[],
  open: readonly TertiaryColor[],
): MixRecipe[] {
  const allowed = recipes.filter((r) => !isTertiaryColor(r.output) || open.includes(r.output));
  const makeable = new Set<Color>(colors);
  let chosen: MixRecipe[] = [];
  for (;;) {
    const next = allowed.filter((r) => r.inputs.every((c) => makeable.has(c)));
    if (next.length === chosen.length) return chosen;
    chosen = next;
    for (const r of next) makeable.add(r.output);
  }
}

/** Whether every paint a die needs (its base faces, and the inputs of its mixed faces) is in `colors`. */
export function dieAvailable(die: DieDefinition, colors: readonly BaseColor[]): boolean {
  return diePaints(die).every((c) => colors.includes(c));
}

/**
 * Whether every color a spell costs can be rolled with only `colors` unlocked, or mixed with
 * `recipes` (only those whose inputs can be made from `colors`, two steps included, count).
 */
export function spellAvailable(attack: AttackDefinition, recipes: readonly MixRecipe[], colors: readonly Color[]): boolean {
  const mixable = runRecipes(recipes, colors, TERTIARY_COLORS);
  return (Object.keys(attack.cost) as Color[]).every((c) => colors.includes(c) || mixable.some((r) => r.output === c));
}

/**
 * The run config for a character on a Floor with the given paints unlocked
 * (RULES.md §4): the character's starting dice and max HP, the Floor's enemy
 * scaling and Essence multiplier, and only the shop dice, repaint colors, mixes,
 * and spells those paints allow. The character's own dice count as unlocked, so
 * its spells are always there. Vault dice unlocked with Essence (`unlockedDice`)
 * join the shop's dice once their paints are unlocked too. The run's pet (if any) rides along.
 * A Tertiary color's mix (and spells that cost it) is in the run only once it's open
 * (`unlockedTertiaries`) and its inputs can be made.
 * Rainbow (`rainbowUnlocked`, Floor 10 cleared) is rolled for only once it's unlocked: until then, no draw is made for it.
 * The defaults (Floor 1, every color, Tertiary ones and Rainbow included, no vault dice, no pet) are the full game.
 */
export function runConfigFor(
  characterId: CharacterId,
  floor: FloorId = DEFAULT_FLOOR,
  unlockedColors: readonly BaseColor[] = BASE_COLORS,
  unlockedDice: readonly VaultDieId[] = [],
  pet: PetId | null = null,
  unlockedTertiaries: readonly TertiaryColor[] = TERTIARY_COLORS,
  rainbowUnlocked = true,
): RunConfig {
  const character = CHARACTERS[characterId];
  const config = defaultRunConfig();
  const own = new Set<BaseColor>([...unlockedColors, ...character.dice.flatMap((d) => diePaints(d))]);
  const colors = BASE_COLORS.filter((c) => own.has(c));
  const repaintColors = BASE_COLORS.filter((c) => unlockedColors.includes(c));
  const recipes = runRecipes(config.battle.recipes, colors, unlockedTertiaries);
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
    endless: endlessConfig(floor),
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
    ...(!rainbowUnlocked && { rainbowRepaintChance: 0, map: config.map && { ...config.map, rareEvent: null } }),
    pet: runPetConfig(pet),
  };
}
