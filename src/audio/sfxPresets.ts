/**
 * The game's sound effects, as recipes for the small synth in `synth.ts`: every sound is
 * generated when it plays, so no sound files ship and none need a license (DESIGN.md §11).
 */

export type Wave = 'square' | 'triangle' | 'sawtooth' | 'sine' | 'noise';

/** One voice of a sound. Times are in seconds, pitches in Hz. */
export interface SfxVoice {
  wave: Wave;
  /** Starting pitch (for noise: the low-pass cutoff it starts from). */
  freq: number;
  /** Pitch it slides to over the voice's length (exponential). */
  slideTo?: number;
  attack: number;
  sustain: number;
  decay: number;
  /** Peak loudness, 0–1, before the SFX and master volumes. */
  volume: number;
  /** Starts this long after the sound is played, for layered or stepped sounds. */
  delay?: number;
  /** Pitch wobble: `rate` in Hz, `depth` as a fraction of the pitch. */
  vibrato?: { rate: number; depth: number };
  /** Semitone steps from `freq`, played evenly across the voice (a chiptune arpeggio). */
  arp?: readonly number[];
  /** Low-pass cutoff in Hz, to soften bright waves. */
  lowpass?: number;
}

export type SfxId =
  // Combat
  | 'roll'
  | 'dieLand'
  | 'mix'
  | 'spellFire'
  | 'spellWater'
  | 'spellFrost'
  | 'spellNature'
  | 'spellLight'
  | 'spellShadow'
  | 'spellArcane'
  | 'spellGold'
  | 'hit'
  | 'hitBig'
  | 'hurt'
  | 'blockedHit'
  | 'poisonTick'
  | 'burnTick'
  | 'block'
  | 'status'
  | 'heal'
  | 'gold'
  | 'cleanse'
  | 'resisted'
  | 'enemyAct'
  | 'stain'
  | 'pet'
  | 'parry'
  | 'feed'
  // Milestone 21 pets
  | 'suds'
  | 'tock'
  | 'snare'
  // Milestone 18 spells
  | 'slow'
  | 'scare'
  | 'confuse'
  | 'scapegoat'
  | 'amp'
  | 'spikes'
  | 'echo'
  | 'recycle'
  | 'redirect'
  | 'forge'
  // Milestone 18.3: the Arena 2 intents
  | 'drag'
  | 'hide'
  | 'scramble'
  | 'thorns'
  | 'prick'
  | 'fizzle'
  | 'victory'
  | 'defeat'
  // Menus
  | 'click'
  | 'back'
  | 'buy'
  | 'error'
  | 'reward'
  | 'unlock'
  // The book (Journal, Spellbook): one page turned, or a few riffled past
  | 'pageFlip'
  | 'pageRiffle'
  // The map: a step onto the next stop
  | 'mapStep'
  // Brushes (Milestone 22.4): a Brush acts / Turpentine Sponge scrubs
  | 'brush'
  | 'scrub'
  // Milestone 27: Bleed and Ignite land / your Armor stops a hit / you dodge one
  | 'bleed'
  | 'ignite'
  | 'armorHit'
  | 'dodge';

export const SFX_IDS: readonly SfxId[] = [
  'roll', 'dieLand', 'mix', 'spellFire', 'spellWater', 'spellFrost', 'spellNature', 'spellLight',
  'spellShadow', 'spellArcane', 'spellGold', 'hit', 'hitBig', 'hurt', 'blockedHit', 'poisonTick',
  'burnTick', 'block', 'status', 'heal', 'gold', 'cleanse', 'resisted', 'enemyAct', 'stain', 'pet', 'parry', 'feed',
  'suds', 'tock', 'snare',
  'slow', 'scare', 'confuse', 'scapegoat', 'amp', 'spikes', 'echo', 'recycle', 'redirect', 'forge',
  'drag', 'hide', 'scramble', 'thorns', 'prick', 'fizzle', 'victory',
  'defeat', 'click', 'back', 'buy', 'error', 'reward', 'unlock',
  'pageFlip', 'pageRiffle', 'mapStep', 'brush', 'scrub',
  'bleed', 'ignite', 'armorHit', 'dodge',
];

