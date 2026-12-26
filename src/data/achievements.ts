import type { AchievementGoals, AchievementId, BrushId, Color, PetId } from '../engine/types';
import { BRUSH_ORDER } from './brushes';
import type { CharacterId } from './characters';
import { TERTIARY_COLORS } from './colors';
import { FLAME_FLOORS } from './floors';
import { RUN_MAP } from './map';
import type { OverlayParticle } from './sprites';

// Achievements (RULES.md §4, Achievements). Each id is also its Steam API name, so never rename one.

export type AchievementCategory = 'progression' | 'alchemy' | 'combat' | 'economy' | 'dice' | 'purism' | 'extreme';

export const ACHIEVEMENT_CATEGORIES: readonly AchievementCategory[] = [
  'progression',
  'alchemy',
  'combat',
  'economy',
  'dice',
  'purism',
  'extreme',
];

export const ACHIEVEMENT_CATEGORY: Readonly<Record<AchievementId, AchievementCategory>> = {
  tower_climber: 'progression',
  pure_light: 'progression',
  dark_abyss: 'progression',
  golden_touch: 'progression',
  master_of_the_spectrum: 'progression',
  full_roster: 'progression',
  workshop_completionist: 'progression',
  chroma_champion: 'progression',
  arena_two_conqueror: 'progression',
  chroma_leviathan_slayer: 'progression',
  flame_forged_champion: 'progression',
  beyond_the_end: 'progression',
  daily_devotee: 'progression',
  daily_streak: 'progression',
  best_friends: 'progression',
  event_horizon: 'progression',
  palette_overflow: 'alchemy',
  tertiary_master: 'alchemy',
  spectrum_brewer: 'alchemy',
  mastery_initiate: 'alchemy',
  mastery_polymath: 'alchemy',
  trial_by_fire: 'combat',
  toxic_overload: 'combat',
  double_trouble: 'combat',
  clean_slate: 'combat',
  untouchable: 'combat',
  by_a_thread: 'combat',
  fortress: 'combat',
  amp_overload: 'combat',
  no_hands: 'combat',
  scared_stiff: 'combat',
  echo_master: 'combat',
  unstoppable_spikes: 'combat',
  pyro_chain: 'combat',
  inferno_engine: 'combat',
  hemorrhage: 'combat',
  bleed_out: 'combat',
  wanted_dead: 'economy',
  minimalist: 'economy',
  penny_pincher: 'economy',
  brush_collector: 'economy',
  monochrome_obsession: 'dice',
  jade_purifier: 'dice',
  dirty_die: 'dice',
  rainbow_touch: 'dice',
  crimson_abstinence: 'purism',
  sapphire_abstinence: 'purism',
  emerald_abstinence: 'purism',
  primary_purist: 'purism',
  one_color_wonder: 'purism',
  the_hard_way: 'extreme',
  glass_cannon: 'extreme',
  broke_champion: 'extreme',
  essence_millionaire: 'extreme',
  full_brush_case: 'extreme',
};

/** Every achievement, in the order the Trophy Room lists them. */
export const ACHIEVEMENT_ORDER = Object.keys(ACHIEVEMENT_CATEGORY) as AchievementId[];

/**
 * The achievements the main menu's Completion counts (RULES.md §4, Progression): every one
 * but Workshop Completionist, which is earned by reaching 100% and so can't be part of it.
 */
export const COMPLETION_ACHIEVEMENTS: readonly AchievementId[] = ACHIEVEMENT_ORDER.filter(
  (id) => id !== 'workshop_completionist',
);

export const ACHIEVEMENT_GOALS: AchievementGoals = {
  burnInTurn: 5,
  poisonKill: 40,
  areaKills: 3,
  cleansed: 5,
  block: 50,
  bounty: 4,
  goldAtVictory: 200,
  hpAtVictory: 1,
  lifetimeEssence: 25000,
  arenaTwoFloor: FLAME_FLOORS[0]!,
  endlessStep: (RUN_MAP.acts + 1) * RUN_MAP.rules.rows,
  dailyWins: 1,
  dailyWinsTotal: 3,
  events: 6,
  brushes: 5,
  allBrushes: BRUSH_ORDER.length,
  tertiaryColors: TERTIARY_COLORS,
  cleaningSpell: 'cleanseDie',
  facesCleaned: 3,
  baseMasteryLevel: 3,
  masteryColors: 3,
  masteryLevel: 2,
  igniteKills: 3,
  burnTicks: 5,
  bleed: 4,
};

