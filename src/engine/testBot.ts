// A simple greedy bot for simulation tests. Not part of the game.
import { isAreaEffect, isTouchable, resistsSkip, spellHitBonus } from './attacks';
import { applyAction, armPetError, attackHitDamage, castError, cleanableFaces, echoCopy, firstLivingEnemy, getEnemyIntent, healTargets, nextIntents } from './battle';
import { isDefeated } from './combat';
import { eventChoiceBlock, eventDefinition } from './events';
import { findMixPlan } from './mixing';
import { brushSpellEffects } from './brushes';
import { canMaster, countedDrops, masteryRules, masterySpellEffects } from './mastery';
import { multiplySpellEffects, petNumbers } from './pets';
import { canAfford, countColor, isBaseColor, spendColors } from './pool';
import { battleConfigFor, capUpgradePrice, draftRepaintPrice, nextNodes, onFinalFight, repaintDice, runShopPrice } from './run';
import type {
  EventChoice,
  EventEffect,
  MapNode,
  MapNodeKind,
  AttackDefinition,
  BattleAction,
  BattleConfig,
  BattleState,
  Color,
  DieDefinition,
  Effect,
  RunAction,
  RunConfig,
  MasteryRules,
  MixRecipe,
  RepaintTarget,
  RunState,
  StatusConfig,
} from './types';
import { runAttacks, targetedUpgradePrice, upgradableSpells } from './upgrades';

/** Whether enemy `i` will skip its action this turn: Silenced, Slowed, or Scared, and not about to Stain. */
function willSkip(state: BattleState, config: BattleConfig, i: number): boolean {
  const enemy = state.enemies[i]!;
  if (getEnemyIntent(state, config, i)?.type === 'stain') return false;
  return enemy.silenced || enemy.slowed || enemy.scared > 0;
}

/**
 * Whether enemy `i`'s action this turn will reach the player as itself: it is alive and won't skip,
 * isn't Confused, and its Attack, Poison, or Burn isn't taken by a Scapegoat.
 */
function reachesPlayer(state: BattleState, config: BattleConfig, i: number): boolean {
  const enemy = state.enemies[i]!;
  if (isDefeated(enemy) || enemy.confused || willSkip(state, config, i)) return false;
  const intent = getEnemyIntent(state, config, i);
  const redirectable = intent?.type === 'attack' || intent?.type === 'poison' || intent?.type === 'burn';
  return !(redirectable && state.enemies.some((e, j) => j !== i && e.scapegoat && isTouchable(e)));
}

/** Damage enemy `i` will deal when the turn ends (block ignored; Chill, skips, Confuse, and Scapegoat counted). */
function enemyThreat(state: BattleState, config: BattleConfig, i: number): number {
  if (!reachesPlayer(state, config, i)) return 0;
  return attackThreat(state, config, i);
}

/** Damage enemy `i`'s Attack intent deals in all, after its Chill, wherever it lands (0 for other intents). */
function attackThreat(state: BattleState, config: BattleConfig, i: number): number {
  const intent = getEnemyIntent(state, config, i);
  if (intent?.type !== 'attack') return 0;
  return attackHitDamage(intent.amount, state.enemies[i]!, config) * (intent.hits ?? 1);
}

/** Damage the living enemies will deal when the turn ends (block ignored). */
function incomingDamage(state: BattleState, config: BattleConfig): number {
  return state.enemies.reduce((total, _, i) => total + enemyThreat(state, config, i), 0);
}

/** What the bot thinks one Stained face costs it, in HP: a guess, like Poison's ×2 above. */
const STAIN_HARM = 3;
/** Guesses for the Milestone 18 intents, in HP: a die fewer next roll, each scrambled drop, a turn its target can't be hit, Thorns on it. */
const DRAG_HARM = 3;
const SCRAMBLE_HARM_PER_DROP = 1;
const HIDE_HARM = 4;
const THORNS_HARM = 3;

/** Rough worth of everything an enemy intent would do to the player (attack damage, poison, burn), or undo (a heal). */
function intentHarm(state: BattleState, config: BattleConfig, i: number): number {
  if (!reachesPlayer(state, config, i)) return 0;
  return rawHarm(state, config, i);
}

/** `intentHarm` as if enemy `i`'s action were sure to reach the player (for spells that would stop or turn it). */
function rawHarm(state: BattleState, config: BattleConfig, i: number): number {
  const enemy = state.enemies[i]!;
  if (isDefeated(enemy)) return 0;
  const intent = getEnemyIntent(state, config, i);
  if (intent?.type === 'poison') return intent.stacks * 2;
  if (intent?.type === 'burn') return config.status.burnDamage;
  // A Dirty face costs a little every roll for the rest of the run, until it's repainted.
  if (intent?.type === 'stain') return STAIN_HARM * (intent.faces ?? 1);
  if (intent?.type === 'drag') return DRAG_HARM;
  if (intent?.type === 'scramble') return SCRAMBLE_HARM_PER_DROP * intent.drops;
  if (intent?.type === 'hide') return HIDE_HARM;
  if (intent?.type === 'thorns') return THORNS_HARM;
  if (intent?.type === 'heal') {
    // The damage it would undo: the HP its targets are missing, up to the amount each.
    return healTargets(state, i, intent).reduce((sum, j) => {
      const e = state.enemies[j]!;
      return sum + Math.min(intent.amount, e.maxHp - e.hp);
    }, 0);
  }
  return attackThreat(state, config, i);
}

/**
 * HP enemy `j` may get back from heal intents at the end of this turn if a hit
 * leaves it at `hpAfter`: its own self heal, any ally's `all` heal, and a
 * `lowest` heal if it would then be the hurt enemy with the lowest HP (ties go
 * left). Silenced healers heal nothing. Each heal is capped at what it's missing.
 */
function incomingHeal(state: BattleState, config: BattleConfig, j: number, hpAfter: number): number {
  const target = state.enemies[j]!;
  const missing = target.maxHp - hpAfter;
  if (missing <= 0) return 0;
  // The hurt enemy a `lowest` heal would pick after the hit: lowest HP, leftmost on a tie.
  let lowest = -1;
  let lowestHp = Infinity;
  state.enemies.forEach((e, i) => {
    const hp = i === j ? hpAfter : e.hp;
    if (isDefeated(e) || hp >= e.maxHp || hp >= lowestHp) return;
    lowest = i;
    lowestHp = hp;
  });
  let total = 0;
  state.enemies.forEach((healer, k) => {
    if (isDefeated(healer) || healer.confused || willSkip(state, config, k)) return;
    const intent = getEnemyIntent(state, config, k);
    if (intent?.type !== 'heal') return;
    const reach = intent.target ?? 'self';
    if (reach === 'all' || (reach === 'self' && k === j) || (reach === 'lowest' && lowest === j)) total += intent.amount;
  });
  return Math.min(total, missing);
}

