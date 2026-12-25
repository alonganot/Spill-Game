import { formatNumber, t, tId } from '../i18n';
import { ACHIEVEMENT_GOALS as GOALS } from '../data/achievements';
import { FLAME_FLOORS, floorUnlocking, MEDAL_FLOORS } from '../data/floors';
import type { AchievementId, AttackDefinition, Color, DieDefinition, EnemyDefinition, MapNodeKind, MasteryStatId } from '../engine';
import type { CharacterId } from '../data/characters';
import type { FloorId } from '../data/floors';
import { PLAYER_MAX_HP, STATUS_CONFIG } from '../data/balance';
import { DAILY_NUMBERS, type DailyModifierId } from '../data/daily';
import { CHARACTERS } from '../data/characters';
import { PET_NUMBERS, PET_ORDER, type PetId, type PetKind } from '../data/pets';
import { BRUSH_NUMBERS, type BrushId } from '../data/brushes';
import type { FinishId, SkinId } from '../data/cosmetics';

// Display names for what the engine and data know only by id. The catalog test checks that every
// id in `src/data/` has its key; a test fixture's made-up id shows as the id itself.

function named(key: string, fallback: string): string {
  const text = tId(key);
  return text === key ? fallback : text;
}

/** A spell's base name, without its `+`. */
export function spellBaseName(attack: Pick<AttackDefinition, 'id'>): string {
  return named(`spell.${attack.id}.name`, attack.id);
}

/** A spell's name as plain text, `+` included for an upgraded spell ("Inferno+"). */
export function spellName(attack: Pick<AttackDefinition, 'id' | 'upgraded'>): string {
  const name = spellBaseName(attack);
  return attack.upgraded ? t('spell.upgraded', { name }) : name;
}

export function enemyName(enemy: Pick<EnemyDefinition, 'id'>): string {
  return named(`enemy.${enemy.id}.name`, enemy.id);
}

export function dieName(die: Pick<DieDefinition, 'id'>): string {
  return named(`die.${die.id}.name`, die.id);
}

export function characterName(id: CharacterId): string {
  return tId(`character.${id}.name`);
}

/** A character's one-line pitch; its HP numbers come from the data. */
export function characterDescription(id: CharacterId): string {
  const { maxHp } = CHARACTERS[id];
  return tId(`character.${id}.description`, { maxHp, extraHp: maxHp - PLAYER_MAX_HP });
}

export function modifierName(id: DailyModifierId): string {
  return tId(`modifier.${id}.name`);
}

/** What a Daily Challenge modifier does, with its numbers from the data. Gold is a `{coin}` mark (`coinText`). */
export function modifierDescription(id: DailyModifierId): string {
  return tId(`modifier.${id}.description`, modifierParams(id));
}

function modifierParams(id: DailyModifierId): Record<string, string | number> {
  const N = DAILY_NUMBERS;
  /** How far a scale is from ×1, as a percent. */
  const change = (scale: number) => Math.round(Math.abs(scale - 1) * 100);
  const times = (scale: number) => `×${formatNumber(scale)}`;
  switch (id) {
    case 'thinCanvas':
      return { hp: change(N.thinCanvas.hpScale), dice: N.thinCanvas.extraDice, slots: N.thinCanvas.extraDiceCap };
    case 'inkStorm':
      return { dice: N.inkStorm.extraDice };
    case 'boomTown':
      return { gold: times(N.boomTown.goldScale), price: times(N.boomTown.priceScale) };
    case 'headStart':
      return { gold: N.headStart.startingGold, cut: change(N.headStart.fightGoldScale) };
    case 'brittle':
      return { hp: change(N.brittle.enemyHpScale), hit: change(N.brittle.enemyHitScale) };
    case 'thickPaint':
      return { hp: change(N.thickPaint.enemyHpScale), hit: change(N.thickPaint.enemyHitScale) };
    case 'wildfire':
      return { burn: times(N.wildfire.burnScale) };
    case 'smallPalette':
      return { pool: N.smallPalette.poolSizeLoss, dice: N.smallPalette.extraDice };
  }
}

export function floorName(id: FloorId): string {
  return t('floor.name', { floor: id });
}

export function floorDescription(id: FloorId): string {
  return tId(`floor.${id}.description`);
}

export function colorName(color: Color): string {
  return tId(`color.${color}`);
}

