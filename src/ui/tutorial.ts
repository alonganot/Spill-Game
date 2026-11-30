import { calculateGoldInterest, type AttackDefinition, type BattleAction, type BattleState, type Color, type EnemyIntent, type RunAction } from '../engine';
import { ATTACKS } from '../data/attacks';
import { STATUS_CONFIG } from '../data/balance';
import { ECONOMY } from '../data/economy';
import {
  TUTORIAL_BLOB,
  TUTORIAL_BLOB_INDEX,
  TUTORIAL_ENEMY,
  TUTORIAL_GOLD,
  TUTORIAL_SLIME_INDEX,
  tutorialRunConfig,
} from '../data/tutorial';
import type { Staging } from './staging';

// The numbers the guide quotes come from the data, so a balance change can't make it lie.

/** The Block a spell gives. */
function blockOf(attack: AttackDefinition): number {
  return attack.effects.reduce((n, e) => (e.type === 'block' ? n + e.amount : n), 0);
}

/** The Poison stacks a spell applies. */
function poisonOf(attack: AttackDefinition): number {
  return attack.effects.reduce((n, e) => (e.type === 'poison' ? n + e.stacks : n), 0);
}

/** The damage an enemy's first intent deals, or 0 when it isn't an attack. */
function firstHit(intents: readonly EnemyIntent[]): number {
  const first = intents[0];
  return first?.type === 'attack' ? first.amount * (first.hits ?? 1) : 0;
}

/** What the tutorial's lines quote: Ripple's Block, Thorn's Poison, the enemies' first hits, and the Blob's HP. */
export const TUTORIAL_NUMBERS = {
  rippleBlock: blockOf(ATTACKS.ripple),
  thornPoison: poisonOf(ATTACKS.thorn),
  poisonLeft: Math.max(0, poisonOf(ATTACKS.thorn) - STATUS_CONFIG.poisonDecay),
  slimeHit: firstHit(TUTORIAL_ENEMY.intents),
  blobHit: firstHit(TUTORIAL_BLOB.intents),
  blobHp: TUTORIAL_BLOB.maxHp,
  poisonDecay: STATUS_CONFIG.poisonDecay,
  // After the fight: what the win pays (the practice fight is a normal one), the reward, and shop prices.
  winGold: ECONOMY.goldPerWin.normal,
  leftoverGold: ECONOMY.leftoverColorGold,
  interestStep: ECONOMY.interest.step,
  /** What holding exactly one interest step pays (the engine's own formula). */
  interestPerStep: calculateGoldInterest(ECONOMY.interest.step, ECONOMY.interest),
  interestMax: ECONOMY.interest.max,
  loan: TUTORIAL_GOLD,
  loanInterest: calculateGoldInterest(TUTORIAL_GOLD, ECONOMY.interest),
  rewardGold: ECONOMY.rewards.normal.gold,
  rewardHeal: ECONOMY.rewards.normal.heal,
  healPrice: ECONOMY.shop.healPrice,
  healAmount: ECONOMY.shop.healAmount,
  capPrice: ECONOMY.shop.capPrice,
  repaintPrice: ECONOMY.shop.repaintPrice,
  spotlightPrice: ECONOMY.shop.spotlightPrice,
  draftPrice: ECONOMY.shop.draftPrice,
  draftChoices: ECONOMY.shop.draftChoices,
  targetedPrice: ECONOMY.shop.targetedPrice,
};

const SLIME = TUTORIAL_SLIME_INDEX;
const BLOB = TUTORIAL_BLOB_INDEX;

/** The numbers the lines quote: `TUTORIAL_NUMBERS`, or stand-ins (tests render the lines with sentinels). */
export type TutorialNumbers = { [K in keyof typeof TUTORIAL_NUMBERS]: number };

/** Facts about the practice run the lines state, read from its config so they can't go stale either. */
export interface TutorialFacts {
  /** Every dice slot is taken, so buying a die in the shop means swapping one out. */
  slotsFull: boolean;
  /** The reward's third prize is always the Free Spell Upgrade (never a Free repaint). */
  upgradeAlwaysOffered: boolean;
}

const PRACTICE_RUN = tutorialRunConfig();

export const TUTORIAL_FACTS: TutorialFacts = {
  slotsFull: PRACTICE_RUN.startingDice.length >= PRACTICE_RUN.startingDiceCap,
  upgradeAlwaysOffered: PRACTICE_RUN.economy.upgradeRewardChance >= 1,
};

