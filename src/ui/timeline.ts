import type { BattleEvent, BattleState, Color, Combatant, DieDefinition, EnemyState, StatusConfig, Statuses } from '../engine';

/** Curse, Silence, Chill, Bounty, Bleed, and Ignite stacks, and the Milestone 18 statuses (with their immunities): only enemies carry them. */
export type Conditions = Pick<
  EnemyState,
  | 'cursed'
  | 'silenced'
  | 'silenceImmune'
  | 'chilled'
  | 'bounty'
  | 'bleed'
  | 'ignite'
  | 'slowed'
  | 'slowImmune'
  | 'scared'
  | 'scareImmune'
  | 'confused'
  | 'scapegoat'
  | 'hidden'
  | 'thorns'
>;

/** What only you carry: Amped, Spikes, and Dragged (the Drags on your next roll) live on the battle, Armor on your combatant. */
export interface PlayerConditions {
  armor?: number;
  amped?: boolean;
  spikes?: boolean;
  dragged?: number;
}

/**
 * The parts of a combatant that change beat by beat during playback. Enemies also carry their
 * Conditions; you, your Armor, Amped, Spikes, and Dragged.
 */
export interface Vitals extends Partial<Conditions>, PlayerConditions {
  hp: number;
  block: number;
  statuses: Statuses;
}

/** Which of a fighter's Burn ticks this action a beat is: the first is 0. An Ignited enemy's Burn ticks several times. */
export interface BurnTick {
  index: number;
  count: number;
}

/** One beat of playback: an event and what the screen shows while it plays. */
export interface Step {
  /** Null only for an action that produced no events. */
  event: BattleEvent | null;
  player: Vitals;
  /** One per enemy, same order as `BattleState.enemies`. */
  enemies: Vitals[];
  pool: readonly Color[];
  /** Gold this action has earned so far, up to and including this beat (Gold spells, Bounty payouts). */
  goldGained: number;
  /** The pet as this beat shows it (RULES.md §4, Pets). */
  pet: PetVitals;
  /** Only on a Burn tick's beat. */
  burnTick?: BurnTick;
}

/** What the pet shows beat by beat: Hum's meter, Scrape's uses left and the enemy it guards. */
export interface PetVitals {
  meter: number;
  uses: number;
  guarding: number | null;
}

function petVitals(state: BattleState): PetVitals {
  return { meter: state.petMeter, uses: state.petUses, guarding: state.guarding };
}

/** You as the screen shows you: your combatant with its Armor, plus Amped, Spikes, and Dragged from the battle. */
function playerVitals(state: BattleState): Vitals {
  return { ...vitals(state.player), armor: state.player.armor, amped: state.amped, spikes: state.spikes, dragged: state.dragged };
}

function vitals(c: Combatant | EnemyState): Vitals {
  const base = { hp: c.hp, block: c.block, statuses: c.statuses };
  if (!('cursed' in c)) return base;
  return {
    ...base,
    cursed: c.cursed,
    silenced: c.silenced,
    silenceImmune: c.silenceImmune,
    chilled: c.chilled,
    bounty: c.bounty,
    bleed: c.bleed,
    ignite: c.ignite,
    slowed: c.slowed,
    slowImmune: c.slowImmune,
    scared: c.scared,
    scareImmune: c.scareImmune,
    confused: c.confused,
    scapegoat: c.scapegoat,
    hidden: c.hidden,
    thorns: c.thorns,
  };
}

/** Which Burn tick of its fighter event `index` is, or undefined for any other event. */
function burnTickAt(events: readonly BattleEvent[], index: number): BurnTick | undefined {
  const event = events[index]!;
  if (event.type !== 'damaged' || event.source !== 'burn') return undefined;
  const same = (e: BattleEvent) => e.type === 'damaged' && e.source === 'burn' && e.target === event.target && e.enemy === event.enemy;
  return { index: events.slice(0, index).filter(same).length, count: events.filter(same).length };
}

/**
 * Splits one action's events into beats, replaying HP, block, status, and pool
 * changes forward from `before`. The last beat always matches `after` exactly.
 * `status` is the battle's status config, so poison decays as the engine does.
 */
