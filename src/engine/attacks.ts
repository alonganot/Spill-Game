import { gainBlock, isDefeated, takeDamage } from './combat';
import { petNumbers } from './pets';
import type {
  AttackDefinition,
  BattleEvent,
  Combatant,
  Effect,
  EnemyDefeat,
  EnemyIntent,
  EnemyState,
  RunPetConfig,
  StatusConfig,
} from './types';

/** Each enemy's next intent, by index (`nextIntents` in battle.ts); undefined for an enemy with none. */
export type NextIntents = readonly (EnemyIntent | undefined)[];

/** Whether an effect hits every living enemy instead of just the target. */
export function isAreaEffect(effect: Effect): boolean {
  return 'area' in effect && effect.area === true;
}

/** Whether a spell has any effect that hits every living enemy. */
export function isAreaSpell(attack: AttackDefinition): boolean {
  return attack.effects.some(isAreaEffect);
}

/**
 * Whether an enemy resists Silence (RULES.md §2): it has Silence Immunity, or its next
 * action is a Stain, which can't be Silenced (Issue #47).
 */
export function resistsSilence(enemy: EnemyState, intent: EnemyIntent | undefined): boolean {
  return enemy.silenceImmune || intent?.type === 'stain';
}

/** The enemies a spell aimed at `target` would Silence (by index): the target, or every living enemy for an area Silence. */
function silenceTargets(attack: AttackDefinition, enemies: readonly EnemyState[], target: number): number[] {
  const silence = attack.effects.find((e) => e.type === 'silence');
  if (!silence) return [];
  if (isAreaEffect(silence)) return enemies.flatMap((e, i) => (isDefeated(e) ? [] : [i]));
  return enemies[target] ? [target] : [];
}

/** Why a Silence is resisted: Silence Immunity, or the enemy is about to Stain (Issue #47). */
export type SilenceResistance = 'immune' | 'stain';

/**
 * Why a spell's Silence would be resisted by every enemy it aims at, or null when it Silences
 * someone (or doesn't Silence). `stain` only when none of them is immune, so the reason given
 * holds for every target.
 */
export function silenceResistance(
  attack: AttackDefinition,
  enemies: readonly EnemyState[],
  target: number,
  intents: NextIntents,
): SilenceResistance | null {
  const aimed = silenceTargets(attack, enemies, target);
  if (aimed.length === 0 || !aimed.every((i) => resistsSilence(enemies[i]!, intents[i]))) return null;
  return aimed.some((i) => enemies[i]!.silenceImmune) ? 'immune' : 'stain';
}

/** Whether a spell Silences, and every enemy it would Silence resists it (`resistsSilence`). */
export function silenceResisted(
  attack: AttackDefinition,
  enemies: readonly EnemyState[],
  target: number,
  intents: NextIntents,
): boolean {
  return silenceResistance(attack, enemies, target, intents) !== null;
}

/**
 * Whether casting would do nothing: a spell whose only effect is Silence (Hush),
 * aimed only at enemies that resist it. Spells with other effects (Eclipse's
 * Block) can still be cast; their Silence is just resisted.
 */
export function silenceWasted(
  attack: AttackDefinition,
  enemies: readonly EnemyState[],
  target: number,
  intents: NextIntents,
): boolean {
  return attack.effects.every((e) => e.type === 'silence') && silenceResisted(attack, enemies, target, intents);
}

/** Whether the player has any Poison or Burn. */
function afflicted(player: Combatant): boolean {
  return player.statuses.poison > 0 || player.statuses.burn > 0;
}

type EffectResult = { player: Combatant; enemies: EnemyState[]; events: BattleEvent[] };

type PlayerEffect = Extract<Effect, { type: 'block' | 'heal' | 'cleanse' | 'gold' }>;

function isPlayerEffect(effect: Effect): effect is PlayerEffect {
  return effect.type === 'block' || effect.type === 'heal' || effect.type === 'cleanse' || effect.type === 'gold';
}

/**
 * Settles enemy `index` if it was alive before and is defeated after: records how it
 * went down (`defeat`), then pays its Bounty (a `goldGained` event) and clears the
 * stacks so it can never pay twice. With Gilt (RULES.md §4, Pets), the kill also pays
 * the pet's gold, per kill and per Bounty stack, right after.
 */
export function settleDefeat(
  before: EnemyState,
  after: EnemyState,
  index: number,
  status: StatusConfig,
  events: BattleEvent[],
  by: EnemyDefeat['by'],
  pet: RunPetConfig | null = null,
): EnemyState {
  if (isDefeated(before) || !isDefeated(after)) return after;
  const defeated = { ...after, defeat: { by, poison: before.statuses.poison, bounty: after.bounty } };
  const bountyGold = after.bounty * status.bountyGold;
  if (bountyGold > 0) events.push({ type: 'goldGained', amount: bountyGold, source: 'bounty', enemy: index });
  const gilt = petNumbers(pet, 'gilt');
  const giltGold = gilt ? gilt.goldPerKill + Math.max(0, after.bounty) * gilt.goldPerBounty : 0;
  if (giltGold > 0) {
    events.push({ type: 'petActed', pet: 'gilt', enemy: index });
    events.push({ type: 'goldGained', amount: giltGold, source: 'pet', enemy: index });
  }
  return after.bounty > 0 ? { ...defeated, bounty: 0 } : defeated;
}

