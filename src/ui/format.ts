import { isFlameForgeFloor, MEDAL_FLOORS, type FloorId } from '../data/floors';
import {
  calculateGoldInterest,
  isAreaSpell,
  type AttackDefinition,
  type BattleConfig,
  type BattleEvent,
  type Color,
  type Effect,
  type EnemyIntent,
  type InterestRule,
  type MixRecipe,
  type SilenceResistance,
  type StatusConfig,
} from '../engine';
import type { UpdateStatus } from '../desktop/updates';
import { formatNumber, joinList, langTag, t, tId, type MessageKey } from '../i18n';
import { colorName, enemyName, petName, spellName } from './names';

/**
 * A spell's effects as they are shown: repeated Burn effects (each adds one stack) merge into
 * one entry at the first one's place, with `stacks` counting them. Every other effect has `stacks` 1.
 */
export function groupEffects(effects: readonly Effect[]): { effect: Effect; stacks: number }[] {
  const grouped: { effect: Effect; stacks: number }[] = [];
  for (const effect of effects) {
    const same =
      effect.type === 'burn' &&
      grouped.find((g) => g.effect.type === 'burn' && (g.effect.area === true) === (effect.area === true));
    if (same) same.stacks++;
    else grouped.push({ effect, stacks: 1 });
  }
  return grouped;
}

/** One effect in short form. `stacks` is how many Burn effects it stands for (`2 burn`). */
export function describeEffect(effect: Effect, stacks = 1): string {
  const all = 'area' in effect && effect.area === true;
  const key = (one: MessageKey, area: MessageKey) => (all ? area : one);
  switch (effect.type) {
    case 'damage':
      return t(key('effect.damage', 'effect.damageAll'), { amount: effect.amount });
    case 'block':
      return effect.cleanAmount === undefined
        ? t('effect.block', { amount: effect.amount })
        : t('effect.blockClean', { amount: effect.amount, clean: effect.cleanAmount });
    case 'poison':
      return t(key('effect.poison', 'effect.poisonAll'), { stacks: effect.stacks });
    case 'burn':
      return stacks > 1
        ? t(key('effect.burnStacks', 'effect.burnStacksAll'), { stacks })
        : t(key('effect.burn', 'effect.burnAll'));
    case 'heal':
      return t('effect.heal', { amount: effect.amount });
    case 'cleanse':
      return effect.stacks === undefined ? t('effect.cleanse') : t('effect.cleanseSome', { stacks: effect.stacks });
    case 'curse':
      return t(key('effect.curse', 'effect.curseAll'));
    case 'silence':
      return effect.noImmunity
        ? t(key('effect.silenceNoImmunity', 'effect.silenceAllNoImmunity'))
        : t(key('effect.silence', 'effect.silenceAll'));
    case 'chill':
      return t(key('effect.chill', 'effect.chillAll'));
    case 'multiplyPoison':
      return t(key('effect.multiplyPoison', 'effect.multiplyPoisonAll'), { factor: effect.factor });
    case 'gold':
      return t('effect.gold', { amount: effect.amount });
    case 'bounty':
      return t(key('effect.bounty', 'effect.bountyAll'), { stacks: effect.stacks });
    // Milestone 18: their strings come in 18.2 Stage 4 (until then the key shows).
    case 'scare':
      return tId('effect.scare', { actions: effect.actions });
    case 'burnToBlock':
      return tId('effect.burnToBlock', { amount: effect.perStack });
    case 'slow':
    case 'confuse':
    case 'spreadPoison':
    case 'scapegoat':
    case 'amp':
    case 'reroll':
    case 'spikes':
      return tId(`effect.${effect.type}`);
    case 'recycle':
      return tId('effect.recycle', { count: effect.drops });
    case 'echo':
      return tId(effect.upgraded ? 'effect.echoUpgraded' : 'effect.echo');
    case 'cleanDice':
      return tId('effect.cleanDice', { count: effect.faces });
  }
}

export function describeIntent(intent: EnemyIntent): string {
  switch (intent.type) {
    case 'attack':
      return (intent.hits ?? 1) > 1
        ? t('intent.attackHits', { amount: intent.amount, hits: intent.hits ?? 1 })
        : t('intent.attack', { amount: intent.amount });
    case 'block':
      return t('intent.block', { amount: intent.amount });
    case 'poison':
      return t('intent.poison', { stacks: intent.stacks });
    case 'burn':
      return t('intent.burn');
    case 'stain': {
      const faces = intent.faces ?? 1;
      return faces > 1 ? t('intent.stainFaces', { count: faces }) : t('intent.stain');
    }
    case 'heal':
      switch (intent.target ?? 'self') {
        case 'self':
          return t('intent.healSelf', { amount: intent.amount });
        case 'all':
          return t('intent.healAll', { amount: intent.amount });
        case 'lowest':
          return t('intent.healLowest', { amount: intent.amount });
      }
  }
}

