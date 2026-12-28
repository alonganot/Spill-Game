import { isTertiaryColor, PAINT_TIERS } from '../data/colors';
import { isFlameForgeFloor, MEDAL_FLOORS, type FloorId } from '../data/floors';
import {
  aimsAtTarget,
  calculateGoldInterest,
  dayNumber,
  echoCopy,
  isAreaSpell,
  isUntouchable,
  spellBoost,
  spellHitBonus,
  waitingBoost,
  type ActionError,
  type AttackDefinition,
  type BattleConfig,
  type BattleEvent,
  type BattleState,
  type Color,
  type DamagePreview,
  type PlayerDamagePreview,
  type DayKey,
  type Effect,
  type EnemyIntent,
  type EnemyState,
  type InterestRule,
  type MixRecipe,
  type SilenceResistance,
  type SkipStatus,
  type StatusConfig,
} from '../engine';
import type { UpdateStatus } from '../desktop/updates';
import { formatNumber, joinAnd, joinList, langTag, t, type MessageKey } from '../i18n';
import { brushName, colorName, dieName, enemyName, petName, spellName } from './names';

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
    case 'bleed':
      return t('effect.bleed', { stacks: effect.stacks });
    case 'ignite':
      return t(key('effect.ignite', 'effect.igniteAll'), { stacks: effect.stacks });
    case 'slow':
      return t('effect.slow');
    case 'scare':
      return effect.actions > 1 ? t('effect.scareActions', { actions: effect.actions }) : t('effect.scare');
    case 'confuse':
      return t('effect.confuse');
    case 'spreadPoison':
      return t('effect.spreadPoison');
    case 'burnToBlock':
      return t('effect.burnToBlock', { amount: effect.perStack });
    case 'scapegoat':
      return t('effect.scapegoat');
    case 'amp':
      return t('effect.amp');
    case 'recycle':
      return t('effect.recycle', { count: effect.drops });
    case 'reroll':
      return t('effect.reroll');
    case 'echo':
      return t(effect.upgraded ? 'effect.echoUpgraded' : 'effect.echo');
    case 'spikes':
      return t('effect.spikes');
    case 'cleanDice':
      return t('effect.cleanDice', { count: effect.faces });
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
    // Milestone 18's intents (Arena 2).
    case 'drag':
      return t('intent.drag');
    case 'hide':
      return t('intent.hide');
    case 'scramble':
      return t('intent.scramble', { count: intent.drops });
    case 'thorns':
      return t('intent.thorns');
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