/** What damage that a heal will partly undo is worth, per point undone. */
const HEALED_DAMAGE_WORTH = 0.5;

/** What 1 gold is worth to the bot, in damage-equivalent points. */
const GOLD_WORTH = 0.5;

/**
 * The effects `attack` would have if cast now: a charged Hum and Amped multiply its numbers (RULES.md §2, §4 Pets),
 * then Palette Knife, Gesso, and Stippling (RULES.md §4, Brushes) and Power and Venom (Paint Mastery) add to them.
 */
function castEffects(attack: AttackDefinition, state: BattleState, config: BattleConfig): readonly Effect[] {
  const hum = petNumbers(config.pet, 'hum');
  const whole = (n: number) => Math.max(1, Math.round(n));
  const multiplier = (hum && state.petMeter >= hum.meterSize ? whole(hum.spellMultiplier) : 1) * (state.amped ? whole(config.status.ampMultiplier) : 1);
  const brushed = brushSpellEffects(multiplier !== 1 ? multiplySpellEffects(attack.effects, multiplier) : attack.effects, config.brushes).effects;
  return masterySpellEffects(brushed, config.mastery);
}

/** What one new drop in the pool is worth to the bot (Tidal Recycle, Reroll). */
const DROP_WORTH = 2;
/** What rolling every die again is worth: fresh paint, minus the clean drops thrown away (left over, so worth a little less). */
function rerollWorth(state: BattleState, config: BattleConfig): number {
  const thrown = state.pool.filter((c) => c !== 'dirty').length;
  return (config.dice.length - thrown * 0.75) * DROP_WORTH;
}

/** What Spikes are worth per point of damage they'd deal back. */
const SPIKES_WORTH = 0.8;
/** What Amped is worth against the best spell it could double next (that spell isn't sure to come). */
const AMP_WORTH = 0.7;

/**
 * What Amped would add to the next spell (RULES.md §2): the best other spell still affordable once
 * `attack` is paid for, scored as it is now (its extra value is what Amped doubles). Nothing while already Amped.
 */
function ampWorth(attack: AttackDefinition, state: BattleState, config: BattleConfig): number {
  if (state.amped) return 0;
  const pool = spendColors(state.pool, attack.cost);
  if (!pool) return 0;
  // A charged Hum fires on Amp up itself, so the next spell gets only Amped.
  const hum = petNumbers(config.pet, 'hum');
  const petMeter = hum && state.petMeter >= hum.meterSize ? 0 : state.petMeter;
  const after: BattleState = { ...state, pool, petMeter };
  let best = 0;
  for (const other of config.attacks) {
    if (other.effects.some((e) => e.type === 'amp' || e.type === 'echo') || !canAfford(pool, other.cost)) continue;
    best = Math.max(best, bestTarget(other, after, config).value);
  }
  return best * (config.status.ampMultiplier - 1) * AMP_WORTH;
}

/** What each drop that fills Hum's meter is worth to the bot: a step toward a doubled spell. */
const HUM_FEED_WORTH = 1;

/** Worth of the drops `attack` would add to Hum's meter (none once it's charged: that cast fires it). */
function humFeedWorth(attack: AttackDefinition, state: BattleState, config: BattleConfig): number {
  const hum = petNumbers(config.pet, 'hum');
  if (!hum || !config.petColor || state.petMeter >= hum.meterSize) return 0;
  const need = attack.cost[config.petColor] ?? 0;
  // Only real drops feed Hum: as in `payment`, a Rainbow pays for the ones of a base color the pool lacks.
  const paid = isBaseColor(config.petColor) && state.pool.includes('rainbow') ? Math.min(need, countColor(state.pool, config.petColor)) : need;
  const fed = Math.min(hum.meterSize - state.petMeter, paid);
  return fed * HUM_FEED_WORTH;
}

