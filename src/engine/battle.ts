import { aimsAtTarget, applyEffect, hitPlayer, isSelfEffect, isTouchable, mergeBurns, resistsSkip, settleDefeat, skipRefusal, type NextIntents, type SelfEffect } from './attacks';
import { createCombatant, gainBlock, isDefeated, loseHp, takeDamage } from './combat';
import { rollFaces } from './dice';
import { mixColors } from './mixing';
import { eatDrops, enemyStatusConfig, isGuardable, multiplySpellEffects, petNumbers, startingSelfPoison } from './pets';
import { brushNumbers, brushSpellEffects, brushStatusConfig, siphonHeal } from './brushes';
import { infernoStatusConfig, masteryAmount, masterySpellEffects, vampirismHeal } from './mastery';
import { addToPool, countColor, payment, takeDrops } from './pool';
import { resolveStatuses } from './statuses';
import { upgradeAttack } from './upgrades';
import type {
  StatusConfig,
  ActionError,
  ActionResult,
  AttackDefinition,
  BaseColor,
  BattleAction,
  BattleConfig,
  BattleEvent,
  BattleState,
  Color,
  DieDefinition,
  EnemyIntent,
  EnemyState,
  Rng,
  StainRecord,
} from './types';

type HealIntent = Extract<EnemyIntent, { type: 'heal' }>;

/**
 * The enemies enemy `index`'s heal would restore right now: only living ones missing HP. `self` is
 * itself; `all` is every one; `lowest` is the one with the lowest HP (ties go to the leftmost).
 */
export function healTargets(state: BattleState, index: number, intent: HealIntent): number[] {
  const hurt = state.enemies
    .map((e, j) => ({ e, j }))
    .filter(({ e }) => !isDefeated(e) && e.hp < e.maxHp);
  switch (intent.target ?? 'self') {
    case 'self':
      return hurt.filter(({ j }) => j === index).map(({ j }) => j);
    case 'all':
      return hurt.map(({ j }) => j);
    case 'lowest': {
      const lowest = hurt.reduce<{ e: EnemyState; j: number } | null>((best, c) => (!best || c.e.hp < best.e.hp ? c : best), null);
      return lowest ? [lowest.j] : [];
    }
  }
}

/**
 * At the start of a player turn, each living enemy moves past heal intents that would heal no one,
 * so the intent shown is a real action (RULES.md §3). An enemy whose every intent is such a heal keeps it.
 */
function settleIntents(state: BattleState, config: BattleConfig): BattleState {
  const enemies = state.enemies.map((enemy, i) => {
    const intents = config.enemies[i]?.intents ?? [];
    if (isDefeated(enemy) || intents.length === 0) return enemy;
    for (let step = 0; step < intents.length; step++) {
      const intent = intents[(enemy.intentIndex + step) % intents.length]!;
      if (intent.type !== 'heal' || healTargets(state, i, intent).length > 0) {
        return step === 0 ? enemy : { ...enemy, intentIndex: enemy.intentIndex + step };
      }
    }
    return enemy;
  });
  return { ...state, enemies };
}

/**
 * Starts a battle and rolls the first turn's dice. With Smear or Snare (RULES.md §4, Pets) you start
 * it Poisoned, and with Fresh Bristles (RULES.md §4, Brushes) Amped. Then come Armor, Arcana, Contagion, and Cleansing
 * (RULES.md §4, Paint Mastery), all before the roll.
 */
export function createBattle(config: BattleConfig, rng: Rng): { state: BattleState; events: BattleEvent[] } {
  const events: BattleEvent[] = [];
  let player = createCombatant(config.playerMaxHp, config.playerStartHp);
  const selfPoison = startingSelfPoison(config.pet);
  if (config.pet && selfPoison > 0) {
    events.push({ type: 'petActed', pet: config.pet.id }, { type: 'statusApplied', target: 'player', status: 'poison', stacks: selfPoison });
    player = { ...player, statuses: { ...player.statuses, poison: player.statuses.poison + selfPoison } };
  }
  const amped = brushNumbers(config.brushes, 'fresh_bristles') !== null;
  if (amped) events.push({ type: 'brushActed', brush: 'fresh_bristles' }, { type: 'statusApplied', target: 'player', status: 'amped', stacks: 1 });
  const armor = masteryAmount(config.mastery, 'armor');
  if (armor > 0) player = { ...player, armor };
  const initial: BattleState = {
    turn: 0,
    phase: 'player',
    pool: [],
    mixesThisFight: 0,
    petMeter: 0,
    petUses: petNumbers(config.pet, 'scrape')?.usesPerFight ?? 0,
    guarding: null,
    amped,
    spikes: false,
    lastCast: null,
    dragged: 0,
    purity: masteryAmount(config.mastery, 'purity'),
    freeRerolls: masteryAmount(config.mastery, 'luck'),
    player,
    enemies: config.enemies.map((enemy) => ({
      ...createCombatant(enemy.maxHp),
      intentIndex: 0,
      cursed: false,
      silenced: false,
      silenceImmune: false,
      silenceNoImmunity: false,
      chilled: false,
      bounty: 0,
      bleed: 0,
      ignite: 0,
      slowed: false,
      slowImmune: false,
      scared: 0,
      scareImmune: false,
      confused: false,
      scapegoat: false,
      hidden: false,
      thorns: false,
    })),
  };
  const opened = openingStacks(initial, config, rng, events);
  // The opening roll already uses the face Cleansing cleaned.
  const started = startPlayerTurn(opened, { ...config, dice: cleansingDice(config, rng, events) }, rng);
  return { state: started.state, events: [...events, ...started.events] };
}

/**
 * Arcana's Bleed, then Contagion's Poison, as a fight starts (RULES.md §4, Paint Mastery): one random enemy each (one draw
 * from the fight RNG, only with levels in the stat) gets the whole amount.
 */
function openingStacks(state: BattleState, config: BattleConfig, rng: Rng, events: BattleEvent[]): BattleState {
  let next = state;
  const enemies = state.enemies.map((_, i) => i);
  if (enemies.length === 0) return state;
  const arcana = masteryAmount(config.mastery, 'arcana');
  if (arcana > 0) {
    const index = pick(enemies, rng);
    const enemy = next.enemies[index]!;
    events.push({ type: 'statusApplied', target: 'enemy', enemy: index, status: 'bleed', stacks: arcana });
    next = withEnemy(next, index, { ...enemy, bleed: enemy.bleed + arcana });
  }
  const contagion = masteryAmount(config.mastery, 'contagion');
  if (contagion > 0) {
    const index = pick(enemies, rng);
    const enemy = next.enemies[index]!;
    events.push({ type: 'statusApplied', target: 'enemy', enemy: index, status: 'poison', stacks: contagion });
    next = withEnemy(next, index, { ...enemy, statuses: { ...enemy.statuses, poison: enemy.statuses.poison + contagion } });
  }
  return next;
}

