import { calculateGoldInterest, type AttackDefinition, type BattleAction, type BattleState, type Color, type EnemyIntent, type RunAction } from '../engine';
import { ATTACKS } from '../data/attacks';
import { STATUS_CONFIG } from '../data/balance';
import { t } from '../i18n';
import { ECONOMY } from '../data/economy';
import { MASTERY_DRAW, MASTERY_THRESHOLDS } from '../data/mastery';
import {
  TUTORIAL_BLOB,
  TUTORIAL_BLOB_INDEX,
  TUTORIAL_ENEMY,
  TUTORIAL_GOLD,
  TUTORIAL_SLIME_INDEX,
  tutorialRunConfig,
} from '../data/tutorial';
import type { Shortcut, ShortcutMove } from './shortcuts';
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
  spotlightRepaintPrice: ECONOMY.shop.spotlightRepaintPrice,
  draftRepaintPrice: ECONOMY.shop.draftRepaintPrice,
  draftRepaintChoices: ECONOMY.shop.draftRepaintChoices,
  spotlightPrice: ECONOMY.shop.spotlightPrice,
  draftPrice: ECONOMY.shop.draftPrice,
  draftChoices: ECONOMY.shop.draftChoices,
  targetedPrice: ECONOMY.shop.targetedPrice,
  // Paint Mastery: how many colors a run masters, and the drops a level takes by tier.
  masteryColors: Object.values(MASTERY_DRAW).reduce((sum, n) => sum + n, 0),
  masteryBase: MASTERY_THRESHOLDS.base,
  masterySecondary: MASTERY_THRESHOLDS.secondary,
  masteryTertiary: MASTERY_THRESHOLDS.tertiary,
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

/**
 * The tutorial's script (Issue #23): twenty-one steps narrated by The Erasure over the
 * practice run in `src/data/tutorial.ts` (the practice fight, then a reward and a shop). Pure, so it's tested without a DOM.
 * Info steps explain something and wait for Next; action steps allow exactly one
 * kind of battle action and walk the player through it one click at a time.
 */