/**
 * Display names for a fight's enemies. Repeated enemies get a letter
 * ("Puddle Slime A", "Puddle Slime B") so the log and tooltips can tell them apart.
 */
export function enemyLabels(config: Pick<BattleConfig, 'enemies'>): string[] {
  const ids = config.enemies.map((e) => e.id);
  const seen = new Map<string, number>();
  return config.enemies.map((enemy) => {
    const name = enemyName(enemy);
    if (ids.filter((id) => id === enemy.id).length === 1) return name;
    const n = seen.get(enemy.id) ?? 0;
    seen.set(enemy.id, n + 1);
    return t('enemy.lettered', { name, letter: String.fromCharCode(65 + n) });
  });
}

/**
 * One log line per event, or null for events that don't need a line.
 * Pass `labels` (from `enemyLabels`) when formatting many events, so they're built once.
 */
export function formatEvent(
  event: BattleEvent,
  config: BattleConfig,
  labels: readonly string[] = enemyLabels(config),
): string | null {
  const name = (index: number | undefined) => labels[index ?? 0] ?? t('log.enemyFallback');
  // Pet events only come from the run's pet.
  const pet = config.pet ? petName(config.pet.id) : '';
  switch (event.type) {
    case 'rolled': {
      const colors = joinList(event.colors.map(colorName));
      return event.discarded.length > 0
        ? t('log.rolledLost', { colors, lost: event.discarded.length })
        : t('log.rolled', { colors });
    }
    case 'mixed':
      return t('log.mixed', { a: colorName(event.inputs[0]), b: colorName(event.inputs[1]), output: colorName(event.output) });
    case 'triggered': {
      // Echo Cast's line reads like a single-target cast; the `echoed` line after it names the copy (18.2 Stage 4 words both).
      const attack = config.attacks.find((a) => a.id === event.attackId);
      const spell = attack ? spellName(attack) : event.attackId;
      if (attack && isAreaSpell(attack)) return t('log.castAll', { spell });
      return config.enemies.length > 1 ? t('log.castAt', { spell, target: name(event.target) }) : t('log.cast', { spell });
    }
    case 'damaged': {
      const enemy = event.target === 'enemy';
      if (event.source === 'pet') return t('log.petSting', { pet, amount: event.amount });
      if (event.source !== 'attack') {
        const poison = event.source === 'poison';
        return enemy
          ? t(poison ? 'log.poisonTickEnemy' : 'log.burnTickEnemy', { amount: event.amount, name: name(event.enemy) })
          : t(poison ? 'log.poisonTickPlayer' : 'log.burnTickPlayer', { amount: event.amount });
      }
      const params = { amount: event.amount, blocked: event.blocked, name: enemy ? name(event.enemy) : '' };
      if (enemy) return t(event.blocked > 0 ? 'log.enemyDamagedBlocked' : 'log.enemyDamaged', params);
      return t(event.blocked > 0 ? 'log.playerDamagedBlocked' : 'log.playerDamaged', params);
    }
    case 'blockGained':
      return event.target === 'player'
        ? t('log.playerBlock', { amount: event.amount })
        : t('log.enemyBlock', { amount: event.amount, name: name(event.enemy) });
    case 'statusApplied': {
      const enemy = event.target === 'enemy';
      const params = { name: enemy ? name(event.enemy) : '', stacks: event.stacks ?? 0 };
      switch (event.status) {
        case 'poison':
          return t(enemy ? 'log.enemyPoisoned' : 'log.playerPoisoned', params);
        case 'burn':
          return t(enemy ? 'log.enemyBurning' : 'log.playerBurning', params);
        case 'curse':
          return t(enemy ? 'log.enemyCursed' : 'log.playerCursed', params);
        case 'silence':
          return t(enemy ? 'log.enemySilenced' : 'log.playerSilenced', params);
        case 'chill':
          return t(enemy ? 'log.enemyChilled' : 'log.playerChilled', params);
        case 'bounty':
          return t(enemy ? 'log.enemyBounty' : 'log.playerBounty', params);
        // Milestone 18: their strings come in 18.2 Stage 4 (until then the key shows).
        case 'slow':
        case 'scare':
        case 'confuse':
        case 'scapegoat':
          return tId(`log.enemy.${event.status}`, params);
        case 'amped':
        case 'spikes':
          return tId(`log.player.${event.status}`, params);
      }
      return null;
    }
    case 'goldGained':
      if (event.source === 'pet') return t('log.petGold', { pet, amount: event.amount, name: name(event.enemy) });
      return event.source === 'bounty'
        ? t('log.bountyPaid', { name: name(event.enemy), amount: event.amount })
        : t('log.minted', { amount: event.amount });
    case 'healed':
      return event.target === 'player'
        ? t('log.playerHealed', { amount: event.amount })
        : t('log.enemyHealed', { amount: event.amount, name: name(event.enemy) });
    case 'cleansed': {
      const params = { poison: event.poison, burn: event.burn };
      if (event.poison > 0 && event.burn > 0) return t('log.cleansed', params);
      if (event.poison > 0) return t('log.cleansedPoison', params);
      if (event.burn > 0) return t('log.cleansedBurn', params);
      return t('log.cleansedNothing');
    }
    case 'silenceResisted':
      return t('log.silenceResisted', { name: name(event.enemy) });
    // Milestone 18: their strings come in 18.2 Stage 4 (until then the key shows).
    case 'statusResisted':
      return tId(`log.${event.status}Resisted`, { name: name(event.enemy) });
    case 'burnForged':
      return tId('log.burnForged', { name: name(event.enemy), stacks: event.stacks });
    case 'confused':
      return tId(event.target === 'player' ? 'log.confusedPlayer' : 'log.confusedEnemy', { name: name(event.enemy), target: name(event.at) });
    case 'redirected':
      return tId('log.redirected', { name: name(event.enemy), target: name(event.to) });
    case 'statusEnded':
      return tId(`log.player.${event.status}Ended`);
    case 'echoed': {
      const attack = config.attacks.find((a) => a.id === event.attackId);
      return tId(event.upgraded ? 'log.echoedUpgraded' : 'log.echoed', { spell: attack ? spellName(attack) : event.attackId });
    }
    case 'recycled':
      return tId('log.recycled', { colors: joinList(event.added.map(colorName)), lost: event.discarded.length });
    case 'rerolled':
      return tId('log.rerolled', { thrown: event.thrown.length, colors: joinList(event.colors.map(colorName)), lost: event.discarded.length });
    case 'spiked':
      return tId('log.spiked', { name: name(event.enemy) });
    case 'cleaned':
      return tId('log.cleaned', { color: colorName(event.to) });
    case 'enemySkipped':
      return t('log.enemySkipped', { name: name(event.enemy), intent: describeIntent(event.intent) });
    case 'enemyIntent':
      // Block, Heal, and Stain already name who did it. Attacks only need the attacker named when there are several enemies.
      if (event.intent.type === 'block' || event.intent.type === 'heal' || event.intent.type === 'stain') return null;
      return event.intent.type !== 'attack' || config.enemies.length > 1
        ? t('log.enemyIntent', { name: name(event.enemy), intent: describeIntent(event.intent) })
        : null;
    case 'stained':
      return t('log.stained', { name: name(event.enemy), color: colorName(event.from) });
    case 'stainFizzled':
      return t('log.stainFizzled', { name: name(event.enemy) });
    case 'petActed':
      return petActedLine(event, config, pet, name);
    case 'petDrops': {
      const color = colorName(event.added[0] ?? event.discarded[0] ?? 'dirty');
      const params = { pet, color, count: event.added.length, lost: event.discarded.length };
      if (event.added.length === 0) return t('log.petDropsLost', params);
      return t(event.discarded.length > 0 ? 'log.petDropsSomeLost' : 'log.petDrops', params);
    }
    case 'petFed': {
      const size = config.pet?.id === 'hum' ? config.pet.numbers.meterSize : event.meter;
      const color = config.petColor ? colorName(config.petColor) : '';
      const params = { pet, amount: event.amount, color, meter: event.meter, size };
      return t(event.meter >= size ? 'log.petFedFull' : 'log.petFed', params);
    }
    case 'petArmed':
      return t('log.petArmed', { pet, name: name(event.enemy), colors: joinList(event.eaten.map(colorName)) });
    case 'petGuarded':
      return t('log.petGuarded', { pet, name: name(event.enemy) });
    case 'petGuardBack':
      return t('log.petGuardBack', { pet, name: name(event.enemy) });
    // Quill's upgrade comes after the fight, on the Reward screen.
    case 'petUpgraded':
      return null;
    case 'victory':
      return config.enemies.length > 1 ? t('log.victoryAll') : t('log.victoryOne', { name: name(0) });
    case 'defeat':
      return t('log.defeat');
  }
}