/** The reward cards (`reward:<i>`, only on cards that can be picked), at most three. */
const REWARD_CARDS: readonly Anchor[] = ['reward:0', 'reward:1', 'reward:2'];

const stacks = (n: number) => `${n} ${n === 1 ? 'stack' : 'stacks'}`;

/**
 * The tutorial's script (Issue #23): nineteen steps narrated by The Erasure over the
 * practice run in `src/data/tutorial.ts` (the practice fight, then a reward and a shop). Pure, so it's tested without a DOM.
 * Info steps explain something and wait for Next; action steps allow exactly one
 * kind of battle action and walk the player through it one click at a time.
 */

/**
 * The `data-tutorial` values on battle elements the tutorial can point at:
 * `dice`, `pool`, `chip:<i>`, `bowl`, `bowl-slot:<i>`, `bowl-result`, `spell:<id>`,
 * `slot:<id>:<i>`, `cast:<id>`, `mix-tag:<id>`, `intent:<i>`, `spellbook`, `end-turn`,
 * `enemy:<i>` (an enemy's card), `target:<i>` (tap to aim at that enemy), `player` (the player's card);
 * after the fight `reward:<i>` (a reward card that can be picked), `shop`, `shop-dice`, `shop-services`, `shop-repaint`,
 * `shop-upgrades`, and `leave-shop`.
 */
export type Anchor = string;

export const ANCHOR_KINDS = [
  'dice',
  'pool',
  'chip',
  'bowl',
  'bowl-slot',
  'bowl-result',
  'spell',
  'slot',
  'cast',
  'mix-tag',
  'intent',
  'spellbook',
  'end-turn',
  'enemy',
  'target',
  'player',
  'reward',
  'shop',
  'shop-dice',
  'shop-services',
  'shop-repaint',
  'shop-upgrades',
  'leave-shop',
] as const;

/** The workbench as the player sees it now: what the next click depends on. */
export interface Bench {
  pool: readonly Color[];
  staging: Staging;
  /** The chip lifted by a tap, waiting to be placed. */
  selectedChip: number | null;
  /** Spells cast themselves once their sockets fill (no Cast button). */
  autoCast: boolean;
  /** An action's beats are still playing. */
  playing: boolean;
  /** The Spellbook sheet is open. */
  bookOpen: boolean;
  /** The enemy single-target spells are aimed at. */
  target: number;
}

/**
 * Whether the guide's bubble shows. An explain-only step that follows an action
 * (the opening roll, the end-turn recap) waits for its beats to finish, so the
 * guide never describes what hasn't happened on screen yet.
 */
export function guideVisible(step: Pick<TutorialStep, 'kind'>, bench: Pick<Bench, 'playing'>): boolean {
  return !(step.kind === 'info' && bench.playing);
}

/** Where the spotlight goes: the one element to click (holo frame), and others left undimmed. */
export interface Targets {
  click: Anchor | null;
  lit: readonly Anchor[];
}

type ActionMatcher = (action: BattleAction) => boolean;

export interface TutorialStep {
  id:
    | 'dice-pool'
    | 'cast-ember'
    | 'intent'
    | 'aim'
    | 'cast-ripple'
    | 'cast-thorn'
    | 'end-turn'
    | 'block-poison'
    | 'mix-hints'
    | 'mix'
    | 'cast-steam'
    | 'finish'
    | 'victory'
    | 'reward'
    | 'shop-dice'
    | 'shop-services'
    | 'shop-repaint'
    | 'shop-upgrades'
    | 'shop-leave';
  kind: 'info' | 'action' | 'free';
  /** What The Erasure says. */
  line: string;
  /** What it says instead while the Spellbook is open on this step. */
  bookLine?: string;
  /** What it says when the player does something else. */
  nudge: string;
  /** The battle actions allowed on an action step; finishing one moves on. */
  allows?: ActionMatcher;
  /** After the fight: the run actions allowed (continue, reward picks, shop purchases). */
  allowsRun?: (action: RunAction) => boolean;
  /** After the fight: the run action that finishes this step. */
  advancesOn?: (action: RunAction) => boolean;
  /** An explain-only step with no Next: something on screen (a popup's button) moves it on. */
  noNext?: boolean;
  targets: (bench: Bench) => Targets;
}

