import { isAreaSpell } from './attacks';
import { bossIndex } from './combat';
import { masteryLevels } from './mastery';
import { currentStage, runPoolSize, runWon } from './run';
import { runAttacks } from './upgrades';
import type {
  AchievementGoals,
  AchievementId,
  BattleEvent,
  BaseColor,
  Color,
  DieDefinition,
  EnemyDefeat,
  RunAction,
  RunConfig,
  RunState,
} from './types';

// Pure achievement checks (RULES.md §4, Achievements). The UI grants what they return,
// never for seeded runs; granting an achievement already held does nothing.

export interface RunStep {
  before: RunState;
  after: RunState;
  action: RunAction;
  events: readonly BattleEvent[];
}

/** Every face one and the same paint. Dirty isn't a paint you chose, so an all-Dirty die doesn't count. */
function isOneColor(die: DieDefinition): boolean {
  return die.faces[0] !== 'dirty' && die.faces.every((face) => face === die.faces[0]);
}

/** Every face that isn't Dirty is one and the same paint, so cleaning its Dirty faces can't finish it. */
function isOneColorBesidesDirty(die: DieDefinition): boolean {
  const clean = die.faces.filter((face) => face !== 'dirty');
  return clean.length > 0 && clean.every((face) => face === clean[0]);
}

/** Enemies this step defeated, with how each went down. */
function newDefeats({ before, after }: RunStep): EnemyDefeat[] {
  if (!before.battle || !after.battle) return [];
  return after.battle.enemies.flatMap((enemy, i) =>
    enemy.defeat && !before.battle!.enemies[i]?.defeat ? [enemy.defeat] : [],
  );
}

/** What dealt a killing blow, when it wasn't a spell or a status tick. */
const BLOW_CAUSES: ReadonlySet<BattleEvent['type']> = new Set(['enemyIntent', 'enemySkipped', 'confused', 'redirected', 'spiked', 'pricked']);

/**
 * Enemies (by index) this step defeated, each with the event that brought its killing blow in the enemy phase: `confused`,
 * `spiked`, and so on; null for a spell or a status tick. Nothing damages an enemy that is down, so its last `damaged` is
 * the blow.
 */
function killingBlows(step: RunStep): { enemy: number; cause: BattleEvent['type'] | null }[] {
  const { before, after, events } = step;
  if (!before.battle || !after.battle) return [];
  return after.battle.enemies.flatMap((is, enemy) => {
    if (!is.defeat || before.battle!.enemies[enemy]?.defeat) return [];
    let cause: BattleEvent['type'] | null = null;
    let blow: BattleEvent['type'] | null = null;
    for (const event of events) {
      if (BLOW_CAUSES.has(event.type)) cause = event.type;
      else if (event.type === 'damaged' && event.target === 'enemy' && event.enemy === enemy) blow = cause;
    }
    return [{ enemy, cause: blow }];
  });
}

/** Feats of the systems added since Milestone 16 (Milestone 29): Arena 2, Tertiary paint, the newer statuses, and so on. */
function newerFightFeats(step: RunStep, config: RunConfig, goals: AchievementGoals): AchievementId[] {
  const { before, after, action, events } = step;
  const was = before.battle;
  const battle = after.battle;
  if (!battle) return [];
  const earned: AchievementId[] = [];
  const fight = after.stats.battle;

  if (events.some((e) => e.type === 'mixed' && (goals.tertiaryColors as readonly Color[]).includes(e.output))) earned.push('tertiary_master');
  if (goals.tertiaryColors.every((c) => fight.colorsMixed.includes(c))) earned.push('spectrum_brewer');
  if ((fight.facesCleaned[goals.cleaningSpell] ?? 0) >= goals.facesCleaned) earned.push('jade_purifier');
  if (battle.enemies.some((e) => e.bleed >= goals.bleed)) earned.push('hemorrhage');
  if (config.floor === goals.arenaTwoFloor && events.some((e) => e.type === 'victory')) earned.push('arena_two_conqueror');
  if (!was || action.type !== 'battle') return earned;

  const blows = killingBlows(step);
  if (action.action.type === 'trigger') {
    const hum = events.some((e) => e.type === 'petActed' && e.pet === 'hum');
    const amped = events.some((e) => e.type === 'statusEnded' && e.status === 'amped');
    if (hum && amped) earned.push('amp_overload');
    if (blows.length > 0 && events.some((e) => e.type === 'echoed' && e.upgraded)) earned.push('echo_master');
    const kind = currentStage(after)?.kind;
    if ((kind === 'boss' || kind === 'elite') && blows.some((b) => b.enemy === bossIndex(battle.enemies) && battle.enemies[b.enemy]!.defeat?.byBleed)) {
      earned.push('bleed_out');
    }
  }
  if (action.action.type === 'endTurn') {
    const defeatOf = (enemy: number) => battle.enemies[enemy]!.defeat!;
    if (config.floor >= goals.arenaTwoFloor && blows.some((b) => b.cause === 'confused')) earned.push('no_hands');
    // The status step comes first, so an enemy a tick defeated was still as Scared as when the turn ended.
    if (blows.some((b) => was.enemies[b.enemy]!.scared > 0 && (defeatOf(b.enemy).by === 'poison' || defeatOf(b.enemy).by === 'burn'))) earned.push('scared_stiff');
    // The next turn's roll has already reset `after`'s count of this turn's spell hits.
    if (blows.some((b) => b.cause === 'spiked' && !before.stats.battle.spellHitThisTurn.includes(b.enemy))) earned.push('unstoppable_spikes');
    if (blows.filter((b) => defeatOf(b.enemy).by === 'burn' && battle.enemies[b.enemy]!.ignite > 0).length >= goals.igniteKills) earned.push('pyro_chain');
    const ticks = battle.enemies.map((_, i) => events.filter((e) => e.type === 'damaged' && e.source === 'burn' && e.target === 'enemy' && e.enemy === i).length);
    if (ticks.some((n) => n >= goals.burnTicks)) earned.push('inferno_engine');
  }
  return earned;
}

