import { applyEffect, settleDefeat, silenceResistance, silenceWasted } from './attacks';
import { createCombatant, gainBlock, isDefeated, loseHp, takeDamage } from './combat';
import { rollFaces } from './dice';
import { mixColors } from './mixing';
import { eatDrops, enemyStatusConfig, isGuardable, multiplySpellEffects, petNumbers } from './pets';
import { addToPool, spendColors } from './pool';
import { resolveStatuses } from './statuses';
import type {
  ActionError,
  ActionResult,
  BattleAction,
  BattleConfig,
  BattleEvent,
  BattleState,
  Color,
  DieDefinition,
  EnemyIntent,
  EnemyState,
  Rng,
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
 * Starts a battle and rolls the first turn's dice. With Smear (RULES.md §4, Pets) you start
 * it Poisoned: that comes first, before the roll.
 */
export function createBattle(config: BattleConfig, rng: Rng): { state: BattleState; events: BattleEvent[] } {
  const events: BattleEvent[] = [];
  let player = createCombatant(config.playerMaxHp, config.playerStartHp);
  const selfPoison = petNumbers(config.pet, 'smear')?.startingSelfPoison ?? 0;
  if (selfPoison > 0) {
    events.push({ type: 'petActed', pet: 'smear' }, { type: 'statusApplied', target: 'player', status: 'poison', stacks: selfPoison });
    player = { ...player, statuses: { ...player.statuses, poison: player.statuses.poison + selfPoison } };
  }
  const initial: BattleState = {
    turn: 0,
    phase: 'player',
    pool: [],
    mixesThisFight: 0,
    petMeter: 0,
    petUses: petNumbers(config.pet, 'scrape')?.usesPerFight ?? 0,
    guarding: null,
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
    })),
  };
  const started = startPlayerTurn(initial, config, rng);
  return { state: started.state, events: [...events, ...started.events] };
}

/** Enemy `index`'s next action, shown to the player as its intent. */
export function getEnemyIntent(state: BattleState, config: BattleConfig, index: number): EnemyIntent | undefined {
  const intents = config.enemies[index]?.intents;
  const enemy = state.enemies[index];
  if (!intents || !enemy || intents.length === 0) return undefined;
  return intents[enemy.intentIndex % intents.length];
}

/** Every enemy's next intent, by index (`getEnemyIntent`). */
export function nextIntents(state: BattleState, config: BattleConfig): (EnemyIntent | undefined)[] {
  return state.enemies.map((_, i) => getEnemyIntent(state, config, i));
}

/** Index of the first enemy still standing, or -1 if none. */
export function firstLivingEnemy(state: BattleState): number {
  return state.enemies.findIndex((e) => !isDefeated(e));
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
      const result = mixColors(state.pool, config.recipes, a, b);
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
      return triggerAttack(state, action.attackId, action.target, config);
    case 'armPet':
      return armPet(state, action.target, config, rng);
    case 'endTurn':
      return endTurn(state, config, rng);
  }
}