export function buildTimeline(
  before: BattleState,
  events: readonly BattleEvent[],
  after: BattleState,
  status: StatusConfig,
): Step[] {
  let player = playerVitals(before);
  let enemies = before.enemies.map(vitals);
  let pool: readonly Color[] = before.pool;
  let goldGained = 0;
  let pet = petVitals(before);
  const steps: Step[] = [];
  const reroll = events.find((e) => e.type === 'rerolled');
  // Loaded Brush's die and Turpentine Sponge's scrub change the pool after the roll, each on its own beat (RULES.md §4,
  // Brushes), so with either the roll's beat shows only the roll's drops.
  const brushPool = events.some((e) => e.type === 'brushDrops' || e.type === 'dropsScrubbed');
  /** Applies `change` to the player, or to the enemy the event names. */
  const update = (target: 'player' | 'enemy', index: number | undefined, change: (v: Vitals) => Vitals) => {
    if (target === 'player') player = change(player);
    else enemies = enemies.map((v, i) => (i === index ? change(v) : v));
  };

  for (const [index, event] of events.entries()) {
    const burnTick = burnTickAt(events, index);
    switch (event.type) {
      case 'damaged': {
        const { source } = event;
        // An Ignited enemy's Burn ticks several times: the Burn goes out only on the last one.
        const burnsAgain = burnTick !== undefined && burnTick.index < burnTick.count - 1;
        const hit = (v: Vitals): Vitals => ({
          ...v,
          hp: Math.max(0, v.hp - event.amount),
          block: Math.max(0, v.block - event.blocked),
          ...(event.armored !== undefined && { armor: Math.max(0, (v.armor ?? 0) - event.armored) }),
          // A tick uses up its status the way the engine resolves it: a Poison kill takes the Burn with it, unticked.
          statuses:
            source === 'poison'
              ? { poison: Math.max(0, v.statuses.poison - status.poisonDecay), burn: v.hp > event.amount ? v.statuses.burn : 0 }
              : source === 'burn' && !burnsAgain
                ? { ...v.statuses, burn: 0 }
                : v.statuses,
        });
        update(event.target, event.enemy, hit);
        // Hum's sting: it has fired, and its meter starts again.
        if (source === 'pet') pet = { ...pet, meter: 0 };
        break;
      }
      case 'blockGained':
        update(event.target, event.enemy, (v) => ({ ...v, block: v.block + event.amount }));
        break;
      case 'statusApplied': {
        const { status: applied, stacks } = event;
        if (applied === 'poison' || applied === 'burn') {
          update(event.target, event.enemy, (v) => ({
            ...v,
            statuses: { ...v.statuses, [applied]: v.statuses[applied] + stacks },
          }));
        } else if (applied === 'bounty' || applied === 'bleed' || applied === 'ignite') {
          update('enemy', event.enemy, (v) => ({ ...v, [applied]: (v[applied] ?? 0) + stacks }));
        } else if (applied === 'amped' || applied === 'spikes') {
          player = { ...player, [applied]: true };
        } else if (applied === 'dragged') {
          // Each Drag holds back one more die of your next roll.
          player = { ...player, dragged: (player.dragged ?? 0) + 1 };
        } else if (applied === 'scare') {
          update('enemy', event.enemy, (v) => ({ ...v, scared: stacks }));
        } else {
          const flag = { curse: 'cursed', silence: 'silenced', chill: 'chilled', slow: 'slowed', confuse: 'confused', scapegoat: 'scapegoat', hidden: 'hidden', thorns: 'thorns' } as const;
          update(event.target, event.enemy, (v) => ({ ...v, [flag[applied]]: true }));
        }
        break;
      }
      case 'healed':
        update(event.target, event.enemy, (v) => ({ ...v, hp: v.hp + event.amount }));
        break;
      case 'cleansed':
        update('player', undefined, (v) => ({
          ...v,
          statuses: { ...v.statuses, poison: v.statuses.poison - event.poison, burn: v.statuses.burn - event.burn },
        }));
        break;
      case 'statusEnded':
        player = event.status === 'dragged' ? { ...player, dragged: 0 } : { ...player, [event.status]: false };
        break;
      case 'silenceResisted':
      case 'statusResisted':
      case 'dodged':
      case 'statusIgnored':
      case 'confused':
      case 'redirected':
      case 'echoed':
      case 'spiked':
      case 'pricked':
      case 'cleaned':
        break;
      case 'recycled':
        // The pool already changed with the spell's cast (`triggered`).
        break;
      case 'rerolled':
        // Reroll's dice land in the pool on its own beat, like a roll (the cast beat left only the Dirty drops).
        pool = after.pool;
        break;
      case 'burnForged':
        // Steam Forge: the target's Burn is gone (its Block arrives as its own beat).
        update('enemy', event.enemy, (v) => ({ ...v, statuses: { ...v.statuses, burn: 0 } }));
        break;
      case 'goldGained':
        goldGained += event.amount;
        // A paid Bounty is used up.
        if (event.source === 'bounty') update('enemy', event.enemy, (v) => ({ ...v, bounty: 0 }));
        break;
      case 'enemySkipped':
      case 'enemyIntent':
        // The status step is over once enemies act, so every Curse has cleared.
        enemies = enemies.map((v) => (v.cursed ? { ...v, cursed: false } : v));
        // The enemy's old block expires right before it acts (or skips), and its Hidden and Thorns
        // end as its turn to act comes (a Hide or Thorns it acts on comes back as its own beat).
        update('enemy', event.enemy, (v) => {
          v = v.hidden || v.thorns ? { ...v, hidden: false, thorns: false } : v;
          if (event.type === 'enemyIntent') {
            // An enemy that acts is never Silenced or Slowed after (a Stain acts through them, Issue #47), and a
            // Stain counts as one of a Scare's actions.
            return {
              ...v,
              block: 0,
              chilled: false,
              silenced: false,
              silenceImmune: false,
              slowed: false,
              slowImmune: false,
              scared: Math.max(0, (v.scared ?? 0) - 1),
              scareImmune: false,
              confused: false,
            };
          }
          if (event.by === 'scare') {
            const scared = Math.max(0, (v.scared ?? 0) - 1);
            return { ...v, block: 0, scared, scareImmune: scared === 0 };
          }
          if (event.by === 'slow') return { ...v, block: 0, slowed: false, slowImmune: true };
          return { ...v, block: 0, silenced: false, silenceImmune: !event.noImmunity };
        });
        break;
      case 'rolled':
        // A new player turn: player block expires and the dice land in the pool. Any Curse is gone by now.
        player = { ...player, block: 0 };
        // Scapegoat lasted the enemy phase that just ended.
        enemies = enemies.map((v) => (v.cursed || v.scapegoat ? { ...v, cursed: false, scapegoat: false } : v));
        // The kept drops join the pool as the engine adds them (the lost ones are the roll's last).
        pool = brushPool ? [...pool, ...event.colors.slice(0, event.colors.length - event.discarded.length)] : after.pool;
        break;
      case 'brushActed':
        break;
      case 'brushDrops':
        pool = [...pool, ...event.added];
        break;
      case 'dropsScrubbed': {
        // The Sponge takes the first Dirty drops, as the engine does.
        const next = [...pool];
        for (let n = 0; n < event.removed && next.includes('dirty'); n++) next.splice(next.indexOf('dirty'), 1);
        pool = next;
        break;
      }
      case 'mixed':
      case 'triggered':
        // Mixing and attacking change the pool once, at the start of the action; a Reroll's new
        // drops wait for its own beat, so the cast beat shows only what it kept.
        pool = reroll ? after.pool.slice(0, after.pool.length - (reroll.colors.length - reroll.discarded.length)) : after.pool;
        break;
      case 'scrambled':
        // A Scramble changes drops you carry over, before the next roll.
        pool = pool.map((c, i) => event.drops.find((d) => d.index === i)?.to ?? c);
        break;
      case 'petArmed':
        // Arming Scrape eats its drops, and it guards against that enemy.
        pool = after.pool;
        pet = { ...pet, uses: Math.max(0, pet.uses - 1), guarding: event.enemy };
        break;
      case 'petFed':
        pet = { ...pet, meter: event.meter };
        break;
      case 'petGuarded':
        pet = { ...pet, guarding: null };
        break;
      case 'petGuardBack':
        pet = { ...pet, uses: pet.uses + 1, guarding: null };
        break;
      case 'revived':
        player = { ...player, hp: event.hp, statuses: { poison: 0, burn: 0 } };
        enemies = enemies.map((v) => (v.cursed || v.scapegoat ? { ...v, cursed: false, scapegoat: false } : v));
        break;
      case 'victory':
      case 'defeat':
        break;
    }
    steps.push({ event, player, enemies, pool, goldGained, pet, ...(burnTick && { burnTick }) });
  }

  const final: Step = {
    ...steps.at(-1),
    event: steps.at(-1)?.event ?? null,
    player: playerVitals(after),
    enemies: after.enemies.map(vitals),
    pool: after.pool,
    goldGained,
    pet: petVitals(after),
  };
  if (steps.length === 0) return [final];
  steps[steps.length - 1] = final;
  return steps;
}