/**
 * Cleansing's chance as a fight starts (RULES.md §4, Paint Mastery) to clean one Dirty face, as Sanctuary does: the
 * fight's dice after it. No draw without levels, or without a face that can be cleaned.
 */
function cleansingDice(config: BattleConfig, rng: Rng, events: BattleEvent[]): readonly DieDefinition[] {
  const chance = masteryAmount(config.mastery, 'cleansing');
  if (chance <= 0 || cleanableFaces(config.dice, config.stains ?? []).length === 0 || rng() >= chance) return config.dice;
  return cleanDice(config.dice, config.stains ?? [], 1, rng, events);
}

/**
 * Fury's extra damage per enemy Attack hit on `turn` (RULES.md §3, Turn Structure): none before `furyFromTurn`, then
 * `furyDamagePerTurn` more each turn, so a fight neither side can win still ends.
 */
export function furyBonus(turn: number, status: Pick<StatusConfig, 'furyFromTurn' | 'furyDamagePerTurn'>): number {
  return turn >= status.furyFromTurn ? (turn - status.furyFromTurn + 1) * status.furyDamagePerTurn : 0;
}

/** Enemy `index`'s next action, shown to the player as its intent: an Attack's amount includes Fury's. */
export function getEnemyIntent(state: BattleState, config: BattleConfig, index: number): EnemyIntent | undefined {
  const intents = config.enemies[index]?.intents;
  const enemy = state.enemies[index];
  if (!intents || !enemy || intents.length === 0) return undefined;
  const intent = intents[enemy.intentIndex % intents.length]!;
  const fury = intent.type === 'attack' ? furyBonus(state.turn, config.status) : 0;
  return fury > 0 && intent.type === 'attack' ? { ...intent, amount: intent.amount + fury } : intent;
}

/** Every enemy's next intent, by index (`getEnemyIntent`). */
export function nextIntents(state: BattleState, config: BattleConfig): (EnemyIntent | undefined)[] {
  return state.enemies.map((_, i) => getEnemyIntent(state, config, i));
}

/** Index of the first enemy still standing, or -1 if none. */
export function firstLivingEnemy(state: BattleState): number {
  return state.enemies.findIndex((e) => !isDefeated(e));
}

/** Index of the first enemy a spell can be aimed at (living, not Scared or Hidden), else the first living one. */
export function firstTargetableEnemy(state: BattleState): number {
  const touchable = state.enemies.findIndex(isTouchable);
  return touchable >= 0 ? touchable : firstLivingEnemy(state);
}

/**
 * Why `attack` can't be cast at enemy `target` right now, or null if it can (colors aside): the
 * target must be alive, and touchable when the spell aims at it alone; a spell that only makes
 * enemies skip can't be aimed only at ones that resist (`skipRefusal`); Scapegoat needs `scapegoatMinEnemies` living enemies.
 * `intents` (from `nextIntents`) can be passed in when checking many spells at once.
 */
export function castError(
  state: BattleState,
  config: BattleConfig,
  attack: AttackDefinition,
  target: number,
  intents: NextIntents = nextIntents(state, config),
): ActionError | null {
  // Echo Cast is cast as the spell it copies, so that spell's own rules decide (RULES.md §2).
  if (attack.effects.some((e) => e.type === 'echo')) {
    const copy = echoCopy(state, config, attack);
    return copy ? castError(state, config, copy, target, intents) : 'echo_nothing';
  }
  const aimed = state.enemies[target];
  if (!aimed || isDefeated(aimed)) return 'invalid_target';
  if (aimsAtTarget(attack) && !isTouchable(aimed)) return 'untouchable';
  const skip = skipRefusal(attack, state.enemies, target, intents);
  if (skip) return skip;
  const living = state.enemies.filter((e) => !isDefeated(e)).length;
  if (attack.effects.some((e) => e.type === 'scapegoat') && living < config.status.scapegoatMinEnemies) return 'scapegoat_alone';
  return null;
}

/**
 * The spell Echo Cast would cast (RULES.md §2): the last spell you cast earlier this turn, as you
 * cast it (`+` or not), or its `+` form for Echo Cast+. Null for a spell that isn't Echo Cast, or
 * when nothing was cast this turn yet. It never copies Echo Cast.
 */
export function echoCopy(state: BattleState, config: BattleConfig, attack: AttackDefinition): AttackDefinition | null {
  const echo = attack.effects.find((e) => e.type === 'echo');
  if (!echo || state.lastCast === null) return null;
  const copied = config.attacks.find((a) => a.id === state.lastCast);
  if (!copied || copied.effects.some((e) => e.type === 'echo')) return null;
  return echo.upgraded ? upgradeAttack(copied) : copied;
}

/** Applies a player action. Invalid actions return the unchanged state and an error. */
export function applyAction(
  state: BattleState,
  action: BattleAction,
  config: BattleConfig,
  rng: Rng,
): ActionResult {
  if (state.phase !== 'player') return { ok: false, state, error: 'battle_over' };

  switch (action.type) {
    case 'mix': {
      const [a, b] = action.colors;
      const result = mixColors(state.pool, config.recipes, a, b, action.output);
      if (!result.ok) return { ok: false, state, error: result.error };
      const events: BattleEvent[] = [{ type: 'mixed', inputs: action.colors, output: result.output }];
      let pool = result.pool;
      // Prism Beetle (RULES.md §4, Pets): the fight's first mix makes more drops of its color; any that don't fit are lost.
      const drops = petNumbers(config.pet, 'prism_beetle')?.firstMixDrops ?? 1;
      if (state.mixesThisFight === 0 && drops > 1) {
        const extra = addToPool(pool, Array<Color>(drops - 1).fill(result.output), config.maxPoolSize);
        pool = extra.pool;
        events.push({ type: 'petActed', pet: 'prism_beetle' }, { type: 'petDrops', added: extra.pool.slice(result.pool.length), discarded: extra.discarded });
      }
      return { ok: true, state: { ...state, pool, mixesThisFight: state.mixesThisFight + 1 }, events };
    }
    case 'trigger':
      return triggerAttack(state, action.attackId, action.target, config, rng);
    case 'armPet':
      return armPet(state, action.target, config, rng);
    case 'freeReroll':
      return freeReroll(state, config, rng);
    case 'endTurn':
      return endTurn(state, config, rng);
  }
}

/** What you heal for the enemies defeated between `before` and `after`: Siphon Brush, then Vampirism (RULES.md §4). */
function defeatHeals(before: BattleState, after: BattleState, config: BattleConfig, events: BattleEvent[]): BattleState {
  return vampirismHeal(before, siphonHeal(before, after, config.brushes, events), config.mastery, events);
}

/** The status rules for enemies' ticks in this fight: Cinder weakens their Burn; Charcoal Brush and Inferno strengthen it. */
export function enemyTickStatus(config: Pick<BattleConfig, 'status' | 'pet' | 'brushes' | 'mastery'>): StatusConfig {
  return infernoStatusConfig(brushStatusConfig(enemyStatusConfig(config.status, config.pet), config.brushes), config.mastery);
}