/**
 * The `data-tutorial` values on battle elements the tutorial can point at:
 * `dice`, `pool`, `chip:<i>`, `bowl`, `bowl-slot:<i>`, `bowl-result`, `spell:<id>`,
 * `slot:<id>:<i>`, `cast:<id>`, `mix-tag:<id>`, `intent:<i>`, `spellbook`, `end-turn`,
 * `enemy:<i>` (an enemy's card), `target:<i>` (tap to aim at that enemy), `player` (the player's card);
 * after the fight `mastery-gain` (the Victory popup's Mastery block), `mastery-progress` (the top bar's Mastery chip) and
 * `mastery-list` (the list it opens), `reward:<i>` (a reward card that can be picked), `shop`, `shop-dice`, `shop-services`, `shop-repaint`,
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
  'mastery-gain',
  'mastery-progress',
  'mastery-list',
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
  /** The Spellbook is open. */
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
    | 'mastery-gain'
    | 'mastery-progress'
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
  /** What it says instead when no drop of the won fight counted for Mastery. */
  uncountedLine?: string;
  /** What it says when the player does something else. */
  nudge: string;
  /** The battle actions allowed on an action step; finishing one moves on. */
  allows?: ActionMatcher;
  /** The spell this step is about, and the enemy to aim it at if that matters: what the keyboard may pick. */
  spell?: { id: string; target?: number };
  /** After the fight: the run actions allowed (continue, reward picks, shop purchases). */
  allowsRun?: (action: RunAction) => boolean;
  /** After the fight: the run action that finishes this step. */
  advancesOn?: (action: RunAction) => boolean;
  /** An explain-only step with no Next: something on screen (a popup's button) moves it on. */
  noNext?: boolean;
  /** The Victory popup's Continue only presses Next here: the guide has more to say about the popup. */
  continueIsNext?: boolean;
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
  const masteryParams = { colors: N.masteryColors, base: N.masteryBase, secondary: N.masterySecondary, tertiary: N.masteryTertiary };
  // Lines are getters, so they're read in the language that's current when shown.
  return [
    {
      id: 'dice-pool',
      kind: 'info',
      get line() { return t('tutorial.dicePool.line'); },
      get nudge() { return t('tutorial.dicePool.nudge'); },
      targets: () => ({ click: null, lit: ['dice', 'pool'] }),
    },
    {
      id: 'cast-ember',
      kind: 'action',
      get line() { return t('tutorial.castEmber.line'); },
      get nudge() { return t('tutorial.castEmber.nudge'); },
      allows: castOf('ember', SLIME),
      spell: { id: 'ember', target: SLIME },
      targets: (bench) => aimedCastTargets('ember', SLIME, bench),
    },
    {
      id: 'intent',
      kind: 'info',
      get line() { return t('tutorial.intent.line', { slimeHit: N.slimeHit, blobHit: N.blobHit }); },
      get nudge() { return t('tutorial.intent.nudge'); },
      targets: () => ({ click: null, lit: [`intent:${SLIME}`, `intent:${BLOB}`] }),
    },
    {
      id: 'aim',
      kind: 'action',
      get line() { return t('tutorial.aim.line', { blobHp: N.blobHp }); },
      get nudge() { return t('tutorial.aim.nudge'); },
      allows: castOf('ember', BLOB),
      spell: { id: 'ember', target: BLOB },
      targets: (bench) => aimedCastTargets('ember', BLOB, bench),
    },
    {
      id: 'cast-ripple',
      kind: 'action',
      get line() {
        const params = { block: N.rippleBlock, slimeHit: N.slimeHit };
        return N.rippleBlock >= N.slimeHit ? t('tutorial.castRipple.lineEnough', params) : t('tutorial.castRipple.line', params);
      },
      get nudge() { return t('tutorial.castRipple.nudge'); },
      allows: castOf('ripple'),
      spell: { id: 'ripple' },
      targets: (bench) => castTargets('ripple', bench),
    },
    {
      id: 'cast-thorn',
      kind: 'action',
      get line() { return t('tutorial.castThorn.line', { poison: N.thornPoison, count: N.poisonDecay }); },
      get nudge() { return t('tutorial.castThorn.nudge'); },
      allows: castOf('thorn', SLIME),
      spell: { id: 'thorn', target: SLIME },
      targets: (bench) => aimedCastTargets('thorn', SLIME, bench),
    },
    {
      id: 'end-turn',
      kind: 'action',
      get line() { return t('tutorial.endTurn.line'); },
      get nudge() { return t('tutorial.endTurn.nudge'); },
      allows: (a) => a.type === 'endTurn',
      targets: () => ({ click: 'end-turn', lit: [] }),
    },
    {
      id: 'block-poison',
      kind: 'info',
      get line() {
        const params = { poison: N.thornPoison, count: N.poisonLeft };
        return N.rippleBlock >= N.slimeHit ? t('tutorial.blockPoison.lineAte', params) : t('tutorial.blockPoison.lineSoftened', params);
      },
      get nudge() { return t('tutorial.blockPoison.nudge'); },
      targets: () => ({ click: null, lit: ['enemy:0', 'player'] }),
    },
    {
      id: 'mix-hints',
      kind: 'info',
      get line() { return t('tutorial.mixHints.line'); },
      get bookLine() { return t('tutorial.mixHints.bookLine'); },
      get nudge() { return t('tutorial.mixHints.nudge'); },
      targets: () => ({ click: null, lit: ['mix-tag:steamBurst', 'spellbook'] }),
    },
    {
      id: 'mix',
      kind: 'action',
      get line() { return t('tutorial.mix.line'); },
      get nudge() { return t('tutorial.mix.nudge'); },
      allows: isMixOf('red', 'blue'),
      // Splash starts from the same mix, but the Purple is for Steam Burst.
      spell: { id: 'steamBurst' },
      targets: (bench) => mixTargets(bench, ['red', 'blue']),
    },
    {
      id: 'cast-steam',
      kind: 'action',
      get line() { return t('tutorial.castSteam.line'); },
      get nudge() { return t('tutorial.castSteam.nudge'); },
      allows: castOf('steamBurst'),
      spell: { id: 'steamBurst' },
      targets: (bench) => castTargets('steamBurst', bench),
    },
    {
      id: 'finish',
      kind: 'free',
      get line() { return t('tutorial.finish.line'); },
      nudge: '',
      targets: () => ({ click: null, lit: [] }),
    },
    // After the fight: the Victory popup, the free reward, and the shop.
    {
      id: 'victory',
      kind: 'info',
      continueIsNext: true,
      get line() {
        return t('tutorial.victory.line', {
          winGold: N.winGold,
          leftoverGold: N.leftoverGold,
          interestPerStep: N.interestPerStep,
          interestStep: N.interestStep,
          interestMax: N.interestMax,
          loan: N.loan,
          loanInterest: N.loanInterest,
        });
      },
      get nudge() { return t('tutorial.victory.nudge'); },
      targets: () => ({ click: null, lit: [] }),
    },
    {
      id: 'mastery-gain',
      kind: 'info',
      noNext: true,
      get line() { return t('tutorial.masteryGain.line', masteryParams); },
      get uncountedLine() { return t('tutorial.masteryGain.lineNone', masteryParams); },
      get nudge() { return t('tutorial.victory.nudge'); },
      allowsRun: (a) => a.type === 'continue',
      advancesOn: (a) => a.type === 'continue',
      targets: () => ({ click: null, lit: ['mastery-gain'] }),
    },
    {
      id: 'mastery-progress',
      kind: 'info',
      get line() { return t('tutorial.masteryProgress.line'); },
      get nudge() { return t('tutorial.masteryProgress.nudge'); },
      targets: () => ({ click: null, lit: ['mastery-progress', 'mastery-list'] }),
    },
    {
      id: 'reward',
      kind: 'action',
      get line() {
        const params = { gold: N.rewardGold, heal: N.rewardHeal };
        return facts.upgradeAlwaysOffered ? t('tutorial.reward.lineUpgrade', params) : t('tutorial.reward.line', params);
      },
      get nudge() { return t('tutorial.reward.nudge'); },
      allowsRun: (a) => a.type === 'chooseReward',
      advancesOn: (a) => a.type === 'chooseReward',
      targets: () => ({ click: null, lit: REWARD_CARDS }),
    },
    {
      id: 'shop-dice',
      kind: 'info',
      get line() { return facts.slotsFull ? t('tutorial.shopDice.lineFull') : t('tutorial.shopDice.line'); },
      get nudge() { return t('tutorial.shopDice.nudge'); },
      targets: () => ({ click: null, lit: ['shop-dice'] }),
    },
    {
      id: 'shop-services',
      kind: 'info',
      get line() { return t('tutorial.shopServices.line', { healAmount: N.healAmount, healPrice: N.healPrice, capPrice: N.capPrice }); },
      get nudge() { return t('tutorial.shopServices.nudge'); },
      targets: () => ({ click: null, lit: ['shop-services'] }),
    },
    {
      id: 'shop-repaint',
      kind: 'info',
      get line() { return t('tutorial.shopRepaint.line', { spotlightPrice: N.spotlightRepaintPrice, draftPrice: N.draftRepaintPrice, count: N.draftRepaintChoices }); },
      get nudge() { return t('tutorial.shopRepaint.nudge'); },
      targets: () => ({ click: null, lit: ['shop-repaint'] }),
    },
    {
      id: 'shop-upgrades',
      kind: 'info',
      get line() {
        return t('tutorial.shopUpgrades.line', {
          spotlightPrice: N.spotlightPrice,
          draftPrice: N.draftPrice,
          draftChoices: N.draftChoices,
          targetedPrice: N.targetedPrice,
        });
      },
      get nudge() { return t('tutorial.shopUpgrades.nudge'); },
      targets: () => ({ click: null, lit: ['shop-upgrades'] }),
    },
    {
      id: 'shop-leave',
      kind: 'action',
      get line() { return t('tutorial.shopLeave.line'); },
      get nudge() { return t('tutorial.shopLeave.nudge'); },
      allowsRun: (a) => a.type !== 'battle' && a.type !== 'continue' && a.type !== 'chooseReward',
      advancesOn: (a) => a.type === 'leaveShop',
      targets: () => ({ click: 'leave-shop', lit: ['shop'] }),
    },
  ];
}

