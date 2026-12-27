// Core engine types. Values for these shapes live in `src/data/`.

export type BaseColor = 'red' | 'blue' | 'green' | 'white' | 'black' | 'gold';
export type SecondaryColor =
  | 'purple'
  | 'cyan'
  | 'orange'
  | 'pink'
  | 'grey'
  | 'crimson'
  | 'blight'
  | 'frost'
  | 'navy'
  | 'jade';
/**
 * Paint an enemy forces onto a die face (Issue #36): it rolls into the pool like any drop but can't be
 * mixed or spent, and no repaint draws it. Never a base or secondary color.
 */
export type HazardColor = 'dirty';
/**
 * Two-step mixes (RULES.md §2, Milestone 18): a Secondary color plus a base paint, each opened by a
 * Floor's first clear. Mix only: never on a face, a vault die, or a Repaint draw.
 */
export type TertiaryColor = 'yellow' | 'teal' | 'amber' | 'violet' | 'silver';
/**
 * Paint that stands in for one base color in a mix or a spell's cost (RULES.md §2, Milestone 30). It isn't a color of its
 * own: no recipe or cost names it, and Paint Mastery skips it.
 */
export type WildColor = 'rainbow';
/** Every paint a recipe or cost names, and that levels up in Paint Mastery: all but the hazards and the wild paint. */
export type CleanColor = BaseColor | SecondaryColor | TertiaryColor;
export type Color = CleanColor | HazardColor | WildColor;

/** Returns a float in [0, 1). Injected so rolls are deterministic in tests. */
export type Rng = () => number;

export interface DieDefinition {
  id: string;
  /** Base colors, or pre-mixed secondary colors on vault dice (RULES.md §4). */
  faces: readonly Color[];
}

export interface MixRecipe {
  inputs: readonly [Color, Color];
  output: Color;
}

/** How many of each color an attack consumes, e.g. `{ red: 2 }`. Rainbow can pay for its base colors (`payment`). */
export type ColorCost = Partial<Record<Color, number>>;

/**
 * Damage and statuses (Poison, Burn, Curse, Silence, Chill, Bounty, Bleed, Ignite) hit the target enemy,
 * or every living enemy when `area` is set. Block, Heal, Cleanse, and Gold go to the player.
 */
export type Effect =
  | { type: 'damage'; amount: number; area?: true }
  /** `cleanAmount`, if set, replaces `amount` when the player has no Poison or Burn. */
  | { type: 'block'; amount: number; cleanAmount?: number }
  | { type: 'poison'; stacks: number; area?: true }
  /** `stacks` Burn stacks (default 1). Data lists one Burn per stack; a cast merges a spell's adjacent Burns (`mergeBurns`). */
  | { type: 'burn'; area?: true; stacks?: number }
  /** Restores player HP, capped at max HP. */
  | { type: 'heal'; amount: number }
  /** Removes the player's Poison and Burn: all of it, or up to `stacks` of each. */
  | { type: 'cleanse'; stacks?: number }
  /** The enemy takes `curseBonus` more from each damage instance this turn. */
  | { type: 'curse'; area?: true }
  /** The enemy skips its next action. With `noImmunity`, it gains no Silence Immunity afterwards. */
  | { type: 'silence'; area?: true; noImmunity?: true }
  /** The enemy's next attack hits softer (`chillMultiplier`). */
  | { type: 'chill'; area?: true }
  /** Multiplies the enemy's Poison stacks. */
  | { type: 'multiplyPoison'; factor: number; area?: true }
  /** Adds `amount` to the run's gold right away. */
  | { type: 'gold'; amount: number }
  /** Adds Bounty stacks: the enemy pays `bountyGold` per stack when it is defeated. */
  | { type: 'bounty'; stacks: number; area?: true }
  /** Adds Bleed stacks (Milestone 27): each adds `bleedBonus` to every spell damage effect the enemy takes. */
  | { type: 'bleed'; stacks: number }
  /** Adds Ignite stacks (Milestone 27): the enemy's Burn ticks one more time per stack. */
  | { type: 'ignite'; stacks: number; area?: true }
  /** Slows the enemy (Milestone 18): it skips its next action, and that intent comes back next turn. */
  | { type: 'slow' }
  /** Scares the enemy for `actions` of its actions: it skips them and is untouchable until then. */
  | { type: 'scare'; actions: number }
  /** Confuses the enemy: its next action is turned against someone else (RULES.md §2). */
  | { type: 'confuse' }
  /** Every other living enemy gains as much Poison as the target has now (Pandemic). */
  | { type: 'spreadPoison' }
  /** The target's Burn becomes your Block, `perStack` per stack, and its Burn is removed (Steam Forge). */
  | { type: 'burnToBlock'; perStack: number }
  /** Marks the target as Scapegoat: other enemies' Attacks, Poison, and Burn hit it this enemy phase. */
  | { type: 'scapegoat' }
  /** You're Amped: your next spell's numbers are multiplied by `ampMultiplier` (Amp up). */
  | { type: 'amp' }
  /** `drops` new drops in the pool, each drawn from the fight RNG among `colors` (Tidal Recycle). */
  | { type: 'recycle'; drops: number; colors: readonly BaseColor[] }
  /** Throws away every clean drop in the pool, then rolls every die again (Reroll). */
  | { type: 'reroll' }
  /** Casts the last spell you cast earlier this turn again, free; `upgraded`: in its `+` form (Echo Cast). */
  | { type: 'echo'; upgraded?: true }
  /** You have Spikes until your next turn: enemy Attack hits on you are dealt back (Spike Chestplate). */
  | { type: 'spikes' }
  /** Cleans `faces` Dirty faces of the run's dice, back to their color before the Stain (Sanctuary). */
  | { type: 'cleanDice'; faces: number };

/** A spell's `+` form: new effects, same cost (RULES.md §2). */
export interface SpellUpgrade {
  effects: readonly Effect[];
}

export interface AttackDefinition {
  id: string;
  cost: ColorCost;
  effects: readonly Effect[];
  /** Its `+` form, if the spell can be upgraded. */
  upgrade?: SpellUpgrade;
  /** Set only on a resolved `+` spell (`upgradeAttack`). */
  upgraded?: true;
  /** On a resolved `+` spell: the base effects, so the change can be shown. */
  baseEffects?: readonly Effect[];
}

export type EnemyIntent =
  /** Hits the player `hits` times (default 1) for `amount` each. */
  | { type: 'attack'; amount: number; hits?: number }
  | { type: 'block'; amount: number }
  /** Adds poison stacks to the player. */
  | { type: 'poison'; stacks: number }
  /** Sets the player on fire. */
  | { type: 'burn' }
  /**
   * Restores `amount` HP, capped at max HP, to: this enemy (`self`, the default), every living enemy
   * (`all`, itself included), or the living enemy with the lowest HP that is missing some (`lowest`,
   * itself included). Skipped at the start of a turn when no one it would heal is hurt (RULES.md §3).
   */
  | { type: 'heal'; amount: number; target?: HealTarget }
  /**
   * Turns `faces` (default 1) distinct random non-Dirty faces of the player's dice Dirty, for the rest
   * of the run (RULES.md §3). Enemy tables leave `faces` out; the Floor's Stain count sets it. Can't be Silenced.
   */
  | { type: 'stain'; faces?: number }
  /** Your next roll uses one die fewer (Milestone 18, RULES.md §3); Drags add up, never below 1 die. */
  | { type: 'drag' }
  /** This enemy is Hidden (untouchable, like Scared) until its next action, which it still takes. */
  | { type: 'hide' }
  /** Up to `drops` clean drops in your pool each turn into another of the run's base paints. */
  | { type: 'scramble'; drops: number }
  /** This enemy has Thorns until its next action: part of your spell damage on it comes back to you. */
  | { type: 'thorns' };

/** Who an enemy's heal intent restores. */
export type HealTarget = 'self' | 'all' | 'lowest';

export interface EnemyDefinition {
  id: string;
  maxHp: number;
  /** Intents are performed in order and loop. */
  intents: readonly EnemyIntent[];
}