/**
 * The state just before a fresh battle starts, so its opening events can play back too: same
 * combatants, minus the colors the opening roll added (with Loaded Brush's, less the Sponge's scrubs), the Poison a
 * pet or Contagion put on anyone (Smear's, on you as the fight starts and on an enemy after the roll), Arcana's Bleed, and
 * Fresh Bristles' Amped. Your Armor has no beat of its own: it's there from the start. The face Cleansing cleaned is
 * the dice's, not the battle's: `diceAtBeat` keeps it Dirty until its beat.
 */
export function beforeOpeningRoll(after: BattleState, events: readonly BattleEvent[]): BattleState {
  let added = 0;
  let ward = 0;
  for (const e of events) {
    if (e.type === 'blockGained' && e.target === 'player') ward += e.amount;
    else if (e.type === 'rolled') added += e.colors.length - e.discarded.length;
    else if (e.type === 'brushDrops') added += e.added.length;
    else if (e.type === 'dropsScrubbed') added -= e.removed;
  }
  const amped = events.some((e) => e.type === 'statusApplied' && e.target === 'player' && e.status === 'amped');
  let before: BattleState = {
    ...after,
    pool: after.pool.slice(0, Math.max(0, after.pool.length - added)),
    // Ward's Block (RULES.md §4, Paint Mastery) comes after the roll.
    player: { ...after.player, block: Math.max(0, after.player.block - ward) },
    ...(amped && { amped: false }),
  };
  const unpoison = <C extends Combatant>(c: C, stacks: number): C => ({
    ...c,
    statuses: { ...c.statuses, poison: Math.max(0, c.statuses.poison - stacks) },
  });
  for (const e of events) {
    if (e.type === 'statusApplied' && e.status === 'bleed') {
      before = { ...before, enemies: before.enemies.map((v, i) => (i === e.enemy ? { ...v, bleed: Math.max(0, v.bleed - e.stacks) } : v)) };
    }
    if (e.type !== 'statusApplied' || e.status !== 'poison') continue;
    if (e.target === 'player') before = { ...before, player: unpoison(before.player, e.stacks) };
    else before = { ...before, enemies: before.enemies.map((v, i) => (i === e.enemy ? unpoison(v, e.stacks) : v)) };
  }
  return before;
}

/**
 * The dice as they stood at beat `index` of an action's `events`. `dice` already carry every Stain
 * the action made (the run's dice change as the action resolves), so a Stain whose beat hasn't
 * played yet is undone: its face shows the color it had (`from`) until the `stained` beat lands (and a face
 * Sanctuary, Cleanse Die, or Cleansing cleans stays Dirty until its `cleaned` beat).
 * Returns `dice` itself when nothing is undone.
 */
export function diceAtBeat(
  dice: readonly DieDefinition[],
  events: readonly BattleEvent[],
  index: number,
): readonly DieDefinition[] {
  let shown = dice;
  for (let i = events.length - 1; i > index; i--) {
    const e = events[i]!;
    if (e.type !== 'stained' && e.type !== 'cleaned') continue;
    // A cleaned face stays Dirty until its `cleaned` beat.
    const was: Color = e.type === 'stained' ? e.from : 'dirty';
    shown = shown.map((d, j) => (j === e.die ? { ...d, faces: d.faces.map((c, f) => (f === e.face ? was : c)) } : d));
  }
  return shown;
}