export function isAchievementId(value: unknown): value is AchievementId {
  return typeof value === 'string' && Object.hasOwn(ACHIEVEMENT_CATEGORY, value);
}

/**
 * One piece of an achievement's icon, all game sprites (DESIGN.md §8): a paint drop, a die
 * painted one color, a status particle, a Floor medal (plain or Flame-forged), a pet, a Brush,
 * a hero or enemy, the coin, the cauldron, the map's Mystery Event mark, or `forbid`, the
 * ring-and-slash that marks a "without" challenge.
 */
export type IconArt =
  | { kind: 'drop'; color: Color }
  | { kind: 'die'; color: Color }
  | { kind: 'particle'; particle: OverlayParticle }
  | { kind: 'medal'; tier: 1 | 2 | 3 | 4 | 5 }
  | { kind: 'forgedMedal'; tier: 1 | 2 | 3 | 4 | 5 }
  | { kind: 'pet'; pet: PetId }
  | { kind: 'brush'; brush: BrushId }
  | { kind: 'hero'; character: CharacterId; frame?: 'idle' | 'cast' | 'hit' }
  | { kind: 'enemy'; enemy: string }
  | { kind: 'coin' }
  | { kind: 'cauldron' }
  | { kind: 'event' }
  | { kind: 'forbid' };

/** An achievement's icon: its main art, and a smaller one in the bottom-right corner. */
export interface AchievementIcon {
  art: IconArt;
  corner?: IconArt;
}

const forbid: IconArt = { kind: 'forbid' };