/** Casting `attackId`; aimed at enemy `target` when given (a spell cast with no target aims at the first living enemy, the slime). */
const castOf =
  (attackId: string, target?: number): ActionMatcher =>
  (a) =>
    a.type === 'trigger' && a.attackId === attackId && (target === undefined || (a.target ?? SLIME) === target);

const isMixOf =
  (x: Color, y: Color): ActionMatcher =>
  (a) =>
    a.type === 'mix' && ((a.colors[0] === x && a.colors[1] === y) || (a.colors[0] === y && a.colors[1] === x));

/** One single-color spell: tap its empty socket (it fills from the pool), then Cast. */
function castTargets(attackId: string, bench: Bench): Targets {
  const staged = bench.staging.spells[attackId] ?? [];
  if (staged.length === 0) return { click: `slot:${attackId}:0`, lit: [] };
  // With Auto-cast the spell casts itself; nothing more to click.
  return bench.autoCast ? { click: null, lit: [`spell:${attackId}`] } : { click: `cast:${attackId}`, lit: [] };
}

/** A spell aimed at enemy `target`: tap that enemy to aim first if needed, then the socket and Cast. */
function aimedCastTargets(attackId: string, target: number, bench: Bench): Targets {
  return bench.target === target ? castTargets(attackId, bench) : { click: `target:${target}`, lit: [] };
}

/** The first pool chip of `color` that isn't staged anywhere yet. */
function freeChip(bench: Bench, color: Color): number {
  const staged = new Set([...bench.staging.bowl, ...Object.values(bench.staging.spells).flat()]);
  return bench.pool.findIndex((c, i) => c === color && !staged.has(i));
}

/**
 * Red + Blue in the bowl, one click at a time: lift a chip, drop it in the next
 * bowl slot, then tap the mixed result to keep it. The bowl stays lit while a chip
 * is the click target, so dragging it there works too.
 */
function mixTargets(bench: Bench, inputs: readonly [Color, Color]): Targets {
  const { bowl } = bench.staging;
  if (bowl.length >= 2) return { click: 'bowl-result', lit: [] };
  if (bench.selectedChip !== null) return { click: `bowl-slot:${bowl.length}`, lit: [] };
  const inBowl = bowl.map((i) => bench.pool[i]);
  const next = inputs.find((c) => !inBowl.includes(c)) ?? inputs[0];
  const chip = freeChip(bench, next);
  return chip < 0 ? { click: null, lit: ['bowl', 'pool'] } : { click: `chip:${chip}`, lit: ['bowl'] };
}

/**
 * The script, with every number taken from `N` and every fact about the practice run
 * from `facts`: nothing the guide says is typed in by hand.
 */
