import type { StatusIconId } from '../data/sprites';
import type { BaseColor, BattleEvent, Color, SecondaryColor } from '../engine';
import { t } from '../i18n';
import { isHeavyHit } from './hitStop';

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
  jade: '#88e6b0',
  yellow: '#ffe94d',
  teal: '#0e8a6a',
  amber: '#e86a12',
  violet: '#d96bff',
  silver: '#c9d3e3',
  dirty: '#5e573a',
  // One flat color for effects that can't show the bands (`RAINBOW_BANDS`).
  rainbow: '#e8b8ff',
};

/** Rainbow paint's bands, in order (`--rainbow-1` to `--rainbow-6` in global.css, which moves them). */
export const RAINBOW_BANDS = [
  COLOR_HEX.red,
  COLOR_HEX.orange,
  COLOR_HEX.yellow,
  COLOR_HEX.green,
  COLOR_HEX.blue,
  COLOR_HEX.purple,
] as const;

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

/** Crimson lightened for text: the paint itself is only 2.5:1 on a tooltip. */
export const CRIMSON_TEXT = '#ec5a7c';

/** A Base or Secondary color as text on a tooltip (Hum's "Charged!"), at least 4.5:1 in both Arenas. */
export function textHex(color: BaseColor | SecondaryColor): string {
  return color === 'crimson' ? CRIMSON_TEXT : glowHex(color);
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
  | 'bleed'
  | 'ignite'
  | 'pet'
  | 'slow'
  | 'scare'
  | 'confuse'
  | 'scapegoat'
  | 'amped'
  | 'spikes'
  | 'echo'
  | 'hidden'
  | 'thorns'
  | 'dragged'
  | 'scramble'
  | 'armored'
  | 'dodge'
  | 'ignored';

/** A number that rises from a combatant on one playback beat. */
export interface FloatText {
  text: string;
  kind: FloatKind;
  /** A pixel icon before the text, for a status with no emoji. */
  icon?: StatusIconId;
  /** How much bigger than usual it's drawn; left out at the usual size. */
  scale?: number;
}

/** Damage numbers grow with the hit, in steps (DESIGN.md §5): from this much HP lost, this much bigger. */
const DAMAGE_SCALES = [
  { from: 20, scale: 1.8 },
  { from: 10, scale: 1.45 },
  { from: 5, scale: 1.2 },
] as const;

function damageFloat(amount: number, kind: FloatKind): FloatText {
  const scale = DAMAGE_SCALES.find((s) => amount >= s.from)?.scale;
  return { text: `-${amount}`, kind, ...(scale && { scale }) };
}

/** What rises above `who` on this beat. */
export function floatsFor(event: BattleEvent | null, who: Who): FloatText[] {
  if (!event) return [];
  if (event.type === 'damaged' && aimsAt(event, who)) {
    const floats: FloatText[] = [];
    if (event.amount > 0) floats.push(damageFloat(event.amount, event.source === 'attack' || event.source === 'pet' ? 'damage' : event.source));
    if (event.blocked > 0) floats.push({ text: `🛡−${event.blocked}`, kind: 'blocked' });
    if (event.armored) floats.push({ text: `−${event.armored}`, kind: 'armored', icon: 'armor' });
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
      case 'bleed':
        return [{ text: t('float.bleed', { stacks: event.stacks }), kind: 'bleed', icon: 'bleed' }];
      case 'ignite':
        return [{ text: t('float.ignite', { stacks: event.stacks }), kind: 'ignite', icon: 'ignite' }];
      case 'slow':
        return [{ text: `⏳ ${t('float.slowed')}`, kind: 'slow' }];
      case 'scare':
        return [{ text: `😱 ${t('float.scared')}`, kind: 'scare' }];
      case 'confuse':
        return [{ text: `💫 ${t('float.confused')}`, kind: 'confuse' }];
      case 'scapegoat':
        return [{ text: `🐐 ${t('float.scapegoat')}`, kind: 'scapegoat' }];
      case 'amped':
        return [{ text: `⚡ ${t('float.amped')}`, kind: 'amped' }];
      case 'spikes':
        return [{ text: `⚔ ${t('float.spikes')}`, kind: 'spikes' }];
      // Milestone 18.3: the Arena 2 intents' statuses.
      case 'hidden':
        return [{ text: `👻 ${t('float.hidden')}`, kind: 'hidden' }];
      case 'thorns':
        return [{ text: `🌵 ${t('float.thorns')}`, kind: 'thorns' }];
      case 'dragged':
        return [{ text: `⛓ ${t('float.dragged')}`, kind: 'dragged' }];
    }
  }
  // Thorns strike back off the Thorned enemy (your damage follows as its own beat); a Scramble rises off
  // you when it changed any drops; a Confused Drag or Scramble fizzles off its enemy.
  if (event.type === 'thorned' && event.enemy === who) return [{ text: `🌵 ${t('float.thorns')}`, kind: 'thorns' }];
  // Your own Thorns (Paint Mastery) rise off you, like a dodge and a stack Purity ignored.
  if (event.type === 'pricked' && who === 'player') return [{ text: `🌵 ${t('float.thorns')}`, kind: 'thorns' }];
  if (event.type === 'dodged' && who === 'player') return [{ text: t('float.dodged'), kind: 'dodge' }];
  if (event.type === 'statusIgnored' && who === 'player') return [{ text: t('float.ignored'), kind: 'ignored' }];
  if (event.type === 'scrambled' && who === 'player' && event.drops.length > 0) {
    return [{ text: `🔀 ${t('float.scrambled')}`, kind: 'scramble' }];
  }
  if (event.type === 'fizzled' && event.enemy === who) return [{ text: `💫 ${t('float.fizzles')}`, kind: 'confuse' }];
  // Echo Cast's copy rises off you; a Sanctuary face comes clean off you too.
  if (event.type === 'echoed' && who === 'player') return [{ text: `🔁 ${t('float.echo')}`, kind: 'echo' }];
  if (event.type === 'cleaned' && who === 'player') return [{ text: `✨ ${t('float.cleaned')}`, kind: 'cleanse' }];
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
  if ((event.type === 'silenceResisted' || event.type === 'statusResisted') && event.enemy === who) {
    return [{ text: t('float.resists'), kind: 'resist' }];
  }
  if (event.type === 'enemySkipped' && event.enemy === who) {
    if (event.by === 'slow') return [{ text: `⏳ ${t('float.delays')}`, kind: 'slow' }];
    if (event.by === 'scare') return [{ text: `😱 ${t('float.skips')}`, kind: 'scare' }];
    return [{ text: `🤐 ${t('float.skips')}`, kind: 'silence' }];
  }
  // A Confused enemy turns on someone else: it says so as it acts.
  if (event.type === 'confused' && event.enemy === who) return [{ text: `💫 ${t('float.confused')}`, kind: 'confuse' }];
  return [];
}

