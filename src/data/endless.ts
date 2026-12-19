import type { EncounterSlot, EndlessConfig, EnemyDefinition } from '../engine/types';
import { FLOOR_ENCOUNTERS, late } from './encounters';
import { arenaFor, FLOOR_ORDER, type FloorId } from './floors';

/**
 * Endless Mode's climb (RULES.md §4): what each Endless fight adds to its enemies' max HP and power
 * (Attack, Block, Poison, Heal), on top of Act 3's and the Floor's scaling. It has no cap, while the
 * player's dice and upgrades do, so every run ends. On the map (Milestone 22) it climbs per Endless step, and each
 * Endless map's Boss counts `bossExtraSteps` more (a first guess, tuned in 22.4). Tuned with the balance sim (50 seeds): the bot's winning runs
 * end at a median of fight 19-21 on Floors 1-4; half this climb let them reach 25-28 on Floors 1-3.
 */
export const ENDLESS_SCALING: Omit<EndlessConfig, 'slots'> = { hpPerFight: 0.1, powerPerFight: 0.08, bossExtraSteps: 3 };

const LAST_ACT = 3;

const groupKey = (group: readonly EnemyDefinition[]) => group.map((e) => e.id).join('+');

/**
 * The fights Endless repeats on a Floor, before any scaling: Act 3's pattern, each slot open to every Act 3
 * group of its kind from this Floor and the earlier ones of its Arena, so nothing from a later Floor
 * is spoiled. The first Floor of an Arena has one Act 3 boss, so its Act 2 boss joins it, toughened like Act 3.
 */
export function endlessSlots(floor: FloorId): readonly EncounterSlot[] {
  const floors = FLOOR_ORDER.filter((f) => f <= floor && arenaFor(f) === arenaFor(floor));
  const lastAct = (f: FloorId) => FLOOR_ENCOUNTERS[f].filter((slot) => slot.act === LAST_ACT);
  const pool = (kind: EncounterSlot['kind']) => {
    const groups = floors.flatMap((f) => lastAct(f).filter((slot) => slot.kind === kind).flatMap((slot) => slot.groups));
    // Earlier Floors share some groups with later ones: each is in the pool once.
    const distinct = new Map(groups.map((g) => [groupKey(g), g]));
    if (kind === 'boss' && distinct.size === 1) {
      const act2 = FLOOR_ENCOUNTERS[floor].find((slot) => slot.kind === 'boss' && slot.act === LAST_ACT - 1)!.groups[0]!;
      distinct.set(groupKey(act2), act2.map(late));
    }
    return [...distinct.values()];
  };
  return lastAct(floor).map(({ kind, act }) => ({ kind, act, groups: pool(kind) }));
}