export function tutorialSteps(N: TutorialNumbers = TUTORIAL_NUMBERS, facts: TutorialFacts = TUTORIAL_FACTS): TutorialStep[] {
  return [
    {
      id: 'dice-pool',
      kind: 'info',
      line: "Ha! A new painter. Your dice roll paint into your pool, and paint you don't spend stays there for next turn. Not that it'll save you.",
      nudge: 'Patience. Listen first, then flail.',
      targets: () => ({ click: null, lit: ['dice', 'pool'] }),
    },
    {
      id: 'cast-ember',
      kind: 'action',
      line: 'Tap the empty socket on Ember to fill it with Red, then cast it. Go on, tickle my slime.',
      nudge: 'Tsk. Not that one. Ember, little painter.',
      allows: castOf('ember', SLIME),
      targets: (bench) => aimedCastTargets('ember', SLIME, bench),
    },
    {
      id: 'intent',
      kind: 'info',
      line: `See those? When your turn ends, my slime will hit you for ${N.slimeHit}, and my little Blob for ${N.blobHit}. Those signs below them always tell you what's coming.`,
      nudge: 'Read the threat first. I insist.',
      targets: () => ({ click: null, lit: [`intent:${SLIME}`, `intent:${BLOB}`] }),
    },
    {
      id: 'aim',
      kind: 'action',
      line: `Two of my minions, and your spells only hit one. Tap my Blob to aim at it (the Target tag follows your pick), then Ember it. It has ${N.blobHp} HP. Coward.`,
      nudge: 'Aim first: tap my Blob. Then Ember it.',
      allows: castOf('ember', BLOB),
      targets: (bench) => aimedCastTargets('ember', BLOB, bench),
    },
    {
      id: 'cast-ripple',
      kind: 'action',
      line: `Scared? Cast Ripple: ${N.rippleBlock} Block. Block soaks up hits before your HP does${
        N.rippleBlock >= N.slimeHit ? `, enough for my slime's ${N.slimeHit}` : ''
      }. Annoying.`,
      nudge: 'Ripple. The Blue one. Hide behind it while you can.',
      allows: castOf('ripple'),
      targets: (bench) => castTargets('ripple', bench),
    },
    {
      id: 'cast-thorn',
      kind: 'action',
      line: `Thorn puts ${N.thornPoison} Poison on my slime. Poison hurts at the end of every turn, as much as its stacks, then loses ${stacks(N.poisonDecay)}. It even ignores Block. Nasty little trick.`,
      nudge: 'Thorn. The Green one. Poison, painter.',
      allows: castOf('thorn', SLIME),
      targets: (bench) => aimedCastTargets('thorn', SLIME, bench),
    },
    {
      id: 'end-turn',
      kind: 'action',
      line: 'Out of paint? End your turn. Watch closely: Poison ticks first, then my slime strikes your Block.',
      nudge: 'Enough dawdling. End your turn.',
      allows: (a) => a.type === 'endTurn',
      targets: () => ({ click: 'end-turn', lit: [] }),
    },
    {
      id: 'block-poison',
      kind: 'info',
      line: `Hmph. My slime took ${N.thornPoison} from Poison and has ${stacks(N.poisonLeft)} left for next time. Your Block ${
        N.rippleBlock >= N.slimeHit ? 'ate the whole hit' : 'softened the hit'
      }, then faded: Block only lasts until your next turn. Unspent paint stays; Block doesn't.`,
      nudge: 'Look at the damage you did. Savor it. It won’t last.',
      targets: () => ({ click: null, lit: ['enemy:0', 'player'] }),
    },
    {
      id: 'mix-hints',
      kind: 'info',
      line: "That little ⚗ mark means you can brew this spell from the paint you've got. Every recipe is in your Spellbook. You'll need it. You'll still lose.",
      bookLine:
        "Snooping in my secrets? That's your Spellbook: every spell, what it costs, and what it does, with every mix recipe underneath. Tap a spell's ⚗ in here and I'll even fill your bowl for you. Close it when you're done gawking.",
      nudge: 'Eyes on the cauldron mark, please.',
      targets: () => ({ click: null, lit: ['mix-tag:steamBurst', 'spellbook'] }),
    },
    {
      id: 'mix',
      kind: 'action',
      line: 'Red and Blue make Purple. Put both in the bowl, then tap the Purple it brews.',
      nudge: 'Wrong pot, painter. Red and Blue, into the bowl.',
      allows: isMixOf('red', 'blue'),
      targets: (bench) => mixTargets(bench, ['red', 'blue']),
    },
    {
      id: 'cast-steam',
      kind: 'action',
      line: 'Now feed that Purple to Steam Burst. Damage AND Block. How cute.',
      nudge: 'Steam Burst. The one with the Purple socket.',
      allows: castOf('steamBurst'),
      targets: (bench) => castTargets('steamBurst', bench),
    },
    {
      id: 'finish',
      kind: 'free',
      line: "Still standing! Finish my slime… if you can. It still has Poison, so even ending your turn hurts it.",
      nudge: '',
      targets: () => ({ click: null, lit: [] }),
    },
    // After the fight: the Victory popup, the free reward, and the shop.
    {
      id: 'victory',
      kind: 'info',
      noNext: true,
      line: `Fine, you won. Every win pays gold: ${N.winGold} for the fight, ${N.leftoverGold} for each drop of paint you didn't use, and interest, +${N.interestPerStep} for every ${N.interestStep} gold you're holding (up to +${N.interestMax}). I lent you ${N.loan}, so that's +${N.loanInterest} right there. Don't get used to it. Continue.`,
      nudge: 'Press Continue. I have more to show you.',
      allowsRun: (a) => a.type === 'continue',
      advancesOn: (a) => a.type === 'continue',
      targets: () => ({ click: null, lit: [] }),
    },
    {
      id: 'reward',
      kind: 'action',
      line: `After every fight you pick ONE free reward: +${N.rewardGold} gold for the shop, a ${N.rewardHeal} HP heal (useless at full HP), or a third prize. That one is either a free spell upgrade (its + form for the rest of the run) or a free repaint, to recolor any face of any of your dice.${
        facts.upgradeAlwaysOffered ? " Today it's the upgrade." : ''
      } Choose wisely. Or don't.`,
      nudge: 'Pick a reward. Any of them. Hurry.',
      allowsRun: (a) => a.type === 'chooseReward',
      advancesOn: (a) => a.type === 'chooseReward',
      targets: () => ({ click: null, lit: REWARD_CARDS }),
    },
    {
      id: 'shop-dice',
      kind: 'info',
      line: `Then comes my shop. Dice for sale put new paint in your rolls.${
        facts.slotsFull
          ? ' Every slot of yours is full, so buying one means swapping out a die you have.'
          : ' A die goes in a free slot, or swaps out one you have.'
      }`,
      nudge: 'Browse first. Spend later.',
      targets: () => ({ click: null, lit: ['shop-dice'] }),
    },
    {
      id: 'shop-services',
      kind: 'info',
      line: `Services: patch up ${N.healAmount} HP for ${N.healPrice}g, or buy another dice slot (${N.capPrice}g) to carry another die. Slots get pricier every time. Of course they do.`,
      nudge: 'Read the price list, painter.',
      targets: () => ({ click: null, lit: ['shop-services'] }),
    },
    {
      id: 'shop-repaint',
      kind: 'info',
      line: `Your dice, face by face. Pick a face and repaint it a color you've unlocked: more of what you like, less of what you don't. ${N.repaintPrice}g, and it climbs.`,
      nudge: 'Look at your dice. They look back.',
      targets: () => ({ click: null, lit: ['shop-repaint'] }),
    },
    {
      id: 'shop-upgrades',
      kind: 'info',
      line: `Spell upgrades: the Spotlight (${N.spotlightPrice}g) is a cheap deal on one spell I pick, a Draft (${N.draftPrice}g) lets you choose from ${N.draftChoices}, and a Targeted upgrade (from ${N.targetedPrice}g) is any spell you like.`,
      nudge: 'Upgrades. Down there. Look.',
      targets: () => ({ click: null, lit: ['shop-upgrades'] }),
    },
    {
      id: 'shop-leave',
      kind: 'action',
      line: "Spend what you like, or save it: gold you hold pays interest after your next win. When you're done, leave my shop. Then the real climb begins.",
      nudge: 'Buy something, or leave. My patience is not for sale.',
      allowsRun: (a) => a.type !== 'battle' && a.type !== 'continue' && a.type !== 'chooseReward',
      advancesOn: (a) => a.type === 'leaveShop',
      targets: () => ({ click: 'leave-shop', lit: ['shop'] }),
    },
  ];
}

