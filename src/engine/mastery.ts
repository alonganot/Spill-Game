import { addToEffects, healPerDefeat } from './brushes';
import type {
  BattleEvent,
  BattleState,
  CleanColor,
  Color,
  Effect,
  MasteryAmounts,
  MasteryDropLimit,
  MasteryDrops,
  MasteryGain,
  MasteryLevel,
  MasteryStatId,
  MasteryTier,
  RunConfig,
  RunMasteryConfig,
  RunState,
  StatusConfig,
} from './types';

// Paint Mastery (RULES.md §4, Paint Mastery): counting a won fight's leftover paint, the levels it makes, and the stats
// that only change a number. Every number comes from the run config's Mastery (`src/data/mastery.ts`).

/** Over the limit, these tiers' drops count first. */
const TIER_ORDER: readonly MasteryTier[] = ['tertiary', 'secondary', 'base'];

/** Sums of shares (0.05 a level) without their floating-point dust. */
const tidy = (n: number) => Math.round(n * 1e6) / 1e6;

/** How many drops a fight won on `turn` counts. */
export function masteryDropLimit(turn: number, { max, fullThroughTurn, lessPerTurn, min }: MasteryDropLimit): number {
  return Math.max(min, max - lessPerTurn * Math.max(0, turn - fullThroughTurn));
}

/**
 * The drops of `pool` that count if the fight is won on `turn`, by index in ascending order: clean ones up to the turn's
 * limit, Tertiary before Secondary before base, and the oldest first within a tier.
 */
export function countedDrops(pool: readonly Color[], turn: number, rules: Pick<RunMasteryConfig, 'stats' | 'limit'>): number[] {
  const byTier = TIER_ORDER.flatMap((tier) =>
    pool.flatMap((color, i) => (color !== 'dirty' && rules.stats[color].tier === tier ? [i] : [])),
  );
  return byTier.slice(0, masteryDropLimit(turn, rules.limit)).sort((a, b) => a - b);
}

/** The level `drops` counted drops of `color` make. */
export function masteryLevel(color: CleanColor, drops: number, rules: Pick<RunMasteryConfig, 'stats' | 'thresholds'>): number {
  return Math.floor(drops / rules.thresholds[rules.stats[color].tier]);
}

/** What `level` levels of `color`'s stat add up to, never past its cap. */
export function masteryAmountAt(color: CleanColor, level: number, { stats }: Pick<RunMasteryConfig, 'stats'>): number {
  const { amountPerLevel, cap = Infinity } = stats[color];
  return Math.min(cap, tidy(level * amountPerLevel));
}

/** The colors with counted drops, in the config's order. */
function colorsIn(drops: MasteryDrops, { stats }: Pick<RunMasteryConfig, 'stats'>): CleanColor[] {
  return (Object.keys(stats) as CleanColor[]).filter((color) => (drops[color] ?? 0) > 0);
}

/** Each stat the run has levels in, in the config's order; none for a run without Mastery (the tutorial). */
export function masteryLevels(run: Pick<RunState, 'paintMastery'>, config: Pick<RunConfig, 'mastery'>): MasteryLevel[] {
  const rules = config.mastery;
  if (!rules) return [];
  return colorsIn(run.paintMastery, rules).flatMap((color) => {
    const level = masteryLevel(color, run.paintMastery[color]!, rules);
    return level > 0 ? [{ color, stat: rules.stats[color].stat, level, amount: masteryAmountAt(color, level, rules) }] : [];
  });
}

/** What each stat the run has levels in adds up to; null for a run without Mastery (the tutorial). */
export function masteryAmounts(run: Pick<RunState, 'paintMastery'>, config: Pick<RunConfig, 'mastery'>): MasteryAmounts | null {
  if (!config.mastery) return null;
  const amounts: Partial<Record<MasteryStatId, number>> = {};
  for (const { stat, amount } of masteryLevels(run, config)) amounts[stat] = amount;
  return amounts;
}

