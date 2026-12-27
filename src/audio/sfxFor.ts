import type { AttackDefinition, BattleEvent, Color, PetId, RunAction, RunState } from '../engine/types';
import { BIG_HIT, type SfxId } from './sfxPresets';

/** A spell sounds like its first cost color (DESIGN.md §11); spells of three colors or more sound arcane. */
export const SPELL_SFX: Record<Color, SfxId> = {
  red: 'spellFire',
  orange: 'spellFire',
  blue: 'spellWater',
  cyan: 'spellWater',
  frost: 'spellFrost',
  green: 'spellNature',
  blight: 'spellNature',
  white: 'spellLight',
  pink: 'spellLight',
  black: 'spellShadow',
  grey: 'spellShadow',
  crimson: 'spellShadow',
  purple: 'spellArcane',
  gold: 'spellGold',
  // Milestone 18: Navy (Hush, Confuse) keeps Hush's Shadow sound; Tertiary sounds follow their paint.
  navy: 'spellShadow',
  // Milestone 23: Jade (Cleanse Die) is purity like White and Pink, so it shares their Light sound.
  jade: 'spellLight',
  yellow: 'spellLight',
  teal: 'spellNature',
  amber: 'spellFire',
  violet: 'spellArcane',
  silver: 'spellLight',
  // No spell costs Dirty paint (Issue #36); listed only so every color has a sound.
  dirty: 'spellArcane',
  // Nor does any name Rainbow (Milestone 30), which only stands in for a base color.
  rainbow: 'spellArcane',
};

/** Statuses with a sound of their own (Milestone 18); the rest play `status`. */
const STATUS_SFX: Partial<Record<Extract<BattleEvent, { type: 'statusApplied' }>['status'], SfxId>> = {
  slow: 'slow',
  scare: 'scare',
  confuse: 'confuse',
  scapegoat: 'scapegoat',
  amped: 'amp',
  spikes: 'spikes',
  // Milestone 18.3: the Arena 2 intents' statuses.
  hidden: 'hide',
  thorns: 'thorns',
  dragged: 'drag',
  // Milestone 27.
  bleed: 'bleed',
  ignite: 'ignite',
};

/** Pets with a voice of their own (Milestone 21); the rest chirp (`pet`). Suds pops on the Reward screen. */
export const PET_SFX: Partial<Record<PetId, SfxId>> = { suds: 'suds', tock: 'tock', snare: 'snare' };

/** The sound a spell makes when cast. */
export function spellSfx(attack: AttackDefinition | undefined): SfxId {
  const colors = attack ? (Object.keys(attack.cost) as Color[]) : [];
  if (colors.length >= 3 || colors[0] === undefined) return 'spellArcane';
  return SPELL_SFX[colors[0]];
}

/** The sound a combat beat makes, or null for a silent one. `attacks` are the fight's spells. */
export function sfxFor(event: BattleEvent | null, attacks: readonly AttackDefinition[]): SfxId | null {
  if (event === null) return null;
  switch (event.type) {
    case 'rolled':
      return 'roll';
    case 'mixed':
      return 'mix';
    case 'triggered':
      return spellSfx(attacks.find((a) => a.id === event.attackId));
    case 'damaged':
      if (event.source === 'poison') return 'poisonTick';
      if (event.source === 'burn') return 'burnTick';
      // A hit that ends in your Armor clanks lower than one your Block stops.
      if (event.amount <= 0) return (event.armored ?? 0) > 0 ? 'armorHit' : event.blocked > 0 ? 'blockedHit' : null;
      if (event.target === 'player') return 'hurt';
      return event.amount >= BIG_HIT ? 'hitBig' : 'hit';
    case 'blockGained':
      return 'block';
    case 'statusApplied':
      return STATUS_SFX[event.status] ?? 'status';
    case 'goldGained':
      return 'gold';
    case 'healed':
      return 'heal';
    case 'cleansed':
      return 'cleanse';
    case 'silenceResisted':
    case 'statusResisted':
    case 'enemySkipped':
    // Purity (Milestone 27): the stack never lands.
    case 'statusIgnored':
      return 'resisted';
    case 'dodged':
      return 'dodge';
    // Milestone 18 (DESIGN.md §11).
    case 'burnForged':
      return 'forge';
    case 'confused':
      return 'confuse';
    case 'redirected':
      return 'redirect';
    case 'echoed':
      return 'echo';
    case 'recycled':
      return 'recycle';
    // Spikes strike back like Scrape's parry; the hit's own beat follows.
    case 'spiked':
      return 'parry';
    // Milestone 18.3: Thorns prick back (your hurt follows), a Scramble that changed nothing stays quiet.
    case 'thorned':
    case 'pricked':
      return 'prick';
    case 'scrambled':
      return event.drops.length > 0 ? 'scramble' : null;
    case 'fizzled':
      return 'fizzle';
    case 'cleaned':
      return 'cleanse';
    // A status running out says nothing: Amped is used up by the spell that sounds, Spikes as your dice roll.
    case 'statusEnded':
      return null;
    case 'rerolled':
      return 'roll';
    case 'enemyIntent':
      return 'enemyAct';
    case 'stained':
      return 'stain';
    case 'stainFizzled':
      return 'resisted';
    // Pets (DESIGN.md §11): the pet chirps as it acts (Tock ticks, Snare snaps); its results make their own sounds after it.
    case 'petActed':
      return PET_SFX[event.pet] ?? 'pet';
    case 'petGuardBack':
      return 'pet';
    case 'petGuarded':
      return 'parry';
    case 'petFed':
      return 'feed';
    // The chirp before them already says the pet acted; Quill's upgrade and Suds's fee play outside the fight.
    case 'petDrops':
    case 'petArmed':
    case 'petUpgraded':
    case 'petFee':
      return null;
    // A Brush acting swishes; its results sound as they are (a heal, Amped), Loaded Brush's die lands, the Sponge scrubs.
    case 'brushActed':
      return 'brush';
    case 'brushDrops':
      return 'dieLand';
    case 'dropsScrubbed':
      return 'scrub';
    case 'fury':
      return null;
    case 'victory':
      return 'victory';
    case 'defeat':
      return 'defeat';
    case 'revived':
      return 'heal';
  }
}

/**
 * The sound of a run action outside the fight: a purchase, a reward pick, or a refused action.
 * Battle actions sound through their beats instead, and the rest through their button's click.
 * `phase` is the run's phase after it: an event's Leave goes straight to the map with nothing gained, so it's silent.
 */
export function runActionSfx(action: RunAction, ok: boolean, phase?: RunState['phase']): SfxId | null {
  if (!ok) return 'error';
  switch (action.type) {
    case 'buyDie':
    case 'buySpotlightRepaint':
    case 'buyDraftRepaint':
    case 'buyHeal':
    case 'buyCapUpgrade':
    case 'buySpotlightUpgrade':
    case 'buyDraftUpgrade':
    case 'buyTargetedUpgrade':
    case 'buyBrush':
      return 'buy';
    case 'chooseReward':
    case 'pickDraftUpgrade':
    case 'pickDraftRepaint':
    case 'restHeal':
    case 'restPolish':
      return 'reward';
    case 'chooseEvent':
      return phase === 'map' ? null : 'reward';
    case 'battle':
    case 'revive':
    case 'continue':
    case 'enterEndless':
    case 'endRun':
    case 'cancelDraftRepaint':
    case 'leaveShop':
    case 'leaveEvent':
      return null;
    case 'chooseNode':
      return 'mapStep';
  }
}