/** Feats of the run itself, in a fight or out of one (Milestone 29): its Brushes, dice, Mastery, events, and Endless steps. */
function runFeats({ before, after }: RunStep, config: RunConfig, goals: AchievementGoals): AchievementId[] {
  const earned: AchievementId[] = [];
  if (after.brushes.length >= goals.brushes) earned.push('brush_collector');
  if (after.brushes.length >= goals.allBrushes) earned.push('full_brush_case');
  if (after.dice.some((die) => die.faces.every((face) => face === 'dirty'))) earned.push('dirty_die');
  const levels = masteryLevels(after, config);
  if (levels.some((l) => config.mastery?.stats[l.color].tier === 'base' && l.level >= goals.baseMasteryLevel)) earned.push('mastery_initiate');
  if (levels.filter((l) => l.level >= goals.masteryLevel).length >= goals.masteryColors) earned.push('mastery_polymath');
  // Won (going on to Endless included) or lost: each is a finished run. One left on the way isn't, nor is Endless when
  // it's left (its phase turns to `victory`, but the run was won before).
  const finished = (runWon(after) && !runWon(before)) || (after.phase === 'defeat' && before.phase !== 'defeat');
  if (finished && (after.route?.seenEvents.length ?? 0) >= goals.events) earned.push('event_horizon');
  if (after.endless && (after.route?.steps ?? 0) >= goals.endlessStep) earned.push('beyond_the_end');
  return earned;
}

const REPAINTS: ReadonlySet<RunAction['type']> = new Set(['chooseReward', 'buySpotlightRepaint', 'pickDraftRepaint']);
/** Every action that can paint a face: the repaints, a Rest's Polish, and a Mystery Event's choice (Prismatic Touch). */
const PAINTINGS: ReadonlySet<RunAction['type']> = new Set([...REPAINTS, 'restPolish', 'chooseEvent']);

/** Paints whose spending would fail each abstinence achievement. */
const ABSTINENCE: readonly [AchievementId, BaseColor][] = [
  ['crimson_abstinence', 'red'],
  ['sapphire_abstinence', 'blue'],
  ['emerald_abstinence', 'green'],
];