/**
 * Enemy `index`'s Poison and Burn in the status step (RULES.md §3), Curse's bonus and Ignite's extra ticks included, which
 * Backdraft strengthens. The fight and its damage preview (preview.ts) share it.
 */
export function tickEnemy(
  enemy: EnemyState,
  index: number,
  config: Pick<BattleConfig, 'status' | 'pet' | 'brushes' | 'mastery'>,
): { combatant: EnemyState; events: BattleEvent[] } {
  const bonus = enemy.cursed ? config.status.curseBonus : 0;
  return resolveStatuses(enemy, 'enemy', enemyTickStatus(config), index, bonus, 1 + enemy.ignite, masteryAmount(config.mastery, 'backdraft'));
}

function triggerAttack(
  state: BattleState,
  attackId: string,
  requested: number | undefined,
  config: BattleConfig,
  rng: Rng,
): ActionResult {
  const attack = config.attacks.find((a) => a.id === attackId);
  if (!attack) return { ok: false, state, error: 'unknown_attack' };
  const target = requested ?? firstTargetableEnemy(state);
  // Hush, Slow, or Scare on an enemy that resists it (immune, or about to Stain) would only waste the paint.
  // The intents are fixed for the turn, so one read serves the checks and every effect below.
  const intents = nextIntents(state, config);
  const error = castError(state, config, attack, target, intents);
  if (error) return { ok: false, state, error };
  const paid = payment(state.pool, attack.cost);
  const pool = paid && takeDrops(state.pool, paid);
  if (!pool) return { ok: false, state, error: 'missing_colors' };

  const events: BattleEvent[] = [{ type: 'triggered', attackId, target }];
  // Echo Cast casts the spell it copies (castError made sure there is one); Echo Cast itself is never copied.
  const echo = echoCopy(state, config, attack);
  if (echo) events.push({ type: 'echoed', attackId: echo.id, upgraded: echo.upgraded === true, target });
  const spell = echo ?? attack;
  // A charged Hum (RULES.md §4, Pets) and Amped (RULES.md §2) each multiply this spell's numbers: both, ×4.
  const hum = petNumbers(config.pet, 'hum');
  const charged = hum !== null && state.petMeter >= hum.meterSize;
  // Each multiplier is made whole on its own (as `multiplySpellEffects` would), then they multiply.
  let multiplier = 1;
  if (charged) {
    events.push({ type: 'petActed', pet: 'hum' });
    multiplier *= Math.max(1, Math.round(hum.spellMultiplier));
  }
  if (state.amped) {
    events.push({ type: 'statusEnded', target: 'player', status: 'amped' });
    multiplier *= Math.max(1, Math.round(config.status.ampMultiplier));
  }
  // Palette Knife, Gesso, and Stippling add their bonus after the multipliers, so it's never doubled (RULES.md §4, Brushes);
  // so do Power and Venom (RULES.md §4, Paint Mastery).
  const brushed = brushSpellEffects(multiplier !== 1 ? multiplySpellEffects(spell.effects, multiplier) : spell.effects, config.brushes);
  for (const brush of brushed.acted) events.push({ type: 'brushActed', brush });
  // Adjacent Burns land together, one application of that many stacks (Pyroclasm, RULES.md §2).
  const effects = mergeBurns(masterySpellEffects(brushed.effects, config.mastery));

  // Amped is used up before the effects, so Amp up never doubles itself.
  let current: BattleState = { ...state, pool, amped: false, lastCast: echo ? state.lastCast : attackId };
  for (const effect of effects) {
    // Thorns that took you down stop the spell there (RULES.md §2): the fight is lost.
    if (isDefeated(current.player)) break;
    if (isSelfEffect(effect)) {
      current = applySelfEffect(current, effect, config, rng, events);
      continue;
    }
    const result = applyEffect(effect, current.player, current.enemies, target, config.status, config.pet ?? null, intents);
    current = { ...current, player: result.player, enemies: result.enemies };
    events.push(...result.events);
  }
  let { player, petMeter } = current;
  if (isDefeated(player)) {
    // Down to Thorns: no sting, no feeding; the fight is lost. A charge this spell used is gone all the same, should you revive.
    if (charged) petMeter = 0;
  } else if (charged) {
    // The sting ignores Block and never takes you below 1 HP; the meter starts again.
    const { combatant, dealt } = loseHp(player, Math.min(hum.stingHp, player.hp - 1));
    player = combatant;
    if (dealt > 0) events.push({ type: 'damaged', target: 'player', amount: dealt, blocked: 0, source: 'pet' });
    petMeter = 0;
  } else if (hum && config.petColor) {
    // Its favorite color spent on this spell fills the meter, up to full (an Echo Cast's copy spends nothing, and a Rainbow
    // standing in for the color isn't it).
    const fed = Math.min(hum.meterSize, petMeter + countColor(paid, config.petColor)) - petMeter;
    if (fed > 0) {
      petMeter += fed;
      events.push({ type: 'petFed', amount: fed, meter: petMeter });
    }
  }
  // Siphon Brush and Vampirism heal for each enemy the spell defeated, once it's done (never once you're down).
  return { ok: true, state: checkOutcome(defeatHeals(state, { ...current, player, petMeter }, config, events), events), events };
}

/**
 * The Milestone 18 effects on you and your paint (RULES.md §2): Amped and Spikes, Tidal Recycle's
 * drops and Reroll (fight RNG), and Sanctuary's cleaning (run RNG, which the fight shares).
 */
function applySelfEffect(state: BattleState, effect: SelfEffect, config: BattleConfig, rng: Rng, events: BattleEvent[]): BattleState {
  switch (effect.type) {
    case 'amp':
      events.push({ type: 'statusApplied', target: 'player', status: 'amped', stacks: 1 });
      return { ...state, amped: true };
    case 'spikes':
      events.push({ type: 'statusApplied', target: 'player', status: 'spikes', stacks: 1 });
      return { ...state, spikes: true };
    case 'recycle': {
      // New paint, drawn among the spell's colors; drops that don't fit are lost.
      const drawn = Array.from({ length: effect.drops }, () => pick(effect.colors, rng));
      const { pool, discarded } = addToPool(state.pool, drawn, config.maxPoolSize);
      events.push({ type: 'recycled', added: pool.slice(state.pool.length), discarded });
      return { ...state, pool };
    }
    case 'reroll':
      return rerollPool(state, config, rng, events);
    case 'cleanDice':
      // The run cleans its own dice from the events, so the fight keeps none.
      cleanDice(config.dice, config.stains ?? [], effect.faces, rng, events);
      return state;
    case 'echo':
      // Echo Cast is resolved as the spell it copies (`echoCopy`), so its own effect does nothing.
      return state;
  }
}