/** Rough value of casting `attack` at enemy `target` now. */
function score(attack: AttackDefinition, state: BattleState, config: BattleConfig, target: number): number {
  const { status } = config;
  // Spells can't touch a Scared enemy, so it counts for nothing here.
  const living = state.enemies.map((e, i) => ({ e, i })).filter(({ e }) => isTouchable(e));
  const { player } = state;
  // Armor soaks what Block doesn't, and it's gone after the fight anyway.
  const soak = player.block + player.armor;
  const uncoveredHit = Math.max(0, incomingDamage(state, config) - soak);
  const afflicted = player.statuses.poison > 0 || player.statuses.burn > 0;
  let value = humFeedWorth(attack, state, config);
  // Snare (RULES.md §4, Pets) hurts an enemy each time it skips an action, so a skip is worth that much more.
  const snareHit = petNumbers(config.pet, 'snare')?.damagePerSkip ?? 0;
  // Thorns (RULES.md §2): HP this spell's hits on Thorned enemies would deal back to you.
  let thorned = 0;
  for (const effect of castEffects(attack, state, config)) {
    const hit = isAreaEffect(effect) ? living : living.filter(({ i }) => i === target);
    switch (effect.type) {
      case 'damage':
        for (const { e, i } of hit) {
          const dealt = effect.amount + spellHitBonus(e, status);
          // A hit that doesn't kill may be healed back this turn, so it counts for less.
          const hpAfter = e.hp - Math.max(0, dealt - e.block);
          const undone = hpAfter <= 0 ? 0 : Math.min(dealt, incomingHeal(state, config, i, hpAfter));
          value += dealt - undone * (1 - HEALED_DAMAGE_WORTH);
          // A hit that kills a Thorned enemy isn't dealt back.
          if (e.thorns && hpAfter > 0) thorned += Math.floor(dealt * status.thornsShare);
        }
        break;
      case 'poison':
        value += effect.stacks * 2 * hit.length;
        break;
      case 'burn':
        // An Ignited enemy's Burn ticks once more per stack.
        for (const { e } of hit) value += status.burnDamage * (effect.stacks ?? 1) * (1 + e.ignite);
        break;
      case 'multiplyPoison':
        for (const { e } of hit) value += e.statuses.poison * (effect.factor - 1) * 2;
        break;
      case 'block': {
        const amount = effect.cleanAmount !== undefined && !afflicted ? effect.cleanAmount : effect.amount;
        value += Math.min(amount, uncoveredHit);
        break;
      }
      case 'heal':
        // Worth less than damage at high HP, more when low.
        value += Math.min(effect.amount, player.maxHp - player.hp) * (player.hp < player.maxHp / 2 ? 1.5 : 0.75);
        break;
      case 'cleanse': {
        const limit = effect.stacks ?? Infinity;
        value += Math.min(player.statuses.poison, limit) * 2 + Math.min(player.statuses.burn, limit) * status.burnDamage;
        break;
      }
      case 'curse':
        // Pays off on this turn's status ticks plus one more hit.
        for (const { e } of hit) {
          if (e.cursed) continue;
          const ticks = (e.statuses.poison > 0 ? 1 : 0) + (e.statuses.burn > 0 ? 1 + e.ignite : 0);
          value += status.curseBonus * (ticks + 1);
        }
        break;
      case 'silence':
      case 'slow':
        // A skip is worth the action it stops (`intentHarm` is 0 for one that won't reach you anyway).
        // A Slowed intent comes back next turn, but the enemy still loses an action over the fight.
        for (const { e, i } of hit) {
          // A Stain can't be Silenced or Slowed (Issue #47, Milestone 18).
          if (resistsSkip(effect.type, e, getEnemyIntent(state, config, i))) continue;
          value += Math.min(intentHarm(state, config, i), uncoveredHit + SKIP_HARM_CAP);
          // Each skip is a Snare hit, unless it already carries this status (they don't stack).
          if (!(effect.type === 'silence' ? e.silenced : e.slowed)) value += snareHit;
        }
        break;
      case 'scare':
        // Like a Silence for each action it lasts (the later ones are guesses, so they count for less).
        for (const { e, i } of hit) {
          if (resistsSkip('scare', e, getEnemyIntent(state, config, i))) continue;
          const first = Math.min(intentHarm(state, config, i), uncoveredHit + SKIP_HARM_CAP);
          value += first * (1 + LATER_SCARE_WORTH * (effect.actions - 1));
          // Each skipped action is a Snare hit (a Scared enemy is untouchable, so it isn't Scared yet).
          value += snareHit * effect.actions;
        }
        break;
      case 'confuse':
        // It stops the action reaching you; an Attack turned on another enemy hurts it too.
        for (const { e, i } of hit) {
          // A Confused Hide or Thorns happens as normal: nothing to stop.
          const own = getEnemyIntent(state, config, i)?.type;
          if (e.confused || own === 'hide' || own === 'thorns') continue;
          const others = living.filter((o) => o.i !== i).length;
          value += Math.min(intentHarm(state, config, i), uncoveredHit + SKIP_HARM_CAP);
          if (others > 0 && reachesPlayer(state, config, i)) value += attackThreat(state, config, i) * CONFUSED_HIT_WORTH;
        }
        break;
      case 'spreadPoison':
        for (const { e, i } of hit) value += e.statuses.poison * 2 * living.filter((o) => o.i !== i).length;
        break;
      case 'burnToBlock':
        // Block now, for the Burn that would have ticked: only worth it when the Block is needed,
        // and none comes if the spell's damage kills the target first.
        for (const { e } of hit) {
          if (spellDamage(castEffects(attack, state, config), e, status) - e.block >= e.hp) continue;
          const stacks = e.statuses.burn;
          value += Math.min(stacks * effect.perStack, uncoveredHit) - stacks * status.burnDamage * (1 + e.ignite);
        }
        break;
      case 'scapegoat':
        // Every other enemy's Attack, Poison, or Burn hits the target instead: harm stopped, damage dealt.
        for (const { i } of hit) {
          let stopped = 0;
          let dealt = 0;
          for (const { i: j } of living) {
            if (j === i || !reachesPlayer(state, config, j)) continue;
            stopped += rawHarm(state, config, j);
            dealt += attackThreat(state, config, j);
          }
          value += Math.min(stopped, uncoveredHit + SKIP_HARM_CAP) + dealt;
        }
        break;
      case 'chill':
        for (const { e, i } of hit) {
          if (e.chilled) continue;
          value += Math.min(enemyThreat(state, config, i) * (1 - status.chillMultiplier), uncoveredHit);
        }
        break;
      case 'gold':
        // Gold buys power later, so it is worth less than damage now.
        value += effect.amount * GOLD_WORTH;
        break;
      case 'bounty':
        // Pays only if the enemy dies, which the bot usually manages.
        value += effect.stacks * status.bountyGold * GOLD_WORTH * hit.length;
        break;
      case 'bleed':
        // Pays on the hits still to come: nothing if this spell kills first, and never more than the HP left.
        for (const { e } of hit) {
          const hpLeft = e.hp - Math.max(0, spellDamage(castEffects(attack, state, config), e, status) - e.block);
          value += Math.min(effect.stacks * status.bleedBonus * BLEED_HITS, Math.max(0, hpLeft));
        }
        break;
      case 'ignite': {
        // Each stack ticks the Burn on the enemy again now (this spell's own included), then every later Burn.
        const added = castEffects(attack, state, config).reduce(
          (sum, b) => sum + (b.type === 'burn' && isAreaEffect(b) === isAreaEffect(effect) ? b.stacks ?? 1 : 0),
          0,
        );
        for (const { e } of hit) {
          value += Math.min(effect.stacks * status.burnDamage * (e.statuses.burn + added + LATER_BURNS), e.hp);
        }
        break;
      }
      case 'amp':
        value += ampWorth(attack, state, config);
        break;
      case 'recycle':
        value += effect.drops * DROP_WORTH;
        break;
      case 'reroll': {
        value += rerollWorth(state, config);
        break;
      }
      case 'echo': {
        // Worth what the copy would do at this target (no paint spent on it).
        const copy = echoCopy(state, config, attack);
        if (copy) value += score(copy, state, config, target);
        break;
      }
      case 'spikes':
        if (!state.spikes) value += incomingDamage(state, config) * SPIKES_WORTH;
        break;
      case 'cleanDice':
        // Each cleaned face stops what a Stain costs.
        value += STAIN_HARM * Math.min(effect.faces, cleanableFaces(config.dice, config.stains ?? []).length);
        break;
    }
  }
  if (thorned > 0) {
    // Never a spell whose Thorns would take the bot down; otherwise each point back costs more when low.
    if (thorned >= player.hp + soak) return -Infinity;
    value -= Math.max(0, thorned - soak) * (player.hp < player.maxHp / 2 ? THORNS_HP_WORTH_LOW : 1);
  }
  return value;
}

