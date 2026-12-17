import type { BattleEvent, BattleStats, Color, RunAction, RunState, RunStats } from './types';

export function emptyBattleStats(): BattleStats {
  return { hpLost: 0, mixes: 0, upgradedCasts: 0, burnThisTurn: [] };
}

/** A new run's stats. It's already on turn 1: `createRun` rolls fight 1's dice, which `foldStats` never sees. */
export function emptyRunStats(): RunStats {
  return { turns: 1, colorsSpent: {}, mixes: 0, blockGained: 0, shopGoldSpent: 0, diceBought: 0, capUpgrades: 0, battle: emptyBattleStats() };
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
  for (const event of events) {
    switch (event.type) {
      case 'mixed':
        colorsSpent = addColors(colorsSpent, event.inputs);
        mixes += 1;
        battle = { ...battle, mixes: battle.mixes + 1 };
        break;
      case 'triggered':
        if (before.upgradedSpells.includes(event.attackId)) battle = { ...battle, upgradedCasts: battle.upgradedCasts + 1 };
        break;
      case 'echoed':
        // Echo Cast's copy is a cast of its own: a `+` one when it's in its `+` form (RULES.md §2).
        if (event.upgraded) battle = { ...battle, upgradedCasts: battle.upgradedCasts + 1 };
        break;
      case 'blockGained':
        if (event.target === 'player') blockGained += event.amount;
        break;
      case 'damaged':
        if (event.target === 'player') battle = { ...battle, hpLost: battle.hpLost + event.amount };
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
        battle = { ...battle, burnThisTurn: [] };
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
  return { turns, colorsSpent, mixes, blockGained, shopGoldSpent, diceBought, capUpgrades, battle };
}