/**
 * The Reroll spell's effect (RULES.md §2): Dirty drops stay (nothing removes them); every clean drop goes, then every
 * die rolls as at a turn's start.
 */
function rerollPool(state: BattleState, config: BattleConfig, rng: Rng, events: BattleEvent[]): BattleState {
  const thrown = state.pool.filter((c) => c !== 'dirty');
  const kept = state.pool.filter((c) => c === 'dirty');
  const faces = rollFaces(config.dice, rng);
  const colors = faces.map((face, i) => config.dice[i]!.faces[face]!);
  const { pool, discarded } = addToPool(kept, colors, config.maxPoolSize);
  events.push({ type: 'rerolled', thrown, colors, faces, discarded });
  return { ...state, pool };
}

/** One of Luck's free rerolls (RULES.md §4, Paint Mastery). Not a cast: Amped, Hum's charge, and Echo Cast's copy stay as they are. */
function freeReroll(state: BattleState, config: BattleConfig, rng: Rng): ActionResult {
  if (state.freeRerolls <= 0) return { ok: false, state, error: 'no_free_reroll' };
  const events: BattleEvent[] = [];
  return { ok: true, state: rerollPool({ ...state, freeRerolls: state.freeRerolls - 1 }, config, rng, events), events };
}

/**
 * These dice with up to `faces` Dirty faces cleaned, each drawn from `rng` among those whose color before the Stain the
 * run knows, and back to that color (one `cleaned` each).
 */
function cleanDice(dice: readonly DieDefinition[], stains: readonly StainRecord[], faces: number, rng: Rng, events: BattleEvent[]): readonly DieDefinition[] {
  let cleaned = dice;
  let dirty = cleanableFaces(dice, stains);
  for (let n = 0; n < faces && dirty.length > 0; n++) {
    const face = pick(dirty, rng);
    events.push({ type: 'cleaned', die: face.dieIndex, face: face.faceIndex, to: face.from });
    cleaned = withFace(cleaned, face.dieIndex, face.faceIndex, face.from);
    dirty = dirty.filter((f) => f !== face);
  }
  return cleaned;
}

/** One item of `items` (not empty), drawn evenly from `rng`. */
function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.min(Math.floor(rng() * items.length), items.length - 1)]!;
}

/** The Dirty faces of these dice with a known color before their Stain (the latest record of each face), in dice order. */
export function cleanableFaces(dice: readonly DieDefinition[], stains: readonly StainRecord[]): StainRecord[] {
  return dice.flatMap((die, dieIndex) =>
    die.faces.flatMap((color, faceIndex) => {
      if (color !== 'dirty') return [];
      const record = [...stains].reverse().find((r) => r.dieIndex === dieIndex && r.faceIndex === faceIndex);
      return record ? [record] : [];
    }),
  );
}

/**
 * Why Scrape can't be armed on enemy `target` right now (RULES.md §4, Pets), or null if it can:
 * the run has Scrape with a use left this fight and no guard armed, the enemy is alive with an
 * Attack, Poison, Burn, or Stain intent, and the pool holds enough clean (non-Dirty) drops to eat.
 */
export function armPetError(state: BattleState, config: BattleConfig, target: number): ActionError | null {
  if (state.phase !== 'player') return 'battle_over';
  const scrape = petNumbers(config.pet, 'scrape');
  if (!scrape || state.petUses <= 0 || state.guarding !== null) return 'pet_unavailable';
  const enemy = state.enemies[target];
  if (!enemy || isDefeated(enemy)) return 'invalid_target';
  if (!isGuardable(getEnemyIntent(state, config, target))) return 'not_guardable';
  if (state.pool.filter((c) => c !== 'dirty').length < scrape.dropsEaten) return 'missing_colors';
  return null;
}

/** Arms Scrape on enemy `target`: it eats random clean drops (from `rng`) and guards against that enemy's action. */
function armPet(state: BattleState, target: number, config: BattleConfig, rng: Rng): ActionResult {
  const error = armPetError(state, config, target);
  const scrape = petNumbers(config.pet, 'scrape');
  if (error || !scrape) return { ok: false, state, error: error ?? 'pet_unavailable' };
  const ate = eatDrops(state.pool, scrape.dropsEaten, rng);
  if (!ate) return { ok: false, state, error: 'missing_colors' };
  const events: BattleEvent[] = [
    { type: 'petActed', pet: 'scrape', enemy: target },
    { type: 'petArmed', enemy: target, eaten: ate.eaten },
  ];
  return { ok: true, state: { ...state, pool: ate.pool, petUses: state.petUses - 1, guarding: target }, events };
}

/** Scrape's guard on enemy `index` comes back unused (the enemy didn't act): its use returns for a later turn. */
function guardBack(state: BattleState, index: number, events: BattleEvent[]): BattleState {
  if (state.guarding !== index) return state;
  events.push({ type: 'petGuardBack', enemy: index });
  return { ...state, guarding: null, petUses: state.petUses + 1 };
}