/** Guesses for Milestone 27: spell hits a Bleeding enemy still takes, and Burn stacks an Ignited one still gets. */
const BLEED_HITS = 4;
const LATER_BURNS = 1;

/** What each HP Thorns would take is worth below half HP (1 above). */
const THORNS_HP_WORTH_LOW = 2;

/** Damage these effects' hits deal to `enemy` (its Curse and Bleed included), before its Block. */
function spellDamage(effects: readonly Effect[], enemy: BattleState['enemies'][number], status: StatusConfig): number {
  const bonus = spellHitBonus(enemy, status);
  return effects.reduce((sum, e) => sum + (e.type === 'damage' ? e.amount + bonus : 0), 0);
}

/** How far past the uncovered hit a skipped action counts (its Poison, Burn, or Stain still matter). */
const SKIP_HARM_CAP = 6;
/** What each Scare action after the first is worth, against the first. */
const LATER_SCARE_WORTH = 0.7;
/** What a Confused Attack's damage on another enemy is worth, per point (the target is random). */
const CONFUSED_HIT_WORTH = 0.5;

/**
 * The best enemy to aim `attack` at, among those it can be cast at (`castError`); ties go to the
 * weakest, so the crowd thins out. Value -Infinity when it can't be cast at anyone.
 */
function bestTarget(attack: AttackDefinition, state: BattleState, config: BattleConfig): { target: number; value: number } {
  const intents = nextIntents(state, config);
  const living = state.enemies
    .map((e, i) => ({ e, i }))
    .filter(({ e, i }) => !isDefeated(e) && castError(state, config, attack, i, intents) === null);
  let best = { target: living[0]?.i ?? firstLivingEnemy(state), value: -Infinity, hp: Infinity };
  for (const { e, i } of living) {
    const value = score(attack, state, config, i);
    if (value > best.value || (value === best.value && e.hp < best.hp)) best = { target: i, value, hp: e.hp };
  }
  return { target: best.target, value: best.value };
}

/** How many mixes ahead the bot plans: three, so a Tertiary spell with a Secondary in its cost (Sanctuary: Silver + Pink, from Grey, Silver, and Pink) is reachable. */
const BOT_MAX_MIXES = 3;

/** A spell one mix away must beat the best ready spell by this factor before the bot mixes for it. */
const MIX_WORTH = 1.5;

/**
 * The cast that wins the fight now and leaves the best Mastery drops (RULES.md §4, Paint Mastery), or null when none
 * wins it. Drops are worth the share of a level each makes; ties go to the most clean paint left (each drop pays gold).
 */
function winningCast(state: BattleState, config: BattleConfig, rules: MasteryRules): RunAction | null {
  let best: { action: RunAction; levels: number; left: number } | null = null;
  for (const attack of config.attacks) {
    if (!canAfford(state.pool, attack.cost) || !attack.effects.some((e) => e.type === 'damage' || e.type === 'echo')) continue;
    for (let target = 0; target < state.enemies.length; target++) {
      const action = { type: 'trigger', attackId: attack.id, target } as const;
      // No draw decides whether a cast wins, so a fixed RNG tries it without peeking at the fight's own.
      const result = applyAction(state, action, config, () => 0);
      if (!result.ok || result.state.phase !== 'victory') continue;
      const { pool, turn } = result.state;
      const levels = countedDrops(pool, turn, rules).reduce((sum, i) => {
        const color = pool[i]!;
        return canMaster(color) ? sum + 1 / rules.thresholds[rules.stats[color].tier] : sum;
      }, 0);
      const left = pool.filter((c) => c !== 'dirty').length;
      if (!best || levels > best.levels || (levels === best.levels && left > best.left)) {
        best = { action: { type: 'battle', action }, levels, left };
      }
    }
  }
  return best?.action ?? null;
}

/** A plan's step as an action, naming the color to make: a Rainbow could make several. */
function mixStep({ inputs, output }: MixRecipe): BattleAction {
  return { type: 'mix', colors: inputs, output };
}

function battleAction(state: BattleState, config: BattleConfig, mastery: MasteryRules | null): RunAction {
  const win = mastery && winningCast(state, config, mastery);
  if (win) return win;

  const ready = config.attacks
    .filter((a) => canAfford(state.pool, a.cost))
    .map((a) => ({ a, ...bestTarget(a, state, config) }))
    .sort((x, y) => y.value - x.value);
  const bestReady = ready[0] && ready[0].value > 0 ? ready[0] : undefined;

  // Spells up to three mixes away, best first.
  // Only spells with a mix plan are scored (scoring is the slow part).
  const craftable = config.attacks
    .flatMap((a) => {
      const plan = findMixPlan(state.pool, a.cost, config.recipes, BOT_MAX_MIXES);
      return plan && plan.length > 0 ? [{ a, plan, value: bestTarget(a, state, config).value }] : [];
    })
    .filter((x) => x.value > 0)
    .sort((x, y) => y.value - x.value);
  const oneMix = craftable.find((x) => x.plan.length === 1);

  // Mix first when a spell one mix away is clearly better than anything ready.
  if (oneMix && (!bestReady || oneMix.value > bestReady.value * MIX_WORTH)) {
    return { type: 'battle', action: mixStep(oneMix.plan[0]!) };
  }
  if (bestReady) {
    return { type: 'battle', action: { type: 'trigger', attackId: bestReady.a.id, target: bestReady.target } };
  }
  // Nothing worth casting: mix toward the best spell a few mixes away.
  const mix = craftable[0]?.plan[0];
  if (mix) return { type: 'battle', action: mixStep(mix) };

  // A pool of one color can't mix, and once the next roll would overflow it, the drops of other colors are thrown away:
  // a pool of a color that only blocks never makes room for one that hits (a stalemate, Milestone 22.4). Then the bot
  // spends paint on any spell it may cast.
  const overflows = state.pool.length + config.dice.length > config.maxPoolSize && new Set(state.pool).size === 1;
  // A free reroll (Luck) comes before that, and before the turn ends, when it brings more paint than it throws away.
  if (state.freeRerolls > 0 && (overflows || rerollWorth(state, config) > 0)) return { type: 'battle', action: { type: 'freeReroll' } };
  const dump = overflows ? ready.find((x) => x.value > -Infinity) : undefined;
  if (dump) return { type: 'battle', action: { type: 'trigger', attackId: dump.a.id, target: dump.target } };

  // About to end the turn: the drops left over can feed Scrape.
  const guard = scrapeTarget(state, config);
  if (guard !== null) return { type: 'battle', action: { type: 'armPet', target: guard } };
  return { type: 'battle', action: { type: 'endTurn' } };
}