export const TUTORIAL_STEPS: readonly TutorialStep[] = tutorialSteps();

/** The step to show once the practice fight is won: the Victory popup's step. */
export const VICTORY_STEP = TUTORIAL_STEPS.findIndex((s) => s.id === 'victory');

const FREE_PLAY_STEP = TUTORIAL_STEPS.findIndex((s) => s.kind === 'free');

/** Whether the fight shows Paint Mastery (the counter, the rings, the chip): from free play on, so the scripted steps aren't crowded by it. */
export function masteryShown(index: number): boolean {
  return index >= FREE_PLAY_STEP;
}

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

/** What The Erasure says on `step` right now: its Spellbook line while the book is open, the ⚗-shortcut line on the mix, or its line for a win that `counted` nothing for Mastery. */
export function stepLine(step: TutorialStep, state: { bookOpen: boolean; shortcut: boolean; counted?: boolean }): string {
  if (state.bookOpen && step.bookLine) return step.bookLine;
  if (step.id === 'mix' && state.shortcut) return mixShortcutLine();
  if (state.counted === false && step.uncountedLine) return step.uncountedLine;
  return step.line;
}

/** Whether the step lets this battle action through. Info steps allow none; the last step allows all. */
export function stepAllows(step: TutorialStep, action: BattleAction): boolean {
  if (step.kind === 'free') return true;
  return step.allows?.(action) ?? false;
}