export interface StatusConfig {
  /** Damage per Burn stack when Burn resolves (then every stack is cleared). */
  burnDamage: number;
  /** Poison stacks removed after each tick. */
  poisonDecay: number;
  /** Extra damage a Cursed enemy takes per damage instance (hit or tick). */
  curseBonus: number;
  /** Extra damage each spell damage effect deals an enemy per Bleed stack on it (Milestone 27). */
  bleedBonus: number;
  /** A Chilled enemy's attack hits deal this fraction of their damage (rounded down). */
  chillMultiplier: number;
  /** Gold a defeated enemy pays per Bounty stack. */
  bountyGold: number;
  /** Damage a Confused enemy takes when its Stain fizzles (Milestone 18). */
  confusedStainDamage: number;
  /** Living enemies Scapegoat needs to be cast (Milestone 18). */
  scapegoatMinEnemies: number;
  /** What Amped multiplies your next spell's numbers by (Milestone 18). */
  ampMultiplier: number;
  /** The share of a spell's damage on a Thorned enemy dealt back to you, rounded down (Milestone 18). */
  thornsShare: number;
  /** Fury (Milestone 22.4): from this turn of a fight, every enemy Attack hit deals more, so no fight can last forever. */
  furyFromTurn: number;
  /** Fury's extra damage per hit on its first turn, and how much more each turn after. */
  furyDamagePerTurn: number;
}

/** A Dirty face of the run's dice and the color it had before its Stain (Sanctuary puts it back). */
export interface StainRecord {
  dieIndex: number;
  faceIndex: number;
  from: Color;
}

export interface BattleConfig {
  maxPoolSize: number;
  playerMaxHp: number;
  /** HP the player starts the battle with (defaults to max). Used to carry HP between fights. */
  playerStartHp?: number;
  dice: readonly DieDefinition[];
  recipes: readonly MixRecipe[];
  /** Attacks the player can trigger this battle. */
  attacks: readonly AttackDefinition[];
  status: StatusConfig;
  /** The enemies in this fight, left to right. They act in this order. */
  enemies: readonly EnemyDefinition[];
  /** The run's pet and its numbers (RULES.md §4, Pets); left out or null without one. */
  pet?: RunPetConfig | null;
  /** A fed pet's favorite color (Hum): drops of it spent on spells fill its meter. Left out or null otherwise. */
  petColor?: BaseColor | SecondaryColor | null;
  /** The color each Dirty face had before its Stain, from the run (Sanctuary); left out: no face can be cleaned. */
  stains?: readonly StainRecord[];
  /** The run's unlocked base paints, which a Scramble turns drops into; left out: Red, Blue, and Green. */
  basePaints?: readonly BaseColor[];
  /** The Brushes the run owns, with their numbers (RULES.md §4, Brushes); left out or null without any. */
  brushes?: BattleBrushes | null;
  /**
   * What the run's Paint Mastery stats add up to (RULES.md §4); left out or null without any. Malice, Winter, and Amp Power
   * are already in `status`, and Overflow in `maxPoolSize` (`battleConfigFor`): a fight never adds those again.
   */
  mastery?: MasteryAmounts | null;
}

export interface Statuses {
  poison: number;
  /** Burn stacks. Each deals `burnDamage` when Burn resolves; then all of them go out. */
  burn: number;
}

export interface Combatant {
  hp: number;
  maxHp: number;
  block: number;
  /** Your Armor (RULES.md §2): soaks hits after Block, and what's left lasts the fight. Always 0 on enemies. */
  armor: number;
  statuses: Statuses;
}

export interface EnemyState extends Combatant {
  /** Counts this enemy's actions; its next intent is `intents[intentIndex % length]`. */
  intentIndex: number;
  /** Takes `curseBonus` more from each damage instance; clears after the turn's status step. */
  cursed: boolean;
  /** Skips its next action, then gains Silence Immunity. */
  silenced: boolean;
  /** Can't be Silenced until it next really acts. */
  silenceImmune: boolean;
  /** Its current Silence (from Hush+) grants no Silence Immunity when it ends. */
  silenceNoImmunity: boolean;
  /** Its next action's attack hits deal `chillMultiplier` damage; clears after it really acts. */
  chilled: boolean;
  /** Bounty stacks: paid out as gold when this enemy is defeated. Never decay. */
  bounty: number;
  /** Bleed stacks: each adds `bleedBonus` to every spell damage effect it takes. Never decay (Milestone 27). */
  bleed: number;
  /** Ignite stacks: its Burn ticks `1 + ignite` times in the status step. Never decay (Milestone 27). */
  ignite: number;
  /** Skips its next action without using up its intent, then gains Slow Immunity (Milestone 18). */
  slowed: boolean;
  /** Can't be Slowed until it next really acts. */
  slowImmune: boolean;
  /** Actions it still skips while Scared; untouchable while above 0. Then it gains Scare Immunity. */
  scared: number;
  /** Can't be Scared until it next really acts. */
  scareImmune: boolean;
  /** Its next real action is turned against someone else; clears after that action. */
  confused: boolean;
  /** Other enemies' Attacks, Poison, and Burn hit it instead of you; clears after the enemy phase. */
  scapegoat: boolean;
  /** Untouchable until its turn to act comes (its Hide intent, Milestone 18); it still acts then. */
  hidden: boolean;
  /** Part of your spell damage on it comes back to you, until its turn to act comes (its Thorns intent). */
  thorns: boolean;
  /** How this enemy went down; set on the hit or tick that defeated it. */
  defeat?: EnemyDefeat;
}

/** What defeated an enemy, and what it carried then (read by achievements, RULES.md §4). */
export interface EnemyDefeat {
  /** `pet`: Snare's hit on a skipped action (RULES.md §4, Pets). */
  by: 'attack' | 'poison' | 'burn' | 'pet';
  /** Its Poison stacks when the killing blow landed (before that tick's decay). */
  poison: number;
  /** Its Bounty stacks when it went down (before they were paid out). */
  bounty: number;
  /** A spell's hit defeated it only thanks to Bleed: without Bleed's bonus it would still stand. */
  byBleed?: true;
}

/** Statuses that only enemies carry (from White/Black spells, and the Milestone 18 spells). */
export type EnemyCondition = 'curse' | 'silence' | 'chill' | 'slow' | 'scare' | 'confuse' | 'scapegoat' | 'hidden' | 'thorns';

/** Statuses only you carry (Milestone 18): Amped and Spikes from your spells, Dragged from an enemy's Drag. All end with the fight. */
export type PlayerCondition = 'amped' | 'spikes' | 'dragged';

/** Statuses that make an enemy skip its next action, and that it can resist (RULES.md §2). */
export type SkipStatus = 'silence' | 'slow' | 'scare';

export type BattlePhase = 'player' | 'victory' | 'defeat';

export interface BattleState {
  turn: number;
  phase: BattlePhase;
  pool: Color[];
  player: Combatant;
  /** One per `BattleConfig.enemies`, same order. Defeated enemies stay in place at 0 HP. */
  enemies: EnemyState[];
  /** Mixes made this fight (Prism Beetle's first mix makes extra drops). */
  mixesThisFight: number;
  /** Hum's meter this fight (RULES.md §4, Pets): charged once it reaches `meterSize`. Always 0 without Hum. */
  petMeter: number;
  /** Times Scrape can still be armed this fight (0 without Scrape); a guard that comes back adds its use back. */
  petUses: number;
  /** The enemy Scrape guards against (armed, not yet used), or null. */
  guarding: number | null;
  /** You're Amped (Amp up): your next spell's numbers are multiplied; lasts until you cast. */
  amped: boolean;
  /** You have Spikes (Spike Chestplate) until your next turn starts. */
  spikes: boolean;
  /** The last spell you cast this turn, Echo Cast aside (Echo Cast copies it); null at the start of a turn. */
  lastCast: string | null;
  /** Dice your next roll leaves out: one per enemy Drag since your last roll (Milestone 18). */
  dragged: number;
  /** Poison and Burn stacks Purity still ignores this fight (RULES.md §4, Paint Mastery). */
  purity: number;
  /** Free rerolls left this fight (Luck; RULES.md §4, Paint Mastery). */
  freeRerolls: number;
}

