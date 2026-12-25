import { isDefeated } from './combat';
import type { BattleEvent, BattleStats, Color, RunAction, RunState, RunStats, RunTally } from './types';

export const EMPTY_TALLY: RunTally = { met: {}, defeated: {}, casts: {}, mixes: {}, gold: 0, damage: 0, poison: 0 };

export function emptyBattleStats(): BattleStats {
  return { hpLost: 0, mixes: 0, upgradedCasts: 0, burnThisTurn: [], spellHitThisTurn: [], colorsMixed: [], facesCleaned: {} };
}

/**
 * A new run's stats. A run without a map is already on turn 1: `createRun` rolls fight 1's dice, which `foldStats`
 * never sees. A map run starts on the map (`onMap`), so choosing its first node rolls them, and `foldStats` counts that.
 */
export function emptyRunStats(onMap = false): RunStats {
  return { turns: onMap ? 0 : 1, colorsSpent: {}, mixes: 0, blockGained: 0, shopGoldSpent: 0, diceBought: 0, capUpgrades: 0, battle: emptyBattleStats(), tally: EMPTY_TALLY };
}

/** `pool` minus `rest`, counted by color: what an action took out of the pool. */
function removedColors(pool: readonly Color[], rest: readonly Color[]): Color[] {
  const left = [...rest];
  const removed: Color[] = [];
  for (const color of pool) {
    const at = left.indexOf(color);
    if (at >= 0) left.splice(at, 1);
    else removed.push(color);
  }
  return removed;
}

/**
 * The pool right after a spell's cost was paid (`after` is the pool once its effects are done):
 * Tidal Recycle's drops taken back out, or, for Reroll, the drops it threw away plus the Dirty ones.
 */
function poolAfterCost(before: readonly Color[], after: readonly Color[], events: readonly BattleEvent[]): readonly Color[] {
  const reroll = events.find((e) => e.type === 'rerolled');
  if (reroll?.type === 'rerolled') return [...reroll.thrown, ...before.filter((c) => c === 'dirty')];
  const recycled = events.flatMap((e) => (e.type === 'recycled' ? e.added : []));
  return recycled.length > 0 ? removedColors(after, recycled) : after;
}

function addColors(spent: RunStats['colorsSpent'], colors: readonly Color[]): RunStats['colorsSpent'] {
  if (colors.length === 0) return spent;
  const next = { ...spent };
  for (const color of colors) next[color] = (next[color] ?? 0) + 1;
  return next;
}

function addCounts(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>>): Record<string, number> {
  const sum = { ...a };
  for (const [id, n] of Object.entries(b)) sum[id] = (sum[id] ?? 0) + n;
  return sum;
}

/** Two tallies added together. */
export function addTallies(a: RunTally, b: RunTally): RunTally {
  return {
    met: addCounts(a.met, b.met),
    defeated: addCounts(a.defeated, b.defeated),
    casts: addCounts(a.casts, b.casts),
    mixes: addCounts(a.mixes, b.mixes),
    gold: a.gold + b.gold,
    damage: a.damage + b.damage,
    poison: a.poison + b.poison,
  };
}

/**
 * Adds one step of a run to its tally (RULES.md §4, Journal): a successful action, or, with `before`
 * null, the run's start, whose first fight `foldStats` never sees.
 */
export function tallyStep(tally: RunTally, before: RunState | null, after: RunState, events: readonly BattleEvent[]): RunTally {
  const met: Record<string, number> = {};
  const defeated: Record<string, number> = {};
  const casts: Record<string, number> = {};
  const mixes: Record<string, number> = {};
  let damage = 0;
  let poison = 0;
  const count = (counts: Record<string, number>, id: string) => {
    counts[id] = (counts[id] ?? 0) + 1;
  };

  if (!before?.battle && after.battle) {
    for (const enemy of after.stages[after.stageIndex]?.enemies ?? []) count(met, enemy.id);
  }
  if (before?.battle && after.battle) {
    const enemies = before.stages[before.stageIndex]?.enemies ?? [];
    enemies.forEach(({ id }, i) => {
      const [was, is] = [before.battle!.enemies[i], after.battle!.enemies[i]];
      if (was && is && !isDefeated(was) && isDefeated(is)) count(defeated, id);
    });
  }
  for (const event of events) {
    if (event.type === 'triggered' || event.type === 'echoed') count(casts, event.attackId);
    else if (event.type === 'mixed') count(mixes, event.output);
    else if (event.type === 'damaged' && event.target === 'enemy') damage += event.amount;
    else if (event.type === 'statusApplied' && event.target === 'enemy' && event.status === 'poison') poison += event.stacks;
  }
  // Gold spent in a shop only goes down, so every rise is gold gained (an event's choice counts what it nets). Suds's fee comes out of a win's
  // gold, so it's added back: the win's gold counts in full (RULES.md §4, Pets).
  const fees = events.reduce((sum, e) => (e.type === 'petFee' ? sum + e.amount : sum), 0);
  const gold = before ? Math.max(0, after.gold - before.gold + fees) : 0;
  return addTallies(tally, { met, defeated, casts, mixes, gold, damage, poison });
}