/**
 * Whether the step lets a keyboard shortcut through. Asked before the key does anything: by the time
 * `stepAllows` sees an action, a wrong key would already have paint in the bowl.
 */
export function stepAllowsShortcut(step: TutorialStep, move: ShortcutMove, bench: Pick<Bench, 'target'>): boolean {
  if (step.kind === 'free') return true;
  switch (move.shortcut) {
    case 'spellPrev':
    case 'spellNext':
      return step.spell !== undefined;
    case 'targetPrev':
    case 'targetNext':
      return step.spell?.target !== undefined && step.spell.target !== bench.target;
    case 'spell':
      if (!step.spell) return false;
      // With the cursor hidden, the press only shows it.
      return move.action === null || (move.spell === step.spell.id && stepAllows(step, move.action));
    case 'book':
      // The step that explains the Spellbook.
      return step.bookLine !== undefined;
    case 'endTurn':
    case 'armPet':
    case 'freeReroll':
      return move.action !== null && stepAllows(step, move.action);
  }
}

/** The shortcuts that press Next: Enter and Space. */
export const NEXT_SHORTCUTS: ReadonlySet<Shortcut> = new Set(['spell', 'endTurn']);

/** Whether the guide's bubble has a Next: on explain-only steps, except while the open Spellbook is being explained. */
export function stepHasNext(step: Pick<TutorialStep, 'kind' | 'noNext'>, bench: Pick<Bench, 'bookOpen'>): boolean {
  return step.kind === 'info' && !step.noNext && !bench.bookOpen;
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
export function mixShortcutLine(): string {
  return t('tutorial.mixShortcut');
}

/** What The Erasure says once its slime is beaten. */
export function tutorialFinalLine(): string {
  return t('tutorial.final');
}

/** What The Erasure says if the player somehow loses to the practice slime. */
export function tutorialDefeatLine(): string {
  return t('tutorial.defeat');
}

/** The closing words for how the practice fight ended. */
export function finaleLine(phase: 'victory' | 'defeat'): string {
  return phase === 'defeat' ? tutorialDefeatLine() : tutorialFinalLine();
}