export type BattleAction =
  /** Takes exactly these two drops. `output` is the color to make, needed only when several fit (a Rainbow drop, RULES.md §2). */
  | { type: 'mix'; colors: readonly [Color, Color]; output?: Color }
  /** `target` is an enemy index; when left out it is the first living enemy. */
  | { type: 'trigger'; attackId: string; target?: number }
  /** Arms a tap pet (Scrape) on enemy `target` (RULES.md §4, Pets). */
  | { type: 'armPet'; target: number }
  /** Uses one of Luck's free rerolls (RULES.md §4, Paint Mastery): the Reroll spell's effect, but not a cast. */
  | { type: 'freeReroll' }
  | { type: 'endTurn' };

export type Target = 'player' | 'enemy';

/** Events that happen to an enemy carry its index in `enemy`; events on the player leave it out. */
export type BattleEvent =
  /**
   * `faces` is the index of the face each die landed on, in the same order as `colors`. `dragged` (a Drag,
   * Milestone 18) lists the dice left out, by index: then `colors` and `faces` are the other dice's, in dice order.
   */
  | { type: 'rolled'; colors: readonly Color[]; faces: readonly number[]; discarded: readonly Color[]; dragged?: readonly number[] }
  | { type: 'mixed'; inputs: readonly [Color, Color]; output: Color }
  /** `target` is the enemy the spell was aimed at. */
  | { type: 'triggered'; attackId: string; target: number }
  /** `amount` is the HP lost; `blocked` and `armored` (only on you, left out at 0) are what Block and Armor soaked. `source` `pet` is Hum's sting (on the player, ignoring Block) or Snare's hit on an enemy that skipped its action. */
  | { type: 'damaged'; target: Target; enemy?: number; amount: number; blocked: number; armored?: number; source: 'attack' | 'poison' | 'burn' | 'pet' }
  /** You dodged one hit of enemy `enemy`'s Attack (Evasion): it touched nothing. */
  | { type: 'dodged'; enemy: number }
  /** Purity ignored `stacks` Poison or Burn stacks that would have landed on you (any others follow as a `statusApplied`). */
  | { type: 'statusIgnored'; target: 'player'; status: 'poison' | 'burn'; stacks: number }
  | { type: 'blockGained'; target: Target; enemy?: number; amount: number }
  /**
   * Poison, Burn, and (enemies only) Bounty, Bleed, and Ignite add `stacks`; Scare's `stacks` are the actions it lasts;
   * the other enemy conditions are on/off, with `stacks` 1.
   */
  | { type: 'statusApplied'; target: Target; enemy?: number; status: 'poison' | 'burn' | 'bounty' | 'bleed' | 'ignite' | EnemyCondition | PlayerCondition; stacks: number }
  /** Your status ended: Amped used up by a spell, Spikes at the start of your turn, or Dragged as your dice roll. */
  | { type: 'statusEnded'; target: 'player'; status: PlayerCondition }
  /**
   * Gold for the run, mid-fight: from a Gold spell, a Bounty paid by defeated enemy `enemy`, or the
   * pet (Gilt, for defeating enemy `enemy`).
   */
  | { type: 'goldGained'; amount: number; source: 'spell' | 'bounty' | 'pet'; enemy?: number }
  /** HP actually restored (after the max HP cap): to the player by a spell, or to enemy `enemy` by a heal intent. */
  | { type: 'healed'; target: Target; enemy?: number; amount: number }
  /** Poison and Burn stacks removed from the player. */
  | { type: 'cleansed'; target: 'player'; poison: number; burn: number }
  /** Silence aimed at an enemy with Silence Immunity: nothing happens. */
  | { type: 'silenceResisted'; enemy: number }
  /** Slow or Scare aimed at an enemy that resists it (immune, or about to Stain): nothing happens. */
  | { type: 'statusResisted'; enemy: number; status: 'slow' | 'scare' }
  /** Steam Forge turned enemy `enemy`'s `stacks` Burn stacks into your Block (a `blockGained` follows). */
  | { type: 'burnForged'; enemy: number; stacks: number }
  /** Echo Cast casts spell `attackId` again, free, in its `+` form when `upgraded`, aimed at enemy `target`; its results follow. */
  | { type: 'echoed'; attackId: string; upgraded: boolean; target: number }
  /** Tidal Recycle added `added` to the pool; `discarded` didn't fit. */
  | { type: 'recycled'; added: readonly Color[]; discarded: readonly Color[] }
  /** Reroll (or a free reroll) threw away the clean drops `thrown`, then rolled every die (like `rolled`, but not a new turn). */
  | { type: 'rerolled'; thrown: readonly Color[]; colors: readonly Color[]; faces: readonly number[]; discarded: readonly Color[] }
  /** Your Spikes deal enemy `enemy`'s Attack hit back to it (a `damaged` on it follows). */
  | { type: 'spiked'; enemy: number }
  /** Your Thorns stat (Paint Mastery) hits enemy `enemy` back for its Attack hit (a `damaged` on it follows). */
  | { type: 'pricked'; enemy: number }
  /** Enemy `enemy`'s Thorns deal part of your spell's hit back to you (a `damaged` on you follows). */
  | { type: 'thorned'; enemy: number }
  /** Enemy `enemy`'s Scramble turned pool drop `index` from `from` to `to`, for each drop it changed (none: no clean drop). */
  | { type: 'scrambled'; enemy: number; drops: readonly { index: number; from: Color; to: Color }[] }
  /** Enemy `enemy` is Confused and its Drag or Scramble (just announced by `enemyIntent`) fizzles. */
  | { type: 'fizzled'; enemy: number }
  /** Sanctuary (or Cleansing, as a fight starts) cleaned face `face` of die `die`: it's `to` again, the color it had before its Stain. */
  | { type: 'cleaned'; die: number; face: number; to: Color }
  /** Enemy `enemy` acts on its intent; the results follow as their own events. */
  | { type: 'enemyIntent'; enemy: number; intent: EnemyIntent }
  /**
   * Enemy `enemy` skips this intent: Silenced (no `by`), Slowed (`by` `slow`: the intent comes back next
   * turn), or Scared (`by` `scare`). `noImmunity`: it gains no immunity afterwards (Hush+, or Scare still on).
   */
  | { type: 'enemySkipped'; enemy: number; intent: EnemyIntent; noImmunity?: true; by?: 'slow' | 'scare' }
  /**
   * Enemy `enemy` is Confused: its action (just announced by `enemyIntent`) is turned against `target`,
   * enemy `at` (itself, for a fizzled Stain) or you; the results follow as their own events.
   */
  | { type: 'confused'; enemy: number; target: Target; at?: number }
  /** Enemy `enemy`'s Attack, Poison, or Burn hits Scapegoat enemy `to` instead of you; the results follow. */
  | { type: 'redirected'; enemy: number; to: number }
  /** Enemy `enemy`'s Stain turned face `face` of die `die` (until now `from`) Dirty. */
  | { type: 'stained'; enemy: number; die: number; face: number; from: Color }
  /**
   * A Brush acts (RULES.md §4, Brushes), at enemy `enemy` when it has one: Palette Knife, Gesso, and Stippling as they
   * add to a spell, Charcoal on an enemy's Burn tick, Siphon's `healed`, Turpentine Sponge's `dropsScrubbed`, Loaded
   * Brush's `brushDrops`, and Fresh Bristles' `statusApplied` Amped follow as their own events.
   */
  | { type: 'brushActed'; brush: BrushId; enemy?: number }
  /** Loaded Brush rolled die `die` again (it landed on face `face`): `added` joined the pool, `discarded` didn't fit. */
  | { type: 'brushDrops'; die: number; face: number; added: readonly Color[]; discarded: readonly Color[] }
  /** Turpentine Sponge removed `removed` Dirty drops from the pool. */
  | { type: 'dropsScrubbed'; removed: number }
  /** Fury (RULES.md §3, Turn Structure): from its first turn on, each turn's extra damage per enemy Attack hit. */
  | { type: 'fury'; bonus: number }
  /** Enemy `enemy`'s Stain found no face left to stain: every face is already Dirty. */
  | { type: 'stainFizzled'; enemy: number }
  /**
   * The run's pet acts (RULES.md §4, Pets), at enemy `enemy` when it has one; its results follow as
   * their own events: Smear's `statusApplied` Poison (on an enemy, or on you as a fight starts),
   * Cinder's `statusApplied` Bounty, Gilt's `goldGained`, Prism Beetle's `petDrops`, Quill's `petUpgraded`,
   * Scrape's `petArmed` and `petGuarded`, a charged Hum's doubled spell results and its sting
   * (`damaged`, source `pet`), Suds's `petFee` and `cleaned`, Tock's `statusApplied` Slow, and Snare's
   * `damaged` (source `pet`) on an enemy that skipped its action (and its starting Poison, like Smear's).
   */
  | { type: 'petActed'; pet: PetId; enemy?: number }
  /** Extra drops of a mix's color the pet added (Prism Beetle): `added` landed in the pool, `discarded` didn't fit. */
  | { type: 'petDrops'; added: readonly Color[]; discarded: readonly Color[] }
  /** The pet upgraded spell `attackId` for free (Quill, after an elite win; from the `continue` run action). */
  | { type: 'petUpgraded'; attackId: string }
  /** The pet's fee: `amount` gold paid for the face it cleans next (Suds, after a won fight; a `cleaned` follows). */
  | { type: 'petFee'; amount: number }
  /** Hum's meter filled by `amount` (its favorite color spent on a spell), to `meter`. */
  | { type: 'petFed'; amount: number; meter: number }
  /** Scrape was armed on enemy `enemy`, eating the drops `eaten` from the pool. */
  | { type: 'petArmed'; enemy: number; eaten: readonly Color[] }
  /** Scrape absorbed enemy `enemy`'s action: an Attack's first hit, or its whole Poison, Burn, or Stain. */
  | { type: 'petGuarded'; enemy: number }
  /** Enemy `enemy` didn't act (Silenced or defeated), so Scrape's guard comes back for a later turn. */
  | { type: 'petGuardBack'; enemy: number }
  | { type: 'victory' }
  | { type: 'defeat' }
  /** You revived at `hp` HP, your Poison and Burn gone and the enemies' Curse and Scapegoat with them (RULES.md §4, Reviving); a new turn's events follow. */
  | { type: 'revived'; hp: number };