/** Whether a reaction hurts (a hit, or Poison or Burn landing or ticking): the hero winces and an enemy shuts its eyes. */
export function isHurt(fx: StageFx | null): boolean {
  return fx === 'hit' || fx === 'hit-heavy' || fx === 'poison' || fx === 'burn';
}

/**
 * Whether beat `index` of an action's `events` splashes the cast spell's paint on enemy `who`: each of the spell's
 * hits (a blocked one too), or, if it hasn't hit that enemy, the first status it puts on it.
 */
export function spellSplashes(events: readonly BattleEvent[], index: number, who: number): boolean {
  const cast = events.findIndex((e) => e.type === 'triggered');
  if (cast < 0 || index <= cast) return false;
  const lands = (i: number): boolean => {
    const event = events[i]!;
    if (event.type === 'damaged') return aimsAt(event, who) && event.source === 'attack' && event.amount + event.blocked > 0;
    if (event.type !== 'statusApplied' || !aimsAt(event, who)) return false;
    // Cinder's Bounty lands during a spell too, right after Cinder acts.
    const by = events[i - 1];
    return !(by?.type === 'petActed' && by.enemy === who);
  };
  if (!lands(index)) return false;
  if (events[index]!.type === 'damaged') return true;
  for (let i = cast + 1; i < index; i++) if (lands(i)) return false;
  return true;
}