/** Intents whose results already name the enemy, so their `enemyIntent` beat needs no line. */
const SELF_NAMING_INTENTS: ReadonlySet<EnemyIntent['type']> = new Set(['block', 'heal', 'stain', 'hide', 'thorns']);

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
      const params = { colors: joinList(event.colors.map(colorName)), lost: event.discarded.length, count: event.dragged?.length ?? 0 };
      const lost = event.discarded.length > 0;
      // A Drag held some dice back: the line says how many.
      if (params.count > 0) return t(lost ? 'log.rolledDraggedLost' : 'log.rolledDragged', params);
      return t(lost ? 'log.rolledLost' : 'log.rolled', params);
    }
    case 'mixed':
      return t('log.mixed', { a: colorName(event.inputs[0]), b: colorName(event.inputs[1]), output: colorName(event.output) });
    case 'triggered': {
      const attack = config.attacks.find((a) => a.id === event.attackId);
      const spell = attack ? spellName(attack) : event.attackId;
      // Echo Cast's own line names no target: the `echoed` line after it says where its copy goes.
      // A spell that only touches you (Mend, Spike Chestplate) names no enemy either.
      if (attack?.effects.some((e) => e.type === 'echo')) return t('log.cast', { spell });
      if (attack && isAreaSpell(attack)) return t('log.castAll', { spell });
      return attack && aimsAtTarget(attack) && config.enemies.length > 1 ? t('log.castAt', { spell, target: name(event.target) }) : t('log.cast', { spell });
    }
    case 'damaged': {
      const enemy = event.target === 'enemy';
      if (event.source === 'pet') {
        return enemy ? t('log.petHit', { pet, amount: event.amount, name: name(event.enemy) }) : t('log.petSting', { pet, amount: event.amount });
      }
      if (event.source !== 'attack') {
        const poison = event.source === 'poison';
        return enemy
          ? t(poison ? 'log.poisonTickEnemy' : 'log.burnTickEnemy', { amount: event.amount, name: name(event.enemy) })
          : t(poison ? 'log.poisonTickPlayer' : 'log.burnTickPlayer', { amount: event.amount });
      }
      const params = { amount: event.amount, blocked: event.blocked, name: enemy ? name(event.enemy) : '' };
      if (enemy) return t(event.blocked > 0 ? 'log.enemyDamagedBlocked' : 'log.enemyDamaged', params);
      if (event.armored) {
        return t(event.blocked > 0 ? 'log.playerDamagedBlockedArmored' : 'log.playerDamagedArmored', { ...params, armored: event.armored });
      }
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
          // Burns that land together (Pyroclasm's, a doubled Burn) say how many stacks.
          if (enemy && event.stacks > 1) return t('log.enemyBurningStacks', { name: params.name, count: event.stacks });
          return t(enemy ? 'log.enemyBurning' : 'log.playerBurning', params);
        case 'curse':
          return t(enemy ? 'log.enemyCursed' : 'log.playerCursed', params);
        case 'silence':
          return t(enemy ? 'log.enemySilenced' : 'log.playerSilenced', params);
        case 'chill':
          return t(enemy ? 'log.enemyChilled' : 'log.playerChilled', params);
        case 'bounty':
          return t(enemy ? 'log.enemyBounty' : 'log.playerBounty', params);
        // Milestone 27: only enemies carry these.
        case 'bleed':
          return t('log.enemyBleeding', params);
        case 'ignite':
          return t('log.enemyIgnited', params);
        // The Milestone 18 statuses: enemies get the spells' four, you get Amped and Spikes.
        case 'slow':
          return t('log.enemySlowed', params);
        case 'scare':
          return t('log.enemyScared', { name: params.name, count: params.stacks });
        case 'confuse':
          return t('log.enemyConfused', params);
        case 'scapegoat':
          return t('log.enemyScapegoat', params);
        case 'amped':
          return t('log.playerAmped');
        case 'spikes':
          return t('log.playerSpikes');
        // The Arena 2 intents' statuses: Hidden and Thorns on the enemy, Dragged on you.
        case 'hidden':
          return t('log.enemyHidden', params);
        case 'thorns':
          return t('log.enemyThorns', params);
        case 'dragged':
          return t('log.playerDragged');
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
    case 'statusResisted':
      return t(event.status === 'slow' ? 'log.slowResisted' : 'log.scareResisted', { name: name(event.enemy) });
    // Milestone 27: Evasion and Purity.
    case 'dodged':
      return t('log.dodged', { name: name(event.enemy) });
    case 'statusIgnored':
      return t(event.status === 'poison' ? 'log.poisonIgnored' : 'log.burnIgnored', { stacks: event.stacks });
    case 'burnForged':
      return t('log.burnForged', { name: name(event.enemy), count: event.stacks });
    case 'confused': {
      const params = { name: name(event.enemy), target: name(event.at) };
      if (event.target === 'player') return t('log.confusedPlayer', params);
      return t(event.at === event.enemy ? 'log.confusedSelf' : 'log.confusedEnemy', params);
    }
    case 'redirected':
      return t('log.redirected', { name: name(event.enemy), target: name(event.to) });
    case 'statusEnded':
      // Dragged ends as your dice roll; the roll's own line says how many dice it held back.
      if (event.status === 'dragged') return null;
      return t(event.status === 'amped' ? 'log.ampedEnded' : 'log.spikesEnded');
    case 'thorned':
      return t('log.thorned', { name: name(event.enemy) });
    case 'scrambled': {
      if (event.drops.length === 0) return t('log.scrambledNone', { name: name(event.enemy) });
      const changes = joinList(event.drops.map((d) => t('log.scrambledChange', { from: colorName(d.from), to: colorName(d.to) })));
      return t('log.scrambled', { name: name(event.enemy), changes });
    }
    case 'fizzled':
      return t('log.fizzled', { name: name(event.enemy) });
    case 'echoed':
      return echoedLine(event, config, name);
    case 'recycled': {
      const params = { colors: joinList(event.added.map(colorName)), count: event.added.length, lost: event.discarded.length };
      if (event.added.length === 0) return t('log.recycledNone', params);
      return t(event.discarded.length > 0 ? 'log.recycledLost' : 'log.recycled', params);
    }
    case 'rerolled': {
      const params = { colors: joinList(event.colors.map(colorName)), count: event.thrown.length, lost: event.discarded.length };
      const lost = event.discarded.length > 0;
      if (event.thrown.length === 0) return t(lost ? 'log.rerolledLost' : 'log.rerolled', params);
      return t(lost ? 'log.rerolledThrownLost' : 'log.rerolledThrown', params);
    }
    case 'spiked':
      return t('log.spiked', { name: name(event.enemy) });
    case 'pricked':
      return t('log.pricked', { name: name(event.enemy) });
    case 'cleaned': {
      // Cleanse Die and Sanctuary: the line names the die, as the sparkle on its face shows which one.
      const die = config.dice[event.die];
      return t('log.cleaned', { die: die ? t('die.title', { name: dieName(die) }) : '', color: colorName(event.to) });
    }
    case 'enemySkipped': {
      const params = { name: name(event.enemy), intent: describeIntent(event.intent) };
      if (event.by === 'slow') return t('log.enemySlowedSkips', params);
      if (event.by === 'scare') return t('log.enemyScaredSkips', params);
      return t('log.enemySkipped', params);
    }
    case 'enemyIntent':
      // Block, Heal, and Stain already name who did it, and so do Hide and Thorns (their status line). Attacks
      // only need the attacker named when there are several enemies.
      if (SELF_NAMING_INTENTS.has(event.intent.type)) return null;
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
    // Quill's upgrade and Suds's fee come after the fight, on the Reward screen.
    case 'petUpgraded':
    case 'petFee':
      return null;
    case 'brushActed':
      return brushActedLine(event, config, name);
    case 'brushDrops': {
      const die = config.dice[event.die];
      const params = { brush: brushName('loaded_brush'), die: die ? t('die.title', { name: dieName(die) }) : '', color: colorName(event.added[0] ?? event.discarded[0] ?? 'dirty') };
      return t(event.added.length > 0 ? 'log.brushDrops' : 'log.brushDropsLost', params);
    }
    case 'dropsScrubbed':
      return t('log.dropsScrubbed', { brush: brushName('turpentine_sponge'), count: event.removed });
    case 'fury':
      return t('log.fury', { amount: event.bonus });
    case 'victory':
      return config.enemies.length > 1 ? t('log.victoryAll') : t('log.victoryOne', { name: name(0) });
    case 'defeat':
      return t('log.defeat');
  }
}