export type ActionError =
  | 'battle_over'
  | 'no_recipe'
  /** A mix with Rainbow that could make several colors, with none picked. */
  | 'choose_output'
  | 'missing_colors'
  | 'unknown_attack'
  | 'invalid_target'
  /** A spell that only Silences, aimed only at enemies immune to Silence (it would do nothing). */
  | 'silence_immune'
  /** A spell that only Silences, aimed only at enemies about to Stain, which can't be Silenced (Issue #47). */
  | 'silence_stain'
  /** A spell that only Slows, aimed at an enemy immune to Slow (Milestone 18). */
  | 'slow_immune'
  /** A spell that only Slows, aimed at an enemy about to Stain. */
  | 'slow_stain'
  /** A spell that only Scares, aimed at an enemy immune to Scare. */
  | 'scare_immune'
  /** A spell that only Scares, aimed at an enemy about to Stain. */
  | 'scare_stain'
  /** A single-target spell aimed at an untouchable (Scared) enemy. */
  | 'untouchable'
  /** Scapegoat with fewer than 2 living enemies. */
  | 'scapegoat_alone'
  /** Echo Cast with no spell cast earlier this turn to copy. */
  | 'echo_nothing'
  /** No tap pet, or it's already used (or armed) this fight. */
  | 'pet_unavailable'
  /** Scrape can only guard against an Attack, Poison, Burn, Stain, Drag, or Scramble intent. */
  | 'not_guardable'
  /** No free reroll left this fight (Luck). */
  | 'no_free_reroll';

export type ActionResult =
  | { ok: true; state: BattleState; events: BattleEvent[] }
  | { ok: false; state: BattleState; error: ActionError };

// ---------- Run loop ----------

export type StageKind = 'normal' | 'elite' | 'boss';

/** One fight. After every fight but the last comes a reward pick, then a shop. */
export interface StageDefinition {
  enemies: readonly EnemyDefinition[];
  kind: StageKind;
  act: number;
}

/**
 * One fight slot of a run: its kind and act, and the enemy groups the run RNG
 * picks from when the run starts (one group: no draw).
 */
export interface EncounterSlot {
  kind: StageKind;
  act: number;
  groups: readonly (readonly EnemyDefinition[])[];
}

// ---------- Map (Milestone 22) ----------

/** A step of an Act's map (RULES.md §4, Map). */
export type MapNodeKind = 'fight' | 'elite' | 'event' | 'rest' | 'boss';

/** The kinds the generator draws by weight in an Act's middle rows. */
export type DrawnNodeKind = Exclude<MapNodeKind, 'boss'>;

export interface MapNode {
  /** Stable within a run: `a{act}r{row}n{index}`, e.g. `a1r3n2`. */
  id: string;
  /** 1-based; row 1 is where the Act starts, the last row is its Boss. */
  row: number;
  /** 0-based position in its row, left to right. */
  index: number;
  kind: MapNodeKind;
  /** The ids of the nodes in the next row this one leads to (none for the Boss). */
  next: readonly string[];
}

/** One Act's map: `rows[0]` is row 1. */
export interface ActMap {
  act: number;
  rows: readonly (readonly MapNode[])[];
}

/** How an Act's map is drawn (`MAP_RULES` in `src/data/map.ts`). */
export interface MapRules {
  /** Rows per Act, the Boss's included. */
  rows: number;
  /** Nodes in row 1, which are all Fights. */
  firstRowWidth: number;
  /** Nodes in every row between the first and the Boss. */
  rowWidth: { min: number; max: number };
  /** Draw weights for the rows between row 1 and the row before the Boss. */
  weights: Readonly<Record<DrawnNodeKind, number>>;
  /** Elites come from this row on, and at most `maxElites` in an Act. */
  eliteFirstRow: number;
  maxElites: number;
  /** Rests are drawn only in these rows (and the row before the Boss, which holds only Rests and Events). */
  restRows: { first: number; last: number };
  /** Kinds that never lead straight to the same kind. */
  noRepeat: readonly MapNodeKind[];
}

/**
 * Which of an Act's encounter slots a map node draws its enemies from (`MAP_SLOTS` in `src/data/map.ts`), 0-based
 * within the Act: `fightByRow[r - 1]` for a Fight node on row r, `elite` for an Elite node, `boss` for the Boss.
 */
export interface MapSlots {
  /** Encounter slots each Act has in `RunConfig.encounters`. */
  perAct: number;
  fightByRow: readonly number[];
  elite: number;
  boss: number;
}

/** How a run moves through its maps (RULES.md §4, Map): `acts` maps drawn with `rules`, nodes drawing their enemies through `slots`. */
export interface RunMapConfig {
  rules: MapRules;
  /** Acts before the final Boss; Endless maps come after them. */
  acts: number;
  slots: MapSlots;
  /** The Mystery Events an Event node draws from (RULES.md §4, Mystery Events; `src/data/events.ts`). */
  events: readonly EventDefinition[];
  /** An event outside that pool (the Spillmaster), met at most once a run: each Event node rolls `chance` for it first. Null for none. */
  rareEvent: { event: EventDefinition; chance: number } | null;
}

// ---------- Mystery Events (Milestone 22.3) ----------

/**
 * What an event outcome does (RULES.md §4, Mystery Events). `hp` below 0 never takes you under 1 HP; `healShare`
 * heals that share of max HP, rounded up; `maxHp` raises max HP and HP together. `upgrade` upgrades a spell to its
 * `+` form, the one you pick or a random one; `paint` paints the face you pick to the event's paint: its own `color`, or
 * a Secondary one drawn on arrival;
 * `dirty` turns random clean faces Dirty; `cleanAll` cleans every Dirty face back to its color before the Stain.
 */
export type EventEffect =
  | { type: 'gold'; amount: number }
  | { type: 'hp'; amount: number }
  | { type: 'healShare'; share: number }
  | { type: 'maxHp'; amount: number }
  | { type: 'upgrade'; pick: 'choose' | 'random' }
  | { type: 'paint'; color?: WildColor }
  | { type: 'dirty'; faces: number }
  | { type: 'cleanAll' }
  /** A random Brush the run doesn't have (Milestone 22.4). */
  | { type: 'brush' };

/** What a choice costs up front: a choice that can't be paid is blocked. */
export interface EventCost {
  gold?: number;
  hp?: number;
  maxHp?: number;
}