function endTurn(state: BattleState, battleConfig: BattleConfig, rng: Rng): ActionResult {
  const events: BattleEvent[] = [];
  // A Stain changes the dice this very turn, so the next roll below uses the stained face.
  let config = battleConfig;
  let current = state;
  const over = () => current.phase !== 'player';

  // 1. Status effects: each living enemy in order, then the player.
  const charcoal = brushNumbers(config.brushes, 'charcoal_brush') !== null;
  for (let i = 0; i < current.enemies.length; i++) {
    const enemy = current.enemies[i]!;
    if (isDefeated(enemy)) continue;
    const resolved = tickEnemy(enemy, i, config);
    const burned = resolved.events.some((e) => e.type === 'damaged' && e.source === 'burn');
    if (charcoal && burned) events.push({ type: 'brushActed', brush: 'charcoal_brush', enemy: i });
    events.push(...resolved.events);
    // A Poison or Burn kill pays the enemy's Bounty, before any victory. Poison ticks first,
    // so it is the killer when its own damage reached the enemy's HP.
    const poisonHit = resolved.events.find((e) => e.type === 'damaged' && e.source === 'poison');
    const by = poisonHit?.type === 'damaged' && poisonHit.amount >= enemy.hp ? 'poison' : 'burn';
    const ticked = settleDefeat(enemy, resolved.combatant, i, config.status, events, by, config.pet ?? null);
    current = checkOutcome(defeatHeals(current, withEnemy(current, i, ticked), config, events), events);
    if (over()) return { ok: true, state: current, events };
  }
  const playerStatus = resolveStatuses(current.player, 'player', config.status);
  events.push(...playerStatus.events);
  current = checkOutcome({ ...current, player: playerStatus.combatant }, events);
  if (over()) return { ok: true, state: current, events };
  // Curse lasts through this turn's status ticks, then clears.
  current = { ...current, enemies: current.enemies.map((e) => (e.cursed ? { ...e, cursed: false } : e)) };

  // 2. Each living enemy acts in order. Its own block lasts until its next action.
  for (let i = 0; i < current.enemies.length; i++) {
    if (isDefeated(current.enemies[i]!)) {
      current = guardBack(current, i, events);
      continue;
    }
    const intent = getEnemyIntent(current, config, i);
    if (!intent) continue;
    // Siphon Brush and Vampirism look at what this enemy's action or skip defeated (RULES.md §4).
    const stepStart = current;
    // Its Block, Hidden, and Thorns last until its turn to act comes, whether it acts or not (RULES.md §3).
    const enemy: EnemyState = { ...current.enemies[i]!, block: 0, hidden: false, thorns: false };
    const skipped = skipAction(enemy, intent, i, masteryAmount(config.mastery, 'control'), rng, events);
    if (skipped) {
      current = guardBack(withEnemy(current, i, snareHit(skipped, i, config, events)), i, events);
      current = checkOutcome(defeatHeals(stepStart, current, config, events), events);
      if (over()) return { ok: true, state: current, events };
      continue;
    }
    // Stain can't be Silenced, Slowed, or Scared (Issue #47, Milestone 18). Casting already refuses those
    // on a Stainer; should one carry them anyway (a Scare+ whose second action is a Stain), the Stain
    // happens and uses them up: a Scare counts the Stain as one of its actions.
    current = withEnemy(current, i, { ...enemy, silenced: false, silenceNoImmunity: false, slowed: false, scared: Math.max(0, enemy.scared - 1) });
    events.push({ type: 'enemyIntent', enemy: i, intent });
    if (enemy.confused) {
      // Confuse (RULES.md §2) turns the action against someone else; it never reaches you as itself.
      current = performConfused(current, i, intent, config, rng, events);
    } else {
      const goat = scapegoatFor(current, i, intent);
      if (goat !== null && intent.type !== 'stain') {
        events.push({ type: 'redirected', enemy: i, to: goat });
        current = hitEnemy(current, i, goat, intent, config, events);
      } else {
        // Scrape (RULES.md §4, Pets) absorbs a guarded enemy's action: an Attack's first hit, or all of the rest.
        let acting: EnemyIntent | null = intent;
        if (current.guarding === i && isGuardable(intent)) {
          events.push({ type: 'petActed', pet: 'scrape', enemy: i }, { type: 'petGuarded', enemy: i });
          current = { ...current, guarding: null };
          const hits = Math.max(1, intent.type === 'attack' ? (intent.hits ?? 1) : 1);
          acting = intent.type === 'attack' && hits > 1 ? { ...intent, hits: hits - 1 } : null;
        }
        if (acting?.type === 'stain') config = { ...config, dice: stainDice(config.dice, i, rng, events, acting.faces ?? 1) };
        else if (acting) current = performIntent(current, i, acting, config, rng, events);
      }
    }
    // A guard on an enemy that acted without being absorbed can't stay armed: it comes back.
    current = guardBack(current, i, events);
    // A real action ends Chill, Confuse, and every skip immunity.
    const acted = current.enemies[i]!;
    current = withEnemy(current, i, {
      ...acted,
      chilled: false,
      confused: false,
      silenceImmune: false,
      slowImmune: false,
      scareImmune: false,
      intentIndex: acted.intentIndex + 1,
    });
    current = checkOutcome(defeatHeals(stepStart, current, config, events), events);
    if (over()) return { ok: true, state: current, events };
  }
  // Scapegoat lasts one enemy phase.
  current = { ...current, enemies: current.enemies.map((e) => (e.scapegoat ? { ...e, scapegoat: false } : e)) };

  // 3. Next player turn.
  const started = startPlayerTurn(current, config, rng);
  return { ok: true, state: started.state, events: [...events, ...started.events] };
}

/**
 * Goes on with a lost fight (RULES.md §4, Reviving): you're back at `hp` HP (never above max) with no Poison or Burn, the
 * enemies still to act lose that action, Curse and Scapegoat clear as at any turn's end, an armed Scrape's guard comes
 * back, and a normal turn starts. Everything else stays as it was.
 */
export function reviveBattle(state: BattleState, hp: number, config: BattleConfig, rng: Rng): { state: BattleState; events: BattleEvent[] } {
  const player = { ...state.player, hp: Math.min(state.player.maxHp, hp), statuses: { poison: 0, burn: 0 } };
  const events: BattleEvent[] = [{ type: 'revived', hp: player.hp }];
  let current: BattleState = {
    ...state,
    phase: 'player',
    player,
    enemies: state.enemies.map((e) => (e.cursed || e.scapegoat ? { ...e, cursed: false, scapegoat: false } : e)),
  };
  if (current.guarding !== null) current = guardBack(current, current.guarding, events);
  const started = startPlayerTurn(current, config, rng);
  return { state: started.state, events: [...events, ...started.events] };
}

/**
 * Enemy `index` skips its action when it is Scared, Silenced, or Slowed (checked in that order: one
 * skip uses up one of them, and the rest wait for its next action), never on a Stain. Returns the
 * enemy after the skip (and logs it), or null when it acts. Scare and Silence use up the intent;
 * Slow keeps it for next turn. Each grants its immunity as it ends (not Hush+'s Silence, nor one `control`, a chance
 * drawn from `rng` only with levels in Control, takes the immunity from: RULES.md §4, Paint Mastery).
 */
function skipAction(enemy: EnemyState, intent: EnemyIntent, index: number, control: number, rng: Rng, events: BattleEvent[]): EnemyState | null {
  if (intent.type === 'stain') return null;
  if (enemy.scared > 0) {
    const scared = enemy.scared - 1;
    events.push({ type: 'enemySkipped', enemy: index, intent, by: 'scare', ...(scared > 0 ? { noImmunity: true as const } : {}) });
    return { ...enemy, scared, scareImmune: scared === 0, intentIndex: enemy.intentIndex + 1 };
  }
  if (enemy.silenced) {
    const immune = !enemy.silenceNoImmunity && !(control > 0 && rng() < control);
    events.push(immune ? { type: 'enemySkipped', enemy: index, intent } : { type: 'enemySkipped', enemy: index, intent, noImmunity: true });
    return { ...enemy, silenced: false, silenceImmune: immune, silenceNoImmunity: false, intentIndex: enemy.intentIndex + 1 };
  }
  if (enemy.slowed) {
    events.push({ type: 'enemySkipped', enemy: index, intent, by: 'slow' });
    return { ...enemy, slowed: false, slowImmune: true };
  }
  return null;
}

/**
 * Snare (RULES.md §4, Pets) hurts enemy `index` right after it skipped an action, Scared or not: the hit
 * ignores Block (its own just reset), and a kill pays its Bounty. Other pets leave it as it is.
 */