/**
 * Adds one successful action to the run's stats (RULES.md §4, Achievements). Pure: a replayed
 * run rebuilds the same stats from its actions. A fight's counters restart when it begins.
 */
export function foldStats(before: RunState, after: RunState, action: RunAction, events: readonly BattleEvent[]): RunStats {
  const stats = before.stats;
  let battle = before.battle === null && after.battle !== null ? emptyBattleStats() : stats.battle;
  let { turns, colorsSpent, mixes, blockGained, shopGoldSpent, diceBought, capUpgrades } = stats;

  if (action.type === 'battle' && action.action.type === 'trigger' && before.battle && after.battle) {
    // Only the spell's cost is spent: paint Reroll throws away or Tidal Recycle adds isn't.
    const paid = poolAfterCost(before.battle.pool, after.battle.pool, events);
    colorsSpent = addColors(colorsSpent, removedColors(before.battle.pool, paid));
  }
  const casting = action.type === 'battle' && action.action.type === 'trigger';
  /** The spell resolving, while it's in its `+` form (Echo Cast's copy takes over from Echo Cast). */
  let upgradedCast: string | null = null;
  for (const event of events) {
    switch (event.type) {
      case 'mixed':
        colorsSpent = addColors(colorsSpent, event.inputs);
        mixes += 1;
        battle = {
          ...battle,
          mixes: battle.mixes + 1,
          colorsMixed: battle.colorsMixed.includes(event.output) ? battle.colorsMixed : [...battle.colorsMixed, event.output],
        };
        break;
      case 'triggered':
        upgradedCast = before.upgradedSpells.includes(event.attackId) ? event.attackId : null;
        if (upgradedCast !== null) battle = { ...battle, upgradedCasts: battle.upgradedCasts + 1 };
        break;
      case 'echoed':
        // Echo Cast's copy is a cast of its own: a `+` one when it's in its `+` form (RULES.md §2).
        upgradedCast = event.upgraded ? event.attackId : null;
        if (event.upgraded) battle = { ...battle, upgradedCasts: battle.upgradedCasts + 1 };
        break;
      case 'blockGained':
        if (event.target === 'player') blockGained += event.amount;
        break;
      case 'damaged':
        if (event.target === 'player') battle = { ...battle, hpLost: battle.hpLost + event.amount };
        else if (casting && event.enemy !== undefined && !battle.spellHitThisTurn.includes(event.enemy)) {
          battle = { ...battle, spellHitThisTurn: [...battle.spellHitThisTurn, event.enemy] };
        }
        break;
      case 'cleaned':
        if (casting && upgradedCast !== null) {
          battle = { ...battle, facesCleaned: { ...battle.facesCleaned, [upgradedCast]: (battle.facesCleaned[upgradedCast] ?? 0) + 1 } };
        }
        break;
      case 'statusApplied':
        if (event.status === 'burn' && event.target === 'enemy' && event.enemy !== undefined) {
          const burnThisTurn = [...battle.burnThisTurn];
          burnThisTurn[event.enemy] = (burnThisTurn[event.enemy] ?? 0) + event.stacks;
          battle = { ...battle, burnThisTurn };
        }
        break;
      case 'rolled':
        turns += 1;
        battle = { ...battle, burnThisTurn: [], spellHitThisTurn: [] };
        break;
      default:
        break;
    }
  }

  if (before.phase === 'shop') {
    shopGoldSpent += Math.max(0, before.gold - after.gold);
    if (action.type === 'buyDie') diceBought += 1;
    if (action.type === 'buyCapUpgrade') capUpgrades += 1;
  }
  return { turns, colorsSpent, mixes, blockGained, shopGoldSpent, diceBought, capUpgrades, battle, tally: tallyStep(stats.tally, before, after, events) };
}