/**
 * The line for a pet acting, or null when the beat after it already names the pet (Scrape's arming
 * and parry, Prism Beetle's drops, Gilt's gold; Quill acts outside the fight).
 */
function petActedLine(
  event: Extract<BattleEvent, { type: 'petActed' }>,
  config: BattleConfig,
  pet: string,
  name: (index: number | undefined) => string,
): string | null {
  switch (event.pet) {
    case 'hum':
      return config.pet?.id === 'hum'
        ? t('log.petCharged', { pet, multiplier: `×${formatNumber(config.pet.numbers.spellMultiplier)}` })
        : t('log.petActs', { pet });
    case 'smear':
    case 'cinder':
      return event.enemy === undefined ? t('log.petActs', { pet }) : t('log.petActsOn', { pet, name: name(event.enemy) });
    case 'scrape':
    case 'prism_beetle':
    case 'gilt':
    case 'quill':
      return null;
  }
}

// ---------- Tooltip texts (hover on PC, tap on touch screens) ----------

/** Who a badge belongs to: the player, or the enemy by name. */
export type Owner = { kind: 'player' } | { kind: 'enemy'; name: string };

export function poisonTip(stacks: number, owner: Owner, status: StatusConfig): string {
  const params = { stacks, count: status.poisonDecay };
  return owner.kind === 'player' ? t('tip.poisonPlayer', params) : t('tip.poisonEnemy', { ...params, name: owner.name });
}

