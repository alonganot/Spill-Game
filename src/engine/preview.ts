import { applyAction, tickEnemy } from './battle';
import { isDefeated } from './combat';
import type { BattleConfig, BattleState, Color, ColorCost, EnemyState } from './types';

/*
 * What an enemy's HP bar shows it's about to lose (issue 80). It runs the fight's own code on a copy, so it can't drift
 * from what really happens: a cast (`applyAction`), then the status step (`tickEnemy`), before any enemy acts.
 */

/** HP an enemy would really lose, by source. The four amounts add up to `totalPreviewDamage`, never more than its HP. */
export interface DamagePreview {
  /** From the previewed spell, after Block (Bleed included); 0 without one. */
  directDamage: number;
  /** From the Poison tick at the end of the turn. */
  poisonDamage: number;
  /** From every Burn tick at the end of the turn, Ignite's included. */
  burnDamage: number;
  /** What Curse adds to all of the above. */
  curseBonusDamage: number;
  totalPreviewDamage: number;
  remainingHp: number;
  isLethal: boolean;
  /** The spell alone defeats it, before the end of the turn. */
  defeatedBySpell: boolean;
}

type TickConfig = Pick<BattleConfig, 'status' | 'pet' | 'brushes' | 'mastery'>;
type Losses = { direct: number; poison: number; burn: number };

const withoutCurse = <C extends TickConfig>(config: C): C => ({ ...config, status: { ...config.status, curseBonus: 0 } });

/** The HP `enemy` loses to its Poison and Burn ticks, less its first `burned` Burn ticks, which `enemy.hp` already took. */
function tickLosses(enemy: EnemyState, config: TickConfig, burned = 0): Omit<Losses, 'direct'> {
  const losses = { poison: 0, burn: 0 };
  if (isDefeated(enemy)) return losses;
  let left = enemy.hp;
  let skip = burned;
  // Ticked with HP to spare, so the skipped ticks don't use up what the rest will take.
  for (const event of tickEnemy({ ...enemy, hp: Infinity }, 0, config).events) {
    if (event.type !== 'damaged' || (event.source !== 'poison' && event.source !== 'burn')) continue;
    if (event.source === 'burn' && skip-- > 0) continue;
    const lost = Math.min(left, event.amount);
    losses[event.source] += lost;
    left -= lost;
  }
  return losses;
}

/** Splits what an enemy with `hp` really loses into its sources: `plain` is the same without Curse's bonus, and Curse is the rest. */
function split(hp: number, real: Losses, plain: Losses): DamagePreview {
  const total = real.direct + real.poison + real.burn;
  // Without Curse the enemy can live longer, and take ticks that never really come, so no share passes what its own source dealt.
  const directDamage = Math.min(plain.direct, real.direct);
  const poisonDamage = Math.min(plain.poison, real.poison);
  const burnDamage = Math.min(plain.burn, real.burn);
  return {
    directDamage,
    poisonDamage,
    burnDamage,
    curseBonusDamage: total - directDamage - poisonDamage - burnDamage,
    totalPreviewDamage: total,
    remainingHp: hp - total,
    isLethal: hp > 0 && total >= hp,
    defeatedBySpell: hp > 0 && real.direct >= hp,
  };
}

/**
 * What `enemy` loses at the end of the turn as it stands, with no spell cast. In the middle of its ticks, `burned` is how
 * many of its Burn ticks landed already.
 */
export function previewTicks(enemy: EnemyState, config: TickConfig, burned = 0): DamagePreview {
  return split(
    enemy.hp,
    { direct: 0, ...tickLosses(enemy, config, burned) },
    { direct: 0, ...tickLosses(enemy, withoutCurse(config), burned) },
  );
}

const costDrops = (cost: ColorCost): Color[] =>
  (Object.entries(cost) as [Color, number][]).flatMap(([color, count]) => Array<Color>(count).fill(color));

/** What each enemy loses to a cast, then to the end of the turn; null when the cast is refused. */
function castLosses(state: BattleState, config: BattleConfig, spellId: string, target: number): Losses[] | null {
  const spell = config.attacks.find((a) => a.id === spellId);
  if (!spell) return null;
  // Paid with exactly its cost, so a spell that still needs a mix is previewed too. What a spell does to enemies never
  // draws; only your paint and dice do (Reroll, Tidal Recycle, Sanctuary), and those aren't read here.
  const cast = applyAction({ ...state, pool: costDrops(spell.cost) }, { type: 'trigger', attackId: spellId, target }, config, () => 0);
  if (!cast.ok) return null;
  // A cast that ends the fight has no status step after it.
  const over = cast.state.phase !== 'player';
  return cast.state.enemies.map((after, i) => ({
    direct: state.enemies[i]!.hp - after.hp,
    ...(over ? { poison: 0, burn: 0 } : tickLosses(after, config)),
  }));
}

/**
 * What each enemy (by index) loses if you cast `spellId` at `target` now and end the turn. Null when it can't be cast
 * there (`castError`), whatever the pool holds. Changes nothing.
 */
export function previewSpellDamage(state: BattleState, config: BattleConfig, spellId: string, target: number): DamagePreview[] | null {
  const real = castLosses(state, config, spellId, target);
  const plain = castLosses(state, withoutCurse(config), spellId, target);
  if (!real || !plain) return null;
  return state.enemies.map((enemy, i) => split(enemy.hp, real[i]!, plain[i]!));
}
