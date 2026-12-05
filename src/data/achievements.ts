import type { AchievementGoals, AchievementId, Color } from '../engine/types';
import type { CharacterId } from './characters';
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
  palette_overflow: 'alchemy',
  trial_by_fire: 'combat',
  toxic_overload: 'combat',
  double_trouble: 'combat',
  clean_slate: 'combat',
  untouchable: 'combat',
  by_a_thread: 'combat',
  fortress: 'combat',
  wanted_dead: 'economy',
  minimalist: 'economy',
  penny_pincher: 'economy',
  monochrome_obsession: 'dice',
  crimson_abstinence: 'purism',
  sapphire_abstinence: 'purism',
  emerald_abstinence: 'purism',
  primary_purist: 'purism',
  one_color_wonder: 'purism',
  the_hard_way: 'extreme',
  glass_cannon: 'extreme',
  broke_champion: 'extreme',
  essence_millionaire: 'extreme',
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
};

export function isAchievementId(value: unknown): value is AchievementId {
  return typeof value === 'string' && Object.hasOwn(ACHIEVEMENT_CATEGORY, value);
}

/**
 * One piece of an achievement's icon, all game sprites (DESIGN.md §8): a paint drop, a die
 * painted one color, a status particle, a Floor medal, a hero or enemy, the coin, the cauldron,
 * or `forbid`, the ring-and-slash that marks a "without" challenge.
 */
export type IconArt =
  | { kind: 'drop'; color: Color }
  | { kind: 'die'; color: Color }
  | { kind: 'particle'; particle: OverlayParticle }
  | { kind: 'medal'; tier: 1 | 2 | 3 | 4 | 5 }
  | { kind: 'hero'; character: CharacterId; frame?: 'idle' | 'cast' | 'hit' }
  | { kind: 'enemy'; enemy: string }
  | { kind: 'coin' }
  | { kind: 'cauldron' }
  | { kind: 'forbid' };

/** An achievement's icon: its main art, and a smaller one in the bottom-right corner. */
export interface AchievementIcon {
  art: IconArt;
  corner?: IconArt;
}

const forbid: IconArt = { kind: 'forbid' };

export const ACHIEVEMENT_ICONS: Readonly<Record<AchievementId, AchievementIcon>> = {
  tower_climber: { art: { kind: 'medal', tier: 1 } },
  pure_light: { art: { kind: 'drop', color: 'white' } },
  dark_abyss: { art: { kind: 'drop', color: 'black' } },
  golden_touch: { art: { kind: 'drop', color: 'gold' } },
  master_of_the_spectrum: { art: { kind: 'medal', tier: 5 } },
  full_roster: { art: { kind: 'hero', character: 'apprentice', frame: 'cast' }, corner: { kind: 'hero', character: 'plaguemancer' } },
  workshop_completionist: { art: { kind: 'cauldron' }, corner: { kind: 'particle', particle: 'sparkle' } },
  chroma_champion: { art: { kind: 'medal', tier: 4 }, corner: { kind: 'medal', tier: 5 } },
  palette_overflow: { art: { kind: 'drop', color: 'purple' }, corner: { kind: 'drop', color: 'cyan' } },
  trial_by_fire: { art: { kind: 'particle', particle: 'flame' } },
  toxic_overload: { art: { kind: 'particle', particle: 'droplet' }, corner: { kind: 'enemy', enemy: 'moldPuff' } },
  double_trouble: { art: { kind: 'drop', color: 'blue' }, corner: { kind: 'enemy', enemy: 'drip' } },
  clean_slate: { art: { kind: 'drop', color: 'white' }, corner: { kind: 'particle', particle: 'sparkle' } },
  untouchable: { art: { kind: 'hero', character: 'tank' }, corner: { kind: 'particle', particle: 'shield' } },
  by_a_thread: { art: { kind: 'hero', character: 'warrior', frame: 'hit' } },
  fortress: { art: { kind: 'particle', particle: 'shield' }, corner: { kind: 'particle', particle: 'ward' } },
  wanted_dead: { art: { kind: 'enemy', enemy: 'cinderImp' }, corner: { kind: 'coin' } },
  minimalist: { art: { kind: 'die', color: 'grey' }, corner: forbid },
  penny_pincher: { art: { kind: 'coin' }, corner: { kind: 'medal', tier: 3 } },
  monochrome_obsession: { art: { kind: 'die', color: 'crimson' } },
  crimson_abstinence: { art: { kind: 'drop', color: 'red' }, corner: forbid },
  sapphire_abstinence: { art: { kind: 'drop', color: 'blue' }, corner: forbid },
  emerald_abstinence: { art: { kind: 'drop', color: 'green' }, corner: forbid },
  primary_purist: { art: { kind: 'cauldron' }, corner: forbid },
  one_color_wonder: { art: { kind: 'die', color: 'gold' }, corner: { kind: 'enemy', enemy: 'rustGolem' } },
  the_hard_way: { art: { kind: 'enemy', enemy: 'theBlot' }, corner: forbid },
  glass_cannon: { art: { kind: 'particle', particle: 'shield' }, corner: forbid },
  broke_champion: { art: { kind: 'coin' }, corner: forbid },
  essence_millionaire: { art: { kind: 'particle', particle: 'rune' }, corner: { kind: 'particle', particle: 'sparkle' } },
};