export function achievementName(id: AchievementId): string {
  return tId(`achievement.${id}.name`);
}

/** The numbers an achievement's goal names, from the data (so a balance change shows the right one). */
function achievementParams(id: AchievementId): Record<string, string | number> {
  switch (id) {
    case 'pure_light':
      return { floor: floorUnlocking('white') };
    case 'dark_abyss':
      return { floor: floorUnlocking('black') };
    case 'golden_touch':
      return { floor: floorUnlocking('gold') };
    case 'master_of_the_spectrum':
      // Arena 1's top (Floor 5), the Floor the achievement asks for (metaSave's progressEarned).
      return { floor: MEDAL_FLOORS[MEDAL_FLOORS.length - 1]! };
    case 'trial_by_fire':
      return { count: GOALS.burnInTurn };
    case 'toxic_overload':
      return { count: GOALS.poisonKill };
    case 'double_trouble':
      return { count: GOALS.areaKills };
    case 'clean_slate':
      return { count: GOALS.cleansed };
    case 'by_a_thread':
      return { count: GOALS.hpAtVictory };
    case 'fortress':
      return { count: GOALS.block };
    case 'wanted_dead':
      return { count: GOALS.bounty };
    case 'penny_pincher':
      return { amount: GOALS.goldAtVictory };
    case 'arena_two_conqueror':
      return { floor: GOALS.arenaTwoFloor };
    case 'chroma_leviathan_slayer':
      return { floor: FLAME_FLOORS[FLAME_FLOORS.length - 1]!, boss: enemyName({ id: 'chromaLeviathan' }) };
    case 'flame_forged_champion':
      return { from: FLAME_FLOORS[0]!, to: FLAME_FLOORS[FLAME_FLOORS.length - 1]! };
    case 'beyond_the_end':
      return { step: GOALS.endlessStep };
    case 'daily_streak':
      return { count: GOALS.dailyWinsTotal };
    case 'best_friends':
      return { count: PET_ORDER.length };
    case 'event_horizon':
      return { count: GOALS.events };
    case 'brush_collector':
      return { count: GOALS.brushes };
    case 'full_brush_case':
      return { count: GOALS.allBrushes };
    case 'spectrum_brewer':
      return { count: GOALS.tertiaryColors.length };
    case 'jade_purifier':
      return { count: GOALS.facesCleaned };
    case 'mastery_initiate':
      return { level: roman(GOALS.baseMasteryLevel) };
    case 'mastery_polymath':
      return { count: GOALS.masteryColors, level: roman(GOALS.masteryLevel) };
    case 'pyro_chain':
      return { count: GOALS.igniteKills };
    case 'inferno_engine':
      return { count: GOALS.burnTicks };
    case 'hemorrhage':
      return { count: GOALS.bleed };
    case 'essence_millionaire':
      return { amount: formatNumber(GOALS.lifetimeEssence) };
    default:
      return {};
  }
}

/** What an achievement asks. Penny Pincher's holds `{coin}`: show it through `coinText`. */
export function achievementDescription(id: AchievementId): string {
  return tId(`achievement.${id}.description`, achievementParams(id));
}

export function petName(id: PetId): string {
  return tId(`pet.${id}.name`);
}

/** A skin's name (RULES.md §4, Chroma & Cosmetics). */
export function skinName(id: SkinId): string {
  return tId(`skin.${id}.name`);
}

/** A dice finish's name (Arcane Crystal, Wood, Carved Stone, Gilded Gold). */
export function finishName(id: FinishId): string {
  return tId(`finish.${id}.name`);
}

/** How a pet works (Passive, Every turn, Fed, Tap). */
export function petKindName(kind: PetKind): string {
  return tId(`petKind.${kind}`);
}