export const TUTORIAL_STEPS: readonly TutorialStep[] = tutorialSteps();

/** The step to show once the practice fight is won: the Victory popup's step. */
export const VICTORY_STEP = TUTORIAL_STEPS.findIndex((s) => s.id === 'victory');

/** The step after a battle action left the fight in `phase`: a win goes to the Victory popup's step. */
export function stepAfterBattle(index: number, phase: BattleState['phase']): number {
  return phase === 'victory' ? VICTORY_STEP : index;
}

/** Whether the step lets this run action (not a battle action) through. */
export function stepAllowsRun(step: TutorialStep, action: RunAction): boolean {
  return step.allowsRun?.(action) ?? false;
}

/** The step index after run action `action` was played on step `index`. */
export function stepAfterRunAction(index: number, action: RunAction): number {
  const step = TUTORIAL_STEPS[index];
  if (!step?.advancesOn?.(action)) return index;
  return Math.min(index + 1, TUTORIAL_STEPS.length - 1);
}

/** What The Erasure says on `step` right now: its Spellbook line while the book is open, or the ⚗-shortcut line on the mix. */
export function stepLine(step: TutorialStep, state: { bookOpen: boolean; shortcut: boolean }): string {
  if (state.bookOpen && step.bookLine) return step.bookLine;
  if (step.id === 'mix' && state.shortcut) return MIX_SHORTCUT_LINE;
  return step.line;
}

/** Whether the step lets this battle action through. Info steps allow none; the last step allows all. */
export function stepAllows(step: TutorialStep, action: BattleAction): boolean {
  if (step.kind === 'free') return true;
  return step.allows?.(action) ?? false;
}