/** One way a choice can turn out; a choice with several draws one by weight. */
export interface EventOutcome {
  id: string;
  weight: number;
  effects: readonly EventEffect[];
}

export interface EventChoice {
  id: string;
  cost: EventCost;
  outcomes: readonly EventOutcome[];
}

/** A Mystery Event: ids and numbers only, its text in the catalogs (`event.<id>.*`). */
export interface EventDefinition {
  id: string;
  choices: readonly EventChoice[];
}

/** Why a choice can't be taken right now (null from `eventChoiceBlock` when it can). */
export type EventBlock =
  | 'not_enough_gold'
  | 'not_enough_hp'
  | 'not_enough_max_hp'
  | 'no_upgradable_spell'
  | 'no_paint'
  | 'no_dirty_face'
  | 'no_brush_left';

/** What a taken choice did, kept until the event is left so a reload shows the same result. */
export interface EventResult {
  choice: number;
  /** The outcome drawn (its index in the choice's `outcomes`). */
  outcome: number;
  /** What the gold, HP, and max HP actually changed by, costs included. */
  gold: number;
  hp: number;
  maxHp: number;
  /** The spell upgraded, if any. */
  upgraded: string | null;
  /** The face painted, if any (to the event's paint). */
  painted: FaceTarget | null;
  /** Faces turned Dirty, and faces cleaned. */
  dirtied: FaceTarget[];
  cleaned: FaceTarget[];
  /** The Brush gained, if any (Hake Brush's max HP and HP are in `maxHp` and `hp`). */
  brush: BrushId | null;
}

/** The Mystery Event a run is at (RULES.md §4, Mystery Events). */
export interface RunEvent {
  id: string;
  /** The paint a `paint` effect uses: its own, or a Secondary color drawn on arrival (null when the event paints nothing or none fits). */
  paint: Color | null;
  /** Set once a choice is taken; the event is left with `leaveEvent`. */
  result: EventResult | null;
}

/** Where a map run is (RULES.md §4, Map). */
export interface RunRoute {
  /** The seed every map of the run is drawn from (`mapRng`), so a reload or a later Act gets the same maps. */
  seed: number;
  /** The run's Acts before Endless (`RunMapConfig.acts`): the last one's Boss is the final fight. */
  acts: number;
  /** The current Act's map; Acts after the run's last are Endless maps. */
  map: ActMap;
  /**
   * The node being played, or the last one cleared while choosing the next (`phase` 'map'); null at an Act's start,
   * before a row 1 node is chosen.
   */
  node: string | null;
  /** Steps cleared over the whole run, Endless included: each node counts once it's done. */
  steps: number;
  /** At a Rest node: the paint Polish offers, drawn on arrival (null when no paint fits); null elsewhere. */
  restPaint: Color | null;
  /** At an Event node: the event and, once a choice is taken, its result; null elsewhere. */
  event: RunEvent | null;
  /** The events met this run, in order: an Event node draws one not met yet while any is left. */
  seenEvents: readonly string[];
}

/**
 * Endless Mode (RULES.md §4): the fights after the final one, its fights drawn from `slots`. The Nth
 * Endless step multiplies its enemies' max HP by 1 + N × `hpPerFight` and their power by 1 + N × `powerPerFight`;
 * a map run's Boss counts `bossExtraSteps` more steps.
 */
export interface EndlessConfig {
  slots: readonly EncounterSlot[];
  hpPerFight: number;
  /** Attack, Block, Poison, and Heal. */
  powerPerFight: number;
  bossExtraSteps: number;
}

export interface DieForSale {
  die: DieDefinition;
  price: number;
}

export interface RewardAmounts {
  gold: number;
  heal: number;
}

export interface InterestRule {
  /** Gold held per 1g of interest. */
  step: number;
  /** The most interest one won fight pays. */
  max: number;
}

export interface EconomyConfig {
  goldPerWin: Record<StageKind, number>;
  /** Extra gold per color still in the pool when a fight is won. */
  leftoverColorGold: number;
  /** Gold interest on a won fight (RULES.md §4): +1g per `step` gold held, at most `max`. */
  interest: InterestRule;
  /** Reward pick amounts by the kind of fight just won. */
  rewards: Record<StageKind, RewardAmounts>;
  /** Chance that a reward's third offer is a Free Spell Upgrade instead of a Free paint tube. */
  upgradeRewardChance: number;
  /** A Rest node (RULES.md §4, Map): Heal restores this share of max HP, rounded up. */
  rest: { healShare: number };
  shop: {
    /** Repaint (RULES.md §4): the Spotlight color's flat price (once per visit). */
    spotlightRepaintPrice: number;
    /** Draft Repaint (once per visit): base price, plus the step per repaint bought in a shop. */
    draftRepaintPrice: number;
    draftRepaintPriceStep: number;
    /** How many distinct colors a Draft Repaint rolls to pick from. */
    draftRepaintChoices: number;
    healPrice: number;
    healAmount: number;
    capPrice: number;
    capPriceStep: number;
    diceForSale: number;
    /** Spell upgrades (RULES.md §4). */
    spotlightPrice: number;
    draftPrice: number;
    /** How many spells a Draft Upgrade draws to pick from. */
    draftChoices: number;
    targetedPrice: number;
    /** Added to the Targeted price for each upgrade bought earlier in the run. */
    targetedPriceStep: number;
    /** The Brush for sale each visit (RULES.md §4, Brushes). */
    brushPrice: number;
  };
}

/** How much permanent Essence a finished run pays (RULES.md §4, Characters & Essence). */
export interface EssenceConfig {
  /** Remaining gold is divided by this, rounded down. */
  goldDivisor: number;
  /** Per step cleared on a map run (per fight won on a run without a map). */
  perStep: number;
  victoryBonus: number;
}

/** A finished run's Essence, by source. */
export interface EssenceReward {
  /** Steps cleared on a map run (fights won on a run without a map; Endless steps for Endless's own payout). */
  steps: number;
  /** The gold held when it was paid (0 for Endless, which pays nothing for gold). */
  goldHeld: number;
  /** From remaining gold. */
  gold: number;
  /** From `steps`. */
  fromSteps: number;
  /** The bonus for winning the run (0 on a loss). */
  victory: number;
  /** The Floor's multiplier on the sum above. */
  multiplier: number;
  /** (gold + fromSteps + victory) × multiplier, rounded down. */
  total: number;
}

/** Progress in one part of the game: how many of its items are done. */
export interface ProgressCount {
  done: number;
  total: number;
}

/** Overall completion (RULES.md §4, Progression): every Floor, purchasable character, vault die, Floor medal,
 * Flame-forged medal, achievement, and pet counts once. */
export interface ProgressionSummary {
  completedCount: number;
  totalCount: number;
  /** completed ÷ total as a whole percent, rounded down, so 100 means everything is done. */
  percentage: number;
  breakdown: {
    floors: ProgressCount;
    characters: ProgressCount;
    dice: ProgressCount;
    medals: ProgressCount;
    /** Floor medals Flame-forged by a win on Floors 6–10 (Milestone 18). */
    flameForged: ProgressCount;
    achievements: ProgressCount;
    pets: ProgressCount;
  };
}

