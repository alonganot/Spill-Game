import { gainBlock, isDefeated, takeDamage } from './combat';
import { petNumbers } from './pets';
import { isUntouchable } from './statuses';
import type {
  ActionError,
  AttackDefinition,
  BattleEvent,
  Combatant,
  Effect,
  EnemyDefeat,
  EnemyIntent,
  EnemyState,
  RunPetConfig,
  SkipStatus,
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

/** Whether an enemy has the immunity for this skip status (it was Silenced, Slowed, or Scared and hasn't really acted since). */
function immuneTo(status: SkipStatus, enemy: EnemyState): boolean {
  switch (status) {
    case 'silence':
      return enemy.silenceImmune;
    case 'slow':
      return enemy.slowImmune;
    case 'scare':
      return enemy.scareImmune;
  }
}

/**
 * Whether an enemy resists a skip status (RULES.md §2): it has that status's immunity, or its next
 * action is a Stain, which can't be Silenced (Issue #47), Slowed, or Scared (Milestone 18).
 */
export function resistsSkip(status: SkipStatus, enemy: EnemyState, intent: EnemyIntent | undefined): boolean {
  return immuneTo(status, enemy) || intent?.type === 'stain';
}

/** Whether an enemy resists Silence (`resistsSkip`). */
export function resistsSilence(enemy: EnemyState, intent: EnemyIntent | undefined): boolean {
  return resistsSkip('silence', enemy, intent);
}

/** Whether a living enemy can be hit or given statuses by a spell (it isn't Scared or Hidden, RULES.md §2). */
export function isTouchable(enemy: EnemyState): boolean {
  return !isDefeated(enemy) && !isUntouchable(enemy);
}

/** The enemies an effect aimed at `target` reaches (by index): the target, or every touchable enemy for an area effect. */
function effectTargets(effect: Effect, enemies: readonly EnemyState[], target: number): number[] {
  if (isAreaEffect(effect)) return enemies.flatMap((e, i) => (isTouchable(e) ? [i] : []));
  return enemies[target] ? [target] : [];
}

/** The enemies a spell aimed at `target` would give skip status `status` (by index). */
function skipTargets(status: SkipStatus, attack: AttackDefinition, enemies: readonly EnemyState[], target: number): number[] {
  const effect = attack.effects.find((e) => e.type === status);
  return effect ? effectTargets(effect, enemies, target) : [];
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
  return skipResistance('silence', attack, enemies, target, intents);
}

/**
 * Like `silenceResistance`, for any skip status (Silence, Slow, Scare): why every enemy the spell
 * would give `status` resists it (immunity, or about to Stain), or null when one doesn't (or the
 * spell has no such effect). The spell card uses it to say Slow+'s Slow is wasted.
 */
export function skipResistance(
  status: SkipStatus,
  attack: AttackDefinition,
  enemies: readonly EnemyState[],
  target: number,
  intents: NextIntents,
): SilenceResistance | null {
  const aimed = skipTargets(status, attack, enemies, target);
  if (aimed.length === 0 || !aimed.every((i) => resistsSkip(status, enemies[i]!, intents[i]))) return null;
  return aimed.some((i) => immuneTo(status, enemies[i]!)) ? 'immune' : 'stain';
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

type SkipEffect = Extract<Effect, { type: SkipStatus }>;

function isSkipEffect(effect: Effect): effect is SkipEffect {
  return effect.type === 'silence' || effect.type === 'slow' || effect.type === 'scare';
}

/**
 * Why casting would do nothing (RULES.md §2): a spell whose only effects make enemies skip their
 * next action (Hush, Slow, Scare), aimed only at enemies that resist each of them. The error names
 * the first such effect, and `stain` only when none of its targets is immune. Null when the spell
 * can be cast: one with other effects (Eclipse's Block, Slow+'s damage) always can.
 */
export function skipRefusal(
  attack: AttackDefinition,
  enemies: readonly EnemyState[],
  target: number,
  intents: NextIntents,
): ActionError | null {
  if (attack.effects.length === 0 || !attack.effects.every(isSkipEffect)) return null;
  let refusal: ActionError | null = null;
  for (const effect of attack.effects) {
    const aimed = effectTargets(effect, enemies, target);
    if (aimed.length === 0 || !aimed.every((i) => resistsSkip(effect.type, enemies[i]!, intents[i]))) return null;
    const immune = aimed.some((i) => immuneTo(effect.type, enemies[i]!));
    refusal ??= `${effect.type}_${immune ? 'immune' : 'stain'}` as const;
  }
  return refusal;
}

/** Whether a spell has an effect aimed at its target enemy alone (so it can't be aimed at an untouchable one). */
export function aimsAtTarget(attack: AttackDefinition): boolean {
  return attack.effects.some((e) => !isPlayerEffect(e) && !isSelfEffect(e) && !isAreaEffect(e));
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
 * The Milestone 18 effects on you and your paint (Amp up, Tidal Recycle's drops, Reroll, Spikes,
 * Sanctuary's cleaning) and Echo Cast's copy: the fight resolves them itself (battle.ts), since they
 * reach the pool, the dice, or your own statuses. None of them is aimed at an enemy.
 */
export type SelfEffect = Extract<Effect, { type: 'amp' | 'recycle' | 'reroll' | 'echo' | 'spikes' | 'cleanDice' }>;

export function isSelfEffect(effect: Effect): effect is SelfEffect {
  switch (effect.type) {
    case 'amp':
    case 'recycle':
    case 'reroll':
    case 'echo':
    case 'spikes':
    case 'cleanDice':
      return true;
    default:
      return false;
  }
}

/**
 * Settles enemy `index` if it was alive before and is defeated after: records how it
 * went down (`defeat`), then pays its Bounty (a `goldGained` event) and clears the
 * stacks so it can never pay twice. With Gilt (RULES.md §4, Pets), the kill also pays
 * the pet's gold, per kill and per Bounty stack, right after. `byBleed`: Bleed's bonus made the difference.
 */
export function settleDefeat(
  before: EnemyState,
  after: EnemyState,
  index: number,
  status: StatusConfig,
  events: BattleEvent[],
  by: EnemyDefeat['by'],
  pet: RunPetConfig | null = null,
  byBleed = false,
): EnemyState {
  if (isDefeated(before) || !isDefeated(after)) return after;
  const defeated = { ...after, defeat: { by, poison: before.statuses.poison, bounty: after.bounty, ...(byBleed && { byBleed: true as const }) } };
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

/** Effects that reach past their one target: to the other enemies (Pandemic, Scapegoat) or to you (Steam Forge). */
type CrossEffect = Extract<Effect, { type: 'spreadPoison' | 'burnToBlock' | 'scapegoat' }>;

function isCrossEffect(effect: Effect): effect is CrossEffect {
  return effect.type === 'spreadPoison' || effect.type === 'burnToBlock' || effect.type === 'scapegoat';
}

/** Pandemic, Steam Forge's Block, and Scapegoat's mark, aimed at enemy `target` (RULES.md §2). */
function applyCross(
  effect: CrossEffect,
  player: Combatant,
  enemies: readonly EnemyState[],
  target: number,
  status: StatusConfig,
  pet: RunPetConfig | null,
  intents: NextIntents,
): EffectResult {
  const aimed = enemies[target];
  if (!aimed || !isTouchable(aimed)) return { player, enemies: [...enemies], events: [] };
  const events: BattleEvent[] = [];
  switch (effect.type) {
    case 'spreadPoison': {
      // Every other enemy a spell can touch gains the target's Poison, on top of its own.
      const stacks = aimed.statuses.poison;
      if (stacks <= 0) return { player, enemies: [...enemies], events };
      const poison: Effect = { type: 'poison', stacks };
      const next = enemies.map((e, i) =>
        i !== target && isTouchable(e) ? applyToEnemy(poison, e, i, status, events, pet, intents[i]) : e,
      );
      return { player, enemies: next, events };
    }
    case 'burnToBlock': {
      const stacks = aimed.statuses.burn;
      if (stacks <= 0) return { player, enemies: [...enemies], events };
      const amount = stacks * effect.perStack;
      events.push({ type: 'burnForged', enemy: target, stacks }, { type: 'blockGained', target: 'player', amount });
      const next = enemies.map((e, i) => (i === target ? { ...e, statuses: { ...e.statuses, burn: 0 } } : e));
      return { player: gainBlock(player, amount), enemies: next, events };
    }
    case 'scapegoat': {
      // One Scapegoat at a time: marking a new one clears the old mark.
      const next = enemies.map((e, i) =>
        i === target ? applyToEnemy(effect, e, i, status, events, pet, intents[i]) : e.scapegoat ? { ...e, scapegoat: false } : e,
      );
      return { player, enemies: next, events };
    }
  }
}

/** What an enemy's Curse and Bleed add to each spell damage effect on it, before its Block (RULES.md §2). */
export function spellHitBonus(enemy: Pick<EnemyState, 'cursed' | 'bleed'>, status: StatusConfig): number {
  return (enemy.cursed ? status.curseBonus : 0) + enemy.bleed * status.bleedBonus;
}

/** One effect on one enemy. */
function applyToEnemy(
  effect: Exclude<Effect, PlayerEffect | SelfEffect | Extract<Effect, { type: 'spreadPoison' | 'burnToBlock' }>>,
  enemy: EnemyState,
  index: number,
  status: StatusConfig,
  events: BattleEvent[],
  pet: RunPetConfig | null,
  intent: EnemyIntent | undefined,
): EnemyState {
  const applied = (s: Extract<BattleEvent, { type: 'statusApplied' }>['status'], stacks: number) =>
    events.push({ type: 'statusApplied', target: 'enemy', enemy: index, status: s, stacks });
  switch (effect.type) {
    case 'damage': {
      const amount = effect.amount + spellHitBonus(enemy, status);
      const { combatant, blocked, dealt } = takeDamage(enemy, amount);
      events.push({ type: 'damaged', target: 'enemy', enemy: index, amount: dealt, blocked, source: 'attack' });
      const byBleed = enemy.bleed > 0 && !isDefeated(takeDamage(enemy, amount - enemy.bleed * status.bleedBonus).combatant);
      return settleDefeat(enemy, { ...enemy, ...combatant }, index, status, events, 'attack', pet, byBleed);
    }
    case 'bounty':
      applied('bounty', effect.stacks);
      return { ...enemy, bounty: enemy.bounty + effect.stacks };
    case 'bleed':
      applied('bleed', effect.stacks);
      return { ...enemy, bleed: enemy.bleed + effect.stacks };
    case 'ignite':
      applied('ignite', effect.stacks);
      return { ...enemy, ignite: enemy.ignite + effect.stacks };
    case 'poison':
      applied('poison', effect.stacks);
      return { ...enemy, statuses: { ...enemy.statuses, poison: enemy.statuses.poison + effect.stacks } };
    case 'burn': {
      const stacks = effect.stacks ?? 1;
      applied('burn', stacks);
      const burning = { ...enemy, statuses: { ...enemy.statuses, burn: enemy.statuses.burn + stacks } };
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
    case 'slow':
      if (resistsSkip('slow', enemy, intent)) {
        events.push({ type: 'statusResisted', enemy: index, status: 'slow' });
        return enemy;
      }
      applied('slow', 1);
      return { ...enemy, slowed: true };
    case 'scare': {
      if (resistsSkip('scare', enemy, intent)) {
        events.push({ type: 'statusResisted', enemy: index, status: 'scare' });
        return enemy;
      }
      // Scare doesn't stack: a longer one replaces a shorter one.
      const actions = Math.max(enemy.scared, effect.actions);
      applied('scare', actions);
      return { ...enemy, scared: actions };
    }
    case 'confuse':
      applied('confuse', 1);
      return { ...enemy, confused: true };
    case 'scapegoat':
      applied('scapegoat', 1);
      return { ...enemy, scapegoat: true };
  }
}

/**
 * Applies one attack effect. Enemy effects hit enemy `target`, or every living
 * enemy for an area effect, never an untouchable (Scared) one; Block, Heal, Cleanse, and Gold go to
 * the player. Pandemic reaches the other enemies, and Steam Forge's Block comes to the player.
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
  if (isCrossEffect(effect)) return applyCross(effect, player, enemies, target, status, pet, intents);
  // The fight resolves these itself (`SelfEffect`); here they change nothing.
  if (isSelfEffect(effect)) return { player, enemies: [...enemies], events: [] };

  // A Scared or Hidden enemy is untouchable: an area effect passes it by, and nothing aimed at it lands.
  const events: BattleEvent[] = [];
  let you = player;
  const next = enemies.map((enemy, index) => {
    // Once Thorns have taken you down, the spell stops: the enemies after that one aren't hit.
    const hit = !isDefeated(you) && isTouchable(enemy) && (isAreaEffect(effect) || index === target);
    if (!hit) return enemy;
    const after = applyToEnemy(effect, enemy, index, status, events, pet, intents[index]);
    if (effect.type === 'damage') you = thornsBack(effect.amount, enemy, after, index, you, status, events);
    return after;
  });
  return { player: you, enemies: next, events };
}

/** A hit of `amount` on you, through your Block, then your Armor (RULES.md §2), logged as one `damaged`. */
export function hitPlayer(player: Combatant, amount: number, events: BattleEvent[]): Combatant {
  const { combatant, blocked, armored, dealt } = takeDamage(player, amount);
  events.push({ type: 'damaged', target: 'player', amount: dealt, blocked, ...(armored > 0 && { armored }), source: 'attack' });
  return combatant;
}

/**
 * Thorns (RULES.md §2): a spell's damage effect on a Thorned enemy deals `thornsShare` of its amount
 * (Curse and Bleed included, before the enemy's Block, rounded down) back to you, through your Block and Armor. A hit
 * that defeats the enemy isn't dealt back.
 */
function thornsBack(
  amount: number,
  before: EnemyState,
  after: EnemyState,
  index: number,
  player: Combatant,
  status: StatusConfig,
  events: BattleEvent[],
): Combatant {
  if (!before.thorns || isDefeated(after)) return player;
  const back = Math.floor((amount + spellHitBonus(before, status)) * status.thornsShare);
  if (back <= 0) return player;
  events.push({ type: 'thorned', enemy: index });
  return hitPlayer(player, back, events);
}

/**
 * A spell's effects as one cast resolves them: each run of adjacent Burns with the same reach becomes
 * one Burn of that many stacks (Pyroclasm's two area Burns land on each enemy at once, one `statusApplied`).
 */
export function mergeBurns(effects: readonly Effect[]): Effect[] {
  const merged: Effect[] = [];
  for (const effect of effects) {
    const last = merged[merged.length - 1];
    if (effect.type === 'burn' && last?.type === 'burn' && (last.area === true) === (effect.area === true)) {
      merged[merged.length - 1] = { ...last, stacks: (last.stacks ?? 1) + (effect.stacks ?? 1) };
    } else {
      merged.push(effect);
    }
  }
  return merged;
}