/** The step index after `action` was played on step `index`. */
export function stepAfterAction(index: number, action: BattleAction): number {
  const step = TUTORIAL_STEPS[index];
  if (!step || step.kind !== 'action' || !stepAllows(step, action)) return index;
  return Math.min(index + 1, TUTORIAL_STEPS.length - 1);
}

/** The step index after Next on an info step. */
export function stepAfterNext(index: number): number {
  const step = TUTORIAL_STEPS[index];
  return step?.kind === 'info' ? Math.min(index + 1, TUTORIAL_STEPS.length - 1) : index;
}

/** Which corner of the window the guide's bubble sits in. */
export interface Dock {
  vertical: 'top' | 'bottom';
  horizontal: 'left' | 'right';
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The guide's footprint (sprite and bubble) and its margin from the window edge, in px; `h` until it's measured. */
const GUIDE_SIZE = { w: 500, h: 180, margin: 16 };
/** Below this width the bubble is a full-width strip (see tutorial.css). */
const DESKTOP_MIN = 900;

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * The corner where the guide covers the least of the spotlit elements, so it
 * never hides what it talks about. Ties keep the first corner tried, so the
 * bubble doesn't jump around: bottom right, bottom left, top right, top left.
 * `guideHeight` is the guide's measured height (long lines wrap taller).
 */
export function chooseDock(targets: readonly Box[], width: number, height: number, guideHeight?: number): Dock {
  const { margin } = GUIDE_SIZE;
  const w = width < DESKTOP_MIN ? width - margin * 2 : Math.min(GUIDE_SIZE.w, width - margin * 2);
  const h = guideHeight && guideHeight > 0 ? guideHeight : GUIDE_SIZE.h;
  const corners: Dock[] = [
    { vertical: 'bottom', horizontal: 'right' },
    { vertical: 'bottom', horizontal: 'left' },
    { vertical: 'top', horizontal: 'right' },
    { vertical: 'top', horizontal: 'left' },
  ];
  let best = corners[0]!;
  let bestCover = Infinity;
  for (const dock of corners) {
    const box: Box = {
      x: dock.horizontal === 'left' ? margin : width - margin - w,
      y: dock.vertical === 'top' ? margin : height - margin - h,
      w,
      h,
    };
    const cover = targets.reduce((sum, t) => sum + overlap(box, t), 0);
    if (cover < bestCover) {
      best = dock;
      bestCover = cover;
    }
  }
  return best;
}

/**
 * Whether the ⚗ tag just filled the bowl in one go: it was empty and now holds
 * both colors, with nothing lifted (placing chips by hand fills it one at a time).
 */
export function usedMixShortcut(prev: Pick<Bench, 'staging'>, next: Pick<Bench, 'staging' | 'selectedChip'>): boolean {
  return prev.staging.bowl.length === 0 && next.staging.bowl.length === 2 && next.selectedChip === null;
}

/**
 * The step after the ⚗ shortcut was used on step `index`: from the ⚗ hint it
 * skips ahead to the mix (the bowl is already full); otherwise it stays.
 */
export function stepAfterShortcut(index: number): number {
  return TUTORIAL_STEPS[index]?.id === 'mix-hints' ? index + 1 : index;
}

/** The mix step's line once the ⚗ shortcut has filled the bowl. */
export const MIX_SHORTCUT_LINE =
  "Oh, a shortcut-taker. Fine: tapping ⚗ drops the colors in the bowl for you. You can also drag paint in yourself, or tap a drop and then a bowl slot. Now tap the Purple it brewed.";

/** What The Erasure says once its slime is beaten. */
export const TUTORIAL_FINAL_LINE = "Beginner's luck. Come climb my tower, painter. I'll be waiting at the very top.";

/** What The Erasure says if the player somehow loses to the practice slime. */
export const TUTORIAL_DEFEAT_LINE =
  "Defeated. By the PRACTICE slime. The one I keep around so beginners feel good about themselves. I'm almost embarrassed for you. Almost. Want another go?";

/** The closing words for how the practice fight ended. */
export function finaleLine(phase: 'victory' | 'defeat'): string {
  return phase === 'defeat' ? TUTORIAL_DEFEAT_LINE : TUTORIAL_FINAL_LINE;
}