export interface RunConfig {
  /** Battle settings shared by every fight; dice, enemies, and HP come from the run. */
  battle: Omit<BattleConfig, 'dice' | 'enemies' | 'playerStartHp' | 'pet'>;
  /**
   * The run's fight slots. A map run's nodes draw from them by Act (`map.slots`, five slots an Act); a run without a
   * map (the tutorial) draws one group from each into `RunState.stages` when it starts.
   */
  encounters: readonly EncounterSlot[];
  /** How the run moves through its maps (RULES.md §4, Map); null for a fixed list of fights (the tutorial). */
  map: RunMapConfig | null;
  /** The fights a won run can go on to (RULES.md §4, Endless Mode); null for a run that can't, such as a daily. */
  endless: EndlessConfig | null;
  startingDice: readonly DieDefinition[];
  startingGold: number;
  startingDiceCap: number;
  maxDiceCap: number;
  shopDice: readonly DieForSale[];
  economy: EconomyConfig;
  /** The Floor (difficulty tier, 1-5) this run climbs (RULES.md §4, Floors). */
  floor: number;
  /** The run's Essence is multiplied by this, rounded down. */
  essenceMultiplier: number;
  /** The unlocked base paints: they gate shop dice, and Repaint's colors come from them. */
  repaintColors: readonly BaseColor[];
  /** The colors a repaint (reward or shop) may paint, by rarity tier, with each tier's draw weight. */
  paintTiers: readonly PaintTierPool[];
  /** The chance that a repaint draw is Rainbow, rolled before its tier (RULES.md §4, Paint rarity); 0 rolls nothing (the tutorial). */
  rainbowRepaintChance: number;
  /** The run's pet (RULES.md §4, Pets); null for a run without one. */
  pet: RunPetConfig | null;
  /** The secondary colors (never base ones): a fed pet's favorite color is drawn among those the run can mix. */
  secondaryColors: readonly SecondaryColor[];
  /** The Brushes a run can get, with their numbers (RULES.md §4, Brushes); null for a run without any (the tutorial). */
  brushes: RunBrushConfig | null;
  /** The rules leftover paint levels the run's stats up by (RULES.md §4, Paint Mastery); null for a run without any (the tutorial). */
  mastery: RunMasteryConfig | null;
  /** The ways a lost fight can go on (RULES.md §4, Reviving), by an id only the UI knows the meaning of; empty for a run without any. */
  revives: RunRevives;
}

/** Each way to revive: the HP it gives, and how many times a run can use it. */
export type RunRevives = Readonly<Record<string, { hp: number; uses: number }>>;

// ---------- Brushes (Milestone 22.4) ----------

/** The Brushes (RULES.md §4, Brushes); their numbers live in `src/data/brushes.ts`. */
export type BrushId =
  | 'palette_knife'
  | 'gesso_brush'
  | 'stippling_brush'
  | 'charcoal_brush'
  | 'siphon_brush'
  | 'golden_bristle'
  | 'turpentine_sponge'
  | 'wide_flat'
  | 'loaded_brush'
  | 'hake_brush'
  | 'hagglers_brush'
  | 'fresh_bristles';

/** Each Brush's numbers (`BRUSH_NUMBERS` in `src/data/brushes.ts`). Fresh Bristles has none. */
export interface BrushNumbers {
  /** Added to each damage effect of your spells. */
  palette_knife: { damage: number };
  /** Added to each Block effect of your spells. */
  gesso_brush: { block: number };
  /** Added to each Poison effect of your spells. */
  stippling_brush: { poison: number };
  /** Added to each enemy Burn tick, per stack. */
  charcoal_brush: { burnDamage: number };
  /** HP healed per enemy defeated. */
  siphon_brush: { healPerKill: number };
  /** Gold added to each won fight's gold. */
  golden_bristle: { goldPerWin: number };
  /** Dirty drops removed at the start of each of your turns. */
  turpentine_sponge: { dropsPerTurn: number };
  /** The change to the pool's size. */
  wide_flat: { poolSizeChange: number };
  /** Extra dice the first roll of each fight rolls. */
  loaded_brush: { extraDice: number };
  /** Max HP (and HP) gained when you get it. */
  hake_brush: { maxHp: number };
  /** The share every Shop price is lowered by (rounded down). */
  hagglers_brush: { discount: number };
  fresh_bristles: Record<string, never>;
}

/** The Brushes a run can get: every one in `pool`, each with its numbers. */
export interface RunBrushConfig {
  pool: readonly BrushId[];
  numbers: Readonly<BrushNumbers>;
}

/** The Brushes a fight sees: the ones the run owns, and their numbers. */
export interface BattleBrushes {
  owned: readonly BrushId[];
  numbers: Readonly<BrushNumbers>;
}

// ---------- Paint Mastery (Milestone 27) ----------

/** The Paint Mastery stats, one per clean color (RULES.md §4, Paint Mastery); their numbers live in `src/data/mastery.ts`. */
export type MasteryStatId =
  | 'power'
  | 'armor'
  | 'venom'
  | 'purity'
  | 'malice'
  | 'fortune'
  | 'arcana'
  | 'ward'
  | 'inferno'
  | 'health'
  | 'evasion'
  | 'vampirism'
  | 'contagion'
  | 'winter'
  | 'control'
  | 'cleansing'
  | 'amp_power'
  | 'overflow'
  | 'backdraft'
  | 'luck'
  | 'thorns';

/** A color's tier, which sets how many leftover drops a level takes and which drops count first. */
export type MasteryTier = 'base' | 'secondary' | 'tertiary';

/** What a color's leftover paint levels up. */
export interface MasteryStat {
  stat: MasteryStatId;
  tier: MasteryTier;
  /** Added per level: an amount, or a share for chances and Winter (0.05 is 5%). */
  amountPerLevel: number;
  /** The most the stat's total reaches, however many levels it has; left out when it keeps growing. */
  cap?: number;
}

/** How many leftover drops a won fight counts, by the turn it's won on. */
export interface MasteryDropLimit {
  /** The limit through turn `fullThroughTurn`. */
  max: number;
  fullThroughTurn: number;
  /** How much lower it is each turn after that. */
  lessPerTurn: number;
  /** It never goes below this. */
  min: number;
}

/** A run's Paint Mastery rules (`runMasteryConfig` in `src/data/mastery.ts`). */
export interface RunMasteryConfig {
  stats: Readonly<Record<CleanColor, MasteryStat>>;
  /** Drops of a color per level, by its tier. */
  thresholds: Readonly<Record<MasteryTier, number>>;
  limit: Readonly<MasteryDropLimit>;
  /** How many Mastery colors a run draws from each tier. */
  draw: Readonly<Record<MasteryTier, number>>;
}

/** The rules with the run's own Mastery colors (`masteryRules`): only their paint counts. */
export interface MasteryRules extends RunMasteryConfig {
  /** In the config's order. */
  colors: readonly CleanColor[];
}

/** Counted drops by color. */
export type MasteryDrops = Readonly<Partial<Record<CleanColor, number>>>;

/** What each stat with levels adds up to (its cap included). */
export type MasteryAmounts = Readonly<Partial<Record<MasteryStatId, number>>>;

/** A stat with levels in it (`masteryLevels`). */
export interface MasteryLevel {
  color: CleanColor;
  stat: MasteryStatId;
  level: number;
  /** What its levels add up to (its cap included). */
  amount: number;
}

/** What a won fight adds to the run's Mastery (`masteryGain`). */
export interface MasteryGain {
  /** The most drops that could count on the turn the fight was won. */
  limit: number;
  /** The drops that count, by index in the pool, ascending. */
  counted: readonly number[];
  /** Those drops by color. */
  drops: MasteryDrops;
  /** Each color that gains levels, in the config's order. */
  levelUps: readonly { color: CleanColor; stat: MasteryStatId; from: number; to: number }[];
}

// ---------- Pets (Milestone 17) ----------

/** The pets (RULES.md §4, Pets); their numbers live in `src/data/pets.ts`. */
export type PetId = 'scrape' | 'quill' | 'hum' | 'smear' | 'cinder' | 'gilt' | 'prism_beetle' | 'suds' | 'tock' | 'snare';

/** How a pet works: an always-on rule, by itself each turn, fed by its favorite color, or tapped. */
export type PetKind = 'passive' | 'everyTurn' | 'fed' | 'tap';