/** No two may look alike, locked (greyed) ones included: a different paint color alone isn't enough (`achievements.test.ts`). */
export const ACHIEVEMENT_ICONS: Readonly<Record<AchievementId, AchievementIcon>> = {
  tower_climber: { art: { kind: 'medal', tier: 1 } },
  pure_light: { art: { kind: 'drop', color: 'white' } },
  dark_abyss: { art: { kind: 'drop', color: 'black' } },
  golden_touch: { art: { kind: 'drop', color: 'gold' }, corner: { kind: 'coin' } },
  master_of_the_spectrum: { art: { kind: 'medal', tier: 5 }, corner: { kind: 'particle', particle: 'sparkle' } },
  full_roster: { art: { kind: 'hero', character: 'apprentice', frame: 'cast' }, corner: { kind: 'hero', character: 'plaguemancer' } },
  workshop_completionist: { art: { kind: 'cauldron' }, corner: { kind: 'particle', particle: 'sparkle' } },
  chroma_champion: { art: { kind: 'medal', tier: 4 }, corner: { kind: 'medal', tier: 5 } },
  palette_overflow: { art: { kind: 'drop', color: 'purple' }, corner: { kind: 'drop', color: 'cyan' } },
  trial_by_fire: { art: { kind: 'particle', particle: 'flame' } },
  toxic_overload: { art: { kind: 'particle', particle: 'droplet' }, corner: { kind: 'enemy', enemy: 'moldPuff' } },
  double_trouble: { art: { kind: 'enemy', enemy: 'drip' }, corner: { kind: 'drop', color: 'blue' } },
  clean_slate: { art: { kind: 'drop', color: 'white' }, corner: { kind: 'particle', particle: 'sparkle' } },
  untouchable: { art: { kind: 'hero', character: 'tank' }, corner: { kind: 'particle', particle: 'shield' } },
  by_a_thread: { art: { kind: 'hero', character: 'warrior', frame: 'hit' } },
  fortress: { art: { kind: 'particle', particle: 'shield' }, corner: { kind: 'particle', particle: 'ward' } },
  wanted_dead: { art: { kind: 'enemy', enemy: 'cinderImp' }, corner: { kind: 'coin' } },
  minimalist: { art: { kind: 'die', color: 'grey' }, corner: forbid },
  penny_pincher: { art: { kind: 'coin' }, corner: { kind: 'medal', tier: 3 } },
  monochrome_obsession: { art: { kind: 'die', color: 'crimson' } },
  crimson_abstinence: { art: { kind: 'drop', color: 'red' }, corner: forbid },
  sapphire_abstinence: { art: forbid, corner: { kind: 'drop', color: 'blue' } },
  emerald_abstinence: { art: { kind: 'pet', pet: 'smear' }, corner: forbid },
  primary_purist: { art: { kind: 'cauldron' }, corner: forbid },
  one_color_wonder: { art: { kind: 'die', color: 'gold' }, corner: { kind: 'enemy', enemy: 'rustGolem' } },
  the_hard_way: { art: { kind: 'enemy', enemy: 'theBlot' }, corner: forbid },
  glass_cannon: { art: { kind: 'particle', particle: 'shield' }, corner: forbid },
  broke_champion: { art: { kind: 'coin' }, corner: forbid },
  essence_millionaire: { art: { kind: 'particle', particle: 'rune' }, corner: { kind: 'particle', particle: 'sparkle' } },
  arena_two_conqueror: { art: { kind: 'enemy', enemy: 'dustScarab' }, corner: { kind: 'particle', particle: 'hotFlame' } },
  chroma_leviathan_slayer: { art: { kind: 'enemy', enemy: 'chromaLeviathan' } },
  flame_forged_champion: { art: { kind: 'forgedMedal', tier: 5 } },
  beyond_the_end: { art: { kind: 'particle', particle: 'star' }, corner: { kind: 'medal', tier: 3 } },
  daily_devotee: { art: { kind: 'particle', particle: 'hourglass' } },
  daily_streak: { art: { kind: 'medal', tier: 3 }, corner: { kind: 'particle', particle: 'hourglass' } },
  best_friends: { art: { kind: 'pet', pet: 'quill' }, corner: { kind: 'pet', pet: 'gilt' } },
  event_horizon: { art: { kind: 'event' }, corner: { kind: 'particle', particle: 'star' } },
  tertiary_master: { art: { kind: 'drop', color: 'amber' }, corner: { kind: 'cauldron' } },
  spectrum_brewer: { art: { kind: 'cauldron' }, corner: { kind: 'drop', color: 'violet' } },
  mastery_initiate: { art: { kind: 'drop', color: 'red' }, corner: { kind: 'particle', particle: 'rune' } },
  mastery_polymath: { art: { kind: 'drop', color: 'teal' }, corner: { kind: 'medal', tier: 3 } },
  amp_overload: { art: { kind: 'pet', pet: 'hum' }, corner: { kind: 'particle', particle: 'spark' } },
  no_hands: { art: { kind: 'enemy', enemy: 'sandWisp' }, corner: { kind: 'particle', particle: 'star' } },
  scared_stiff: { art: { kind: 'enemy', enemy: 'hourglassMite' }, corner: { kind: 'particle', particle: 'sweat' } },
  echo_master: { art: { kind: 'hero', character: 'demon', frame: 'cast' }, corner: { kind: 'hero', character: 'demon', frame: 'cast' } },
  unstoppable_spikes: { art: { kind: 'particle', particle: 'spike' }, corner: { kind: 'particle', particle: 'shield' } },
  pyro_chain: { art: { kind: 'pet', pet: 'cinder' }, corner: { kind: 'particle', particle: 'hotFlame' } },
  inferno_engine: { art: { kind: 'particle', particle: 'coals' }, corner: { kind: 'particle', particle: 'hotFlame' } },
  hemorrhage: { art: { kind: 'particle', particle: 'slash' } },
  bleed_out: { art: { kind: 'enemy', enemy: 'rustGolem' }, corner: { kind: 'particle', particle: 'slash' } },
  brush_collector: { art: { kind: 'brush', brush: 'loaded_brush' }, corner: { kind: 'particle', particle: 'sparkle' } },
  jade_purifier: { art: { kind: 'die', color: 'jade' }, corner: { kind: 'particle', particle: 'sparkle' } },
  dirty_die: { art: { kind: 'die', color: 'dirty' }, corner: { kind: 'enemy', enemy: 'inkBlob' } },
  // A draft until Rainbow has its look (Milestone 30, Stage 4).
  rainbow_touch: { art: { kind: 'die', color: 'rainbow' }, corner: { kind: 'drop', color: 'rainbow' } },
  full_brush_case: { art: { kind: 'brush', brush: 'hake_brush' }, corner: { kind: 'brush', brush: 'golden_bristle' } },
};
