import type { BattleEvent, Color } from '../engine';
import { t } from '../i18n';

/** Who is on screen: the player, an enemy by index, or the run's pet (it is never a target). */
export type Who = 'player' | number | 'pet';

/** Whether an event's target is `who`. */
function aimsAt(event: { target: 'player' | 'enemy'; enemy?: number }, who: Who): boolean {
  return event.target === 'player' ? who === 'player' : event.enemy === who;
}

/** Literal hex for each color (same as the tokens in global.css), for SVG fills and inline effect colors. */
export const COLOR_HEX: Record<Color, string> = {
  red: '#ef4b4b',
  blue: '#3f86ff',
  green: '#45c95a',
  purple: '#a663f0',
  cyan: '#2ed3e6',
  orange: '#ff9229',
  white: '#f4f0e6',
  black: '#2b2238',
  gold: '#d9a520',
  pink: '#ff7eb6',
  grey: '#9a96a8',
  crimson: '#b5173f',
  blight: '#8e9c1e',
  frost: '#a6ecff',
  navy: '#2a3f9e',
  yellow: '#ffe94d',
  teal: '#0e8a6a',
  amber: '#e86a12',
  violet: '#d96bff',
  silver: '#c9d3e3',
  dirty: '#5e573a',
};

/** Black paint's light rim (`--black-rim`): its drop outline, and its glow where plain Black would vanish on the dark UI. */
export const BLACK_RIM = '#8f86a8';

/** Navy paint's light rim (`--navy-rim`, Milestone 18): its drop outline and glow, as deep as Black on the dark UI. */
export const NAVY_RIM = '#7d92e0';

/** Silver paint's shine (`--silver-shine`, Milestone 18): the drop's highlight and the chip gradient's light end. */
export const SILVER_SHINE = '#ffffff';

/** Dirty paint's light mud rim (`--dirty-rim`): its drop outline and its glow, so the murky paint reads on the dark UI. */
export const DIRTY_RIM = '#a89c6a';

/** Dirty paint's tar specks (`--dirty-speck`). */
export const DIRTY_SPECK = '#26220f';

/** A color's paint as a glowing effect (paint bolts, splatters): Black, Navy, and Dirty show as their rims so they stay visible. */
export function glowHex(color: Color): string {
  if (color === 'black') return BLACK_RIM;
  if (color === 'navy') return NAVY_RIM;
  if (color === 'dirty') return DIRTY_RIM;
  return COLOR_HEX[color];
}

export type FloatKind =
  | 'damage'
  | 'poison'
  | 'burn'
  | 'blocked'
  | 'block'
  | 'heal'
  | 'cleanse'
  | 'curse'
  | 'silence'
  | 'chill'
  | 'resist'
  | 'gold'
  | 'bounty'
  | 'pet';

/** A number that rises from a combatant on one playback beat. */
export interface FloatText {
  text: string;
  kind: FloatKind;
}