/** The numbers a pet's effect and drawback name, from the data (so a balance change shows the right one). */
function petParams(id: PetId): { effect: Record<string, string | number>; cost: Record<string, string | number> } {
  const n = PET_NUMBERS;
  switch (id) {
    case 'scrape':
      return { effect: { count: n.scrape.usesPerFight }, cost: { count: n.scrape.dropsEaten } };
    case 'quill':
      return { effect: { count: n.quill.winsPerUpgrade }, cost: {} };
    case 'hum':
      return {
        effect: { count: n.hum.meterSize, multiplier: `×${formatNumber(n.hum.spellMultiplier)}` },
        cost: { hp: n.hum.stingHp },
      };
    case 'smear':
      return { effect: { count: n.smear.poisonPerTurn }, cost: { count: n.smear.startingSelfPoison } };
    case 'cinder':
      return { effect: { count: n.cinder.bountyPerBurn }, cost: { count: n.cinder.burnTickReduction } };
    case 'gilt':
      return { effect: { kill: n.gilt.goldPerKill, bounty: n.gilt.goldPerBounty }, cost: {} };
    case 'prism_beetle':
      return { effect: { count: n.prism_beetle.firstMixDrops }, cost: { count: -n.prism_beetle.poolSizeChange } };
    case 'suds':
      return { effect: { count: n.suds.facesPerWin }, cost: { amount: n.suds.goldPerFace } };
    case 'tock':
      return { effect: { count: n.tock.everyTurns }, cost: { count: -n.tock.poolSizeChange } };
    case 'snare':
      return { effect: { damage: n.snare.damagePerSkip }, cost: { count: n.snare.startingSelfPoison } };
  }
}

/** What a pet does. Gilt's holds `{coin}`: show it through `coinText`. */
export function petDescription(id: PetId): string {
  return tId(`pet.${id}.description`, petParams(id).effect);
}

/** A pet's drawback. Suds's holds `{coin}`: show it through `coinText`. */
export function petCost(id: PetId): string {
  return tId(`pet.${id}.cost`, petParams(id).cost);
}

/** A map node kind's name (RULES.md §4, Map): Fight, Elite, Mystery, Shop, Rest, Boss. */
export function mapNodeName(kind: MapNodeKind): string {
  return tId(`map.kind.${kind}`);
}

/** A Brush's name (RULES.md §4, Brushes). */
export function brushName(id: BrushId): string {
  return named(`brush.${id}.name`, id);
}

/** What a Brush does, with its number from `src/data/brushes.ts` (Haggler's share as a percent). */
export function brushEffect(id: BrushId): string {
  const n = BRUSH_NUMBERS;
  const amount: Record<BrushId, number> = {
    palette_knife: n.palette_knife.damage,
    gesso_brush: n.gesso_brush.block,
    stippling_brush: n.stippling_brush.poison,
    charcoal_brush: n.charcoal_brush.burnDamage,
    siphon_brush: n.siphon_brush.healPerKill,
    golden_bristle: n.golden_bristle.goldPerWin,
    turpentine_sponge: n.turpentine_sponge.dropsPerTurn,
    wide_flat: n.wide_flat.poolSizeChange,
    loaded_brush: n.loaded_brush.extraDice,
    hake_brush: n.hake_brush.maxHp,
    hagglers_brush: Math.round(n.hagglers_brush.discount * 100),
    fresh_bristles: 0,
  };
  return t(`brush.${id}.effect`, { amount: amount[id] });
}

/** A Paint Mastery stat's name (RULES.md §4, Paint Mastery). */
export function masteryName(stat: MasteryStatId): string {
  return tId(`mastery.${stat}.name`);
}

/** A stat with its level as a Roman numeral (`Health II`). */
export function masteryTitle(stat: MasteryStatId, level: number): string {
  return t('mastery.level', { stat: masteryName(stat), level: roman(level) });
}

/** What a stat does with `amount` in all. Fortune's holds `{coin}`: show it through `coinText`. */
export function masteryEffect(stat: MasteryStatId, amount: number): string {
  return tId(`mastery.${stat}.effect`, { amount: formatNumber(masteryShown(stat, amount)) });
}

/** The number a stat's text names: a chance as a percent, and for Winter and Amp Power what the rule becomes. */
function masteryShown(stat: MasteryStatId, amount: number): number {
  const percent = (share: number) => Math.round(Math.max(0, Math.min(1, share)) * 100);
  switch (stat) {
    case 'evasion':
    case 'control':
    case 'cleansing':
      return percent(amount);
    case 'winter':
      return percent(STATUS_CONFIG.chillMultiplier - amount);
    case 'amp_power':
      return STATUS_CONFIG.ampMultiplier + amount;
    default:
      return amount;
  }
}

const ROMAN: readonly (readonly [number, string])[] = [
  [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
];

/** A level as a Roman numeral. */
export function roman(level: number): string {
  let left = level;
  let out = '';
  for (const [value, letters] of ROMAN) {
    for (; left >= value; left -= value) out += letters;
  }
  return out;
}