/**
 * Echo Cast's copy, aimed like the copied spell: at every enemy for an area spell, at the target
 * for one aimed at a single enemy (named only when there are several), or at no one (Block, Heal).
 */
function echoedLine(
  event: Extract<BattleEvent, { type: 'echoed' }>,
  config: BattleConfig,
  name: (index: number | undefined) => string,
): string {
  const attack = config.attacks.find((a) => a.id === event.attackId);
  const spell = attack ? spellName({ id: attack.id, upgraded: event.upgraded || undefined }) : event.attackId;
  if (attack && isAreaSpell(attack)) return t('log.echoedAll', { spell });
  if (attack && aimsAtTarget(attack) && config.enemies.length > 1) return t('log.echoedAt', { spell, target: name(event.target) });
  return t('log.echoed', { spell });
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
    case 'tock':
      return event.enemy === undefined ? t('log.petActs', { pet }) : t('log.petActsOn', { pet, name: name(event.enemy) });
    // Snare's hit names it, and Suds acts outside the fight (its starting Poison, like Smear's, still gets a line).
    case 'snare':
      return event.enemy === undefined ? t('log.petActs', { pet }) : null;
    case 'scrape':
    case 'prism_beetle':
    case 'gilt':
    case 'quill':
    case 'suds':
      return null;
  }
}