/** The achievements one run action earns: feats in a fight, at a fight's end, and when the run is won. */
export function runAchievements(step: RunStep, config: RunConfig, goals: AchievementGoals): AchievementId[] {
  const { before, after, action, events } = step;
  const earned: AchievementId[] = [];
  const battle = after.battle;
  const defeats = newDefeats(step);

  if (battle) {
    // Dirty drops fill slots by themselves (they can't be spent), so they don't count toward a full pool.
    // The pool's maximum is the run's own (smaller with Prism Beetle, larger with Wide Flat).
    const paint = battle.pool.filter((c) => c !== 'dirty').length;
    if (battle.phase === 'player' && events.some((e) => e.type === 'rolled') && paint >= runPoolSize(config, after)) {
      earned.push('palette_overflow');
    }
    if (after.stats.battle.burnThisTurn.some((stacks) => stacks >= goals.burnInTurn)) earned.push('trial_by_fire');
    if (defeats.some((d) => d.by === 'poison' && d.poison >= goals.poisonKill)) earned.push('toxic_overload');
    if (action.type === 'battle' && action.action.type === 'trigger') {
      const { attackId } = action.action;
      const attack = runAttacks(before, config).find((a) => a.id === attackId);
      const kills = defeats.filter((d) => d.by === 'attack').length;
      if (attack && isAreaSpell(attack) && kills >= goals.areaKills) earned.push('double_trouble');
    }
    if (events.some((e) => e.type === 'cleansed' && e.poison + e.burn >= goals.cleansed)) earned.push('clean_slate');
    if (battle.player.block >= goals.block) earned.push('fortress');
    if (defeats.some((d) => d.bounty >= goals.bounty)) earned.push('wanted_dead');

    if (battle.phase === 'victory' && events.some((e) => e.type === 'victory')) {
      if (battle.player.hp === goals.hpAtVictory) earned.push('by_a_thread');
      if (currentStage(after)?.kind === 'boss') {
        const fight = after.stats.battle;
        if (fight.hpLost === 0) earned.push('untouchable');
        const first: Color | undefined = after.dice[0]?.faces[0];
        if (first && first !== 'dirty' && after.dice.every((die) => die.faces.every((face) => face === first))) earned.push('one_color_wonder');
        if (fight.upgradedCasts === 0 && fight.mixes === 0) earned.push('the_hard_way');
      }
    }
  }

  // Only a repaint that finishes a die counts: a die bought or unlocked as one color doesn't, and neither
  // does cleaning a Dirty face off a die that was one color besides it (a Stained Golden die).
  if (REPAINTS.has(action.type)) {
    const finished = after.dice.some(
      (die, i) => isOneColor(die) && before.dice[i] !== undefined && !isOneColorBesidesDirty(before.dice[i]!),
    );
    if (finished) earned.push('monochrome_obsession');
  }

  if (
    PAINTINGS.has(action.type) &&
    after.dice.some((die, d) => die.faces.some((face, f) => face === 'rainbow' && before.dice[d]?.faces[f] !== 'rainbow'))
  ) {
    earned.push('rainbow_touch');
  }

  // Once per run: an Endless run was already won before it ends.
  if (runWon(after) && !runWon(before)) {
    const stats = after.stats;
    if (stats.diceBought === 0 && stats.capUpgrades === 0) earned.push('minimalist');
    if (after.gold >= goals.goldAtVictory) earned.push('penny_pincher');
    for (const [id, color] of ABSTINENCE) if (!stats.colorsSpent[color]) earned.push(id);
    if (stats.mixes === 0) earned.push('primary_purist');
    if (stats.blockGained === 0) earned.push('glass_cannon');
    if (stats.shopGoldSpent === 0) earned.push('broke_champion');
  }
  return [...earned, ...newerFightFeats(step, config, goals), ...runFeats(step, config, goals)];
}

/** What progress achievements read: the meta save, put in plain terms. */
export interface MetaProgress {
  /** Highest Floor cleared (0: none). */
  floorsCleared: number;
  /** The Floors Master of the Spectrum and Chroma Champion ask for (Floors 1–5, the medal Floors), lowest first. */
  floors: readonly number[];
  unlockedColors: readonly Color[];
  characters: readonly string[];
  unlocked: readonly string[];
  /** The Floors won with each character (its medals). */
  floorClears: Readonly<Partial<Record<string, readonly number[]>>>;
  progressPercent: number;
  lifetimeEssence: number;
  /** Arena 2's Floors, lowest first: Flame-Forged Champion asks for them all. */
  flameFloors: readonly number[];
  /** The furthest Endless step reached (0: none). */
  endlessStep: number;
  dailiesWon: number;
  pets: readonly string[];
  unlockedPets: readonly string[];
}

/** The progress achievements already earned by this meta progress. */
export function metaAchievements(progress: MetaProgress, goals: AchievementGoals): AchievementId[] {
  const earned: AchievementId[] = [];
  const { floors } = progress;
  if (progress.floorsCleared >= 1) earned.push('tower_climber');
  if (progress.unlockedColors.includes('white')) earned.push('pure_light');
  if (progress.unlockedColors.includes('black')) earned.push('dark_abyss');
  if (progress.unlockedColors.includes('gold')) earned.push('golden_touch');
  if (floors.length > 0 && progress.floorsCleared >= floors[floors.length - 1]!) earned.push('master_of_the_spectrum');
  if (progress.characters.every((id) => progress.unlocked.includes(id))) earned.push('full_roster');
  if (progress.progressPercent >= 100) earned.push('workshop_completionist');
  if (Object.values(progress.floorClears).some((won) => floors.every((f) => won?.includes(f)))) earned.push('chroma_champion');
  if (progress.lifetimeEssence >= goals.lifetimeEssence) earned.push('essence_millionaire');
  const { flameFloors } = progress;
  if (flameFloors.length > 0) {
    if (progress.floorsCleared >= flameFloors[0]!) earned.push('arena_two_conqueror');
    if (progress.floorsCleared >= flameFloors[flameFloors.length - 1]!) earned.push('chroma_leviathan_slayer');
    if (Object.values(progress.floorClears).some((won) => flameFloors.every((f) => won?.includes(f)))) earned.push('flame_forged_champion');
  }
  // A best is a step reached: past the goal's step means it was cleared.
  if (progress.endlessStep > goals.endlessStep) earned.push('beyond_the_end');
  if (progress.dailiesWon >= goals.dailyWins) earned.push('daily_devotee');
  if (progress.dailiesWon >= goals.dailyWinsTotal) earned.push('daily_streak');
  if (progress.pets.length > 0 && progress.pets.every((id) => progress.unlockedPets.includes(id))) earned.push('best_friends');
  return earned;
}
