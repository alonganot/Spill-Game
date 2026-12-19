import { isAreaSpell } from './attacks';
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

const REPAINTS: ReadonlySet<RunAction['type']> = new Set(['chooseReward', 'buySpotlightRepaint', 'pickDraftRepaint']);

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
  return earned;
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
  return earned;
}
