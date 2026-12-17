import { STARTING_ATTACKS } from '../data/attacks';
import { FLOOR_ENCOUNTERS } from '../data/encounters';
import { ENEMIES } from '../data/enemies';
import { FLOOR_ORDER, paintUnlockFloor, type CollectablePaint, type FloorId } from '../data/floors';
import { TRANSPARENT, type SpriteSheet } from '../data/sprites';
import type { AttackDefinition, EnemyDefinition } from '../engine';

/**
 * A sprite's idle shape in one flat `--border` color, for what the Journal keeps hidden (an unmet enemy,
 * a locked character): not even the page's markup shows its paints.
 */
export function silhouette({ frames }: SpriteSheet<'idle'>): SpriteSheet<'idle'> {
  const idle = frames.idle.map((row) => [...row].map((c) => (c === TRANSPARENT ? c : '#')).join(''));
  return { palette: { '#': 'var(--border)' }, frames: { idle } };
}

/** The enemies that first appear on one Floor. */
export interface FloorEnemies {
  floor: FloorId;
  enemies: readonly EnemyDefinition[];
}

/**
 * The Bestiary's groups: every enemy once, under the first Floor whose encounters have it, in base
 * form (the tables hold Act 3's toughened copies too). The tutorial's enemies are in no table, so
 * they're left out.
 */
export function enemiesByFloor(): FloorEnemies[] {
  const listed = new Set<string>();
  return FLOOR_ORDER.map((floor) => {
    const here = new Set(FLOOR_ENCOUNTERS[floor].flatMap((slot) => slot.groups.flatMap((group) => group.map((e) => e.id))));
    const enemies = Object.values<EnemyDefinition>(ENEMIES).filter((e) => here.has(e.id) && !listed.has(e.id));
    for (const { id } of enemies) listed.add(id);
    return { floor, enemies };
  }).filter((group) => group.enemies.length > 0);
}

/** The Floor to clear before a spell can join a run (0: none): the latest one the paints it costs need. */
export function spellUnlockFloor(attack: Pick<AttackDefinition, 'cost'>): number {
  return Math.max(...Object.keys(attack.cost).map((color) => paintUnlockFloor(color as CollectablePaint)));
}

/** Every spell, the ones open from the start first, then by the Floor they need. */
export function spellsByFloor(): AttackDefinition[] {
  return [...STARTING_ATTACKS].sort((a, b) => spellUnlockFloor(a) - spellUnlockFloor(b));
}