/** Scrape is armed only against an action worth at least this much (in `intentHarm` terms, one hit for an Attack). */
const SCRAPE_MIN_HARM = 5;

/**
 * The enemy the bot arms Scrape on as it ends its turn (RULES.md §4, Pets): the one whose action
 * Scrape would absorb the most of (an Attack's first hit, or a whole Poison, Burn, or Stain), if
 * that clears `SCRAPE_MIN_HARM`. Enemies whose action won't reach you are skipped.
 */
function scrapeTarget(state: BattleState, config: BattleConfig): number | null {
  if (!petNumbers(config.pet, 'scrape')) return null;
  let best: number | null = null;
  let bestHarm = SCRAPE_MIN_HARM;
  for (let i = 0; i < state.enemies.length; i++) {
    const enemy = state.enemies[i]!;
    // An enemy that skips, is Confused, or whose action a Scapegoat takes won't reach you: no guard needed.
    if (!reachesPlayer(state, config, i) || armPetError(state, config, i)) continue;
    const intent = getEnemyIntent(state, config, i);
    const harm = intent?.type === 'attack' ? attackHitDamage(intent.amount, enemy, config) : intentHarm(state, config, i);
    if (best === null ? harm >= bestHarm : harm > bestHarm) {
      best = i;
      bestHarm = harm;
    }
  }
  return best;
}

// ---------- Spell upgrades ----------

/** Rough worth of one cast of these effects, outside any battle (area effects count two enemies). */
function effectsWorth(effects: readonly Effect[], status: StatusConfig): number {
  let value = 0;
  for (const effect of effects) {
    const targets = isAreaEffect(effect) ? 2 : 1;
    switch (effect.type) {
      case 'damage':
        value += effect.amount * targets;
        break;
      case 'block':
        value += (effect.cleanAmount ?? effect.amount) * 0.7;
        break;
      case 'poison':
        value += effect.stacks * 2 * targets;
        break;
      case 'burn':
        value += status.burnDamage * targets;
        break;
      case 'multiplyPoison':
        value += (effect.factor - 1) * 4 * targets;
        break;
      case 'heal':
        value += effect.amount * 0.75;
        break;
      case 'cleanse':
        value += effect.stacks === undefined ? 4 : effect.stacks * 2;
        break;
      case 'curse':
        value += status.curseBonus * 2 * targets;
        break;
      case 'silence':
        value += (effect.noImmunity ? 9 : 6) * targets;
        break;
      case 'slow':
      case 'confuse':
      case 'scapegoat':
        value += 6;
        break;
      case 'scare':
        value += 6 * effect.actions;
        break;
      case 'spreadPoison':
        value += 4;
        break;
      case 'burnToBlock':
        value += effect.perStack * 0.7;
        break;
      case 'chill':
        value += 4 * targets;
        break;
      case 'gold':
        value += effect.amount * GOLD_WORTH;
        break;
      case 'bounty':
        value += effect.stacks * status.bountyGold * GOLD_WORTH * targets;
        break;
      case 'bleed':
        value += effect.stacks * status.bleedBonus * BLEED_HITS * targets;
        break;
      case 'ignite':
        value += effect.stacks * status.burnDamage * (1 + LATER_BURNS) * targets;
        break;
      case 'amp':
        value += 6;
        break;
      case 'recycle':
        value += effect.drops * DROP_WORTH;
        break;
      case 'reroll':
        value += 4;
        break;
      case 'echo':
        // Echo Cast+'s copy is a `+` spell: about what an upgrade adds.
        value += effect.upgraded ? 9 : 6;
        break;
      case 'spikes':
        value += 5;
        break;
      case 'cleanDice':
        value += effect.faces * STAIN_HARM;
        break;
    }
  }
  return value;
}

/**
 * How likely a roll of these dice pays `attack`: per needed base color, its expected count per roll (capped at 1), multiplied.
 * Rainbow faces count toward the needed color the dice roll least.
 */
function castChance(attack: AttackDefinition, run: RunState, cfg: RunConfig): number {
  const expected = (color: Color) =>
    run.dice.reduce((sum, die) => sum + die.faces.filter((f) => f === color).length / die.faces.length, 0);
  const baseColors = (color: Color): Color[] => {
    const recipe = cfg.battle.recipes.find((r) => r.output === color);
    return recipe ? recipe.inputs.flatMap(baseColors) : [color];
  };
  const needed = Object.entries(attack.cost).flatMap(([color, n]) =>
    Array.from({ length: n ?? 0 }, () => baseColors(color as Color)).flat(),
  );
  const counts = needed.map(expected);
  if (counts.length > 0) counts[counts.indexOf(Math.min(...counts))]! += expected('rainbow');
  return counts.reduce((chance, count) => chance * Math.min(1, count), 1);
}

/** What upgrading `attack` is worth to this run: the extra value per cast, times how often it can be cast. */
function upgradeGain(attack: AttackDefinition, run: RunState, cfg: RunConfig): number {
  if (!attack.upgrade) return 0;
  const { status } = cfg.battle;
  return (effectsWorth(attack.upgrade.effects, status) - effectsWorth(attack.effects, status)) * castChance(attack, run, cfg);
}

/** The spell (by id) worth the most to upgrade among `ids`, with its gain. */
function bestUpgrade(ids: readonly string[], run: RunState, cfg: RunConfig): { id: string; gain: number } | null {
  let best: { id: string; gain: number } | null = null;
  for (const id of ids) {
    const attack = cfg.battle.attacks.find((a) => a.id === id);
    const gain = attack ? upgradeGain(attack, run, cfg) : 0;
    if (!best || gain > best.gain) best = { id, gain };
  }
  return best;
}

/**
 * An upgrade the bot takes only when its gain clears this bar (Targeted needs twice as much).
 * Rewards pay most of a run's gold, so a low bar trades away too much of it: over 1,000 seeds
 * a bar of 1 won 10%, 3 won 14-17%, and never upgrading 21% (Milestone 9, Task 4).
 */
const MIN_UPGRADE_GAIN = 3;
/** Gold the bot keeps after a Draft, since it can't know what the Draft will offer. */
const DRAFT_RESERVE = 20;