/** HP lost in one hit from which it is a heavy one: the heavier sound, hit-stop, and knockback (DESIGN.md §9). */
export const BIG_HIT = 7;

/** How many copies of one sound may ring at once; more are dropped, so fast beats don't pile up. */
export const MAX_VOICES_PER_SFX = 3;

export const SFX_PRESETS: Record<SfxId, readonly SfxVoice[]> = {
  roll: [
    { wave: 'noise', freq: 2400, slideTo: 900, attack: 0.005, sustain: 0.12, decay: 0.12, volume: 0.25 },
    { wave: 'square', freq: 300, slideTo: 520, attack: 0.005, sustain: 0.06, decay: 0.08, volume: 0.08, lowpass: 2200 },
  ],
  dieLand: [{ wave: 'triangle', freq: 520, slideTo: 260, attack: 0.002, sustain: 0.02, decay: 0.06, volume: 0.3 }],
  mix: [
    { wave: 'sine', freq: 330, slideTo: 660, attack: 0.01, sustain: 0.12, decay: 0.12, volume: 0.25, vibrato: { rate: 14, depth: 0.03 } },
    { wave: 'triangle', freq: 990, attack: 0.005, sustain: 0.03, decay: 0.12, volume: 0.12, delay: 0.14 },
  ],
  spellFire: [
    { wave: 'noise', freq: 1800, slideTo: 400, attack: 0.01, sustain: 0.12, decay: 0.2, volume: 0.35 },
    { wave: 'sawtooth', freq: 220, slideTo: 110, attack: 0.01, sustain: 0.1, decay: 0.15, volume: 0.1, lowpass: 1200 },
  ],
  spellWater: [
    { wave: 'sine', freq: 300, slideTo: 900, attack: 0.01, sustain: 0.08, decay: 0.16, volume: 0.3, vibrato: { rate: 18, depth: 0.05 } },
    { wave: 'noise', freq: 1200, slideTo: 600, attack: 0.02, sustain: 0.1, decay: 0.12, volume: 0.12 },
  ],
  spellFrost: [
    { wave: 'triangle', freq: 1320, arp: [0, 7, 12, 19], attack: 0.005, sustain: 0.18, decay: 0.15, volume: 0.22 },
    { wave: 'noise', freq: 5000, slideTo: 3000, attack: 0.01, sustain: 0.08, decay: 0.15, volume: 0.1 },
  ],
  spellNature: [
    { wave: 'square', freq: 196, slideTo: 140, attack: 0.01, sustain: 0.1, decay: 0.15, volume: 0.15, lowpass: 900, vibrato: { rate: 9, depth: 0.08 } },
    { wave: 'noise', freq: 900, attack: 0.02, sustain: 0.06, decay: 0.12, volume: 0.12 },
  ],
  spellLight: [
    { wave: 'triangle', freq: 784, arp: [0, 4, 7, 12], attack: 0.005, sustain: 0.2, decay: 0.2, volume: 0.25 },
    { wave: 'sine', freq: 1568, attack: 0.02, sustain: 0.12, decay: 0.2, volume: 0.08, delay: 0.08 },
  ],
  spellShadow: [
    { wave: 'sawtooth', freq: 330, slideTo: 82, attack: 0.02, sustain: 0.15, decay: 0.2, volume: 0.18, lowpass: 900, vibrato: { rate: 6, depth: 0.04 } },
    { wave: 'noise', freq: 600, slideTo: 200, attack: 0.03, sustain: 0.1, decay: 0.15, volume: 0.12 },
  ],
  spellArcane: [
    { wave: 'square', freq: 440, arp: [0, 3, 7, 10, 12], attack: 0.005, sustain: 0.22, decay: 0.15, volume: 0.12, lowpass: 2400 },
    { wave: 'sine', freq: 220, slideTo: 440, attack: 0.02, sustain: 0.2, decay: 0.15, volume: 0.18, vibrato: { rate: 10, depth: 0.03 } },
  ],
  spellGold: [
    { wave: 'square', freq: 988, attack: 0.002, sustain: 0.05, decay: 0.05, volume: 0.12, lowpass: 3500 },
    { wave: 'square', freq: 1319, attack: 0.002, sustain: 0.1, decay: 0.2, volume: 0.12, lowpass: 3500, delay: 0.07 },
  ],
  hit: [
    { wave: 'noise', freq: 2200, slideTo: 500, attack: 0.002, sustain: 0.03, decay: 0.08, volume: 0.35 },
    { wave: 'square', freq: 180, slideTo: 90, attack: 0.002, sustain: 0.03, decay: 0.06, volume: 0.15, lowpass: 1500 },
  ],
  hitBig: [
    { wave: 'noise', freq: 1800, slideTo: 250, attack: 0.002, sustain: 0.06, decay: 0.18, volume: 0.45 },
    { wave: 'square', freq: 140, slideTo: 50, attack: 0.002, sustain: 0.08, decay: 0.15, volume: 0.2, lowpass: 1200 },
  ],
  hurt: [
    { wave: 'square', freq: 260, slideTo: 120, attack: 0.002, sustain: 0.05, decay: 0.12, volume: 0.18, lowpass: 1600 },
    { wave: 'noise', freq: 1400, slideTo: 400, attack: 0.002, sustain: 0.04, decay: 0.08, volume: 0.25 },
  ],
  blockedHit: [{ wave: 'triangle', freq: 880, slideTo: 660, attack: 0.002, sustain: 0.03, decay: 0.12, volume: 0.25, vibrato: { rate: 40, depth: 0.02 } }],
  poisonTick: [{ wave: 'sine', freq: 240, slideTo: 160, attack: 0.01, sustain: 0.05, decay: 0.1, volume: 0.25, vibrato: { rate: 22, depth: 0.1 } }],
  burnTick: [{ wave: 'noise', freq: 2600, slideTo: 1200, attack: 0.005, sustain: 0.05, decay: 0.1, volume: 0.22 }],
  block: [
    { wave: 'triangle', freq: 330, slideTo: 440, attack: 0.005, sustain: 0.06, decay: 0.1, volume: 0.25 },
    { wave: 'square', freq: 660, attack: 0.002, sustain: 0.02, decay: 0.08, volume: 0.06, lowpass: 2000, delay: 0.04 },
  ],
  status: [{ wave: 'square', freq: 520, slideTo: 300, attack: 0.005, sustain: 0.05, decay: 0.08, volume: 0.1, lowpass: 1800 }],
  heal: [{ wave: 'triangle', freq: 523, arp: [0, 4, 7, 12], attack: 0.01, sustain: 0.24, decay: 0.15, volume: 0.25 }],
  gold: [
    { wave: 'square', freq: 1319, attack: 0.002, sustain: 0.04, decay: 0.04, volume: 0.1, lowpass: 3500 },
    { wave: 'square', freq: 1760, attack: 0.002, sustain: 0.06, decay: 0.15, volume: 0.1, lowpass: 3500, delay: 0.05 },
  ],
  cleanse: [{ wave: 'sine', freq: 600, slideTo: 1400, attack: 0.01, sustain: 0.1, decay: 0.15, volume: 0.22 }],
  resisted: [{ wave: 'square', freq: 200, slideTo: 150, attack: 0.005, sustain: 0.06, decay: 0.08, volume: 0.1, lowpass: 900 }],
  enemyAct: [{ wave: 'noise', freq: 700, slideTo: 1500, attack: 0.03, sustain: 0.05, decay: 0.06, volume: 0.12 }],
  // A wet splat of Dirty paint: a noise slap falling into mud, under a low, sinking blip (Issue #36).
  stain: [
    { wave: 'noise', freq: 2400, slideTo: 350, attack: 0.004, sustain: 0.04, decay: 0.14, volume: 0.22 },
    { wave: 'square', freq: 190, slideTo: 85, attack: 0.005, sustain: 0.05, decay: 0.12, volume: 0.12, lowpass: 900, delay: 0.02 },
  ],
  // Pets (Milestone 17): a small two-note chirp when the pet acts, a bright metal parry when Scrape
  // absorbs an enemy's action, and a soft rising blip as Hum's meter fills.
  pet: [
    { wave: 'triangle', freq: 988, slideTo: 1319, attack: 0.003, sustain: 0.03, decay: 0.04, volume: 0.16 },
    { wave: 'triangle', freq: 1319, slideTo: 1568, attack: 0.003, sustain: 0.03, decay: 0.06, volume: 0.14, delay: 0.07 },
  ],
  parry: [
    { wave: 'square', freq: 1760, slideTo: 1320, attack: 0.001, sustain: 0.02, decay: 0.18, volume: 0.12, lowpass: 4000, vibrato: { rate: 45, depth: 0.015 } },
    { wave: 'noise', freq: 5000, slideTo: 2500, attack: 0.001, sustain: 0.02, decay: 0.06, volume: 0.15 },
  ],
  feed: [{ wave: 'sine', freq: 440, slideTo: 880, attack: 0.005, sustain: 0.05, decay: 0.1, volume: 0.2, vibrato: { rate: 18, depth: 0.03 } }],
  // Milestone 21 pets, each its own voice in place of the chirp: Suds pops three soap bubbles, rising; Tock
  // ticks and tocks like a pocket watch; Snare snaps shut, a dry click over a short hiss.
  suds: [
    { wave: 'sine', freq: 700, slideTo: 1500, attack: 0.002, sustain: 0.02, decay: 0.05, volume: 0.18 },
    { wave: 'sine', freq: 900, slideTo: 1900, attack: 0.002, sustain: 0.02, decay: 0.05, volume: 0.16, delay: 0.08 },
    { wave: 'sine', freq: 1100, slideTo: 2300, attack: 0.002, sustain: 0.02, decay: 0.06, volume: 0.14, delay: 0.16 },
  ],
  tock: [
    { wave: 'square', freq: 1800, attack: 0.001, sustain: 0.01, decay: 0.03, volume: 0.1, lowpass: 3500 },
    { wave: 'square', freq: 1200, attack: 0.001, sustain: 0.01, decay: 0.04, volume: 0.1, lowpass: 2500, delay: 0.18 },
  ],
  snare: [
    { wave: 'square', freq: 900, slideTo: 300, attack: 0.001, sustain: 0.015, decay: 0.05, volume: 0.12, lowpass: 2500 },
    { wave: 'noise', freq: 4000, slideTo: 1500, attack: 0.002, sustain: 0.03, decay: 0.08, volume: 0.12 },
  ],
  // Milestone 18 statuses and spells. Slow winds down like a clock; Scare is a startled squeak over a
  // gasp; Confuse wobbles through a crooked arpeggio; Scapegoat bleats.
  slow: [
    { wave: 'triangle', freq: 660, slideTo: 300, attack: 0.01, sustain: 0.18, decay: 0.22, volume: 0.22, vibrato: { rate: 6, depth: 0.04 } },
    { wave: 'square', freq: 1320, attack: 0.001, sustain: 0.01, decay: 0.03, volume: 0.06, lowpass: 2500, delay: 0.12 },
    { wave: 'square', freq: 990, attack: 0.001, sustain: 0.01, decay: 0.03, volume: 0.06, lowpass: 2500, delay: 0.3 },
  ],
  scare: [
    { wave: 'square', freq: 300, slideTo: 900, attack: 0.005, sustain: 0.08, decay: 0.1, volume: 0.12, lowpass: 2000, vibrato: { rate: 30, depth: 0.08 } },
    { wave: 'noise', freq: 3000, slideTo: 800, attack: 0.005, sustain: 0.05, decay: 0.1, volume: 0.1 },
  ],
  confuse: [{ wave: 'sine', freq: 500, arp: [0, 6, -3, 8, 1], attack: 0.01, sustain: 0.3, decay: 0.15, volume: 0.2, vibrato: { rate: 12, depth: 0.05 } }],
  scapegoat: [{ wave: 'sawtooth', freq: 380, slideTo: 340, attack: 0.02, sustain: 0.18, decay: 0.12, volume: 0.12, lowpass: 1500, vibrato: { rate: 18, depth: 0.06 } }],
  // Amp up charges with a rising buzz and a crackle; Spikes ring out like drawn steel.
  amp: [
    { wave: 'sawtooth', freq: 220, slideTo: 880, attack: 0.01, sustain: 0.15, decay: 0.12, volume: 0.15, lowpass: 2400 },
    { wave: 'noise', freq: 4000, attack: 0.002, sustain: 0.04, decay: 0.06, volume: 0.08, delay: 0.12 },
  ],
  spikes: [
    { wave: 'triangle', freq: 1200, slideTo: 1600, attack: 0.002, sustain: 0.04, decay: 0.15, volume: 0.2, vibrato: { rate: 45, depth: 0.02 } },
    { wave: 'square', freq: 600, attack: 0.002, sustain: 0.03, decay: 0.08, volume: 0.08, lowpass: 2200, delay: 0.05 },
  ],
  // Echo Cast: one note, then two fainter echoes of it.
  echo: [
    { wave: 'triangle', freq: 784, attack: 0.005, sustain: 0.06, decay: 0.1, volume: 0.22 },
    { wave: 'triangle', freq: 784, attack: 0.005, sustain: 0.06, decay: 0.1, volume: 0.12, delay: 0.12 },
    { wave: 'triangle', freq: 784, attack: 0.005, sustain: 0.06, decay: 0.1, volume: 0.06, delay: 0.24 },
  ],
  // Tidal Recycle's drops bubble up; Scapegoat pulls an action aside with a swerve; Steam Forge hisses into Block.
  recycle: [
    { wave: 'sine', freq: 300, slideTo: 700, attack: 0.01, sustain: 0.08, decay: 0.1, volume: 0.2, vibrato: { rate: 16, depth: 0.06 } },
    { wave: 'sine', freq: 450, slideTo: 900, attack: 0.01, sustain: 0.08, decay: 0.1, volume: 0.15, delay: 0.1 },
  ],
  redirect: [
    { wave: 'square', freq: 500, slideTo: 250, attack: 0.005, sustain: 0.05, decay: 0.08, volume: 0.1, lowpass: 1600 },
    { wave: 'square', freq: 350, slideTo: 700, attack: 0.005, sustain: 0.05, decay: 0.08, volume: 0.1, lowpass: 1600, delay: 0.08 },
  ],
  forge: [
    { wave: 'noise', freq: 5000, slideTo: 1500, attack: 0.02, sustain: 0.15, decay: 0.2, volume: 0.15 },
    { wave: 'triangle', freq: 330, slideTo: 220, attack: 0.005, sustain: 0.06, decay: 0.1, volume: 0.2, delay: 0.05 },
  ],
  // Milestone 18.3 (Arena 2). Drag clanks a heavy chain; Hide fades out in a soft falling whoosh; Scramble
  // tumbles through a jumbled arpeggio; Thorns bristle with a dry rattle; Thorns striking back prick high
  // and sharp; a Confused Drag or Scramble fizzles out like a dud fuse.
  drag: [
    { wave: 'square', freq: 180, slideTo: 110, attack: 0.002, sustain: 0.06, decay: 0.18, volume: 0.16, lowpass: 900 },
    { wave: 'noise', freq: 3200, slideTo: 1800, attack: 0.001, sustain: 0.02, decay: 0.05, volume: 0.1, delay: 0.04 },
    { wave: 'noise', freq: 2800, slideTo: 1500, attack: 0.001, sustain: 0.02, decay: 0.05, volume: 0.08, delay: 0.12 },
  ],
  hide: [
    { wave: 'noise', freq: 2400, slideTo: 600, attack: 0.03, sustain: 0.1, decay: 0.2, volume: 0.1 },
    { wave: 'sine', freq: 880, slideTo: 440, attack: 0.02, sustain: 0.08, decay: 0.2, volume: 0.12 },
  ],
  scramble: [{ wave: 'square', freq: 440, arp: [7, -5, 3, -2, 9, 0], attack: 0.005, sustain: 0.28, decay: 0.08, volume: 0.1, lowpass: 2200 }],
  thorns: [
    { wave: 'noise', freq: 6000, slideTo: 3000, attack: 0.002, sustain: 0.08, decay: 0.08, volume: 0.1 },
    { wave: 'triangle', freq: 520, slideTo: 780, attack: 0.005, sustain: 0.05, decay: 0.1, volume: 0.15 },
  ],
  prick: [
    { wave: 'square', freq: 2200, slideTo: 1400, attack: 0.001, sustain: 0.015, decay: 0.08, volume: 0.1, lowpass: 4500 },
    { wave: 'noise', freq: 7000, attack: 0.001, sustain: 0.01, decay: 0.04, volume: 0.1 },
  ],
  fizzle: [
    { wave: 'noise', freq: 4000, slideTo: 900, attack: 0.005, sustain: 0.12, decay: 0.15, volume: 0.1 },
    { wave: 'triangle', freq: 300, slideTo: 150, attack: 0.005, sustain: 0.05, decay: 0.12, volume: 0.12, delay: 0.08 },
  ],
  victory: [
    { wave: 'square', freq: 523, arp: [0, 4, 7, 12], attack: 0.005, sustain: 0.4, decay: 0.05, volume: 0.12, lowpass: 3000 },
    { wave: 'triangle', freq: 1047, attack: 0.01, sustain: 0.3, decay: 0.4, volume: 0.2, delay: 0.45 },
  ],
  defeat: [
    { wave: 'square', freq: 392, arp: [0, -1, -3, -5], attack: 0.01, sustain: 0.6, decay: 0.05, volume: 0.12, lowpass: 1500 },
    { wave: 'triangle', freq: 131, attack: 0.02, sustain: 0.3, decay: 0.5, volume: 0.2, delay: 0.65 },
  ],
  click: [{ wave: 'square', freq: 660, attack: 0.001, sustain: 0.015, decay: 0.03, volume: 0.06, lowpass: 2500 }],
  back: [{ wave: 'square', freq: 520, slideTo: 390, attack: 0.001, sustain: 0.02, decay: 0.04, volume: 0.06, lowpass: 2500 }],
  buy: [
    { wave: 'square', freq: 1047, attack: 0.002, sustain: 0.04, decay: 0.04, volume: 0.1, lowpass: 3500 },
    { wave: 'square', freq: 1568, attack: 0.002, sustain: 0.08, decay: 0.2, volume: 0.1, lowpass: 3500, delay: 0.06 },
  ],
  error: [{ wave: 'square', freq: 150, attack: 0.002, sustain: 0.1, decay: 0.05, volume: 0.1, lowpass: 900, vibrato: { rate: 25, depth: 0.05 } }],
  reward: [{ wave: 'triangle', freq: 659, arp: [0, 5, 9, 12], attack: 0.005, sustain: 0.28, decay: 0.15, volume: 0.25 }],
  unlock: [
    { wave: 'square', freq: 523, arp: [0, 4, 7, 12, 16], attack: 0.005, sustain: 0.4, decay: 0.05, volume: 0.1, lowpass: 3000 },
    { wave: 'triangle', freq: 1047, attack: 0.01, sustain: 0.2, decay: 0.4, volume: 0.18, delay: 0.42, vibrato: { rate: 6, depth: 0.01 } },
  ],
  // The book: a paper whoosh swept from bright to dull as the page lifts and falls, then a soft thump as
  // it lands. A riffle is three quick swishes past and the same landing.
  pageFlip: [
    { wave: 'noise', freq: 5200, slideTo: 1100, attack: 0.04, sustain: 0.1, decay: 0.12, volume: 0.13 },
    { wave: 'noise', freq: 900, slideTo: 300, attack: 0.004, sustain: 0.02, decay: 0.08, volume: 0.1, delay: 0.24 },
    { wave: 'triangle', freq: 150, slideTo: 90, attack: 0.004, sustain: 0.02, decay: 0.08, volume: 0.07, delay: 0.25 },
  ],
  // The map: two soft footfalls onto the next stop, then a small bright chime as it opens.
  mapStep: [
    { wave: 'noise', freq: 700, slideTo: 250, attack: 0.003, sustain: 0.02, decay: 0.06, volume: 0.12 },
    { wave: 'noise', freq: 800, slideTo: 280, attack: 0.003, sustain: 0.02, decay: 0.06, volume: 0.12, delay: 0.13 },
    { wave: 'triangle', freq: 784, arp: [0, 7], attack: 0.005, sustain: 0.12, decay: 0.15, volume: 0.14, delay: 0.24 },
  ],
  // Brushes (Milestone 22.4): a quick bristle swish over a soft two-note sparkle; the Sponge scrubs back and forth.
  brush: [
    { wave: 'noise', freq: 4200, slideTo: 1600, attack: 0.01, sustain: 0.04, decay: 0.08, volume: 0.1 },
    { wave: 'triangle', freq: 880, attack: 0.004, sustain: 0.03, decay: 0.1, volume: 0.12, arp: [0, 7], lowpass: 3000, delay: 0.03 },
  ],
  scrub: [
    { wave: 'noise', freq: 3000, slideTo: 1800, attack: 0.01, sustain: 0.03, decay: 0.04, volume: 0.12 },
    { wave: 'noise', freq: 1800, slideTo: 3000, attack: 0.01, sustain: 0.03, decay: 0.05, volume: 0.12, delay: 0.09 },
    { wave: 'sine', freq: 900, slideTo: 1500, attack: 0.002, sustain: 0.02, decay: 0.05, volume: 0.1, delay: 0.18 },
  ],
  // Milestone 27. Bleed is a quick slice, then a drip; Ignite a match struck, catching with a rising roar; a hit on
  // Armor a low plate clank, under Block's ring; a dodge one swish past.
  bleed: [
    { wave: 'noise', freq: 5000, slideTo: 1400, attack: 0.002, sustain: 0.03, decay: 0.06, volume: 0.16 },
    { wave: 'sine', freq: 620, slideTo: 240, attack: 0.003, sustain: 0.02, decay: 0.08, volume: 0.2, delay: 0.09 },
  ],
  ignite: [
    { wave: 'noise', freq: 900, slideTo: 4200, attack: 0.01, sustain: 0.06, decay: 0.14, volume: 0.2 },
    { wave: 'sawtooth', freq: 160, slideTo: 320, attack: 0.01, sustain: 0.06, decay: 0.12, volume: 0.1, lowpass: 1400, delay: 0.04 },
  ],
  armorHit: [
    { wave: 'triangle', freq: 420, slideTo: 330, attack: 0.001, sustain: 0.03, decay: 0.16, volume: 0.28, vibrato: { rate: 38, depth: 0.03 } },
    { wave: 'noise', freq: 2600, slideTo: 900, attack: 0.001, sustain: 0.015, decay: 0.05, volume: 0.14 },
  ],
  dodge: [{ wave: 'noise', freq: 1000, slideTo: 3800, attack: 0.03, sustain: 0.04, decay: 0.09, volume: 0.16 }],
  pageRiffle: [
    { wave: 'noise', freq: 5600, slideTo: 1800, attack: 0.02, sustain: 0.05, decay: 0.07, volume: 0.1 },
    { wave: 'noise', freq: 5000, slideTo: 1500, attack: 0.02, sustain: 0.05, decay: 0.07, volume: 0.1, delay: 0.09 },
    { wave: 'noise', freq: 4600, slideTo: 1100, attack: 0.03, sustain: 0.08, decay: 0.1, volume: 0.12, delay: 0.18 },
    { wave: 'noise', freq: 900, slideTo: 300, attack: 0.004, sustain: 0.02, decay: 0.08, volume: 0.1, delay: 0.44 },
    { wave: 'triangle', freq: 150, slideTo: 90, attack: 0.004, sustain: 0.02, decay: 0.08, volume: 0.07, delay: 0.45 },
  ],
};

/** How long a voice rings, start to silence, in seconds. */
export function voiceLength(voice: SfxVoice): number {
  return (voice.delay ?? 0) + voice.attack + voice.sustain + voice.decay;
}

/** How long a whole sound rings, in seconds. */
export function sfxLength(id: SfxId): number {
  return Math.max(...SFX_PRESETS[id].map(voiceLength));
}