/** One stat's amount; 0 without levels in it, or without Mastery. */
export function masteryAmount(amounts: MasteryAmounts | null | undefined, stat: MasteryStatId): number {
  return amounts?.[stat] ?? 0;
}

/**
 * What winning the current fight adds to the run's Mastery, beside `victoryGold`: the drops that count and the levels they
 * make. Null without Mastery, or when the current fight isn't won.
 */
export function masteryGain(run: Pick<RunState, 'paintMastery' | 'battle'>, config: Pick<RunConfig, 'mastery'>): MasteryGain | null {
  const rules = config.mastery;
  const { battle } = run;
  if (!rules || battle?.phase !== 'victory') return null;
  const counted = countedDrops(battle.pool, battle.turn, rules);
  const drops: Partial<Record<CleanColor, number>> = {};
  for (const i of counted) {
    const color = battle.pool[i] as CleanColor;
    drops[color] = (drops[color] ?? 0) + 1;
  }
  const levelUps = colorsIn(drops, rules).flatMap((color) => {
    const had = run.paintMastery[color] ?? 0;
    const from = masteryLevel(color, had, rules);
    const to = masteryLevel(color, had + drops[color]!, rules);
    return to > from ? [{ color, stat: rules.stats[color].stat, from, to }] : [];
  });
  return { limit: masteryDropLimit(battle.turn, rules.limit), counted, drops, levelUps };
}

/** The run with a won fight's `gain` added. Health's new levels raise max HP and HP at once. */
export function addMasteryGain(run: RunState, gain: MasteryGain | null, config: Pick<RunConfig, 'mastery'>): RunState {
  const rules = config.mastery;
  if (!rules || !gain || gain.counted.length === 0) return run;
  const paintMastery = { ...run.paintMastery };
  for (const color of colorsIn(gain.drops, rules)) paintMastery[color] = (paintMastery[color] ?? 0) + gain.drops[color]!;
  const next = { ...run, paintMastery };
  const health = masteryAmount(masteryAmounts(next, config), 'health') - masteryAmount(masteryAmounts(run, config), 'health');
  return health > 0 ? { ...next, maxHp: next.maxHp + health, hp: next.hp + health } : next;
}

/** The fight's status rules with Malice, Winter, and Amp Power, so everything that reads them (tooltips too) agrees. */
export function masteryStatusConfig(status: StatusConfig, amounts: MasteryAmounts | null): StatusConfig {
  return {
    ...status,
    curseBonus: status.curseBonus + masteryAmount(amounts, 'malice'),
    chillMultiplier: Math.max(0, tidy(status.chillMultiplier - masteryAmount(amounts, 'winter'))),
    ampMultiplier: status.ampMultiplier + masteryAmount(amounts, 'amp_power'),
  };
}

/** The status rules for enemies' ticks with Inferno: each enemy Burn stack deals more. */
export function infernoStatusConfig(status: StatusConfig, amounts: MasteryAmounts | null | undefined): StatusConfig {
  return { ...status, burnDamage: status.burnDamage + masteryAmount(amounts, 'inferno') };
}

/** A spell's effects with Power and Venom, added after Amped and a charged Hum have multiplied them (like Palette Knife). */
export function masterySpellEffects(effects: readonly Effect[], amounts: MasteryAmounts | null | undefined): readonly Effect[] {
  return addToEffects(effects, { damage: masteryAmount(amounts, 'power'), poison: masteryAmount(amounts, 'venom') });
}

/** Vampirism: heals you for each enemy defeated between `before` and `after`, when and how Siphon Brush does. */
export function vampirismHeal(before: BattleState, after: BattleState, amounts: MasteryAmounts | null | undefined, events: BattleEvent[]): BattleState {
  return healPerDefeat(before, after, masteryAmount(amounts, 'vampirism'), events);
}