/** Whether a hit on `who` used up the last of its Block; `block` is what the beat leaves it. */
export function breaksBlock(event: BattleEvent | null, who: Who, block: number): boolean {
  return event?.type === 'damaged' && aimsAt(event, who) && event.blocked > 0 && block === 0;
}

/** Whether a hit used up the last of your Armor; `armor` is what the beat leaves you. */
export function breaksArmor(event: BattleEvent | null, armor: number): boolean {
  return event?.type === 'damaged' && event.target === 'player' && (event.armored ?? 0) > 0 && armor === 0;
}

/** How a combatant's sprite reacts on this beat. */
export type StageFx =
  | 'hit'
  | 'hit-heavy'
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
  | 'bleed'
  | 'ignite'
  | 'gold'
  | 'petAct'
  | 'slow'
  | 'scare'
  | 'confuse'
  | 'scapegoat'
  | 'amped'
  | 'spikes'
  | 'echo'
  | 'hidden'
  | 'thorns'
  | 'dragged'
  | 'scramble'
  | 'dodge'
  | 'ignored';

/** Most coins that fly for one payout, however big it is. */
const MAX_COINS = 6;

/** How many coins fly to your gold counter for `amount` gold: one each, up to `MAX_COINS` (DESIGN.md §9). */
export function coinCount(amount: number): number {
  return Math.max(0, Math.min(MAX_COINS, amount));
}

/** The arena's edge glows red under this share of your max HP (DESIGN.md §5). */
const LOW_HP = 0.3;

/** Whether you're in danger: under 30% HP, as the beat on screen shows it. */
export function isLowHp(hp: number, maxHp: number): boolean {
  return hp < maxHp * LOW_HP;
}

/** Where a beat's gold rises (and its coins fly from): a spell's off the player, a Bounty's or Gilt's off the defeated enemy. */
export function goldFrom(event: Extract<BattleEvent, { type: 'goldGained' }>): 'player' | number {
  return event.source === 'spell' ? 'player' : (event.enemy ?? 0);
}

/** The sprite reaction to a status landing: each status glows in its own color and flares its overlay. */
function statusFx(status: Extract<BattleEvent, { type: 'statusApplied' }>['status']): StageFx {
  return status;
}

/** Intents an enemy keeps to itself (its sprite doesn't lunge at you for them). */
const SELF_INTENTS: ReadonlySet<string> = new Set(['block', 'heal', 'hide', 'thorns']);

export function stageFxFor(event: BattleEvent | null, who: Who): StageFx | null {
  if (!event) return null;
  switch (event.type) {
    case 'damaged':
      if (!aimsAt(event, who) || event.amount === 0) return null;
      if (event.source !== 'attack' && event.source !== 'pet') return event.source;
      return isHeavyHit(event) ? 'hit-heavy' : 'hit';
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
      if (event.enemy !== who) return null;
      return event.by ?? 'silence';
    case 'confused':
      return event.enemy === who ? 'confuse' : null;
    case 'echoed':
      return who === 'player' ? 'echo' : null;
    case 'spiked':
      return who === 'player' ? 'spikes' : null;
    case 'thorned':
      return event.enemy === who ? 'thorns' : null;
    case 'pricked':
      return who === 'player' ? 'thorns' : null;
    case 'dodged':
      return who === 'player' ? 'dodge' : null;
    case 'statusIgnored':
      return who === 'player' ? 'ignored' : null;
    case 'scrambled':
      return who === 'player' && event.drops.length > 0 ? 'scramble' : null;
    case 'fizzled':
      return event.enemy === who ? 'confuse' : null;
    case 'cleaned':
      return who === 'player' ? 'cleanse' : null;
    case 'enemyIntent':
      // Attackers lunge, and so does anything that reaches the player. Block, Heal, Hide, and Thorns stay put.
      return event.enemy === who && !SELF_INTENTS.has(event.intent.type) ? 'lunge' : null;
    case 'triggered':
      return who === 'player' ? 'cast' : null;
    default:
      return null;
  }
}