/** The shop upgrade the bot wants to buy now, if any. */
function shopUpgradeAction(run: RunState, cfg: RunConfig): RunAction | null {
  const spotlightPrice = runShopPrice(run, cfg, cfg.economy.shop.spotlightPrice);
  const draftPrice = runShopPrice(run, cfg, cfg.economy.shop.draftPrice);
  const { spotlight, spotlightSold, draftSold, targetedSold } = run.shopUpgrades;
  const left = upgradableSpells(run, cfg).map((a) => a.id);
  if (left.length === 0) return null;
  // Dice slots compound, so upgrades only get gold that the next slot doesn't need.
  const reserve = run.diceCap < cfg.maxDiceCap ? capUpgradePrice(run, cfg) : 0;
  const affords = (price: number) => run.gold - price >= reserve;
  if (spotlight && !spotlightSold && left.includes(spotlight) && affords(spotlightPrice)) {
    if ((bestUpgrade([spotlight], run, cfg)?.gain ?? 0) >= MIN_UPGRADE_GAIN) return { type: 'buySpotlightUpgrade' };
  }
  const best = bestUpgrade(left, run, cfg);
  if (!targetedSold && best && best.gain >= MIN_UPGRADE_GAIN * 2 && affords(targetedUpgradePrice(run, cfg))) {
    return { type: 'buyTargetedUpgrade', attackId: best.id };
  }
  if (!draftSold && best && best.gain >= MIN_UPGRADE_GAIN && affords(draftPrice + DRAFT_RESERVE)) {
    return { type: 'buyDraftUpgrade' };
  }
  return null;
}

// ---------- Repaint ----------

/** The base paints a color is mixed from (itself, for a base color). */
function baseColorsOf(color: Color, cfg: RunConfig): Color[] {
  const recipe = cfg.battle.recipes.find((r) => r.output === color);
  return recipe ? recipe.inputs.flatMap((c) => baseColorsOf(c, cfg)) : [color];
}

/**
 * A spell's worth for choosing paint. Unlike `effectsWorth` (which compares a spell with its
 * `+` form), it weighs Block above damage and Poison lower: measured with one repaint in the
 * Warrior's first shop, turning a Blue face Red cut its wins from 19.5% to 11%, and a Red
 * face Green to 11.5% (Milestone 14).
 */
function paintWorth(effects: readonly Effect[], status: StatusConfig): number {
  return effects.reduce((sum, e) => {
    if (e.type === 'block') return sum + (e.cleanAmount ?? e.amount) * BLOCK_PAINT_WORTH;
    if (e.type === 'poison') return sum + e.stacks * POISON_PAINT_WORTH * (isAreaEffect(e) ? 2 : 1);
    return sum + effectsWorth([e], status);
  }, 0);
}
const BLOCK_PAINT_WORTH = 1.3;
const POISON_PAINT_WORTH = 1;

/** The run's spells as worth per cast and the base colors one cast needs (mixes expanded), best per drop first. */
function spellNeeds(run: RunState, cfg: RunConfig): { worth: number; needed: Color[] }[] {
  const baseColors = (color: Color) => baseColorsOf(color, cfg);
  return runAttacks(run, cfg)
    .map((a) => ({
      worth: paintWorth(a.effects, cfg.battle.status),
      needed: Object.entries(a.cost).flatMap(([color, n]) =>
        Array.from({ length: n ?? 0 }, () => baseColors(color as Color)).flat(),
      ),
    }))
    .filter((s) => s.needed.length > 0)
    .sort((a, b) => b.worth / b.needed.length - a.worth / a.needed.length);
}

/**
 * Rough worth of these dice per roll: the roll's expected paint (each face counts, so a die's
 * fourth Red is worth something) spent greedily on the spells that pay the most per drop,
 * fractional casts allowed. Mixed spells need their recipe's base colors. A Rainbow
 * face counts as whichever of those colors makes the dice worth the most (one face at a time).
 */
function diceWorth(dice: readonly DieDefinition[], spells: ReturnType<typeof spellNeeds>, cfg: RunConfig): number {
  const dieIndex = dice.findIndex((die) => die.faces.includes('rainbow'));
  if (dieIndex >= 0) {
    const faceIndex = dice[dieIndex]!.faces.indexOf('rainbow');
    const as = (color: Color) =>
      dice.map((die, d) => (d === dieIndex ? { ...die, faces: die.faces.map((f, i) => (i === faceIndex ? color : f)) } : die));
    // Picked with the other Rainbow faces counting for nothing yet (Dirty), so many of them stay cheap to value.
    const settled = (color: Color) => as(color).map((die) => ({ ...die, faces: die.faces.map((f): Color => (f === 'rainbow' ? 'dirty' : f)) }));
    let best: { color: Color; worth: number } | null = null;
    for (const color of new Set(spells.flatMap((s) => s.needed))) {
      const worth = diceWorth(settled(color), spells, cfg);
      if (!best || worth > best.worth) best = { color, worth };
    }
    return diceWorth(as(best?.color ?? 'dirty'), spells, cfg);
  }
  // A pre-mixed face (a vault die's Pink, Orange, ...) counts as the base paints of its recipe.
  const pool = new Map<Color, number>();
  for (const die of dice) {
    for (const face of die.faces) {
      for (const c of baseColorsOf(face, cfg)) pool.set(c, (pool.get(c) ?? 0) + 1 / die.faces.length);
    }
  }
  let total = 0;
  for (const { worth, needed } of spells) {
    const need = new Map<Color, number>();
    for (const c of needed) need.set(c, (need.get(c) ?? 0) + 1);
    const casts = Math.min(...[...need].map(([c, n]) => (pool.get(c) ?? 0) / n));
    if (casts <= 0) continue;
    for (const [c, n] of need) pool.set(c, pool.get(c)! - casts * n);
    total += worth * casts;
  }
  return total;
}

/** The repaint (any face, one of `colors`) that raises `diceWorth` the most, with its gain. */
function bestRepaint(run: RunState, cfg: RunConfig, colors: readonly Color[]): { target: RepaintTarget; gain: number } | null {
  const spells = spellNeeds(run, cfg);
  const before = diceWorth(run.dice, spells, cfg);
  let best: { target: RepaintTarget; gain: number } | null = null;
  run.dice.forEach((die, dieIndex) => {
    // Faces of one color on one die repaint the same way, so try each color once.
    const tried = new Set<Color>();
    die.faces.forEach((face, faceIndex) => {
      if (tried.has(face)) return;
      tried.add(face);
      for (const color of colors) {
        const target = { dieIndex, faceIndex, color };
        const dice = repaintDice(run.dice, target, cfg);
        if (!dice) continue;
        const gain = diceWorth(dice, spells, cfg) - before;
        if (!best || gain > best.gain) best = { target, gain };
      }
    });
  });
  return best;
}