/** Block, Heal, Cleanse, and Gold: effects on the player (Gold goes to the run's purse). */
function applyToPlayer(
  effect: PlayerEffect,
  player: Combatant,
): { player: Combatant; events: BattleEvent[] } {
  switch (effect.type) {
    case 'block': {
      const amount = effect.cleanAmount !== undefined && !afflicted(player) ? effect.cleanAmount : effect.amount;
      return { player: gainBlock(player, amount), events: [{ type: 'blockGained', target: 'player', amount }] };
    }
    case 'heal': {
      const amount = Math.min(effect.amount, player.maxHp - player.hp);
      if (amount <= 0) return { player, events: [] };
      return { player: { ...player, hp: player.hp + amount }, events: [{ type: 'healed', target: 'player', amount }] };
    }
    case 'cleanse': {
      const { poison, burn } = player.statuses;
      const limit = effect.stacks ?? Infinity;
      const removed = { poison: Math.min(poison, limit), burn: Math.min(burn, limit) };
      if (removed.poison === 0 && removed.burn === 0) return { player, events: [] };
      return {
        player: { ...player, statuses: { ...player.statuses, poison: poison - removed.poison, burn: burn - removed.burn } },
        events: [{ type: 'cleansed', target: 'player', ...removed }],
      };
    }
    case 'gold':
      return { player, events: effect.amount > 0 ? [{ type: 'goldGained', amount: effect.amount, source: 'spell' }] : [] };
  }
}

/** One effect on one enemy. */
function applyToEnemy(
  effect: Exclude<Effect, PlayerEffect>,
  enemy: EnemyState,
  index: number,
  status: StatusConfig,
  events: BattleEvent[],
  pet: RunPetConfig | null,
  intent: EnemyIntent | undefined,
): EnemyState {
  const applied = (s: 'poison' | 'burn' | 'bounty' | 'curse' | 'silence' | 'chill', stacks: number) =>
    events.push({ type: 'statusApplied', target: 'enemy', enemy: index, status: s, stacks });
  switch (effect.type) {
    case 'damage': {
      const amount = effect.amount + (enemy.cursed ? status.curseBonus : 0);
      const { combatant, blocked, dealt } = takeDamage(enemy, amount);
      events.push({ type: 'damaged', target: 'enemy', enemy: index, amount: dealt, blocked, source: 'attack' });
      return settleDefeat(enemy, { ...enemy, ...combatant }, index, status, events, 'attack', pet);
    }
    case 'bounty':
      applied('bounty', effect.stacks);
      return { ...enemy, bounty: enemy.bounty + effect.stacks };
    case 'poison':
      applied('poison', effect.stacks);
      return { ...enemy, statuses: { ...enemy.statuses, poison: enemy.statuses.poison + effect.stacks } };
    case 'burn': {
      applied('burn', 1);
      const burning = { ...enemy, statuses: { ...enemy.statuses, burn: enemy.statuses.burn + 1 } };
      // Cinder (RULES.md §4, Pets): Burn that ignites an enemy (one not already Burning) also puts Bounty on it.
      const bounty = petNumbers(pet, 'cinder')?.bountyPerBurn ?? 0;
      if (bounty <= 0 || enemy.statuses.burn > 0) return burning;
      events.push({ type: 'petActed', pet: 'cinder', enemy: index });
      applied('bounty', bounty);
      return { ...burning, bounty: burning.bounty + bounty };
    }
    case 'multiplyPoison': {
      const poison = enemy.statuses.poison * effect.factor;
      const added = poison - enemy.statuses.poison;
      if (added <= 0) return enemy;
      applied('poison', added);
      return { ...enemy, statuses: { ...enemy.statuses, poison } };
    }
    case 'curse':
      applied('curse', 1);
      return { ...enemy, cursed: true };
    case 'silence':
      if (resistsSilence(enemy, intent)) {
        events.push({ type: 'silenceResisted', enemy: index });
        return enemy;
      }
      applied('silence', 1);
      // A plain Silence on an enemy Hush+ already silenced keeps Hush+'s promise of no immunity.
      return {
        ...enemy,
        silenced: true,
        silenceNoImmunity: effect.noImmunity === true || (enemy.silenced && enemy.silenceNoImmunity),
      };
    case 'chill':
      applied('chill', 1);
      return { ...enemy, chilled: true };
  }
}

/**
 * Applies one attack effect. Enemy effects hit enemy `target`, or every living
 * enemy for an area effect; Block, Heal, Cleanse, and Gold go to the player.
 * A hit that defeats an enemy with Bounty pays it out (`goldGained`). `pet` is the
 * run's pet, for the passive pets that change a spell's results (Cinder, Gilt).
 * `intents` are the enemies' next intents, for Silence (`resistsSilence`).
 */
export function applyEffect(
  effect: Effect,
  player: Combatant,
  enemies: readonly EnemyState[],
  target: number,
  status: StatusConfig,
  pet: RunPetConfig | null,
  intents: NextIntents,
): EffectResult {
  if (isPlayerEffect(effect)) {
    return { ...applyToPlayer(effect, player), enemies: [...enemies] };
  }

  const events: BattleEvent[] = [];
  const next = enemies.map((enemy, index) => {
    const hit = isAreaEffect(effect) ? !isDefeated(enemy) : index === target;
    return hit ? applyToEnemy(effect, enemy, index, status, events, pet, intents[index]) : enemy;
  });
  return { player, enemies: next, events };
}
