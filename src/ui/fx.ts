import type { BattleEvent, Color } from '../engine';
import { t } from '../i18n';

/** A combatant on screen: the player, or an enemy by index. */
export type Who = 'player' | number;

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
  dirty: '#5e573a',
};

/** Black paint's light rim (`--black-rim`): its drop outline, and its glow where plain Black would vanish on the dark UI. */
export const BLACK_RIM = '#8f86a8';

/** Dirty paint's light mud rim (`--dirty-rim`): its drop outline and its glow, so the murky paint reads on the dark UI. */
export const DIRTY_RIM = '#a89c6a';

/** Dirty paint's tar specks (`--dirty-speck`). */
export const DIRTY_SPECK = '#26220f';

/** A color's paint as a glowing effect (paint bolts, splatters): Black and Dirty show as their rims so they stay visible. */
export function glowHex(color: Color): string {
  return color === 'black' ? BLACK_RIM : color === 'dirty' ? DIRTY_RIM : COLOR_HEX[color];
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
  | 'bounty';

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
  // Gold from a spell rises off the player; a Bounty's payout rises off the enemy that paid it.
  if (event.type === 'goldGained') {
    const from: Who = event.source === 'bounty' ? (event.enemy ?? 0) : 'player';
    return from === who ? [{ text: t('gold.plus', { amount: event.amount }), kind: 'gold' }] : [];
  }
  if (event.type === 'healed' && aimsAt(event, who)) return [{ text: `+${event.amount}`, kind: 'heal' }];
  if (event.type === 'cleansed' && who === 'player') {
    return [{ text: `✨−${event.poison + event.burn}`, kind: 'cleanse' }];
  }
  if (event.type === 'silenceResisted' && event.enemy === who) return [{ text: t('float.immune'), kind: 'resist' }];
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
  | 'gold';

export function stageFxFor(event: BattleEvent | null, who: Who): StageFx | null {
  if (!event) return null;
  switch (event.type) {
    case 'damaged':
      if (!aimsAt(event, who) || event.amount === 0) return null;
      return event.source === 'attack' || event.source === 'pet' ? 'hit' : event.source;
    case 'blockGained':
      return aimsAt(event, who) ? 'guard' : null;
    case 'statusApplied':
      return aimsAt(event, who) ? event.status : null;
    case 'healed':
      return aimsAt(event, who) ? 'heal' : null;
    case 'cleansed':
      return who === 'player' ? 'cleanse' : null;
    case 'goldGained':
      return (event.source === 'bounty' ? event.enemy === who : who === 'player') ? 'gold' : null;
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