function triggerAttack(
  state: BattleState,
  attackId: string,
  requested: number | undefined,
  config: BattleConfig,
): ActionResult {
  const attack = config.attacks.find((a) => a.id === attackId);
  if (!attack) return { ok: false, state, error: 'unknown_attack' };
  const target = requested ?? firstLivingEnemy(state);
  const aimed = state.enemies[target];
  if (!aimed || isDefeated(aimed)) return { ok: false, state, error: 'invalid_target' };
  // Hush on an enemy that resists Silence (immune, or about to Stain) would only waste the paint.
  // The intents are fixed for the turn, so one read serves every effect below.
  const intents = nextIntents(state, config);
  if (silenceWasted(attack, state.enemies, target, intents)) {
    const why = silenceResistance(attack, state.enemies, target, intents);
    return { ok: false, state, error: why === 'stain' ? 'silence_stain' : 'silence_immune' };
  }
  const pool = spendColors(state.pool, attack.cost);
  if (!pool) return { ok: false, state, error: 'missing_colors' };

  let { player, enemies, petMeter } = state;
  const events: BattleEvent[] = [{ type: 'triggered', attackId, target }];
  // A charged Hum (RULES.md §4, Pets) multiplies this spell's numbers, then stings you.
  const hum = petNumbers(config.pet, 'hum');
  const charged = hum !== null && petMeter >= hum.meterSize;
  if (charged) events.push({ type: 'petActed', pet: 'hum' });
  const effects = charged ? multiplySpellEffects(attack.effects, hum.spellMultiplier) : attack.effects;
  for (const effect of effects) {
    const result = applyEffect(effect, player, enemies, target, config.status, config.pet ?? null, intents);
    player = result.player;
    enemies = result.enemies;
    events.push(...result.events);
  }
  if (charged) {
    // The sting ignores Block and never takes you below 1 HP; the meter starts again.
    const { combatant, dealt } = loseHp(player, Math.min(hum.stingHp, player.hp - 1));
    player = combatant;
    if (dealt > 0) events.push({ type: 'damaged', target: 'player', amount: dealt, blocked: 0, source: 'pet' });
    petMeter = 0;
  } else if (hum && config.petColor) {
    // Its favorite color spent on this spell fills the meter, up to full.
    const fed = Math.min(hum.meterSize, petMeter + (attack.cost[config.petColor] ?? 0)) - petMeter;
    if (fed > 0) {
      petMeter += fed;
      events.push({ type: 'petFed', amount: fed, meter: petMeter });
    }
  }
  return { ok: true, state: checkOutcome({ ...state, pool, player, enemies, petMeter }, events), events };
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

  // 1. Status effects: each living enemy in order, then the player. Cinder weakens only enemies' Burn.
  const enemyStatus = enemyStatusConfig(config.status, config.pet);
  for (let i = 0; i < current.enemies.length; i++) {
    const enemy = current.enemies[i]!;
    if (isDefeated(enemy)) continue;
    const bonus = enemy.cursed ? config.status.curseBonus : 0;
    const resolved = resolveStatuses(enemy, 'enemy', enemyStatus, i, bonus);
    events.push(...resolved.events);
    // A Poison or Burn kill pays the enemy's Bounty, before any victory. Poison ticks first,
    // so it is the killer when its own damage reached the enemy's HP.
    const poisonHit = resolved.events.find((e) => e.type === 'damaged' && e.source === 'poison');
    const by = poisonHit?.type === 'damaged' && poisonHit.amount >= enemy.hp ? 'poison' : 'burn';
    const ticked = settleDefeat(enemy, resolved.combatant, i, config.status, events, by, config.pet ?? null);
    current = checkOutcome(withEnemy(current, i, ticked), events);
    if (over()) return { ok: true, state: current, events };
  }
  const playerStatus = resolveStatuses(current.player, 'player', config.status);
  events.push(...playerStatus.events);
  current = checkOutcome({ ...current, player: playerStatus.combatant }, events);
  if (over()) return { ok: true, state: current, events };
  // Curse lasts through this turn's status ticks, then clears.
  current = { ...current, enemies: current.enemies.map((e) => (e.cursed ? { ...e, cursed: false } : e)) };

  // 2. Each living enemy acts in order. Its own block lasts until its next action.
  //    A Silenced enemy skips its intent (which still counts as used) and becomes
  //    immune to Silence (unless Hush+ silenced it); an enemy that really acts loses its Chill and immunity.
  for (let i = 0; i < current.enemies.length; i++) {
    if (isDefeated(current.enemies[i]!)) {
      current = guardBack(current, i, events);
      continue;
    }
    const intent = getEnemyIntent(current, config, i);
    if (!intent) continue;
    const enemy: EnemyState = { ...current.enemies[i]!, block: 0 };
    // Stain can't be Silenced (Issue #47). Casting already refuses a Silence on a Stainer; should one
    // be Silenced anyway (a state built by hand), it Stains regardless and the Silence clears.
    if (enemy.silenced && intent.type !== 'stain') {
      const immune = !enemy.silenceNoImmunity;
      events.push(immune ? { type: 'enemySkipped', enemy: i, intent } : { type: 'enemySkipped', enemy: i, intent, noImmunity: true });
      current = withEnemy(current, i, {
        ...enemy,
        silenced: false,
        silenceImmune: immune,
        silenceNoImmunity: false,
        intentIndex: enemy.intentIndex + 1,
      });
      current = guardBack(current, i, events);
      continue;
    }
    current = withEnemy(current, i, { ...enemy, silenced: false, silenceNoImmunity: false });
    events.push({ type: 'enemyIntent', enemy: i, intent });
    // Scrape (RULES.md §4, Pets) absorbs a guarded enemy's action: an Attack's first hit, or all of the rest.
    let acting: EnemyIntent | null = intent;
    if (current.guarding === i && isGuardable(intent)) {
      events.push({ type: 'petActed', pet: 'scrape', enemy: i }, { type: 'petGuarded', enemy: i });
      current = { ...current, guarding: null };
      const hits = Math.max(1, intent.type === 'attack' ? (intent.hits ?? 1) : 1);
      acting = intent.type === 'attack' && hits > 1 ? { ...intent, hits: hits - 1 } : null;
    }
    if (acting?.type === 'stain') config = { ...config, dice: stainDice(config.dice, i, rng, events, acting.faces ?? 1) };
    else if (acting) current = performIntent(current, i, acting, config, events);
    // A guard on an enemy that acted without being absorbed can't stay armed: it comes back.
    current = guardBack(current, i, events);
    const acted = current.enemies[i]!;
    current = withEnemy(current, i, {
      ...acted,
      chilled: false,
      silenceImmune: false,
      intentIndex: acted.intentIndex + 1,
    });
    current = checkOutcome(current, events);
    if (over()) return { ok: true, state: current, events };
  }

  // 3. Next player turn.
  const started = startPlayerTurn(current, config, rng);
  return { ok: true, state: started.state, events: [...events, ...started.events] };
}