function snareHit(enemy: EnemyState, index: number, config: BattleConfig, events: BattleEvent[]): EnemyState {
  const damage = petNumbers(config.pet, 'snare')?.damagePerSkip ?? 0;
  if (damage <= 0 || isDefeated(enemy)) return enemy;
  const { combatant, dealt } = loseHp(enemy, damage);
  events.push({ type: 'petActed', pet: 'snare', enemy: index }, { type: 'damaged', target: 'enemy', enemy: index, amount: dealt, blocked: 0, source: 'pet' });
  return settleDefeat(enemy, combatant, index, config.status, events, 'pet', config.pet ?? null);
}

/**
 * The Scapegoat (RULES.md §2) that takes enemy `index`'s Attack, Poison, or Burn instead of you: another
 * living enemy marked this turn that spells can still touch. Null when there is none, or for other intents.
 */
function scapegoatFor(state: BattleState, index: number, intent: EnemyIntent): number | null {
  if (intent.type !== 'attack' && intent.type !== 'poison' && intent.type !== 'burn') return null;
  const goat = state.enemies.findIndex((e, j) => j !== index && e.scapegoat && isTouchable(e));
  return goat >= 0 ? goat : null;
}

/**
 * Enemy `from`'s Attack, Poison, or Burn landing on enemy `to` instead of you (Confuse, Scapegoat):
 * each Attack hit (after the attacker's Chill) goes through `to`'s Block, and a kill pays its Bounty.
 */
function hitEnemy(
  state: BattleState,
  from: number,
  to: number,
  intent: EnemyIntent,
  config: BattleConfig,
  events: BattleEvent[],
): BattleState {
  const target = state.enemies[to]!;
  switch (intent.type) {
    case 'attack': {
      const amount = attackHitDamage(intent.amount, state.enemies[from]!, config);
      let hit = target;
      for (let h = 0; h < Math.max(1, intent.hits ?? 1) && !isDefeated(hit); h++) {
        const { combatant, blocked, dealt } = takeDamage(hit, amount);
        events.push({ type: 'damaged', target: 'enemy', enemy: to, amount: dealt, blocked, source: 'attack' });
        hit = settleDefeat(hit, { ...hit, ...combatant }, to, config.status, events, 'attack', config.pet ?? null);
      }
      return withEnemy(state, to, hit);
    }
    case 'poison':
      events.push({ type: 'statusApplied', target: 'enemy', enemy: to, status: 'poison', stacks: intent.stacks });
      return withEnemy(state, to, { ...target, statuses: { ...target.statuses, poison: target.statuses.poison + intent.stacks } });
    case 'burn':
      events.push({ type: 'statusApplied', target: 'enemy', enemy: to, status: 'burn', stacks: 1 });
      return withEnemy(state, to, { ...target, statuses: { ...target.statuses, burn: target.statuses.burn + 1 } });
    default:
      return state;
  }
}

/**
 * A Confused enemy's action (RULES.md §2): an Attack, Poison, or Burn hits a random other enemy spells
 * can touch (one draw from `rng` when there are several), or itself if there is none; a Block or Heal
 * goes to you; a Stain fizzles and it takes `confusedStainDamage`; a Drag or Scramble fizzles; a Hide
 * or Thorns happens as normal (it's about itself).
 */
function performConfused(
  state: BattleState,
  index: number,
  intent: EnemyIntent,
  config: BattleConfig,
  rng: Rng,
  events: BattleEvent[],
): BattleState {
  switch (intent.type) {
    case 'attack':
    case 'poison':
    case 'burn': {
      const others = state.enemies.flatMap((e, j) => (j !== index && isTouchable(e) ? [j] : []));
      const at = others.length === 0 ? index : others.length === 1 ? others[0]! : others[Math.min(Math.floor(rng() * others.length), others.length - 1)]!;
      events.push({ type: 'confused', enemy: index, target: 'enemy', at });
      return hitEnemy(state, index, at, intent, config, events);
    }
    case 'block':
      events.push({ type: 'confused', enemy: index, target: 'player' });
      events.push({ type: 'blockGained', target: 'player', amount: intent.amount });
      return { ...state, player: gainBlock(state.player, intent.amount) };
    case 'heal': {
      events.push({ type: 'confused', enemy: index, target: 'player' });
      const amount = Math.min(intent.amount, state.player.maxHp - state.player.hp);
      if (amount <= 0) return state;
      events.push({ type: 'healed', target: 'player', amount });
      return { ...state, player: { ...state.player, hp: state.player.hp + amount } };
    }
    case 'stain': {
      events.push({ type: 'confused', enemy: index, target: 'enemy', at: index });
      const enemy = state.enemies[index]!;
      const { combatant, blocked, dealt } = takeDamage(enemy, config.status.confusedStainDamage);
      events.push({ type: 'damaged', target: 'enemy', enemy: index, amount: dealt, blocked, source: 'attack' });
      return withEnemy(state, index, settleDefeat(enemy, { ...enemy, ...combatant }, index, config.status, events, 'attack', config.pet ?? null));
    }
    case 'drag':
    case 'scramble':
      events.push({ type: 'fizzled', enemy: index });
      return state;
    case 'hide':
    case 'thorns':
      return performIntent(state, index, intent, config, rng, events);
  }
}

/** The base paints a Scramble draws from when the run doesn't say (the starting three are always unlocked). */
const DEFAULT_BASE_PAINTS: readonly BaseColor[] = ['red', 'blue', 'green'];

/**
 * Enemy `enemy`'s Scramble (RULES.md §3): up to `drops` distinct clean drops of the pool (one draw each,
 * evenly among the clean ones not drawn yet) each turn into one of `paints` other than its own color
 * (one more draw). Dirty drops are left alone. Logs one `scrambled` event, empty when nothing changed.
 */
export function scramblePool(
  pool: readonly Color[],
  drops: number,
  paints: readonly BaseColor[],
  enemy: number,
  rng: Rng,
  events: BattleEvent[],
): Color[] {
  const next = [...pool];
  let clean = next.flatMap((c, i) => (c === 'dirty' ? [] : [i]));
  const changed: { index: number; from: Color; to: Color }[] = [];
  for (let n = 0; n < drops && clean.length > 0; n++) {
    const index = pick(clean, rng);
    clean = clean.filter((i) => i !== index);
    const from = next[index]!;
    const options = paints.filter((c) => c !== from);
    if (options.length === 0) continue;
    const to = pick(options, rng);
    next[index] = to;
    changed.push({ index, from, to });
  }
  events.push({ type: 'scrambled', enemy, drops: changed });
  return next;
}

/** Whether a face can turn Dirty (RULES.md §3): not one that already is, nor a Rainbow one. */
export function isStainable(face: Color): boolean {
  return face !== 'dirty' && face !== 'rainbow';
}

/**
 * Enemy `enemy`'s Stain (RULES.md §3): `faces` times, one random face that can turn Dirty (`isStainable`),
 * among all the dice (one RNG draw each), does, so the faces are all different. It stops
 * early once no such face is left; with none at the start it fizzles and draws nothing.
 */
