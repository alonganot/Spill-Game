import { drawDaily, type DailyCatalog, type DailyDraw, type DayKey } from '../engine/daily';
import type { EncounterSlot, EconomyConfig, EnemyDefinition, EnemyIntent, RunConfig, StageKind } from '../engine/types';
import { CHARACTER_ORDER, type CharacterId } from './characters';
import { STANDARD_DIE } from './dice';
import { unlockedColorsFor, unlockedTertiariesFor, type FloorId } from './floors';
import { PET_ORDER, PETS, type PetId } from './pets';

/** A Daily Challenge modifier (RULES.md §4, Daily Challenge). Saved with the run, so an id never changes its meaning. */
export type DailyModifierId =
  | 'thinCanvas'
  | 'inkStorm'
  | 'boomTown'
  | 'headStart'
  | 'brittle'
  | 'thickPaint'
  | 'wildfire'
  | 'smallPalette';

/** The modifiers' numbers, agreed in RULES.md §4 and checked with the balance sim. */
export const DAILY_NUMBERS = {
  thinCanvas: { hpScale: 0.5, extraDice: 1, extraDiceCap: 1 },
  /**
   * The added Stain turns this many faces on every Floor. As every enemy's second action and with no extra die,
   * the bot won 0 of 450 Floor 1 runs (50 seeds per character), since the Dirty faces pile up for the whole run.
   */
  inkStorm: { stainFaces: 1, extraDice: 1 },
  boomTown: { goldScale: 2, priceScale: 1.5 },
  headStart: { startingGold: 80, fightGoldScale: 0.5 },
  brittle: { enemyHpScale: 0.65, enemyHitScale: 1.35 },
  thickPaint: { enemyHpScale: 1.3, enemyHitScale: 0.8 },
  wildfire: { burnScale: 2 },
  smallPalette: { poolSizeLoss: 3, extraDice: 1 },
} as const satisfies Record<DailyModifierId, Record<string, number>>;

const N = DAILY_NUMBERS;

/** The config with every enemy of its fights changed by `change`. */
function withEnemies(config: RunConfig, change: (enemy: EnemyDefinition) => EnemyDefinition): RunConfig {
  const encounters = config.encounters.map((slot): EncounterSlot => ({ ...slot, groups: slot.groups.map((g) => g.map(change)) }));
  return { ...config, encounters };
}

/** An enemy with its max HP and what it hits you with (Attack and Poison) scaled; its Block and Heal stay. */
function reshaped(enemy: EnemyDefinition, hpScale: number, hitScale: number): EnemyDefinition {
  const intents = enemy.intents.map((i): EnemyIntent => {
    if (i.type === 'attack') return { ...i, amount: Math.round(i.amount * hitScale) };
    if (i.type === 'poison') return { ...i, stacks: Math.round(i.stacks * hitScale) };
    return i;
  });
  return { ...enemy, maxHp: Math.round(enemy.maxHp * hpScale), intents };
}

/** An enemy that also Stains, after all its own actions; one that already does is unchanged. */
function staining(enemy: EnemyDefinition): EnemyDefinition {
  if (enemy.intents.some((i) => i.type === 'stain')) return enemy;
  return { ...enemy, intents: [...enemy.intents, { type: 'stain', faces: N.inkStorm.stainFaces }] };
}

function withExtraDice(config: RunConfig, count: number): RunConfig {
  return { ...config, startingDice: [...config.startingDice, ...Array.from({ length: count }, () => STANDARD_DIE)] };
}

/** The gold won fights pay, times `scale`. */
function fightGold(economy: EconomyConfig, scale: number): Record<StageKind, number> {
  const { normal, elite, boss } = economy.goldPerWin;
  return { normal: Math.round(normal * scale), elite: Math.round(elite * scale), boss: Math.round(boss * scale) };
}

/** Every price in the shop, the price steps included, times `scale` (a Heal's amount and the choices stay). */
function shopPrices(shop: EconomyConfig['shop'], scale: number): EconomyConfig['shop'] {
  const price = (n: number) => Math.round(n * scale);
  return {
    ...shop,
    spotlightRepaintPrice: price(shop.spotlightRepaintPrice),
    draftRepaintPrice: price(shop.draftRepaintPrice),
    draftRepaintPriceStep: price(shop.draftRepaintPriceStep),
    healPrice: price(shop.healPrice),
    capPrice: price(shop.capPrice),
    capPriceStep: price(shop.capPriceStep),
    spotlightPrice: price(shop.spotlightPrice),
    draftPrice: price(shop.draftPrice),
    targetedPrice: price(shop.targetedPrice),
    targetedPriceStep: price(shop.targetedPriceStep),
    brushPrice: price(shop.brushPrice),
  };
}