export function burnTip(stacks: number, owner: Owner, status: StatusConfig): string {
  const params = { stacks, damage: status.burnDamage * stacks, per: status.burnDamage };
  if (owner.kind === 'player') return t(stacks > 1 ? 'tip.burnPlayerStacks' : 'tip.burnPlayer', params);
  return t(stacks > 1 ? 'tip.burnEnemyStacks' : 'tip.burnEnemy', { ...params, name: owner.name });
}

export function curseTip(name: string, status: StatusConfig): string {
  return t('tip.curse', { name, bonus: status.curseBonus });
}

export function silenceTip(name: string): string {
  return t('tip.silence', { name });
}

export function silenceImmuneTip(name: string): string {
  return t('tip.silenceImmune', { name });
}

const chillPercent = (status: StatusConfig) => Math.round(status.chillMultiplier * 100);

export function chillTip(name: string, status: StatusConfig): string {
  return t('tip.chill', { name, percent: chillPercent(status) });
}

/** A Bounty badge's tooltip: the gold the enemy pays when defeated. */
export function bountyTip(stacks: number, name: string, status: StatusConfig): string {
  return t('tip.bounty', { stacks, name, total: stacks * status.bountyGold, per: status.bountyGold });
}

export function blockTip(amount: number, owner: Owner): string {
  return owner.kind === 'player' ? t('tip.blockPlayer', { amount }) : t('tip.blockEnemy', { amount, name: owner.name });
}

/** The gold counter's tooltip: the interest the next won fight pays on the gold held now (RULES.md §4). */
export function interestTip(gold: number, rule: InterestRule): string {
  const ruleText = t('tip.interestRule', { step: rule.step, max: rule.max });
  const interest = calculateGoldInterest(gold, rule);
  if (interest >= rule.max) return t('tip.interestMax', { max: rule.max, rule: ruleText });
  if (interest === 0) return t('tip.interestNone', { step: rule.step, rule: ruleText });
  return t('tip.interestSome', { interest, rule: ruleText, hold: (interest + 1) * rule.step, next: interest + 1 });
}

/** The Spellbook card's note when the target resists a spell's Silence (`SilenceCheck`). */
export function silenceNote(check: { kind: 'blocked' | 'resisted'; reason: SilenceResistance }): string {
  if (check.reason === 'stain') return check.kind === 'blocked' ? t('spell.silenceBlockedStain') : t('spell.silenceWastedStain');
  return check.kind === 'blocked' ? t('spell.silenceBlocked') : t('spell.silenceWasted');
}