/**
 * A Brush acting (RULES.md §4, Brushes): what it adds, named. Loaded Brush, the Sponge, and Siphon's heal and Fresh
 * Bristles' Amped have their own lines after it; Loaded Brush and the Sponge need none here.
 */
function brushActedLine(
  event: Extract<BattleEvent, { type: 'brushActed' }>,
  config: BattleConfig,
  name: (index: number | undefined) => string,
): string | null {
  const brush = brushName(event.brush);
  const n = config.brushes?.numbers;
  switch (event.brush) {
    case 'palette_knife':
      return t('log.brushDamage', { brush, amount: n?.palette_knife.damage ?? 0 });
    case 'gesso_brush':
      return t('log.brushBlock', { brush, amount: n?.gesso_brush.block ?? 0 });
    case 'stippling_brush':
      return t('log.brushPoison', { brush, amount: n?.stippling_brush.poison ?? 0 });
    case 'charcoal_brush':
      return t('log.brushBurn', { brush, name: name(event.enemy), amount: n?.charcoal_brush.burnDamage ?? 0 });
    case 'siphon_brush':
      return t('log.brushSiphon', { brush, name: name(event.enemy) });
    case 'loaded_brush':
    case 'turpentine_sponge':
      return null;
    default:
      return t('log.brushActs', { brush });
  }
}

// ---------- Tooltip texts (hover on PC, tap on touch screens) ----------

/** Who a badge belongs to: the player, or the enemy by name. */
export type Owner = { kind: 'player' } | { kind: 'enemy'; name: string };

export function poisonTip(stacks: number, owner: Owner, status: StatusConfig): string {
  const params = { stacks, count: status.poisonDecay };
  return owner.kind === 'player' ? t('tip.poisonPlayer', params) : t('tip.poisonEnemy', { ...params, name: owner.name });
}

/**
 * A Burn badge's tooltip. An Ignited enemy's Burn ticks once more per `ignite` stack, each of those ticks `backdraft`
 * stronger per Burn stack (RULES.md §2 and §4), so its total counts them all, with what a Curse adds to each tick (`curse`).
 * A single tick leaves that to the Curse badge, like Poison's.
 */
export function burnTip(stacks: number, owner: Owner, status: StatusConfig, { ignite = 0, backdraft = 0, curse = 0 } = {}): string {
  const first = status.burnDamage * stacks;
  const params = { stacks, damage: first, per: status.burnDamage };
  if (owner.kind === 'player') return t(stacks > 1 ? 'tip.burnPlayerStacks' : 'tip.burnPlayer', params);
  if (ignite > 0) {
    const tick = first + curse;
    const extra = tick + backdraft * stacks;
    const ticks = { stacks, name: owner.name, ticks: 1 + ignite, damage: tick + ignite * extra, first: tick, extra };
    return t(extra === tick ? 'tip.burnEnemyTicks' : 'tip.burnEnemyTicksExtra', ticks);
  }
  return t(stacks > 1 ? 'tip.burnEnemyStacks' : 'tip.burnEnemy', { ...params, name: owner.name });
}

export function curseTip(name: string, status: StatusConfig): string {
  return t('tip.curse', { name, bonus: status.curseBonus });
}

/** Where the HP in a damage preview goes, in the order it's lost. */
export type PreviewSource = 'spell' | 'poison' | 'burn' | 'curse' | 'attack';

/** A damage preview's sources that take any HP, in the order the bar shows them from its current HP leftward (DESIGN.md §5). */
export function previewParts(preview: DamagePreview | PlayerDamagePreview): { source: PreviewSource; damage: number }[] {
  const parts: { source: PreviewSource; damage: number }[] = [
    { source: 'spell', damage: preview.directDamage },
    { source: 'poison', damage: preview.poisonDamage },
    { source: 'burn', damage: preview.burnDamage },
    { source: 'curse', damage: preview.curseBonusDamage },
    { source: 'attack', damage: 'attackDamage' in preview ? preview.attackDamage : 0 },
  ];
  return parts.filter((part) => part.damage > 0);
}

const PREVIEW_LINE: Record<PreviewSource, MessageKey> = {
  spell: 'tip.previewSpell',
  poison: 'tip.previewPoison',
  burn: 'tip.previewBurn',
  curse: 'tip.previewCurse',
  attack: 'tip.previewAttack',
};