export function stainDice(
  dice: readonly DieDefinition[],
  enemy: number,
  rng: Rng,
  events: BattleEvent[],
  faces = 1,
): readonly DieDefinition[] {
  let stained = dice;
  for (let n = 0; n < faces; n++) {
    const clean = stained.flatMap((d, die) => d.faces.flatMap((color, face) => (isStainable(color) ? [{ die, face, color }] : [])));
    if (clean.length === 0) {
      if (n === 0) events.push({ type: 'stainFizzled', enemy });
      break;
    }
    const pick = clean[Math.floor(rng() * clean.length)]!;
    events.push({ type: 'stained', enemy, die: pick.die, face: pick.face, from: pick.color });
    stained = applyStain(stained, pick.die, pick.face);
  }
  return stained;
}

/** These dice with face `face` of die `die` Dirty. */
export function applyStain(dice: readonly DieDefinition[], die: number, face: number): DieDefinition[] {
  return withFace(dice, die, face, 'dirty');
}

/** These dice with face `face` of die `die` showing `color`. */
export function withFace(dice: readonly DieDefinition[], die: number, face: number, color: Color): DieDefinition[] {
  return dice.map((d, i) => (i === die ? { ...d, faces: d.faces.map((c, f) => (f === face ? color : c)) } : d));
}

function performIntent(
  state: BattleState,
  index: number,
  intent: Exclude<EnemyIntent, { type: 'stain' }>,
  config: BattleConfig,
  rng: Rng,
  events: BattleEvent[],
): BattleState {
  switch (intent.type) {
    case 'attack': {
      let player = state.player;
      let attacker = state.enemies[index]!;
      const hits = Math.max(1, intent.hits ?? 1);
      const amount = attackHitDamage(intent.amount, attacker, config);
      const evasion = masteryAmount(config.mastery, 'evasion');
      const thorns = masteryAmount(config.mastery, 'thorns');
      const hitBack = (damage: number) => {
        const back = takeDamage(attacker, damage);
        events.push({ type: 'damaged', target: 'enemy', enemy: index, amount: back.dealt, blocked: back.blocked, source: 'attack' });
        attacker = settleDefeat(attacker, { ...attacker, ...back.combatant }, index, config.status, events, 'attack', config.pet ?? null);
      };
      for (let h = 0; h < hits && !isDefeated(player) && !isDefeated(attacker); h++) {
        // Evasion (RULES.md §4, Paint Mastery) is rolled for each hit; a dodged one touches nothing and isn't dealt back.
        if (evasion > 0 && rng() < evasion) {
          events.push({ type: 'dodged', enemy: index });
          continue;
        }
        player = hitPlayer(player, amount, events);
        // Spikes (RULES.md §2) deal the hit back: its damage after Chill, before your Block, through the attacker's
        // Block. A hit that defeats you isn't dealt back: you're down, and a fight can't be won at 0 HP.
        if (state.spikes && amount > 0 && !isDefeated(player)) {
          events.push({ type: 'spiked', enemy: index });
          hitBack(amount);
        }
        // The Thorns stat (RULES.md §4, Paint Mastery) hits back after Spikes, for a hit your Block soaked too.
        if (thorns > 0 && !isDefeated(player) && !isDefeated(attacker)) {
          events.push({ type: 'pricked', enemy: index });
          hitBack(thorns);
        }
      }
      return withEnemy({ ...state, player }, index, attacker);
    }
    case 'block':
      events.push({ type: 'blockGained', target: 'enemy', enemy: index, amount: intent.amount });
      return withEnemy(state, index, gainBlock(state.enemies[index]!, intent.amount));
    case 'poison':
      return afflictPlayer(state, 'poison', intent.stacks, events);
    case 'burn':
      return afflictPlayer(state, 'burn', 1, events);
    case 'heal': {
      // Only enemies missing HP are healed (and get an event), in order.
      let next = state;
      for (const j of healTargets(state, index, intent)) {
        const enemy = next.enemies[j]!;
        const amount = Math.min(intent.amount, enemy.maxHp - enemy.hp);
        events.push({ type: 'healed', target: 'enemy', enemy: j, amount });
        next = withEnemy(next, j, { ...enemy, hp: enemy.hp + amount });
      }
      return next;
    }
    // The Milestone 18 intents (RULES.md §3).
    case 'drag':
      events.push({ type: 'statusApplied', target: 'player', status: 'dragged', stacks: 1 });
      return { ...state, dragged: state.dragged + 1 };
    case 'hide':
      events.push({ type: 'statusApplied', target: 'enemy', enemy: index, status: 'hidden', stacks: 1 });
      return withEnemy(state, index, { ...state.enemies[index]!, hidden: true });
    case 'thorns':
      events.push({ type: 'statusApplied', target: 'enemy', enemy: index, status: 'thorns', stacks: 1 });
      return withEnemy(state, index, { ...state.enemies[index]!, thorns: true });
    case 'scramble':
      return { ...state, pool: scramblePool(state.pool, intent.drops, config.basePaints ?? DEFAULT_BASE_PAINTS, index, rng, events) };
  }
}

/** An enemy's Poison or Burn landing on you: Purity (RULES.md §4, Paint Mastery) ignores the first stacks of the fight, one by one. */
function afflictPlayer(state: BattleState, status: 'poison' | 'burn', stacks: number, events: BattleEvent[]): BattleState {
  const ignored = Math.min(state.purity, stacks);
  const landed = stacks - ignored;
  if (ignored > 0) events.push({ type: 'statusIgnored', target: 'player', status, stacks: ignored });
  if (landed <= 0) return { ...state, purity: state.purity - ignored };
  events.push({ type: 'statusApplied', target: 'player', status, stacks: landed });
  const { statuses } = state.player;
  return { ...state, purity: state.purity - ignored, player: { ...state.player, statuses: { ...statuses, [status]: statuses[status] + landed } } };
}

/** Damage per hit of an enemy's attack, after Chill (the tiny extra keeps a product like 180 × 0.35 from rounding down to 62). */
export function attackHitDamage(amount: number, enemy: EnemyState, config: BattleConfig): number {
  return enemy.chilled ? Math.floor(amount * config.status.chillMultiplier + 1e-9) : amount;
}

function withEnemy(state: BattleState, index: number, enemy: EnemyState): BattleState {
  return { ...state, enemies: state.enemies.map((e, i) => (i === index ? enemy : e)) };
}

/**
 * The dice a roll leaves out for `dragged` Drags (RULES.md §3), by index in ascending order: one draw
 * from `rng` each, evenly among the dice not left out yet, always leaving at least one die to roll.
 * No draw without a Drag.
 */