/** How an enemy's intent is changed: skipped (Silenced) or softened (Chilled). */
export type IntentMark = 'skipped' | 'chilled';

/** `intent` is what the enemy will really do (a Chilled attack already reduced). */
export function intentTip(intent: EnemyIntent, enemyName: string, status: StatusConfig, mark: IntentMark | null = null): string {
  if (mark === 'skipped') return t('tip.intentSkipped', { name: enemyName, intent: describeIntent(intent) });
  const text = intentText(intent, enemyName, status);
  return mark === 'chilled' ? t('tip.intentChilled', { text, percent: chillPercent(status) }) : text;
}

function intentText(intent: EnemyIntent, name: string, status: StatusConfig): string {
  switch (intent.type) {
    case 'attack': {
      const hits = intent.hits ?? 1;
      return hits > 1
        ? t('tip.intentAttackHits', { name, hits, amount: intent.amount, total: hits * intent.amount })
        : t('tip.intentAttack', { name, amount: intent.amount });
    }
    case 'block':
      return t('tip.intentBlock', { name, amount: intent.amount });
    case 'poison':
      return t('tip.intentPoison', { name, stacks: intent.stacks, decay: status.poisonDecay });
    case 'burn':
      return t('tip.intentBurn', { name, damage: status.burnDamage });
    case 'stain':
      return t('tip.intentStain', { name, count: intent.faces ?? 1 });
    case 'heal':
      switch (intent.target ?? 'self') {
        case 'self':
          return t('tip.intentHealSelf', { name, amount: intent.amount });
        case 'all':
          return t('tip.intentHealAll', { name, amount: intent.amount });
        case 'lowest':
          return t('tip.intentHealLowest', { name, amount: intent.amount });
      }
  }
}

/** One effect as a short sentence, with its real numbers. `stacks` is how many Burn effects it stands for. */
export function effectSentence(effect: Effect, status: StatusConfig, stacks = 1): string {
  const all = 'area' in effect && effect.area === true;
  const key = (one: MessageKey, area: MessageKey) => (all ? area : one);
  switch (effect.type) {
    case 'damage':
      return t(key('effectText.damage', 'effectText.damageAll'), { amount: effect.amount });
    case 'block':
      return effect.cleanAmount === undefined
        ? t('effectText.block', { amount: effect.amount })
        : t('effectText.blockClean', { amount: effect.amount, clean: effect.cleanAmount });
    case 'poison':
      return t(key('effectText.poison', 'effectText.poisonAll'), { stacks: effect.stacks, decay: status.poisonDecay });
    case 'burn':
      return t(key('effectText.burn', 'effectText.burnAll'), { stacks, damage: status.burnDamage });
    case 'heal':
      return t('effectText.heal', { amount: effect.amount });
    case 'cleanse':
      return effect.stacks === undefined ? t('effectText.cleanse') : t('effectText.cleanseSome', { stacks: effect.stacks });
    case 'curse':
      return t(key('effectText.curse', 'effectText.curseAll'), { bonus: status.curseBonus });
    case 'silence':
      return effect.noImmunity
        ? t(key('effectText.silenceNoImmunity', 'effectText.silenceAllNoImmunity'))
        : t(key('effectText.silence', 'effectText.silenceAll'));
    case 'chill':
      return t(key('effectText.chill', 'effectText.chillAll'), { percent: chillPercent(status) });
    case 'multiplyPoison':
      return t(key('effectText.multiplyPoison', 'effectText.multiplyPoisonAll'), { factor: effect.factor });
    case 'gold':
      return t('effectText.gold', { amount: effect.amount });
    case 'bounty':
      return t(key('effectText.bounty', 'effectText.bountyAll'), { stacks: effect.stacks, gold: status.bountyGold });
    // Milestone 18: their strings come in 18.2 Stage 4 (until then the key shows).
    case 'scare':
      return tId('effectText.scare', { actions: effect.actions });
    case 'burnToBlock':
      return tId('effectText.burnToBlock', { amount: effect.perStack });
    case 'slow':
    case 'confuse':
    case 'spreadPoison':
    case 'scapegoat':
    case 'amp':
    case 'reroll':
    case 'spikes':
      return tId(`effectText.${effect.type}`);
    case 'recycle':
      return tId('effectText.recycle', { count: effect.drops });
    case 'echo':
      return tId(effect.upgraded ? 'effectText.echoUpgraded' : 'effectText.echo');
    case 'cleanDice':
      return tId('effectText.cleanDice', { count: effect.faces });
  }
}