/** Each pet's effect and cost numbers (`PET_NUMBERS` in `src/data/pets.ts`, RULES.md §4 Pets). */
export interface PetNumbers {
  /** Once per fight, guards one enemy action; arming eats random drops. */
  scrape: { usesPerFight: number; dropsEaten: number };
  /** Free spell upgrades after each elite win (its cost, Rewards offering no Free Spell Upgrade, has no number). */
  /** Every this many fights won (the run's 2nd, 4th, ...), one random spell is upgraded for free. */
  quill: { winsPerUpgrade: number };
  /** Fed by its favorite color: full, it multiplies the next spell, then stings you. */
  hum: { meterSize: number; spellMultiplier: number; stingHp: number };
  /** Poison on a random living enemy each turn; you start each fight with Poison. */
  smear: { poisonPerTurn: number; startingSelfPoison: number };
  /** Bounty put on an enemy by Burn that ignites it (it had no Burn); each enemy Burn tick deals this much less per stack. */
  cinder: { bountyPerBurn: number; burnTickReduction: number };
  /** Gold per enemy defeated and per Bounty stack paid; won fights pay no leftover paint bonus. */
  gilt: { goldPerKill: number; goldPerBounty: number };
  /** Drops the first mix of each fight makes; the change to the pool's size. */
  prism_beetle: { firstMixDrops: number; poolSizeChange: number };
  /** Dirty faces cleaned after each won fight, and the gold each one costs (with less gold, none is cleaned). */
  suds: { facesPerWin: number; goldPerFace: number };
  /** Slows a random enemy every `everyTurns` turns of a fight; the change to the pool's size. */
  tock: { everyTurns: number; poolSizeChange: number };
  /** Damage to an enemy each time it skips an action; you start each fight with Poison. */
  snare: { damagePerSkip: number; startingSelfPoison: number };
}

/** The pet a run is set up with, carrying its own numbers. */
export type RunPetConfig = { [K in PetId]: { id: K; kind: PetKind; numbers: PetNumbers[K] } }[PetId];

/** The pet a run carries, fixed when the run starts. */
export interface RunPet {
  id: PetId;
  /** A fed pet's favorite color (Hum), drawn from the run RNG at run start; null for other pets. */
  favoriteColor: BaseColor | SecondaryColor | null;
}

/** Repaint's rarity tiers (RULES.md §4). Mythic is Rainbow's: it has a roll of its own, not a weight. */
export type PaintTier = 'primary' | 'cosmic' | 'secondary' | 'mythic';

export interface PaintTierPool {
  tier: PaintTier;
  weight: number;
  colors: readonly Color[];
}

export type RewardOption =
  | { type: 'gold'; amount: number }
  | { type: 'heal'; amount: number }
  /** A paint tube: paints one face to this color for free. */
  | { type: 'repaint'; color: Color }
  /** Upgrades the named spell to its `+` form for free. */
  | { type: 'upgrade'; attackId: string }
  /** Gives this Brush (Elite and Boss Rewards, RULES.md §4 Brushes). */
  | { type: 'brush'; brush: BrushId };

export interface ShopDieOffer extends DieForSale {
  sold: boolean;
}

/** This shop visit's spell upgrade options (RULES.md §4). Reset on every shop arrival. */
export interface ShopUpgrades {
  /** The discounted spell, drawn on arrival; null when none can be upgraded. */
  spotlight: string | null;
  spotlightSold: boolean;
  draftSold: boolean;
  targetedSold: boolean;
  /** A bought Draft's drawn spells, waiting for the pick; null when no pick is pending. */
  draftChoices: string[] | null;
}

/** This shop visit's Brush for sale (RULES.md §4, Brushes), drawn on arrival. */
export interface ShopBrush {
  brush: BrushId;
  sold: boolean;
}

/** This shop visit's Repaint options (RULES.md §4). Reset on every shop arrival. */
export interface ShopRepaint {
  /** The Spotlight color, drawn on arrival; null outside a shop. */
  spotlight: Color | null;
  spotlightSold: boolean;
  draftSold: boolean;
  /** A bought Draft Repaint's rolled colors, waiting for the pick (or a cancel); null when none is pending. */
  draftChoices: Color[] | null;
}

/** `map`: choosing the next node; `rest`: at a Rest node; `event`: at an Event node (map runs only). */
export type RunPhase = 'map' | 'battle' | 'reward' | 'shop' | 'rest' | 'event' | 'victory' | 'defeat';

/** The gold a won fight pays: its base, a bonus per color left in the pool, and interest on gold held. */
export interface VictoryGold {
  base: number;
  leftover: number;
  perColor: number;
  bonus: number;
  /** Gold held when the fight was won, before this fight's gold. */
  held: number;
  interest: number;
  interestRule: InterestRule;
  /** Golden Bristle's gold (RULES.md §4, Brushes); 0 without it. */
  brushGold: number;
  /** Fortune's gold (RULES.md §4, Paint Mastery); 0 without levels in it. */
  masteryGold: number;
  total: number;
}

export interface RunState {
  /**
   * The run's fights. A map run adds each one as its node is chosen (empty before the first); a run without a map draws them
   * all when it starts. In Endless each fight adds the next one.
   */
  stages: readonly StageDefinition[];
  /** The current (or last) fight in `stages`. */
  stageIndex: number;
  /** Where a map run is (RULES.md §4, Map); null for a run without a map. */
  route: RunRoute | null;
  /** In Endless the run stays won however it ends: `runWon` says whether it was, not this. */
  phase: RunPhase;
  /**
   * Set once the won run went on to Endless Mode (RULES.md §4), with the Endless steps cleared so far (fights won on a run
   * without a map); null before.
   */
  endless: { won: number } | null;
  hp: number;
  maxHp: number;
  gold: number;
  dice: DieDefinition[];
  diceCap: number;
  /** How many times each shop service was bought (drives price increases). `repaint`: repaints bought in shops; `upgrade`: spell upgrades bought in shops. */
  purchases: { repaint: number; cap: number; upgrade: number };
  /** Ids of the spells upgraded to their `+` form this run, in the order they were upgraded. */
  upgradedSpells: string[];
  /** The current fight; null outside the battle phase. */
  battle: BattleState | null;
  rewardOffers: RewardOption[];
  shopStock: ShopDieOffer[];
  shopUpgrades: ShopUpgrades;
  shopRepaint: ShopRepaint;
  /** What the run has done so far, rebuilt from its actions (for achievements, RULES.md §4). */
  stats: RunStats;
  /** The run's pet, kept all run; null without one. */
  pet: RunPet | null;
  /** Each Dirty face of `dice` with its color before the Stain (RULES.md §2, Sanctuary). */
  stains: StainRecord[];
  /** The Brushes the run owns, in the order it got them (RULES.md §4, Brushes). */
  brushes: BrushId[];
  /** This shop visit's Brush for sale; null outside a shop, or when the run has every Brush. */
  shopBrush: ShopBrush | null;
  /** The colors this run can master, drawn from its seed (`drawMasteryColors`), in the config's order; none without Mastery. */
  masteryColors: readonly CleanColor[];
  /** Drops counted toward Paint Mastery so far, by color (RULES.md §4); the levels are worked out from them (`masteryLevel`). */
  paintMastery: MasteryDrops;
  /** The id of each revive used so far, in order (RULES.md §4, Reviving). */
  revivesUsed: readonly string[];
}

// ---------- Achievements ----------

/** Counters over one fight; reset when a fight starts. */
export interface BattleStats {
  /** HP the player lost (not damage Block absorbed), from attacks, Poison, and Burn. */
  hpLost: number;
  mixes: number;
  /** Spells cast in their `+` form. */
  upgradedCasts: number;
  /** Burn stacks put on each enemy (by index) this player turn; reset when the next turn's dice roll. */
  burnThisTurn: number[];
  /** The enemies (by index) a damage effect of your spells hit this turn, blocked or not; reset like `burnThisTurn`. */
  spellHitThisTurn: number[];
  /** Every color mixed this fight, once each. */
  colorsMixed: Color[];
  /** Dirty faces cleaned by each spell cast in its `+` form, by spell id (an Echo Cast copy counts as the spell it copies). */
  facesCleaned: Partial<Record<string, number>>;
}

/** Counters over a whole run. */
export interface RunStats {
  /** Turns played, over every fight: each turn's opening roll, never a Reroll's. */
  turns: number;
  /** Colors spent on spells or put into a mix, by color. */
  colorsSpent: Partial<Record<Color, number>>;
  mixes: number;
  /** Block the player gained, over every fight. */
  blockGained: number;
  /** Gold paid in shops (dice, repaints, heals, cap, upgrades). */
  shopGoldSpent: number;
  diceBought: number;
  capUpgrades: number;
  battle: BattleStats;
  /** What the run adds to the Journal. */
  tally: RunTally;
}