/** What rises above `who` on this beat. */
export function floatsFor(event: BattleEvent | null, who: Who): FloatText[] {
  if (!event) return [];
  if (event.type === 'damaged' && aimsAt(event, who)) {
    const floats: FloatText[] = [];
    if (event.amount > 0) floats.push({ text: `-${event.amount}`, kind: event.source === 'attack' || event.source === 'pet' ? 'damage' : event.source });
    if (event.blocked > 0) floats.push({ text: `🛡−${event.blocked}`, kind: 'blocked' });
    return floats;
  }
  if (event.type === 'blockGained' && aimsAt(event, who)) {
    return [{ text: `🛡+${event.amount}`, kind: 'block' }];
  }
  if (event.type === 'statusApplied' && aimsAt(event, who)) {
    switch (event.status) {
      case 'poison':
        return [{ text: `☠+${event.stacks}`, kind: 'poison' }];
      case 'burn':
        return [{ text: `🔥+${event.stacks}`, kind: 'burn' }];
      case 'curse':
        return [{ text: `🌑 ${t('float.cursed')}`, kind: 'curse' }];
      case 'silence':
        return [{ text: `🤐 ${t('float.silenced')}`, kind: 'silence' }];
      case 'chill':
        return [{ text: `❄ ${t('float.chilled')}`, kind: 'chill' }];
      case 'bounty':
        return [{ text: `🎯 ${t('float.bounty', { stacks: event.stacks })}`, kind: 'bounty' }];
    }
  }
  // Gold from a spell rises off the player; a Bounty's payout (or Gilt's find) rises off the defeated enemy.
  if (event.type === 'goldGained') {
    return goldFrom(event) === who ? [{ text: t('gold.plus', { amount: event.amount }), kind: 'gold' }] : [];
  }
  // The pet's own beats (RULES.md §4, Pets) rise off the pet; Scrape's parry rises off you.
  if (who === 'pet') {
    switch (event.type) {
      case 'petActed':
        return event.pet === 'hum' ? [{ text: t('float.petCharged'), kind: 'pet' }] : [];
      case 'petFed':
        return [{ text: `+${event.amount}`, kind: 'pet' }];
      case 'petDrops':
        return event.added.length > 0 ? [{ text: `+${event.added.length}`, kind: 'pet' }] : [];
      case 'petArmed':
        return [{ text: t('float.petArmed'), kind: 'pet' }];
      case 'petGuardBack':
        return [{ text: t('float.petReady'), kind: 'pet' }];
      default:
        return [];
    }
  }
  if (event.type === 'petGuarded' && who === 'player') return [{ text: t('float.parried'), kind: 'block' }];
  if (event.type === 'healed' && aimsAt(event, who)) return [{ text: `+${event.amount}`, kind: 'heal' }];
  if (event.type === 'cleansed' && who === 'player') {
    return [{ text: `✨−${event.poison + event.burn}`, kind: 'cleanse' }];
  }
  // Immune, or about to Stain (Issue #47): the event doesn't say which, so the float doesn't either.
  if (event.type === 'silenceResisted' && event.enemy === who) return [{ text: t('float.resists'), kind: 'resist' }];
  if (event.type === 'enemySkipped' && event.enemy === who) return [{ text: `🤐 ${t('float.skips')}`, kind: 'silence' }];
  return [];
}

/** How a combatant's sprite reacts on this beat. */
export type StageFx =
  | 'hit'
  | 'poison'
  | 'burn'
  | 'guard'
  | 'lunge'
  | 'cast'
  | 'heal'
  | 'cleanse'
  | 'curse'
  | 'silence'
  | 'chill'
  | 'bounty'
  | 'gold'
  | 'petAct';

/** Where a beat's gold rises: a spell's off the player, a Bounty's or Gilt's off the defeated enemy. */
function goldFrom(event: Extract<BattleEvent, { type: 'goldGained' }>): Who {
  return event.source === 'spell' ? 'player' : (event.enemy ?? 0);
}

/**
 * The sprite reaction to a status landing. The Milestone 18 statuses borrow Silence's and Curse's
 * until their own come in 18.2 Stage 4.
 */
function statusFx(status: Extract<BattleEvent, { type: 'statusApplied' }>['status']): StageFx {
  switch (status) {
    case 'slow':
    case 'scare':
    case 'confuse':
      return 'silence';
    case 'scapegoat':
      return 'curse';
    // Your own Milestone 18 statuses: Amped glows like a Heal, Spikes like a guard.
    case 'amped':
      return 'heal';
    case 'spikes':
      return 'guard';
    default:
      return status;
  }
}

export function stageFxFor(event: BattleEvent | null, who: Who): StageFx | null {
  if (!event) return null;
  switch (event.type) {
    case 'damaged':
      if (!aimsAt(event, who) || event.amount === 0) return null;
      return event.source === 'attack' || event.source === 'pet' ? 'hit' : event.source;
    case 'blockGained':
      return aimsAt(event, who) ? 'guard' : null;
    case 'statusApplied':
      return aimsAt(event, who) ? statusFx(event.status) : null;
    case 'healed':
      return aimsAt(event, who) ? 'heal' : null;
    case 'cleansed':
      return who === 'player' ? 'cleanse' : null;
    case 'goldGained':
      return goldFrom(event) === who ? 'gold' : null;
    case 'petActed':
    case 'petFed':
    case 'petArmed':
    case 'petGuardBack':
      // The pet hops as it acts, eats, arms, or is ready again.
      return who === 'pet' ? 'petAct' : null;
    case 'enemySkipped':
      return event.enemy === who ? 'silence' : null;
    case 'enemyIntent':
      // Attackers lunge; poisoners and burners lunge too, since they reach the player. Block and Heal stay put.
      return event.enemy === who && event.intent.type !== 'block' && event.intent.type !== 'heal' ? 'lunge' : null;
    case 'triggered':
      return who === 'player' ? 'cast' : null;
    default:
      return null;
  }
}