export function draggedDice(diceCount: number, dragged: number, rng: Rng): number[] {
  let rolling = Array.from({ length: diceCount }, (_, i) => i);
  const left: number[] = [];
  for (let n = 0; n < Math.min(dragged, diceCount - 1); n++) {
    const die = pick(rolling, rng);
    rolling = rolling.filter((i) => i !== die);
    left.push(die);
  }
  return left.sort((a, b) => a - b);
}

/**
 * Player block (and Spikes) expire at the start of their turn, but not Armor; then dice are rolled into the pool,
 * leaving out one die per Drag on you (drawn first). Then an every-turn pet acts: Smear Poisons a
 * random living enemy (one draw from the fight's RNG). On turn 1, Ward's Block comes right after the roll's event.
 */
function startPlayerTurn(
  state: BattleState,
  config: BattleConfig,
  rng: Rng,
): { state: BattleState; events: BattleEvent[] } {
  const left = draggedDice(config.dice.length, state.dragged, rng);
  const dice = left.length > 0 ? config.dice.filter((_, i) => !left.includes(i)) : config.dice;
  const faces = rollFaces(dice, rng);
  const rolled = faces.map((face, i) => dice[i]!.faces[face]!);
  const { pool, discarded } = addToPool(state.pool, rolled, config.maxPoolSize);
  const settled = settleIntents(state, config);
  // Spikes last until your next turn starts, along with your Block; Echo Cast looks back only this turn.
  const events: BattleEvent[] = state.spikes ? [{ type: 'statusEnded', target: 'player', status: 'spikes' }] : [];
  // A Drag is used up by this roll.
  if (state.dragged > 0) events.push({ type: 'statusEnded', target: 'player', status: 'dragged' });
  events.push(left.length > 0 ? { type: 'rolled', colors: rolled, faces, discarded, dragged: left } : { type: 'rolled', colors: rolled, faces, discarded });
  const turn = state.turn + 1;
  // Ward (RULES.md §4, Paint Mastery): real Block as turn 1 starts, after the reset.
  const ward = turn === 1 ? masteryAmount(config.mastery, 'ward') : 0;
  if (ward > 0) events.push({ type: 'blockGained', target: 'player', amount: ward });
  const next: BattleState = { ...settled, turn, pool, player: { ...state.player, block: ward }, spikes: false, lastCast: null, dragged: 0 };
  const fury = furyBonus(next.turn, config.status);
  if (fury > 0) events.push({ type: 'fury', bonus: fury });
  const brushed = spongeTurn(loadedRoll(next, config, rng, events), config, events);
  return { state: tockTurn(smearTurn(brushed, config, rng, events), config, rng, events), events };
}

/**
 * Loaded Brush (RULES.md §4, Brushes): after the first roll of a fight, extra dice (each drawn from the fight RNG among
 * all of yours) roll again, their drops joining the pool (lost when it's full). Other turns, or without it, nothing.
 */
function loadedRoll(state: BattleState, config: BattleConfig, rng: Rng, events: BattleEvent[]): BattleState {
  const extra = brushNumbers(config.brushes, 'loaded_brush')?.extraDice ?? 0;
  if (state.turn !== 1 || extra <= 0 || config.dice.length === 0) return state;
  let pool = state.pool;
  for (let n = 0; n < extra; n++) {
    const index = pick(config.dice.map((_, i) => i), rng);
    const die = config.dice[index]!;
    const [face] = rollFaces([die], rng);
    const added = addToPool(pool, [die.faces[face!]!], config.maxPoolSize);
    events.push(
      { type: 'brushActed', brush: 'loaded_brush' },
      { type: 'brushDrops', die: index, face: face!, added: added.pool.slice(pool.length), discarded: added.discarded },
    );
    pool = added.pool;
  }
  return { ...state, pool };
}

/** Turpentine Sponge (RULES.md §4, Brushes): removes Dirty drops from the pool at the start of your turn; none, nothing. */
function spongeTurn(state: BattleState, config: BattleConfig, events: BattleEvent[]): BattleState {
  const count = brushNumbers(config.brushes, 'turpentine_sponge')?.dropsPerTurn ?? 0;
  if (count <= 0 || !state.pool.includes('dirty')) return state;
  const pool = [...state.pool];
  let removed = 0;
  while (removed < count && pool.includes('dirty')) {
    pool.splice(pool.indexOf('dirty'), 1);
    removed++;
  }
  events.push({ type: 'brushActed', brush: 'turpentine_sponge' }, { type: 'dropsScrubbed', removed });
  return { ...state, pool };
}

/**
 * Tock's Slow (RULES.md §4, Pets) on turns 3, 6, 9… of a fight: one random enemy it can Slow (touchable,
 * not Slowed yet, not resisting Slow: immune or about to Stain), drawn from the fight's RNG. No draw
 * with none, or on other turns; other pets do nothing here.
 */
function tockTurn(state: BattleState, config: BattleConfig, rng: Rng, events: BattleEvent[]): BattleState {
  const every = petNumbers(config.pet, 'tock')?.everyTurns ?? 0;
  if (every <= 0 || state.turn % every !== 0) return state;
  const open = state.enemies.flatMap((e, i) =>
    isTouchable(e) && !e.slowed && !resistsSkip('slow', e, getEnemyIntent(state, config, i)) ? [i] : [],
  );
  if (open.length === 0) return state;
  const index = pick(open, rng);
  events.push({ type: 'petActed', pet: 'tock', enemy: index }, { type: 'statusApplied', target: 'enemy', enemy: index, status: 'slow', stacks: 1 });
  return withEnemy(state, index, { ...state.enemies[index]!, slowed: true });
}

/** Smear's every-turn Poison on one random living enemy (RULES.md §4, Pets); other pets do nothing here. */
function smearTurn(state: BattleState, config: BattleConfig, rng: Rng, events: BattleEvent[]): BattleState {
  const stacks = petNumbers(config.pet, 'smear')?.poisonPerTurn ?? 0;
  // A Scared or Hidden enemy is untouchable: Smear's Poison can't land on it either.
  const living = state.enemies.flatMap((e, i) => (isTouchable(e) ? [i] : []));
  if (stacks <= 0 || living.length === 0) return state;
  const index = living[Math.min(Math.floor(rng() * living.length), living.length - 1)]!;
  const enemy = state.enemies[index]!;
  events.push({ type: 'petActed', pet: 'smear', enemy: index }, { type: 'statusApplied', target: 'enemy', enemy: index, status: 'poison', stacks });
  return withEnemy(state, index, { ...enemy, statuses: { ...enemy.statuses, poison: enemy.statuses.poison + stacks } });
}

/** Sets victory once every enemy is down, or defeat if the player is (enemies checked first), and logs it. */
function checkOutcome(state: BattleState, events: BattleEvent[]): BattleState {
  if (state.enemies.every(isDefeated)) {
    events.push({ type: 'victory' });
    return { ...state, phase: 'victory' };
  }
  if (isDefeated(state.player)) {
    events.push({ type: 'defeat' });
    return { ...state, phase: 'defeat' };
  }
  return state;
}