/** What the Journal counts (RULES.md §4, Journal): over one run, or over every run saved so far. */
export interface RunTally {
  /** Enemies met, by id: each enemy of a fight counts as the fight starts. */
  met: Readonly<Record<string, number>>;
  /** Enemies defeated, by id, whatever defeated them. */
  defeated: Readonly<Record<string, number>>;
  /** Spells cast, by id: a `+` cast counts for its spell, and Echo Cast for itself and the spell it copies. */
  casts: Readonly<Record<string, number>>;
  /** Mixes made, by the color they made (Prism Beetle's extra drops aren't mixes). */
  mixes: Readonly<Partial<Record<Color, number>>>;
  /** Gold gained after the run started, from any source. */
  gold: number;
  /** HP enemies lost, from any source (not what their Block soaked). */
  damage: number;
  /** Poison stacks put on enemies, from any source. */
  poison: number;
}

export type AchievementId =
  | 'tower_climber'
  | 'pure_light'
  | 'dark_abyss'
  | 'golden_touch'
  | 'master_of_the_spectrum'
  | 'full_roster'
  | 'workshop_completionist'
  | 'chroma_champion'
  | 'palette_overflow'
  | 'trial_by_fire'
  | 'toxic_overload'
  | 'double_trouble'
  | 'clean_slate'
  | 'untouchable'
  | 'by_a_thread'
  | 'fortress'
  | 'wanted_dead'
  | 'minimalist'
  | 'penny_pincher'
  | 'monochrome_obsession'
  | 'crimson_abstinence'
  | 'sapphire_abstinence'
  | 'emerald_abstinence'
  | 'primary_purist'
  | 'one_color_wonder'
  | 'the_hard_way'
  | 'glass_cannon'
  | 'broke_champion'
  | 'essence_millionaire'
  | 'arena_two_conqueror'
  | 'chroma_leviathan_slayer'
  | 'flame_forged_champion'
  | 'beyond_the_end'
  | 'daily_devotee'
  | 'daily_streak'
  | 'best_friends'
  | 'event_horizon'
  | 'tertiary_master'
  | 'spectrum_brewer'
  | 'mastery_initiate'
  | 'mastery_polymath'
  | 'amp_overload'
  | 'no_hands'
  | 'scared_stiff'
  | 'echo_master'
  | 'unstoppable_spikes'
  | 'pyro_chain'
  | 'inferno_engine'
  | 'hemorrhage'
  | 'bleed_out'
  | 'brush_collector'
  | 'jade_purifier'
  | 'dirty_die'
  | 'full_brush_case'
  | 'rainbow_touch';

/** The numbers achievements are checked against (`src/data/achievements.ts`). */
export interface AchievementGoals {
  /** Burn stacks on one enemy in one turn (Trial by Fire). */
  burnInTurn: number;
  /** Poison stacks on an enemy a Poison tick defeats (Toxic Overload). */
  poisonKill: number;
  /** Enemies one area spell defeats (Double Trouble). */
  areaKills: number;
  /** Poison + Burn one Cleanse removes (Clean Slate). */
  cleansed: number;
  /** Player Block at once (Fortress). */
  block: number;
  /** Bounty stacks on a defeated enemy (Wanted Dead). */
  bounty: number;
  /** Gold held when the run is won (Penny Pincher). */
  goldAtVictory: number;
  /** HP left when a fight is won (By a Thread). */
  hpAtVictory: number;
  /** Essence earned over every run (Essence Millionaire). */
  lifetimeEssence: number;
  /** The first Floor of Arena 2 (Arena 2 Challenger, Outsmarted). */
  arenaTwoFloor: number;
  /** The Endless step to clear: the end of the first Endless map (Beyond the Horizon). */
  endlessStep: number;
  /** Dailies won (Daily Ritual), and won in all (Dedicated Alchemist). */
  dailyWins: number;
  dailyWinsTotal: number;
  /** Mystery Events met in one finished run (Event Horizon). */
  events: number;
  /** Brushes owned at once (Master Brushwork), and every Brush there is (Full Brush Case). */
  brushes: number;
  allBrushes: number;
  /** The Tertiary colors: any one mixed (Tier 3 Alchemist), or all in one fight (Full Spectrum Brewer). */
  tertiaryColors: readonly TertiaryColor[];
  /** The spell whose `+` form must clean `facesCleaned` faces in one fight (Jade Cleanser). */
  cleaningSpell: string;
  facesCleaned: number;
  /** A base color's Mastery level (Color Adept). */
  baseMasteryLevel: number;
  /** How many colors must reach which Mastery level (Chromatic Scholar). */
  masteryColors: number;
  masteryLevel: number;
  /** Ignited enemies Burn defeats in one status step (Chain Reaction). */
  igniteKills: number;
  /** Burn ticks on one enemy in one status step (Wildfire Engine). */
  burnTicks: number;
  /** Bleed stacks on one enemy (Bloodletter). */
  bleed: number;
}

/** One face of one of the run's dice. */
export interface FaceTarget {
  dieIndex: number;
  faceIndex: number;
}

export interface RepaintTarget extends FaceTarget {
  color: Color;
}

export type RunAction =
  | { type: 'battle'; action: BattleAction }
  /** Leaves a finished fight: collects gold and moves to the reward pick (or ends the run). */
  | { type: 'continue' }
  /** On a lost fight, instead of `continue`: revives by the way `id` of `RunConfig.revives` and plays on (RULES.md §4, Reviving). */
  | { type: 'revive'; id: string }
  /** On the won final fight, instead of `continue`: the run is won, and goes on to its Reward and Endless Mode. */
  | { type: 'enterEndless' }
  /** Ends an Endless run, whatever it's in the middle of. */
  | { type: 'endRun' }
  /** `repaint`: the face a paint tube reward paints (its color comes from the offer). */
  | { type: 'chooseReward'; index: number; repaint?: FaceTarget }
  /** With `replaceIndex`, the bought die takes the place of that die; without it, it needs a free slot. */
  | { type: 'buyDie'; offerIndex: number; replaceIndex?: number }
  /** Paints one face to this visit's Spotlight color. */
  | { type: 'buySpotlightRepaint'; face: FaceTarget }
  /** Pays for a Draft Repaint: the run RNG rolls colors, and `pickDraftRepaint` or `cancelDraftRepaint` must follow. */
  | { type: 'buyDraftRepaint' }
  /** Paints one face to one of the Draft's rolled colors. */
  | { type: 'pickDraftRepaint'; target: RepaintTarget }
  /** Drops a bought Draft Repaint without painting (no refund). */
  | { type: 'cancelDraftRepaint' }
  | { type: 'buyHeal' }
  | { type: 'buyCapUpgrade' }
  /** Upgrades this visit's Spotlight spell. */
  | { type: 'buySpotlightUpgrade' }
  /** Pays for a Draft: the run RNG draws spells, and `pickDraftUpgrade` must follow. */
  | { type: 'buyDraftUpgrade' }
  | { type: 'pickDraftUpgrade'; attackId: string }
  /** Upgrades any spell that can still be upgraded. */
  | { type: 'buyTargetedUpgrade'; attackId: string }
  /** Buys this visit's Brush. */
  | { type: 'buyBrush' }
  | { type: 'leaveShop' }
  /** On the map: moves to a node of the next row (RULES.md §4, Map). */
  | { type: 'chooseNode'; nodeId: string }
  /** At a Rest node: heals a share of max HP. */
  | { type: 'restHeal' }
  /** At a Rest node: paints one face to the paint drawn on arrival. */
  | { type: 'restPolish'; face: FaceTarget }
  /**
   * At an Event node: takes choice `index`. `face` is the face a `paint` effect paints; `attackId` the spell a
   * chosen `upgrade` upgrades.
   */
  | { type: 'chooseEvent'; index: number; face?: FaceTarget; attackId?: string }
  /** At an Event node, its choice taken: back to the map. */
  | { type: 'leaveEvent' };

export type RunError =
  | ActionError
  | EventBlock
  | 'wrong_phase'
  | 'battle_not_over'
  /** This run has no such revive, or has used it up. */
  | 'no_revive'
  | 'not_enough_gold'
  | 'dice_cap_reached'
  | 'cap_max_reached'
  | 'already_full_hp'
  | 'sold_out'
  | 'not_upgradable'
  | 'no_draft_pending'
  | 'not_reachable'
  | 'draft_pending';

export type RunActionResult =
  | { ok: true; state: RunState; events: BattleEvent[] }
  | { ok: false; state: RunState; error: RunError };