/** A repaint the bot takes only when it raises `diceWorth` by this much (a Draft needs twice as much). */
const MIN_REPAINT_GAIN = 0.5;

/** The shop repaint the bot wants to buy now, if any: the Spotlight first, then a Draft. */
function shopRepaintAction(run: RunState, cfg: RunConfig): RunAction | null {
  const reserve = run.diceCap < cfg.maxDiceCap ? capUpgradePrice(run, cfg) : 0;
  const affords = (price: number) => run.gold - price >= reserve;
  const { spotlight, spotlightSold } = run.shopRepaint;
  // The Spotlight is cheap enough to buy without keeping gold back for the next dice slot.
  if (spotlight && !spotlightSold && run.gold >= runShopPrice(run, cfg, cfg.economy.shop.spotlightRepaintPrice)) {
    const best = bestRepaint(run, cfg, [spotlight]);
    if (best && best.gain >= MIN_REPAINT_GAIN) {
      const { dieIndex, faceIndex } = best.target;
      return { type: 'buySpotlightRepaint', face: { dieIndex, faceIndex } };
    }
  }
  // A Draft's colors aren't known before paying, so the bot judges it by the Primary colors,
  // the tier most draws land in: it buys when even one of those would clear the bar.
  if (!run.shopRepaint.draftSold && affords(draftRepaintPrice(run, cfg))) {
    const primary = cfg.paintTiers.find((t) => t.tier === 'primary')?.colors ?? [];
    const best = bestRepaint(run, cfg, primary);
    if (best && best.gain >= MIN_REPAINT_GAIN * 2) return { type: 'buyDraftRepaint' };
  }
  return null;
}

/** After its other buys, the bot heals in the Shop below this share of max HP. */
const TOP_UP_HEAL_BELOW = 0.7;

/** The bot heals at a Rest node below this share of max HP (else it Polishes, when a repaint gains something). */
const REST_HEAL_BELOW = 0.7;

/**
 * How much the bot wants a node, given its HP now: Rest when hurt, Elites only when healthy, Fights over Events (a
 * Mystery Event is a gamble the bot weighs only once it's there). Every won fight leads to a shop, so none is a node.
 */
function nodeWorth(kind: MapNodeKind, run: RunState): number {
  const health = run.hp / run.maxHp;
  switch (kind) {
    case 'fight':
      return 2;
    case 'event':
      return 1.5;
    case 'elite':
      return health > 0.7 ? 2.5 : -2;
    case 'rest':
      return health < 0.5 ? 4 : 0.5;
    case 'boss':
      return 0;
  }
}

/** The next node on the path the bot likes best, judging every node ahead by what it wants now (`nodeWorth`). */
function chooseNode(run: RunState): MapNode {
  const { map } = run.route!;
  const best = new Map<string, number>();
  for (let r = map.rows.length - 1; r >= 0; r--) {
    for (const node of map.rows[r]!) {
      const ahead = Math.max(0, ...node.next.map((id) => best.get(id) ?? 0));
      best.set(node.id, nodeWorth(node.kind, run) + ahead);
    }
  }
  const options = nextNodes(run);
  if (options.length === 0) throw new Error('No node to choose');
  return options.reduce((a, b) => (best.get(b.id)! > best.get(a.id)! ? b : a));
}

// ---------- Mystery Events ----------

/**
 * What the bot thinks things are worth at an event, in gold: an HP point (more when hurt), a point of max HP, an
 * upgrade or a paint that clears its usual bar, and a Dirty face (`STAIN_HARM` HP a roll, so about a repaint's price).
 */
const EVENT_HP_WORTH = 1.5;
const EVENT_MAX_HP_WORTH = 3;
const EVENT_UPGRADE_WORTH = 30;
/** What a random Brush is worth to the bot, in gold (about what the Shop asks for one). */
const EVENT_BRUSH_WORTH = 50;
const EVENT_RANDOM_UPGRADE_WORTH = 20;
const EVENT_PAINT_WORTH = 15;
const EVENT_DIRTY_WORTH = 12;
/** The bot never pays HP that would leave it under this share of max HP. */
const EVENT_HP_FLOOR = 0.4;

/** What one event effect is worth to the bot now, in gold. */
function eventEffectWorth(effect: EventEffect, run: RunState, cfg: RunConfig, paint: Color | null, repaints: boolean): number {
  const hurtScale = run.hp < run.maxHp / 2 ? 2 : 1;
  switch (effect.type) {
    case 'gold':
      return effect.amount;
    case 'hp':
      return effect.amount * EVENT_HP_WORTH * hurtScale;
    case 'healShare':
      return Math.min(run.maxHp - run.hp, Math.ceil(run.maxHp * effect.share)) * EVENT_HP_WORTH * hurtScale;
    case 'maxHp':
      return effect.amount * EVENT_MAX_HP_WORTH;
    case 'upgrade': {
      const best = bestUpgrade(upgradableSpells(run, cfg).map((a) => a.id), run, cfg);
      if (effect.pick === 'choose') return best && best.gain >= MIN_UPGRADE_GAIN ? EVENT_UPGRADE_WORTH : 0;
      return best ? EVENT_RANDOM_UPGRADE_WORTH : 0;
    }
    case 'paint': {
      const best = repaints && paint ? bestRepaint(run, cfg, [paint]) : null;
      return best && best.gain >= MIN_REPAINT_GAIN ? EVENT_PAINT_WORTH : -Infinity;
    }
    case 'dirty':
      return -effect.faces * EVENT_DIRTY_WORTH;
    case 'cleanAll':
      return cleanableFaces(run.dice, run.stains).length * EVENT_DIRTY_WORTH;
    case 'brush':
      return EVENT_BRUSH_WORTH;
  }
}

/** A choice's worth to the bot: its outcomes' worth, weighted by their odds, less its cost. */
function eventChoiceWorth(choice: EventChoice, run: RunState, cfg: RunConfig, paint: Color | null, repaints: boolean): number {
  const { gold = 0, hp = 0, maxHp = 0 } = choice.cost;
  if (hp > 0 && run.hp - hp < run.maxHp * EVENT_HP_FLOOR) return -Infinity;
  const total = choice.outcomes.reduce((sum, o) => sum + o.weight, 0);
  const outcomes = choice.outcomes.reduce(
    (sum, o) => sum + (o.weight / total) * o.effects.reduce((s, e) => s + eventEffectWorth(e, run, cfg, paint, repaints), 0),
    0,
  );
  return outcomes - gold - hp * EVENT_HP_WORTH - maxHp * EVENT_MAX_HP_WORTH;
}