/** An HP bar's tooltip: a line for each source of the damage to come, your healing on the way, then how it ends (no source). */
export function previewLines(preview: DamagePreview | PlayerDamagePreview): { source: PreviewSource | null; text: string }[] {
  const yours = 'attackDamage' in preview;
  const defeated = yours ? 'tip.previewYouDefeated' : preview.defeatedBySpell ? 'tip.previewDefeatedSpell' : 'tip.previewDefeatedTurn';
  const end = preview.isLethal ? t(defeated) : t('tip.previewLeft', { hp: preview.remainingHp });
  return [
    ...previewParts(preview).map(({ source, damage }) => ({ source, text: t(PREVIEW_LINE[source], { damage }) })),
    ...(yours && preview.healing > 0 ? [{ source: null, text: t('tip.previewHeal', { amount: preview.healing }) }] : []),
    { source: null, text: end },
  ];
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

/** A Bleed badge's tooltip (Milestone 27): what its stacks add to each hit of your spells. */
export function bleedTip(stacks: number, name: string, status: StatusConfig): string {
  return t('tip.bleed', { stacks, name, bonus: stacks * status.bleedBonus });
}

/** An Ignite badge's tooltip (Milestone 27): how many more times the enemy's Burn ticks. */
export function igniteTip(stacks: number, name: string): string {
  return t('tip.ignite', { name, count: stacks });
}

/** Your Armor's (Milestone 27): the layer under your Block. */
export function armorTip(amount: number): string {
  return t('tip.armor', { amount });
}

/** Slowed (Milestone 18): the enemy puts its next action off a turn. */
export function slowTip(name: string): string {
  return t('tip.slowed', { name });
}

/** Scared for `actions` more of its actions: it skips them, and nothing can touch it. */
export function scareTip(actions: number, name: string): string {
  return t('tip.scared', { name, count: actions });
}

/** An immunity to Slow or Scare, like Silence Immunity. */
export function skipImmuneTip(status: 'slow' | 'scare', name: string): string {
  return t(status === 'slow' ? 'tip.slowImmune' : 'tip.scareImmune', { name });
}

export function confusedTip(name: string): string {
  return t('tip.confused', { name });
}

export function scapegoatTip(name: string): string {
  return t('tip.scapegoat', { name });
}

/** Your Amped (Amp up): the next spell's numbers are multiplied. */
export function ampedTip(status: StatusConfig): string {
  return t('tip.amped', { factor: formatNumber(status.ampMultiplier) });
}

/** Hidden (an enemy's Hide): untouchable until its next action, which it still takes. */
export function hiddenTip(name: string): string {
  return t('tip.hidden', { name });
}

/** The share of a spell hit a Thorned enemy deals back, as a whole percent. */
const thornsPercent = (status: StatusConfig) => Math.round(status.thornsShare * 100);

/** Thorns (an enemy's): part of each spell hit on it comes back to you until its next action. */
export function thornsTip(name: string, status: StatusConfig): string {
  return t('tip.thorns', { name, percent: thornsPercent(status) });
}

/** Your Dragged (enemy Drags): your next roll has `count` dice fewer. */
export function draggedTip(count: number): string {
  return t('tip.dragged', { count });
}

/** Your Spikes (Spike Chestplate): enemy hits come back until your turn. */
export function spikesTip(): string {
  return t('tip.spikes');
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

/**
 * Whether a spell can be cast at the current target (colors aside): `blocked` with the engine's
 * reason when it can't (`castError`), `resisted` when it can but its Silence or Slow is wasted (no spell
 * Scares alongside other effects), `thorns` when its damage lands on a Thorned enemy (part of it comes
 * back to you), or null.
 */
export type CastCheck =
  | { kind: 'blocked'; error: ActionError }
  | { kind: 'resisted'; status: SkipStatus; reason: SilenceResistance }
  | { kind: 'thorns'; percent: number }
  | null;

/**
 * A spell's Thorns warning: a damage hit of it lands on a Thorned enemy that's still standing (the
 * target, or any touchable one for an area hit) and is big enough that some of it comes back (the
 * engine rounds the share down, Curse and Bleed included: `thornsBack`).
 */
export function thornsCheck(attack: AttackDefinition, enemies: readonly EnemyState[], target: number, status: StatusConfig): CastCheck {
  const hits = attack.effects.flatMap((e) => (e.type === 'damage' ? [e] : []));
  const thorned = enemies.some(
    (e, i) =>
      e.hp > 0 &&
      e.thorns &&
      !isUntouchable(e) &&
      hits.some((h) => (h.area === true || i === target) && Math.floor((h.amount + spellHitBonus(e, status)) * status.thornsShare) > 0),
  );
  return thorned ? { kind: 'thorns', percent: thornsPercent(status) } : null;
}

/** The note's icon on a card that can't be cast: the status it refuses, or a no-entry sign. */
const BLOCKED_ICON: Partial<Record<ActionError, string>> = {
  silence_immune: '🤐',
  silence_stain: '🤐',
  slow_immune: '⏳',
  slow_stain: '⏳',
  scare_immune: '😱',
  scare_stain: '😱',
  echo_nothing: '🔁',
};

const BLOCKED_NOTE: Partial<Record<ActionError, MessageKey>> = {
  silence_immune: 'spell.silenceBlocked',
  silence_stain: 'spell.silenceBlockedStain',
  slow_immune: 'spell.slowBlocked',
  slow_stain: 'spell.slowBlockedStain',
  scare_immune: 'spell.scareBlocked',
  scare_stain: 'spell.scareBlockedStain',
  untouchable: 'spell.untouchable',
  scapegoat_alone: 'spell.scapegoatAlone',
  echo_nothing: 'spell.echoNothing',
};

/** The Spellbook card's note (`CastCheck`): why it can't be cast at the target, or what of it the target resists. */
export function castNote(check: NonNullable<CastCheck>): string {
  if (check.kind === 'thorns') return `🌵 ${t('spell.thornsBack', { percent: check.percent })}`;
  if (check.kind === 'blocked') {
    const icon = BLOCKED_ICON[check.error] ?? '🚫';
    return `${icon} ${t(BLOCKED_NOTE[check.error] ?? 'spell.blockedFallback')}`;
  }
  const stain = check.reason === 'stain';
  if (check.status === 'slow') return t(stain ? 'spell.slowWastedStain' : 'spell.slowWasted');
  return t(stain ? 'spell.silenceWastedStain' : 'spell.silenceWasted');
}

/**
 * What a card says about the Amped or charged Hum waiting for your next spell (RULES.md §2): `used` when this spell
 * would use it up (the card shows its numbers ×`multiplier`), `kept` when it has no number to double, or null with nothing
 * waiting, or for Echo Cast with nothing to copy yet.
 */
export type CardBoost = { kind: 'used'; multiplier: number } | { kind: 'kept'; hum: boolean; amped: boolean } | null;

export function cardBoost(state: BattleState, config: BattleConfig, attack: AttackDefinition): CardBoost {
  const { hum, amped } = waitingBoost(state, config);
  if (!hum && !amped) return null;
  // Echo Cast follows the spell it copies.
  const { effects } = echoCopy(state, config, attack) ?? attack;
  if (effects.some((e) => e.type === 'echo')) return null;
  const boost = spellBoost(state, config, effects);
  return boost.hum || boost.amped ? { kind: 'used', multiplier: boost.multiplier } : { kind: 'kept', hum, amped };
}

/** `attack`'s `CardBoost` in words, for the spell's tooltip and the `×2` tag's label. Echo Cast shows no numbers of its own. */
export function boostNote(boost: NonNullable<CardBoost>, attack: AttackDefinition): string {
  if (boost.kind === 'used') {
    const copies = attack.effects.some((e) => e.type === 'echo');
    return t(copies ? 'spell.boostedCopy' : 'spell.boosted', { factor: formatNumber(boost.multiplier) });
  }
  if (!boost.hum) return t('spell.keepsAmped');
  return t(boost.amped ? 'spell.keepsAmpedAndHum' : 'spell.keepsHum', { pet: petName('hum') });
}

/**
 * How an enemy's intent is changed: skipped (Silenced), put off to next turn (Slowed), skipped
 * while Scared, turned against someone else (Confused), or softened (Chilled).
 */
export type IntentMark = 'skipped' | 'slowed' | 'scared' | 'confused' | 'chilled';

/** `intent` is what the enemy will really do (a Chilled attack already reduced). */
export function intentTip(intent: EnemyIntent, enemyName: string, status: StatusConfig, mark: IntentMark | null = null): string {
  const params = { name: enemyName, intent: describeIntent(intent) };
  if (mark === 'skipped') return t('tip.intentSkipped', params);
  if (mark === 'slowed') return t('tip.intentSlowed', params);
  if (mark === 'scared') return t('tip.intentScared', params);
  const text = intentText(intent, enemyName, status);
  if (mark === 'confused') return t('tip.intentConfused', { text });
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
    case 'drag':
      return t('tip.intentDrag', { name });
    case 'hide':
      return t('tip.intentHide', { name });
    case 'scramble':
      return t('tip.intentScramble', { name, count: intent.drops });
    case 'thorns':
      return t('tip.intentThorns', { name, percent: thornsPercent(status) });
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
    case 'bleed':
      return t('effectText.bleed', { stacks: effect.stacks, bonus: status.bleedBonus });
    case 'ignite':
      return t(key('effectText.ignite', 'effectText.igniteAll'), { stacks: effect.stacks });
    case 'slow':
      return t('effectText.slow');
    case 'scare':
      return t('effectText.scare', { count: effect.actions });
    case 'confuse':
      return t('effectText.confuse');
    case 'spreadPoison':
      return t('effectText.spreadPoison');
    case 'burnToBlock':
      return t('effectText.burnToBlock', { amount: effect.perStack });
    case 'scapegoat':
      return t('effectText.scapegoat');
    case 'amp':
      return t('effectText.amp', { factor: formatNumber(status.ampMultiplier) });
    case 'recycle':
      return t('effectText.recycle', { count: effect.drops, colors: joinList(effect.colors.map(colorName)) });
    case 'reroll':
      return t('effectText.reroll');
    case 'echo':
      return t(effect.upgraded ? 'effectText.echoUpgraded' : 'effectText.echo');
    case 'spikes':
      return t('effectText.spikes');
    case 'cleanDice':
      return t('effectText.cleanDice', { count: effect.faces });
  }
}

/** A mix as symbols: `Red + Blue → Purple`. */
export function recipeText(recipe: MixRecipe): string {
  return `${colorName(recipe.inputs[0])} + ${colorName(recipe.inputs[1])} → ${colorName(recipe.output)}`;
}

/** The primary paints (Red, Blue, Green): mixing two of them is the first group of the Spellbook's mixes. */
const PRIMARY_PAINTS: readonly Color[] = PAINT_TIERS.find((tier) => tier.tier === 'primary')?.colors ?? [];

/**
 * The Spellbook's mixes in three groups, in this order: two primary paints; a paint with White,
 * Black, or Gold; a Secondary color with a paint (the Tertiary mixes). Empty groups are left out;
 * each keeps the recipes' own order.
 */
export function groupRecipes(recipes: readonly MixRecipe[]): MixRecipe[][] {
  const group = (r: MixRecipe) =>
    isTertiaryColor(r.output) ? 2 : r.inputs.every((c) => PRIMARY_PAINTS.includes(c)) ? 0 : 1;
  return [0, 1, 2].map((g) => recipes.filter((r) => group(r) === g)).filter((list) => list.length > 0);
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
  /** The base colors a Rainbow would pay for (`rainbowCovers`), when it's ready. */
  rainbowFor: readonly Color[] = [],
): string {
  const effects = groupEffects(attack.effects)
    .map((g) => effectSentence(g.effect, status, g.stacks))
    .join(t('list.sentences'));
  const how =
    readiness === 'ready'
      ? rainbowFor.length > 0
        ? t('tip.spellReadyRainbow', { colors: joinAnd(rainbowFor.map(colorName)) })
        : t('tip.spellReady')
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

/** A Daily Challenge's day in the current language ("Thursday, December 17"). A day key has no time zone, so it's read as UTC. */
export function formatDay(day: DayKey): string {
  const date = new Date(dayNumber(day) * 86_400_000);
  return new Intl.DateTimeFormat(langTag(), { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(date);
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
