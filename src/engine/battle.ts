import { applyEffect, settleDefeat, silenceWasted } from './attacks';
import { createCombatant, gainBlock, isDefeated, takeDamage } from './combat';
import { rollFaces } from './dice';
import { mixColors } from './mixing';
import { addToPool, spendColors } from './pool';
import { resolveStatuses } from './statuses';
import type {
  ActionResult,
  BattleAction,
  BattleConfig,
  BattleEvent,
  BattleState,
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

/** Starts a battle and rolls the first turn's dice. */
export function createBattle(config: BattleConfig, rng: Rng): { state: BattleState; events: BattleEvent[] } {
  const initial: BattleState = {
    turn: 0,
    phase: 'player',
    pool: [],
    player: createCombatant(config.playerMaxHp, config.playerStartHp),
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
  return startPlayerTurn(initial, config, rng);
}

/** Enemy `index`'s next action, shown to the player as its intent. */
export function getEnemyIntent(state: BattleState, config: BattleConfig, index: number): EnemyIntent | undefined {
  const intents = config.enemies[index]?.intents;
  const enemy = state.enemies[index];
  if (!intents || !enemy || intents.length === 0) return undefined;
  return intents[enemy.intentIndex % intents.length];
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
      return {
        ok: true,
        state: { ...state, pool: result.pool },
        events: [{ type: 'mixed', inputs: action.colors, output: result.output }],
      };
    }
    case 'trigger':
      return triggerAttack(state, action.attackId, action.target, config);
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
  // Hush on an enemy immune to Silence would only waste the paint.
  if (silenceWasted(attack, state.enemies, target)) return { ok: false, state, error: 'silence_immune' };
  const pool = spendColors(state.pool, attack.cost);
  if (!pool) return { ok: false, state, error: 'missing_colors' };

  let { player, enemies } = state;
  const events: BattleEvent[] = [{ type: 'triggered', attackId, target }];
  for (const effect of attack.effects) {
    const result = applyEffect(effect, player, enemies, target, config.status);
    player = result.player;
    enemies = result.enemies;
    events.push(...result.events);
  }
  return { ok: true, state: checkOutcome({ ...state, pool, player, enemies }, events), events };
}

function endTurn(state: BattleState, battleConfig: BattleConfig, rng: Rng): ActionResult {
  const events: BattleEvent[] = [];
  // A Stain changes the dice this very turn, so the next roll below uses the stained face.
  let config = battleConfig;
  let current = state;
  const over = () => current.phase !== 'player';

  // 1. Status effects: each living enemy in order, then the player.
  for (let i = 0; i < current.enemies.length; i++) {
    const enemy = current.enemies[i]!;
    if (isDefeated(enemy)) continue;
    const bonus = enemy.cursed ? config.status.curseBonus : 0;
    const resolved = resolveStatuses(enemy, 'enemy', config.status, i, bonus);
    events.push(...resolved.events);
    // A Poison or Burn kill pays the enemy's Bounty, before any victory. Poison ticks first,
    // so it is the killer when its own damage reached the enemy's HP.
    const poisonHit = resolved.events.find((e) => e.type === 'damaged' && e.source === 'poison');
    const by = poisonHit?.type === 'damaged' && poisonHit.amount >= enemy.hp ? 'poison' : 'burn';
    const ticked = settleDefeat(enemy, resolved.combatant, i, config.status, events, by);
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
    if (isDefeated(current.enemies[i]!)) continue;
    const intent = getEnemyIntent(current, config, i);
    if (!intent) continue;
    const enemy: EnemyState = { ...current.enemies[i]!, block: 0 };
    if (enemy.silenced) {
      const immune = !enemy.silenceNoImmunity;
      events.push(immune ? { type: 'enemySkipped', enemy: i, intent } : { type: 'enemySkipped', enemy: i, intent, noImmunity: true });
      current = withEnemy(current, i, {
        ...enemy,
        silenced: false,
        silenceImmune: immune,
        silenceNoImmunity: false,
        intentIndex: enemy.intentIndex + 1,
      });
      continue;
    }
    current = withEnemy(current, i, enemy);
    events.push({ type: 'enemyIntent', enemy: i, intent });
    if (intent.type === 'stain') config = { ...config, dice: stainDice(config.dice, i, rng, events) };
    else current = performIntent(current, i, intent, config, events);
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
 * Enemy `enemy`'s Stain: one random face that isn't Dirty yet, among all the dice (one RNG draw),
 * turns Dirty. With every face Dirty it fizzles and draws nothing.
 */
export function stainDice(
  dice: readonly DieDefinition[],
  enemy: number,
  rng: Rng,
  events: BattleEvent[],
): readonly DieDefinition[] {
  const clean = dice.flatMap((d, die) => d.faces.flatMap((color, face) => (color === 'dirty' ? [] : [{ die, face, color }])));
  if (clean.length === 0) {
    events.push({ type: 'stainFizzled', enemy });
    return dice;
  }
  const pick = clean[Math.floor(rng() * clean.length)]!;
  events.push({ type: 'stained', enemy, die: pick.die, face: pick.face, from: pick.color });
  return applyStain(dice, pick.die, pick.face);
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

/** Player block expires at the start of their turn; then dice are rolled into the pool. */
function startPlayerTurn(
  state: BattleState,
  config: BattleConfig,
  rng: Rng,
): { state: BattleState; events: BattleEvent[] } {
  const faces = rollFaces(config.dice, rng);
  const rolled = faces.map((face, i) => config.dice[i]!.faces[face]!);
  const { pool, discarded } = addToPool(state.pool, rolled, config.maxPoolSize);
  const settled = settleIntents(state, config);
  return {
    state: { ...settled, turn: state.turn + 1, pool, player: { ...state.player, block: 0 } },
    events: [{ type: 'rolled', colors: rolled, faces, discarded }],
  };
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