/**
 * Enemy `enemy`'s Stain (RULES.md §3): `faces` times, one random face that isn't Dirty yet,
 * among all the dice (one RNG draw each), turns Dirty, so the faces are all different. It stops
 * early once no clean face is left; with none at the start it fizzles and draws nothing.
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
    const clean = stained.flatMap((d, die) => d.faces.flatMap((color, face) => (color === 'dirty' ? [] : [{ die, face, color }])));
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
  return dice.map((d, i) => (i === die ? { ...d, faces: d.faces.map((c, f) => (f === face ? 'dirty' : c)) } : d));
}

function performIntent(
  state: BattleState,
  index: number,
  intent: Exclude<EnemyIntent, { type: 'stain' }>,
  config: BattleConfig,
  events: BattleEvent[],
): BattleState {
  switch (intent.type) {
    case 'attack': {
      let player = state.player;
      const hits = Math.max(1, intent.hits ?? 1);
      const amount = attackHitDamage(intent.amount, state.enemies[index]!, config);
      for (let h = 0; h < hits && !isDefeated(player); h++) {
        const { combatant, blocked, dealt } = takeDamage(player, amount);
        player = combatant;
        events.push({ type: 'damaged', target: 'player', amount: dealt, blocked, source: 'attack' });
      }
      return { ...state, player };
    }
    case 'block':
      events.push({ type: 'blockGained', target: 'enemy', enemy: index, amount: intent.amount });
      return withEnemy(state, index, gainBlock(state.enemies[index]!, intent.amount));
    case 'poison': {
      const { statuses } = state.player;
      events.push({ type: 'statusApplied', target: 'player', status: 'poison', stacks: intent.stacks });
      return { ...state, player: { ...state.player, statuses: { ...statuses, poison: statuses.poison + intent.stacks } } };
    }
    case 'burn':
      events.push({ type: 'statusApplied', target: 'player', status: 'burn', stacks: 1 });
      return { ...state, player: { ...state.player, statuses: { ...state.player.statuses, burn: state.player.statuses.burn + 1 } } };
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
  }
}

/** Damage per hit of an enemy's attack, after Chill. */
export function attackHitDamage(amount: number, enemy: EnemyState, config: BattleConfig): number {
  return enemy.chilled ? Math.floor(amount * config.status.chillMultiplier) : amount;
}

function withEnemy(state: BattleState, index: number, enemy: EnemyState): BattleState {
  return { ...state, enemies: state.enemies.map((e, i) => (i === index ? enemy : e)) };
}

/**
 * Player block expires at the start of their turn; then dice are rolled into the pool.
 * Then an every-turn pet acts: Smear Poisons a random living enemy (one draw from the fight's RNG).
 */
function startPlayerTurn(
  state: BattleState,
  config: BattleConfig,
  rng: Rng,
): { state: BattleState; events: BattleEvent[] } {
  const faces = rollFaces(config.dice, rng);
  const rolled = faces.map((face, i) => config.dice[i]!.faces[face]!);
  const { pool, discarded } = addToPool(state.pool, rolled, config.maxPoolSize);
  const settled = settleIntents(state, config);
  const events: BattleEvent[] = [{ type: 'rolled', colors: rolled, faces, discarded }];
  const next: BattleState = { ...settled, turn: state.turn + 1, pool, player: { ...state.player, block: 0 } };
  return { state: smearTurn(next, config, rng, events), events };
}

/** Smear's every-turn Poison on one random living enemy (RULES.md §4, Pets); other pets do nothing here. */
function smearTurn(state: BattleState, config: BattleConfig, rng: Rng, events: BattleEvent[]): BattleState {
  const stacks = petNumbers(config.pet, 'smear')?.poisonPerTurn ?? 0;
  const living = state.enemies.flatMap((e, i) => (isDefeated(e) ? [] : [i]));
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