/** At an event: the choice the bot thinks best (walking away is worth 0), or leaving once it's taken. */
function eventAction(run: RunState, cfg: RunConfig, repaints: boolean): RunAction {
  const event = run.route!.event!;
  if (event.result) return { type: 'leaveEvent' };
  const choices = eventDefinition(cfg, event.id).choices;
  let best = -1;
  let bestWorth = -Infinity;
  choices.forEach((choice, i) => {
    if (eventChoiceBlock(run, cfg, i)) return;
    const worth = eventChoiceWorth(choice, run, cfg, event.paint, repaints);
    if (best < 0 || worth > bestWorth) [best, bestWorth] = [i, worth];
  });
  if (best < 0) throw new Error(`No choice can be taken at event ${event.id}`);
  const effects = choices[best]!.outcomes.flatMap((o) => o.effects);
  const action: RunAction = { type: 'chooseEvent', index: best };
  if (effects.some((e) => e.type === 'paint') && event.paint) {
    const target = bestRepaint(run, cfg, [event.paint])!.target;
    action.face = { dieIndex: target.dieIndex, faceIndex: target.faceIndex };
  }
  if (effects.some((e) => e.type === 'upgrade' && e.pick === 'choose')) {
    action.attackId = bestUpgrade(upgradableSpells(run, cfg).map((a) => a.id), run, cfg)!.id;
  }
  return action;
}

/**
 * Greedy bot: a cast that wins now, else the best spell (or mix toward one), else a free reroll. Rewards: heal when hurt, else a Brush, else a worthwhile
 * upgrade, else a worthwhile paint tube, else gold. Shops: heal when low, then a Brush, die, cap, repaints, heal, and upgrades.
 */
export interface BotOptions {
  /** Whether the bot repaints (paint tubes, Spotlight and Draft repaints). Default true. */
  repaint?: boolean;
  /** Whether the bot goes on to Endless Mode after winning the final fight, if the run has one. Default false. */
  endless?: boolean;
}

export function botAction(run: RunState, cfg: RunConfig, { repaint: repaints = true, endless = false }: BotOptions = {}): RunAction {
  if (run.phase === 'battle') {
    const battle = run.battle!;
    if (endless && cfg.endless && battle.phase === 'victory' && onFinalFight(run)) return { type: 'enterEndless' };
    if (battle.phase !== 'player') return { type: 'continue' };
    return battleAction(battle, battleConfigFor(run, cfg), masteryRules(run, cfg));
  }
  if (run.phase === 'map') return { type: 'chooseNode', nodeId: chooseNode(run).id };
  if (run.phase === 'event') return eventAction(run, cfg, repaints);
  if (run.phase === 'rest') {
    const paint = run.route?.restPaint;
    const best = repaints && paint && run.hp >= run.maxHp * REST_HEAL_BELOW ? bestRepaint(run, cfg, [paint]) : null;
    return best && best.gain > 0 ? { type: 'restPolish', face: { dieIndex: best.target.dieIndex, faceIndex: best.target.faceIndex } } : { type: 'restHeal' };
  }
  if (run.phase === 'reward') {
    if (run.hp < run.maxHp / 2) return { type: 'chooseReward', index: 1 };
    // A Brush lasts the whole run: the bot takes one whenever it isn't badly hurt.
    const brush = run.rewardOffers.findIndex((o) => o.type === 'brush');
    if (brush >= 0) return { type: 'chooseReward', index: brush };
    const upgrade = run.rewardOffers.findIndex(
      (o) => o.type === 'upgrade' && (bestUpgrade([o.attackId], run, cfg)?.gain ?? 0) >= MIN_UPGRADE_GAIN,
    );
    if (upgrade >= 0) return { type: 'chooseReward', index: upgrade };
    // A paint tube beats the gold only when it's worth what a Draft repaint would be.
    const tube = run.rewardOffers.findIndex((o) => o.type === 'repaint');
    const offer = run.rewardOffers[tube];
    if (repaints && offer?.type === 'repaint') {
      const best = bestRepaint(run, cfg, [offer.color]);
      if (best && best.gain >= MIN_REPAINT_GAIN * 2) {
        const { dieIndex, faceIndex } = best.target;
        return { type: 'chooseReward', index: tube, repaint: { dieIndex, faceIndex } };
      }
    }
    return { type: 'chooseReward', index: 0 };
  }
  // Shop: a bought Draft is always settled first (a Draft Repaint with no gain is cancelled).
  const paints = run.shopRepaint.draftChoices;
  if (paints) {
    const best = bestRepaint(run, cfg, paints);
    return best && best.gain > 0 ? { type: 'pickDraftRepaint', target: best.target } : { type: 'cancelDraftRepaint' };
  }
  const draft = run.shopUpgrades.draftChoices;
  if (draft) return { type: 'pickDraftUpgrade', attackId: bestUpgrade(draft, run, cfg)!.id };
  const healPrice = runShopPrice(run, cfg, cfg.economy.shop.healPrice);
  if (run.hp < run.maxHp * 0.4 && run.gold >= healPrice) return { type: 'buyHeal' };
  // An empty dice slot is filled first, as a player would; then a Brush, which lasts the run, before services.
  const offer = run.shopStock.findIndex((o) => !o.sold && runShopPrice(run, cfg, o.price) <= run.gold);
  if (offer >= 0 && run.dice.length < run.diceCap) return { type: 'buyDie', offerIndex: offer };
  if (run.shopBrush && !run.shopBrush.sold && run.gold >= runShopPrice(run, cfg, cfg.economy.shop.brushPrice)) return { type: 'buyBrush' };
  if (run.dice.length >= run.diceCap && run.diceCap < cfg.maxDiceCap && capUpgradePrice(run, cfg) <= run.gold) {
    return { type: 'buyCapUpgrade' };
  }
  const repaint = repaints ? shopRepaintAction(run, cfg) : null;
  if (repaint) return repaint;
  // Topping up only when clearly hurt, so a little lost HP doesn't eat the gold saved for a die (Milestone 22.4).
  if (run.hp < run.maxHp * TOP_UP_HEAL_BELOW && run.gold >= healPrice) return { type: 'buyHeal' };
  return shopUpgradeAction(run, cfg) ?? { type: 'leaveShop' };
}
