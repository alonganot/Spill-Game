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

/** `effects` with an amount added to each damage effect, Block effect (its clean amount too), and Poison effect. */
export function addToEffects(
  effects: readonly Effect[],
  { damage = 0, block = 0, poison = 0 }: { damage?: number; block?: number; poison?: number },
): readonly Effect[] {
  if (damage === 0 && block === 0 && poison === 0) return effects;
  return effects.map((effect): Effect => {
    switch (effect.type) {
      case 'damage':
        return { ...effect, amount: effect.amount + damage };
      case 'block':
        return effect.cleanAmount === undefined
          ? { ...effect, amount: effect.amount + block }
          : { ...effect, amount: effect.amount + block, cleanAmount: effect.cleanAmount + block };
      case 'poison':
        return { ...effect, stacks: effect.stacks + poison };
      default:
        return effect;
    }
  });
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
  const has = (type: Effect['type']) => effects.some((e) => e.type === type);
  // In the Brushes' own order, so the log reads the same whatever the spell's effect order.
  const acted: BrushId[] = [];
  if (damage !== 0 && has('damage')) acted.push('palette_knife');
  if (block !== 0 && has('block')) acted.push('gesso_brush');
  if (poison !== 0 && has('poison')) acted.push('stippling_brush');
  return { effects: addToEffects(effects, { damage, block, poison }), acted };
}

/**
 * Heals you `per` HP for each enemy defeated between `before` and `after` (one step of the fight), never above max HP,
 * and never once you're down. `acted` is called for each defeat, before its heal. With no new defeat, `after` as it is.
 */
export function healPerDefeat(
  before: BattleState,
  after: BattleState,
  per: number,
  events: BattleEvent[],
  acted?: (enemy: number) => void,
): BattleState {
  if (per <= 0 || isDefeated(after.player)) return after;
  let player = after.player;
  after.enemies.forEach((enemy, i) => {
    const was = before.enemies[i];
    if (!was || isDefeated(was) || !isDefeated(enemy)) return;
    acted?.(i);
    const amount = Math.min(per, player.maxHp - player.hp);
    if (amount > 0) {
      events.push({ type: 'healed', target: 'player', amount });
      player = { ...player, hp: player.hp + amount };
    }
  });
  return player === after.player ? after : { ...after, player };
}

/** Siphon Brush (RULES.md §4, Brushes): `healPerDefeat` with its heal; without it, `after` as it is. */
export function siphonHeal(before: BattleState, after: BattleState, brushes: Owned, events: BattleEvent[]): BattleState {
  const per = brushNumbers(brushes, 'siphon_brush')?.healPerKill ?? 0;
  return healPerDefeat(before, after, per, events, (enemy) => events.push({ type: 'brushActed', brush: 'siphon_brush', enemy }));
}
