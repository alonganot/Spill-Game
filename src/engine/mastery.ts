import { addToEffects, healPerDefeat } from './brushes';
import { createSeededRng } from './rng';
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
  MasteryRules,
  MasteryStatId,
  MasteryTier,
  RunConfig,
  RunMasteryConfig,
  RunState,
  StatusConfig,
} from './types';

// Paint Mastery (RULES.md §4, Paint Mastery): drawing the run's colors, counting a won fight's leftover paint, the levels
// it makes, and the stats that only change a number. Every number comes from the run config's Mastery (`src/data/mastery.ts`).

/** Over the limit, these tiers' drops count first. */
const TIER_ORDER: readonly MasteryTier[] = ['tertiary', 'secondary', 'base'];

/** Keeps the draw's RNG stream apart from the run's and the map's, which the same seed starts. */
const COLOR_STREAM = 0x51a7e55;

/** Sums of shares (0.05 a level) without their floating-point dust. */
const tidy = (n: number) => Math.round(n * 1e6) / 1e6;

/** The clean colors a run can roll or mix: the unlocked paints, those on the character's own dice, and what they make. */
function makeableColors({ battle, repaintColors, startingDice }: RunConfig): ReadonlySet<Color> {
  return new Set<Color>([...repaintColors, ...startingDice.flatMap((d) => d.faces), ...battle.recipes.map((r) => r.output)]);
}

/**
 * The colors this run can master (RULES.md §4, Paint Mastery), drawn from `seed` alone, so the run's own draws stay as they
 * are. Each tier gives its share of the ones the run can make; what a tier is short of comes from the next one down, and
 * from Secondary last of all. In the config's order; none without Mastery.
 */
export function drawMasteryColors(config: RunConfig, seed: number): CleanColor[] {
  const rules = config.mastery;
  if (!rules) return [];
  const rng = createSeededRng((seed ^ COLOR_STREAM) >>> 0);
  const makeable = makeableColors(config);
  const all = Object.keys(rules.stats) as CleanColor[];
  const drawn = new Set<CleanColor>();
  let owed = 0;
  const take = (tier: MasteryTier, count: number) => {
    const left = all.filter((c) => rules.stats[c].tier === tier && makeable.has(c) && !drawn.has(c));
    for (owed += count; owed > 0 && left.length > 0; owed--) drawn.add(left.splice(Math.floor(rng() * left.length), 1)[0]!);
  };
  for (const tier of TIER_ORDER) take(tier, rules.draw[tier]);
  take('secondary', 0);
  return all.filter((c) => drawn.has(c));
}

/** The Mastery rules with the run's own colors; null for a run without Mastery (the tutorial). */
export function masteryRules(run: Pick<RunState, 'masteryColors'>, config: Pick<RunConfig, 'mastery'>): MasteryRules | null {
  return config.mastery && { ...config.mastery, colors: run.masteryColors };
}

/** How many drops a fight won on `turn` counts. */
export function masteryDropLimit(turn: number, { max, fullThroughTurn, lessPerTurn, min }: MasteryDropLimit): number {
  return Math.max(min, max - lessPerTurn * Math.max(0, turn - fullThroughTurn));
}

/** Whether `color` can level up at all: any paint but Dirty and Rainbow (RULES.md §4, Paint Mastery). */
export function canMaster(color: Color): color is CleanColor {
  return color !== 'dirty' && color !== 'rainbow';
}

/**
 * The drops of `pool` that count if the fight is won on `turn`, by index in ascending order: those of the run's Mastery
 * colors, up to the turn's limit, Tertiary before Secondary before base, and the oldest first within a tier.
 */
export function countedDrops(pool: readonly Color[], turn: number, rules: Pick<MasteryRules, 'stats' | 'limit' | 'colors'>): number[] {
  const byTier = TIER_ORDER.flatMap((tier) =>
    pool.flatMap((color, i) => (canMaster(color) && rules.colors.includes(color) && rules.stats[color].tier === tier ? [i] : [])),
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
export function masteryGain(run: Pick<RunState, 'masteryColors' | 'paintMastery' | 'battle'>, config: Pick<RunConfig, 'mastery'>): MasteryGain | null {
  const rules = masteryRules(run, config);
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