/** A mix as symbols: `Red + Blue → Purple`. */
export function recipeText(recipe: MixRecipe): string {
  return `${colorName(recipe.inputs[0])} + ${colorName(recipe.inputs[1])} → ${colorName(recipe.output)}`;
}

/** A spell's cost colors, one name per paint: `Purple + Red`. */
export function costText(cost: AttackDefinition['cost']): string {
  return Object.entries(cost)
    .flatMap(([color, n]) => Array.from({ length: n ?? 0 }, () => colorName(color as Color)))
    .join(' + ');
}

/** A spell's tooltip: what it does, what it costs, and how to get there. */
export function spellTip(
  attack: AttackDefinition,
  readiness: 'ready' | 'craftable' | 'locked',
  status: StatusConfig,
  plan?: readonly MixRecipe[],
): string {
  const effects = groupEffects(attack.effects)
    .map((g) => effectSentence(g.effect, status, g.stacks))
    .join(t('list.sentences'));
  const how =
    readiness === 'ready'
      ? t('tip.spellReady')
      : readiness === 'craftable' && plan
        ? t('tip.spellMixFirst', { mixes: joinList(plan.map(recipeText)) })
        : t('tip.spellLocked');
  const params = { name: spellName(attack), effects, cost: costText(attack.cost), how };
  if (attack.upgraded && attack.baseEffects) {
    return t('tip.spellUpgraded', { ...params, base: shownEffects(attack.baseEffects).map((e) => e.text).join(' · ') });
  }
  return t('tip.spell', params);
}

/**
 * A spell's effects as short texts (repeated Burns merged), each marked `changed` when it differs
 * from the base spell's text in its place, so an upgrade's new numbers can be highlighted.
 */
export function shownEffects(effects: readonly Effect[], base?: readonly Effect[]): { text: string; changed: boolean }[] {
  const texts = (list: readonly Effect[]) => groupEffects(list).map((g) => describeEffect(g.effect, g.stacks));
  const baseTexts = base ? texts(base) : undefined;
  return texts(effects).map((text, i) => ({ text, changed: baseTexts !== undefined && baseTexts[i] !== text }));
}

/** A die's tooltip: its name and all six faces. */
export function dieTip(name: string, faces: readonly Color[]): string {
  return t('tip.die', { name, faces: joinList(faces.map(colorName)) });
}

/** The main menu's update notice: its text, and its button label if it has one. Null hides it. */
export function describeUpdate(status: UpdateStatus): { text: string; action?: string } | null {
  switch (status.state) {
    case 'none':
      return null;
    case 'available':
      return { text: t('update.available', { version: status.version }), action: t('update.update') };
    case 'downloading':
      return {
        text: t('update.downloading', { version: status.version, percent: Math.max(0, Math.min(100, Math.round(status.percent))) }),
      };
    case 'installing':
      return { text: t('update.installing', { version: status.version }) };
    case 'error':
      return { text: t('update.error', { version: status.version }), action: t('update.retry') };
  }
}

/** An Essence amount with its glyph, e.g. "1,250 ✦". */
export function formatEssence(amount: number): string {
  return t('essence.amount', { amount: formatNumber(amount) });
}

/** A Floor multiplier with two decimals at most: ×1, ×1.05, ×1.5. */
export function formatMultiplier(value: number): string {
  return `×${Number(value.toFixed(2)).toLocaleString(langTag())}`;
}

/** One sentence for screen readers: which Floors the character has won, e.g. "Warrior medals: Floors 1, 2, 3 cleared, 2 to go". */
export function medalSummary(clearedFloors: readonly FloorId[], characterName: string): string {
  const won = MEDAL_FLOORS.filter((f) => clearedFloors.includes(f));
  const left = MEDAL_FLOORS.length - won.length;
  if (won.length === 0) return t('medals.none', { name: characterName });
  if (left === 0) return t('medals.all', { name: characterName, count: won.length });
  return t('medals.some', { name: characterName, count: won.length, floors: joinList(won.map(String)), left });
}

/** A second sentence for screen readers when any medal is Flame-forged: "Flame-forged: Floors 6, 8 cleared"; null when none is. */
export function forgedSummary(clearedFloors: readonly FloorId[]): string | null {
  const forged = clearedFloors.filter(isFlameForgeFloor);
  if (forged.length === 0) return null;
  return t('medals.forged', { count: forged.length, floors: joinList(forged.map(String)) });
}
