import { isDefeated } from './combat';
import type {
  BattleBrushes,
  BattleEvent,
  BattleState,
  BrushId,
  BrushNumbers,
  Effect,
  Rng,
  RunConfig,
  RunState,
  StatusConfig,
} from './types';

// Brush rules shared by the fight and the run (RULES.md §4, Brushes). Every number comes from the run config's
// Brushes (`BRUSH_NUMBERS` in `src/data/brushes.ts`).

type Owned = Pick<BattleBrushes, 'owned' | 'numbers'> | null | undefined;

/** Brush `id`'s numbers when it's owned, else null. */
export function brushNumbers<K extends BrushId>(brushes: Owned, id: K): BrushNumbers[K] | null {
  return brushes && brushes.owned.includes(id) ? brushes.numbers[id] : null;
}

/** Whether the run owns Brush `id`. */
export function hasBrush(brushes: Owned, id: BrushId): boolean {
  return brushNumbers(brushes, id) !== null;
}

/** The run's Brushes as a fight sees them (null for a run that has none to get). */
export function battleBrushes(run: Pick<RunState, 'brushes'>, config: Pick<RunConfig, 'brushes'>): BattleBrushes | null {
  return config.brushes ? { owned: run.brushes, numbers: config.brushes.numbers } : null;
}

/** The Brushes the run can still get, in the config's order. */
export function brushesLeft(run: Pick<RunState, 'brushes'>, config: Pick<RunConfig, 'brushes'>): BrushId[] {
  return (config.brushes?.pool ?? []).filter((id) => !run.brushes.includes(id));
}

/** One Brush the run doesn't have, drawn evenly from the run RNG; null (and no draw) once it has them all. */
export function drawBrush(run: Pick<RunState, 'brushes'>, config: Pick<RunConfig, 'brushes'>, rng: Rng): BrushId | null {
  const left = brushesLeft(run, config);
  return left.length > 0 ? left[Math.min(Math.floor(rng() * left.length), left.length - 1)]! : null;
}

/** The run with Brush `id` gained: Hake Brush raises max HP and HP at once. A Brush already owned changes nothing. */
export function gainBrush(run: RunState, config: Pick<RunConfig, 'brushes'>, id: BrushId): RunState {
  if (run.brushes.includes(id)) return run;
  const next = { ...run, brushes: [...run.brushes, id] };
  const hake = id === 'hake_brush' ? config.brushes?.numbers.hake_brush.maxHp ?? 0 : 0;
  return hake > 0 ? { ...next, maxHp: next.maxHp + hake, hp: next.hp + hake } : next;
}

/** The pool's size with these Brushes (Wide Flat holds more), on top of everything else; never below 1. */
export function brushPoolSize(poolSize: number, brushes: Owned): number {
  return Math.max(1, poolSize + (brushNumbers(brushes, 'wide_flat')?.poolSizeChange ?? 0));
}

/** A Shop price with Haggler's Brush: lowered by its share, rounded down (never below 0). Unchanged without it. */
export function shopPrice(price: number, brushes: Owned): number {
  const haggler = brushNumbers(brushes, 'hagglers_brush');
  return haggler ? Math.max(0, Math.floor(price * (1 - haggler.discount))) : price;
}

/** The status rules for enemies' ticks with Charcoal Brush: each enemy Burn stack deals more. */
export function brushStatusConfig(status: StatusConfig, brushes: Owned): StatusConfig {
  const charcoal = brushNumbers(brushes, 'charcoal_brush');
  return charcoal ? { ...status, burnDamage: status.burnDamage + charcoal.burnDamage } : status;
}

/**
 * A spell's effects with Palette Knife, Gesso, and Stippling (RULES.md §4, Brushes): each damage effect, Block effect
 * (its clean amount too), and Poison effect gets its Brush's bonus. Called after Amped and a charged Hum have multiplied
 * them, so the bonus is never multiplied. `acted` lists each Brush that added to this spell, once.
 */
export function brushSpellEffects(effects: readonly Effect[], brushes: Owned): { effects: readonly Effect[]; acted: BrushId[] } {
  const damage = brushNumbers(brushes, 'palette_knife')?.damage ?? 0;
  const block = brushNumbers(brushes, 'gesso_brush')?.block ?? 0;
  const poison = brushNumbers(brushes, 'stippling_brush')?.poison ?? 0;
  if (damage === 0 && block === 0 && poison === 0) return { effects, acted: [] };
  const acted = new Set<BrushId>();
  const changed = effects.map((effect): Effect => {
    if (effect.type === 'damage' && damage !== 0) {
      acted.add('palette_knife');
      return { ...effect, amount: effect.amount + damage };
    }
    if (effect.type === 'block' && block !== 0) {
      acted.add('gesso_brush');
      return effect.cleanAmount === undefined
        ? { ...effect, amount: effect.amount + block }
        : { ...effect, amount: effect.amount + block, cleanAmount: effect.cleanAmount + block };
    }
    if (effect.type === 'poison' && poison !== 0) {
      acted.add('stippling_brush');
      return { ...effect, stacks: effect.stacks + poison };
    }
    return effect;
  });
  // In the Brushes' own order, so the log reads the same whatever the spell's effect order.
  return { effects: changed, acted: (['palette_knife', 'gesso_brush', 'stippling_brush'] as const).filter((id) => acted.has(id)) };
}

/**
 * Siphon Brush (RULES.md §4, Brushes): heals you for each enemy defeated between `before` and `after` (one step of the
 * fight), never above max HP, and never once you're down. Without it, or with no new defeat, `after` as it is.
 */
export function siphonHeal(before: BattleState, after: BattleState, brushes: Owned, events: BattleEvent[]): BattleState {
  const per = brushNumbers(brushes, 'siphon_brush')?.healPerKill ?? 0;
  if (per <= 0 || isDefeated(after.player)) return after;
  let player = after.player;
  after.enemies.forEach((enemy, i) => {
    const was = before.enemies[i];
    if (!was || isDefeated(was) || !isDefeated(enemy)) return;
    const amount = Math.min(per, player.maxHp - player.hp);
    events.push({ type: 'brushActed', brush: 'siphon_brush', enemy: i });
    if (amount > 0) {
      events.push({ type: 'healed', target: 'player', amount });
      player = { ...player, hp: player.hp + amount };
    }
  });
  return player === after.player ? after : { ...after, player };
}
