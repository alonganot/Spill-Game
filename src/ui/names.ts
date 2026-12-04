import { t, tId } from '../i18n';
import type { AttackDefinition, Color, DieDefinition, EnemyDefinition } from '../engine';
import type { CharacterId } from '../data/characters';
import type { FloorId } from '../data/floors';
import { PLAYER_MAX_HP } from '../data/balance';
import { CHARACTERS } from '../data/characters';

// Display names for what the engine and data know only by id. The catalog test checks that every
// id in `src/data/` has its key; a test fixture's made-up id shows as the id itself.

function named(key: string, fallback: string): string {
  const text = tId(key);
  return text === key ? fallback : text;
}

/** A spell's base name, without its `+`. */
export function spellBaseName(attack: Pick<AttackDefinition, 'id'>): string {
  return named(`spell.${attack.id}.name`, attack.id);
}

/** A spell's name as plain text, `+` included for an upgraded spell ("Inferno+"). */
export function spellName(attack: Pick<AttackDefinition, 'id' | 'upgraded'>): string {
  const name = spellBaseName(attack);
  return attack.upgraded ? t('spell.upgraded', { name }) : name;
}

export function enemyName(enemy: Pick<EnemyDefinition, 'id'>): string {
  return named(`enemy.${enemy.id}.name`, enemy.id);
}

export function dieName(die: Pick<DieDefinition, 'id'>): string {
  return named(`die.${die.id}.name`, die.id);
}

export function characterName(id: CharacterId): string {
  return tId(`character.${id}.name`);
}

/** A character's one-line pitch; its HP numbers come from the data. */
export function characterDescription(id: CharacterId): string {
  const { maxHp } = CHARACTERS[id];
  return tId(`character.${id}.description`, { maxHp, extraHp: maxHp - PLAYER_MAX_HP });
}

export function floorName(id: FloorId): string {
  return t('floor.name', { floor: id });
}

export function floorDescription(id: FloorId): string {
  return tId(`floor.${id}.description`);
}

export function colorName(color: Color): string {
  return tId(`color.${color}`);
}