function boomTown(config: RunConfig): RunConfig {
  const { goldScale, priceScale } = N.boomTown;
  const { economy } = config;
  const { normal, elite, boss } = economy.rewards;
  const reward = (r: typeof normal) => ({ ...r, gold: Math.round(r.gold * goldScale) });
  return {
    ...config,
    economy: {
      ...economy,
      goldPerWin: fightGold(economy, goldScale),
      rewards: { normal: reward(normal), elite: reward(elite), boss: reward(boss) },
      shop: shopPrices(economy.shop, priceScale),
    },
    shopDice: config.shopDice.map((offer) => ({ ...offer, price: Math.round(offer.price * priceScale) })),
  };
}

/** What each modifier changes: only the run's config, so the engine has no special cases. */
const APPLY: Readonly<Record<DailyModifierId, (config: RunConfig) => RunConfig>> = {
  thinCanvas: (config) => ({
    ...withExtraDice(config, N.thinCanvas.extraDice),
    battle: { ...config.battle, playerMaxHp: Math.ceil(config.battle.playerMaxHp * N.thinCanvas.hpScale) },
    startingDiceCap: config.startingDiceCap + N.thinCanvas.extraDiceCap,
  }),
  inkStorm: (config) => withEnemies(withExtraDice(config, N.inkStorm.extraDice), staining),
  boomTown,
  headStart: (config) => ({
    ...config,
    startingGold: N.headStart.startingGold,
    economy: { ...config.economy, goldPerWin: fightGold(config.economy, N.headStart.fightGoldScale) },
  }),
  brittle: (config) => withEnemies(config, (e) => reshaped(e, N.brittle.enemyHpScale, N.brittle.enemyHitScale)),
  thickPaint: (config) => withEnemies(config, (e) => reshaped(e, N.thickPaint.enemyHpScale, N.thickPaint.enemyHitScale)),
  wildfire: (config) => {
    const { status } = config.battle;
    return { ...config, battle: { ...config.battle, status: { ...status, burnDamage: status.burnDamage * N.wildfire.burnScale } } };
  },
  smallPalette: (config) => ({
    ...withExtraDice(config, N.smallPalette.extraDice),
    battle: { ...config.battle, maxPoolSize: config.battle.maxPoolSize - N.smallPalette.poolSizeLoss },
  }),
};

/** A daily run's config: its modifier on top of the usual one, and no Endless Mode to go on to. */
export function dailyConfig(config: RunConfig, modifier: DailyModifierId): RunConfig {
  return { ...APPLY[modifier](config), endless: null };
}

/**
 * The modifiers in play, in draw order. Adding, removing, or reordering one changes the days still to come
 * (and today's, for anyone who hasn't started it); a saved run keeps the one it started with.
 */
export const DAILY_MODIFIERS: readonly DailyModifierId[] = [
  'thinCanvas',
  'inkStorm',
  'boomTown',
  'headStart',
  'brittle',
  'thickPaint',
  'wildfire',
  'smallPalette',
];

export function isDailyModifierId(value: unknown): value is DailyModifierId {
  return typeof value === 'string' && Object.hasOwn(DAILY_NUMBERS, value);
}

/** Each weekday's Floor, Monday first: it climbs over the week. */
export const WEEKDAY_FLOORS: readonly FloorId[] = [1, 2, 3, 4, 5, 6, 7];

/** Pets a modifier never comes with: Prism Beetle on Small Palette's pool of 7 would leave 5 drops. */
const PET_CLASHES: Readonly<Partial<Record<DailyModifierId, readonly PetId[]>>> = { smallPalette: ['prism_beetle'] };

/**
 * The pets a day can bring: every one whose paint its Floor has (Cinder needs Gold, Snare the Tertiary Yellow),
 * besides the modifier's clashes. A new pet changes the days still to come, like a new modifier.
 */
export function dailyPets(modifier: DailyModifierId, floor: FloorId): readonly PetId[] {
  const paints: readonly string[] = [...unlockedColorsFor(floor - 1), ...unlockedTertiariesFor(floor - 1)];
  return PET_ORDER.filter((id) => {
    const { requiredColor } = PETS[id];
    return (requiredColor === undefined || paints.includes(requiredColor)) && !PET_CLASHES[modifier]?.includes(id);
  });
}

/**
 * The characters a day can bring: every one but the Spillmaster (Milestone 32), who is unbalanced by design and
 * starts with Rainbow, which dailies never have. Adding one here changes every day still to come.
 */
export const DAILY_CHARACTERS: readonly CharacterId[] = CHARACTER_ORDER.filter((id) => id !== 'spillmaster');

export const DAILY_CATALOG: DailyCatalog<CharacterId, DailyModifierId, FloorId, PetId> = {
  characters: DAILY_CHARACTERS,
  modifiers: DAILY_MODIFIERS,
  weekdayFloors: WEEKDAY_FLOORS,
  petsFor: dailyPets,
};

/** The Daily Challenge of `day`: its character, modifier, Floor, and pet. */
export function dailyFor(day: DayKey): DailyDraw<CharacterId, DailyModifierId, FloorId, PetId> {
  return drawDaily(day, DAILY_CATALOG);
}
