import { describe, expect, it } from 'vitest';
import { applyAction, createBattle, type BattleAction, type BattleState } from '../engine';
import { tutorialBattleConfig, tutorialRng, tutorialRunConfig } from '../data/tutorial';
import { MASTERY_THRESHOLDS } from '../data/mastery';
import type { Shortcut, ShortcutMove } from './shortcuts';
import { EMPTY_STAGING } from './staging';
import {
  ANCHOR_KINDS,
  chooseDock,
  guideVisible,
  TUTORIAL_NUMBERS,
  finaleLine,
  masteryShown,
  mixShortcutLine,
  stepAfterBattle,
  stepAfterRunAction,
  stepAfterShortcut,
  stepAllowsRun,
  stepAllowsShortcut,
  stepHasNext,
  VICTORY_STEP,
  stepLine,
  TUTORIAL_FACTS,
  tutorialSteps,
  type TutorialFacts,
  type TutorialNumbers,
  type TutorialStep,
  tutorialDefeatLine,
  tutorialFinalLine,
  usedMixShortcut,
  stepAfterAction,
  stepAfterNext,
  stepAllows,
  TUTORIAL_STEPS,
  type Bench,
  type Targets,
} from './tutorial';

const ids = TUTORIAL_STEPS.map((s) => s.id);
const step = (id: (typeof ids)[number]) => TUTORIAL_STEPS[ids.indexOf(id)]!;

const bench = (over: Partial<Bench> = {}): Bench => ({
  pool: ['red', 'red', 'blue'],
  playing: false,
  bookOpen: false,
  target: 0,
  staging: EMPTY_STAGING,
  selectedChip: null,
  autoCast: false,
  ...over,
});

describe('tutorial script', () => {
  it('plays the whole practice fight, one allowed action at a time', () => {
    const config = tutorialBattleConfig();
    const rng = tutorialRng();
    let { state } = createBattle(config, rng);
    let index = 0;
    const act = (action: BattleAction): BattleState => {
      expect(stepAllows(TUTORIAL_STEPS[index]!, action), `${ids[index]} allows ${JSON.stringify(action)}`).toBe(true);
      const result = applyAction(state, action, config, rng);
      if (!result.ok) throw new Error(result.error);
      index = stepAfterAction(index, action);
      return result.state;
    };
    const next = () => (index = stepAfterNext(index));

    expect(ids[index]).toBe('dice-pool');
    next();
    state = act({ type: 'trigger', attackId: 'ember', target: 0 });
    expect(ids[index]).toBe('intent');
    next();
    // Aiming: Ember on the blob takes it down in one hit.
    expect(ids[index]).toBe('aim');
    state = act({ type: 'trigger', attackId: 'ember', target: 1 });
    expect(state.enemies[1]!.hp).toBe(0);
    // Block and Poison come before any mixing.
    expect(ids[index]).toBe('cast-ripple');
    state = act({ type: 'trigger', attackId: 'ripple', target: 0 });
    expect(state.player.block).toBe(4);
    expect(ids[index]).toBe('cast-thorn');
    state = act({ type: 'trigger', attackId: 'thorn', target: 0 });
    expect(state.enemies[0]!.statuses.poison).toBe(2);
    expect(ids[index]).toBe('end-turn');
    state = act({ type: 'endTurn' });
    expect(ids[index]).toBe('block-poison');
    next();
    expect(ids[index]).toBe('mix-hints');
    next();
    state = act({ type: 'mix', colors: ['blue', 'red'] });
    expect(ids[index]).toBe('cast-steam');
    state = act({ type: 'trigger', attackId: 'steamBurst', target: 0 });
    expect(ids[index]).toBe('finish');
    // Free play: any route that works is fine. Here the slime's last Poison stack finishes it.
    state = act({ type: 'trigger', attackId: 'ember', target: 0 });
    state = act({ type: 'endTurn' });
    expect(state.phase).toBe('victory');
    expect(ids[index]).toBe('finish');
  });

  it('teaches aiming: tap the blob first, then Ember it; Ember on the slime is refused there', () => {
    const aim = step('aim');
    expect(aim.targets(bench({ target: 0 }))).toEqual({ click: 'target:1', lit: [] });
    expect(aim.targets(bench({ target: 1 }))).toEqual({ click: 'slot:ember:0', lit: [] });
    expect(aim.targets(bench({ target: 1, staging: { bowl: [], spells: { ember: [0] } } }))).toEqual({ click: 'cast:ember', lit: [] });
    expect(stepAllows(aim, { type: 'trigger', attackId: 'ember', target: 1 })).toBe(true);
    expect(stepAllows(aim, { type: 'trigger', attackId: 'ember', target: 0 })).toBe(false);
    // The first Ember goes to the slime, not the blob.
    expect(stepAllows(step('cast-ember'), { type: 'trigger', attackId: 'ember', target: 1 })).toBe(false);
    expect(stepAllows(step('cast-ember'), { type: 'trigger', attackId: 'ember' })).toBe(true);
    // The intent step points at both enemies' intents.
    expect(step('intent').targets(bench())).toEqual({ click: null, lit: ['intent:0', 'intent:1'] });
  });

  it('explains the Spellbook if it is opened on the ⚗ step, and nowhere else', () => {
    const hints = step('mix-hints');
    expect(stepLine(hints, { bookOpen: false, shortcut: false })).toBe(hints.line);
    expect(stepLine(hints, { bookOpen: true, shortcut: false })).toBe(hints.bookLine);
    expect(hints.bookLine).toMatch(/Spellbook/);
    expect(stepLine(step('cast-ember'), { bookOpen: true, shortcut: false })).toBe(step('cast-ember').line);
    expect(stepLine(step('mix'), { bookOpen: false, shortcut: true })).toBe(mixShortcutLine());
  });

  it('teaches Block and Poison before any mixing', () => {
    const mix = ids.indexOf('mix-hints');
    for (const id of ['cast-ripple', 'cast-thorn', 'end-turn', 'block-poison'] as const) {
      expect(ids.indexOf(id), id).toBeLessThan(mix);
    }
    expect(step('block-poison').targets(bench())).toEqual({ click: null, lit: ['enemy:0', 'player'] });
  });

  it('refuses actions off the script, and every action on info steps', () => {
    expect(stepAllows(step('cast-ember'), { type: 'trigger', attackId: 'inferno' })).toBe(false);
    expect(stepAllows(step('cast-ember'), { type: 'endTurn' })).toBe(false);
    expect(stepAllows(step('mix'), { type: 'mix', colors: ['red', 'green'] })).toBe(false);
    expect(stepAllows(step('cast-steam'), { type: 'trigger', attackId: 'ember' })).toBe(false);
    expect(stepAllows(step('cast-ripple'), { type: 'trigger', attackId: 'thorn' })).toBe(false);
    expect(stepAllows(step('cast-thorn'), { type: 'endTurn' })).toBe(false);
    expect(stepAllows(step('end-turn'), { type: 'trigger', attackId: 'ember' })).toBe(false);
    for (const id of ['dice-pool', 'intent', 'block-poison', 'mix-hints'] as const) {
      expect(stepAllows(step(id), { type: 'trigger', attackId: 'ember' })).toBe(false);
      expect(stepAllows(step(id), { type: 'endTurn' })).toBe(false);
    }
    expect(stepAllows(step('finish'), { type: 'endTurn' })).toBe(true);
  });

  it('only moves on with the right input', () => {
    const cast = ids.indexOf('cast-ember');
    expect(stepAfterAction(cast, { type: 'trigger', attackId: 'inferno' })).toBe(cast);
    expect(stepAfterNext(cast)).toBe(cast);
    expect(stepAfterNext(0)).toBe(1);
    const last = TUTORIAL_STEPS.length - 1;
    expect(stepAfterAction(last, { type: 'endTurn' })).toBe(last);
  });

  it('points at Ember’s socket, then its Cast button (or nothing more with Auto-cast)', () => {
    const t = step('cast-ember').targets;
    expect(t(bench())).toEqual({ click: 'slot:ember:0', lit: [] });
    const staged = bench({ staging: { bowl: [], spells: { ember: [0] } } });
    expect(t(staged)).toEqual({ click: 'cast:ember', lit: [] });
    expect(t({ ...staged, autoCast: true })).toEqual({ click: null, lit: ['spell:ember'] });
  });

  it('walks the mix one click at a time: Red, a bowl slot, Blue, a bowl slot, the result', () => {
    const t = step('mix').targets;
    const pool = ['red', 'blue'] as const;
    expect(t(bench({ pool }))).toEqual({ click: 'chip:0', lit: ['bowl'] });
    expect(t(bench({ pool, selectedChip: 0 }))).toEqual({ click: 'bowl-slot:0', lit: [] });
    const oneIn = { bowl: [0], spells: {} };
    expect(t(bench({ pool, staging: oneIn }))).toEqual({ click: 'chip:1', lit: ['bowl'] });
    expect(t(bench({ pool, staging: oneIn, selectedChip: 1 }))).toEqual({ click: 'bowl-slot:1', lit: [] });
    expect(t(bench({ pool, staging: { bowl: [0, 1], spells: {} } }))).toEqual({ click: 'bowl-result', lit: [] });
    // Blue went in first: Red is next.
    expect(t(bench({ pool, staging: { bowl: [1], spells: {} } }))).toEqual({ click: 'chip:0', lit: ['bowl'] });
  });

  it('only ever names known anchors', () => {
    const benches = [
      bench(),
      bench({ selectedChip: 0 }),
      bench({ staging: { bowl: [0, 2], spells: {} } }),
      bench({ staging: { bowl: [], spells: { ember: [0], steamBurst: [2] } } }),
    ];
    for (const s of TUTORIAL_STEPS) {
      for (const b of benches) {
        const { click, lit }: Targets = s.targets(b);
        for (const anchor of [click, ...lit]) {
          if (anchor === null) continue;
          expect(ANCHOR_KINDS, `${s.id}: ${anchor}`).toContain(anchor.split(':')[0]);
        }
      }
      expect(s.line.length, s.id).toBeGreaterThan(0);
    }
  });
});

describe('chooseDock', () => {
  it('keeps the bubble off what it points at', () => {
    // A target in the bottom right sends it to the bottom left on a desktop window.
    expect(chooseDock([{ x: 1000, y: 800, w: 200, h: 60 }], 1280, 900)).toEqual({ vertical: 'bottom', horizontal: 'left' });
    // Targets along the whole bottom send it to the top.
    expect(chooseDock([{ x: 0, y: 700, w: 1280, h: 200 }], 1280, 900)).toEqual({ vertical: 'top', horizontal: 'right' });
  });

  it('stays bottom right when nothing is in the way', () => {
    expect(chooseDock([{ x: 20, y: 20, w: 100, h: 40 }], 1280, 900)).toEqual({ vertical: 'bottom', horizontal: 'right' });
  });

  it('on a phone, where the bubble is full width, only picks top or bottom', () => {
    expect(chooseDock([{ x: 300, y: 700, w: 60, h: 60 }], 375, 812).vertical).toBe('top');
    expect(chooseDock([{ x: 20, y: 40, w: 60, h: 60 }], 375, 812).vertical).toBe('bottom');
  });
});

describe('the ⚗ shortcut', () => {
  const staged = (bowl: number[], selectedChip: number | null = null) => ({ staging: { bowl, spells: {} }, selectedChip });

  it('is spotted when the bowl fills in one go, not when chips go in one by one', () => {
    expect(usedMixShortcut(staged([]), staged([0, 1]))).toBe(true);
    expect(usedMixShortcut(staged([]), staged([0]))).toBe(false);
    expect(usedMixShortcut(staged([0]), staged([0, 1]))).toBe(false);
    expect(usedMixShortcut(staged([0, 1]), staged([0, 1]))).toBe(false);
  });

  it('skips from the ⚗ hint straight to the mix, and stays put on the mix', () => {
    const hints = ids.indexOf('mix-hints');
    const mix = ids.indexOf('mix');
    expect(stepAfterShortcut(hints)).toBe(mix);
    expect(stepAfterShortcut(mix)).toBe(mix);
    expect(stepAfterShortcut(0)).toBe(0);
  });

  it('explains that dragging works too, then points at the brewed result', () => {
    expect(mixShortcutLine()).toMatch(/drag/i);
    expect(step('mix').targets(bench({ pool: ['red', 'blue'], staging: { bowl: [0, 1], spells: {} } }))).toEqual({
      click: 'bowl-result',
      lit: [],
    });
  });
});

describe('closing words', () => {
  it('mocks a loss instead of congratulating it', () => {
    expect(finaleLine('victory')).toBe(tutorialFinalLine());
    expect(finaleLine('defeat')).toBe(tutorialDefeatLine());
    expect(tutorialDefeatLine()).not.toBe(tutorialFinalLine());
  });
});

describe('guide timing', () => {
  it('holds an explain-only step until the beats before it finish', () => {
    expect(guideVisible(step('block-poison'), { playing: true })).toBe(false);
    expect(guideVisible(step('block-poison'), { playing: false })).toBe(true);
    expect(guideVisible(step('dice-pool'), { playing: true })).toBe(false);
    // Action steps keep showing what to do.
    expect(guideVisible(step('cast-ripple'), { playing: true })).toBe(true);
  });
});

describe('chooseDock with a measured guide', () => {
  it('avoids a target that only a tall bubble would cover', () => {
    // Target sits 250-300px above the bottom: clear of a 180px guide, covered by a 300px one.
    const target = [{ x: 900, y: 600, w: 300, h: 50 }];
    expect(chooseDock(target, 1280, 900)).toEqual({ vertical: 'bottom', horizontal: 'right' });
    expect(chooseDock(target, 1280, 900, 300)).toEqual({ vertical: 'bottom', horizontal: 'left' });
  });
});

describe('the numbers the guide quotes', () => {
  it('match what really happens in the practice fight', () => {
    const config = tutorialBattleConfig();
    const rng = tutorialRng();
    let { state } = createBattle(config, rng);
    const slimeHp = state.enemies[0]!.hp;
    const intent = config.enemies[0]!.intents[0]!;
    expect(intent.type === 'attack' && intent.amount).toBe(TUTORIAL_NUMBERS.slimeHit);
    for (const attackId of ['ripple', 'thorn']) {
      const result = applyAction(state, { type: 'trigger', attackId }, config, rng);
      if (!result.ok) throw new Error(result.error);
      state = result.state;
    }
    expect(state.player.block).toBe(TUTORIAL_NUMBERS.rippleBlock);
    expect(state.enemies[0]!.statuses.poison).toBe(TUTORIAL_NUMBERS.thornPoison);
    const ended = applyAction(state, { type: 'endTurn' }, config, rng);
    if (!ended.ok) throw new Error(ended.error);
    expect(slimeHp - ended.state.enemies[0]!.hp).toBe(TUTORIAL_NUMBERS.thornPoison);
    expect(ended.state.enemies[0]!.statuses.poison).toBe(TUTORIAL_NUMBERS.poisonLeft);
  });

  it('are the ones in the lines', () => {
    const { rippleBlock, thornPoison, slimeHit } = TUTORIAL_NUMBERS;
    expect(step('intent').line).toContain(`for ${slimeHit}`);
    expect(step('cast-ripple').line).toContain(`${rippleBlock} Block`);
    expect(step('cast-thorn').line).toContain(`${thornPoison} Poison`);
    expect(step('block-poison').line).toContain(`took ${thornPoison} from Poison`);
  });
});

describe('after the fight: reward and shop', () => {
  const at = (id: (typeof ids)[number]) => ids.indexOf(id);

  it('jumps to the Victory step when the fight is won, and nowhere on a loss', () => {
    const free = at('finish');
    expect(stepAfterBattle(free, 'victory')).toBe(VICTORY_STEP);
    expect(ids[VICTORY_STEP]).toBe('victory');
    expect(stepAfterBattle(free, 'defeat')).toBe(free);
    expect(stepAfterBattle(free, 'player')).toBe(free);
  });

  it('goes over the popup twice, gold then Mastery, before Continue leaves it, and shows the Mastery list before the reward', () => {
    expect(ids.slice(VICTORY_STEP, VICTORY_STEP + 4)).toEqual(['victory', 'mastery-gain', 'mastery-progress', 'reward']);
    expect(TUTORIAL_STEPS).toHaveLength(21);
    // On the gold, the popup's Continue only presses Next.
    expect(step('victory').continueIsNext).toBe(true);
    expect(stepAllowsRun(step('victory'), { type: 'continue' })).toBe(false);
    expect(stepAfterNext(at('victory'))).toBe(at('mastery-gain'));
    expect(step('mastery-gain').continueIsNext).toBeUndefined();
    expect(step('mastery-gain').targets(bench())).toEqual({ click: null, lit: ['mastery-gain'] });
    const progress = step('mastery-progress');
    expect(progress.targets(bench())).toEqual({ click: null, lit: ['mastery-progress', 'mastery-list'] });
    expect(stepAllowsRun(progress, { type: 'chooseReward', index: 0 })).toBe(false);
  });

  it('shows Mastery in the fight only from free play on', () => {
    expect(ids.filter((_, i) => !masteryShown(i)).at(-1)).toBe('cast-steam');
    expect(masteryShown(at('finish'))).toBe(true);
    expect(masteryShown(VICTORY_STEP)).toBe(true);
  });

  it('says what a level takes, and says so when the win counted nothing', () => {
    const gain = step('mastery-gain');
    const { masteryColors, masteryBase, masterySecondary, masteryTertiary } = TUTORIAL_NUMBERS;
    expect([masteryBase, masterySecondary, masteryTertiary]).toEqual([MASTERY_THRESHOLDS.base, MASTERY_THRESHOLDS.secondary, MASTERY_THRESHOLDS.tertiary]);
    const state = { bookOpen: false, shortcut: false };
    for (const counted of [true, false]) {
      const line = stepLine(gain, { ...state, counted });
      expect(line).toContain(`${masteryColors} Mastery colors`);
      expect(line).toContain(`${masteryBase} drops of a base color, ${masterySecondary} of a mixed one, or ${masteryTertiary} of a two-step mix`);
    }
    expect(stepLine(gain, { ...state, counted: true })).toBe(gain.line);
    expect(stepLine(gain, { ...state, counted: false })).toBe(gain.uncountedLine);
    expect(gain.uncountedLine).toMatch(/nothing that counts/);
    // Only that step has such a line.
    expect(stepLine(step('victory'), { ...state, counted: false })).toBe(step('victory').line);
  });

  it('walks Continue, the reward pick, the shop tour, and Leave shop', () => {
    let index = stepAfterNext(VICTORY_STEP);
    // The Victory popup's last step has no Next: its Continue moves on.
    expect(step('mastery-gain').noNext).toBe(true);
    expect(stepAllowsRun(TUTORIAL_STEPS[index]!, { type: 'chooseReward', index: 0 })).toBe(false);
    index = stepAfterRunAction(index, { type: 'continue' });
    expect(ids[index]).toBe('mastery-progress');
    index = stepAfterNext(index);
    expect(ids[index]).toBe('reward');
    expect(stepAllowsRun(TUTORIAL_STEPS[index]!, { type: 'leaveShop' })).toBe(false);
    index = stepAfterRunAction(index, { type: 'chooseReward', index: 2 });
    for (const id of ['shop-dice', 'shop-services', 'shop-repaint', 'shop-upgrades'] as const) {
      expect(ids[index]).toBe(id);
      expect(TUTORIAL_STEPS[index]!.kind).toBe('info');
      // The tour only explains: no buying yet.
      expect(stepAllowsRun(TUTORIAL_STEPS[index]!, { type: 'buyHeal' })).toBe(false);
      index = stepAfterNext(index);
    }
    expect(ids[index]).toBe('shop-leave');
    const leave = TUTORIAL_STEPS[index]!;
    // Buying is free-form; nothing but Leave shop moves on.
    for (const action of [{ type: 'buyHeal' }, { type: 'buyCapUpgrade' }, { type: 'buySpotlightUpgrade' }, { type: 'buyDie', offerIndex: 0 }] as const) {
      expect(stepAllowsRun(leave, action)).toBe(true);
      expect(stepAfterRunAction(index, action)).toBe(index);
    }
    expect(stepAllowsRun(leave, { type: 'leaveShop' })).toBe(true);
    expect(stepAllows(leave, { type: 'endTurn' })).toBe(false);
    expect(leave.targets(bench())).toEqual({ click: 'leave-shop', lit: ['shop'] });
  });

  it('quotes the win gold, the interest, and shop prices from the data', () => {
    const { winGold, interestStep, loan, loanInterest, healPrice, spotlightRepaintPrice, draftRepaintPrice } = TUTORIAL_NUMBERS;
    expect(step('victory').line).toContain(`${winGold}{coin} for the fight`);
    expect(step('victory').line).toContain(`every ${interestStep}{coin}`);
    expect(step('victory').line).toContain(`I lent you ${loan}{coin}, so that's +${loanInterest}{coin}`);
    expect(step('shop-services').line).toContain(`${healPrice}{coin}`);
    expect(step('shop-repaint').line).toContain(`${spotlightRepaintPrice}{coin}`);
    expect(step('shop-repaint').line).toContain(`${draftRepaintPrice}{coin}`);
  });
});

describe('no hand-typed numbers in what the guide says', () => {
  const linesOf = (steps: readonly TutorialStep[]) => steps.flatMap((s) => [s.line, s.bookLine ?? '', s.uncountedLine ?? '', s.nudge]);

  it('takes every number from the numbers it is given: rendered with sentinels, no other number appears', () => {
    // A distinct sentinel per field (none equal to a real value), so a literal typed into a line
    // can't pass by matching one of them.
    const keys = Object.keys(TUTORIAL_NUMBERS) as (keyof TutorialNumbers)[];
    const sentinels = Object.fromEntries(keys.map((k, i) => [k, 7001 + i])) as TutorialNumbers;
    const allowed = new Set(Object.values(sentinels).map(String));
    for (const facts of [TUTORIAL_FACTS, { slotsFull: !TUTORIAL_FACTS.slotsFull, upgradeAlwaysOffered: !TUTORIAL_FACTS.upgradeAlwaysOffered }]) {
      for (const line of linesOf(tutorialSteps(sentinels, facts))) {
        for (const number of line.match(/\d+/g) ?? []) {
          expect(allowed, `"${number}" in: ${line}`).toContain(number);
        }
      }
    }
  });

  it('has no numbers at all in its fixed lines', () => {
    for (const line of [mixShortcutLine(), tutorialFinalLine(), tutorialDefeatLine()]) {
      expect(line.match(/\d/), line).toBeNull();
    }
  });

  it('only says the slots are full, and that the upgrade is today’s prize, when the practice run says so', () => {
    const config = tutorialRunConfig();
    expect(TUTORIAL_FACTS.slotsFull).toBe(config.startingDice.length >= config.startingDiceCap);
    expect(TUTORIAL_FACTS.upgradeAlwaysOffered).toBe(config.economy.upgradeRewardChance >= 1);
    const lineOf = (facts: TutorialFacts, id: string) => tutorialSteps(TUTORIAL_NUMBERS, facts).find((s) => s.id === id)!.line;
    expect(lineOf({ slotsFull: true, upgradeAlwaysOffered: true }, 'shop-dice')).toMatch(/slot of yours is full/);
    expect(lineOf({ slotsFull: false, upgradeAlwaysOffered: true }, 'shop-dice')).not.toMatch(/full/);
    expect(lineOf({ slotsFull: true, upgradeAlwaysOffered: true }, 'reward')).toMatch(/Today it's the upgrade/);
    expect(lineOf({ slotsFull: true, upgradeAlwaysOffered: false }, 'reward')).not.toMatch(/Today/);
  });

  it('frames each reward card the player can pick', () => {
    expect(step('reward').targets(bench())).toEqual({ click: null, lit: ['reward:0', 'reward:1', 'reward:2'] });
  });

  it('explains the win pay, the reward (paint included), and shop prices with the live values', () => {
    const N = TUTORIAL_NUMBERS;
    expect(step('victory').line).toContain(`${N.leftoverGold}{coin} for each drop`);
    expect(step('victory').line).toContain(`+${N.interestPerStep}{coin} for every ${N.interestStep}{coin}`);
    expect(step('victory').line).toContain(`up to +${N.interestMax}{coin}`);
    expect(step('reward').line).toContain(`+${N.rewardGold} gold`);
    expect(step('reward').line).toContain(`${N.rewardHeal} HP heal`);
    expect(step('reward').line).toMatch(/free paint/);
    expect(step('shop-services').line).toContain(`${N.healAmount} HP for ${N.healPrice}{coin}`);
    expect(step('shop-services').line).toContain(`(${N.capPrice}{coin})`);
    expect(step('shop-upgrades').line).toContain(`choose from ${N.draftChoices}`);
    expect(step('cast-thorn').line).toContain(`loses ${N.poisonDecay} stack`);
  });
});

describe('the keyboard', () => {
  const ALL: readonly Shortcut[] = ['spellPrev', 'spellNext', 'targetPrev', 'targetNext', 'spell', 'endTurn', 'book', 'armPet', 'freeReroll'];
  /** A key with nothing under the cursor, and the action the key always plays. */
  const key = (shortcut: Shortcut): ShortcutMove => ({
    shortcut,
    spell: null,
    action: shortcut === 'endTurn' ? { type: 'endTurn' } : shortcut === 'armPet' ? { type: 'armPet', target: 0 } : shortcut === 'freeReroll' ? { type: 'freeReroll' } : null,
  });
  const cast = (spell: string, target = 0): ShortcutMove => ({ shortcut: 'spell', spell, action: { type: 'trigger', attackId: spell, target } });
  const mix = (spell: string, colors: ['red' | 'blue' | 'green', 'red' | 'blue' | 'green']): ShortcutMove => ({
    shortcut: 'spell',
    spell,
    action: { type: 'mix', colors },
  });
  const allowed = (id: (typeof ids)[number], target = 0) => ALL.filter((s) => stepAllowsShortcut(step(id), key(s), { target }));

  it('lets through only the keys each step needs', () => {
    const pick = ['spellPrev', 'spellNext'];
    const aim = ['targetPrev', 'targetNext'];
    expect(allowed('dice-pool')).toEqual([]);
    expect(allowed('cast-ember')).toEqual([...pick, 'spell']);
    expect(allowed('intent')).toEqual([]);
    expect(allowed('aim', 0)).toEqual([...pick, ...aim, 'spell']);
    expect(allowed('aim', 1)).toEqual([...pick, 'spell']);
    expect(allowed('cast-ripple')).toEqual([...pick, 'spell']);
    expect(allowed('cast-thorn')).toEqual([...pick, 'spell']);
    expect(allowed('end-turn')).toEqual(['endTurn']);
    expect(allowed('block-poison')).toEqual([]);
    expect(allowed('mix-hints')).toEqual(['book']);
    expect(allowed('mix')).toEqual([...pick, 'spell']);
    expect(allowed('cast-steam')).toEqual([...pick, 'spell']);
    expect(allowed('finish')).toEqual(ALL);
  });

  it('casts only the step’s spell, on its target', () => {
    const ok = (id: (typeof ids)[number], move: ShortcutMove) => stepAllowsShortcut(step(id), move, { target: 0 });
    expect(ok('cast-ember', cast('ember'))).toBe(true);
    expect(ok('cast-ember', cast('ripple'))).toBe(false);
    expect(ok('aim', cast('ember', 0))).toBe(false);
    expect(ok('aim', cast('ember', 1))).toBe(true);
    expect(ok('cast-steam', cast('steamBurst'))).toBe(true);
    expect(ok('end-turn', cast('ember'))).toBe(false);
  });

  it('refuses a mix that is not the step’s before any paint reaches the bowl', () => {
    const ok = (id: (typeof ids)[number], move: ShortcutMove) => stepAllowsShortcut(step(id), move, { target: 0 });
    expect(ok('cast-ember', mix('steamBurst', ['red', 'blue']))).toBe(false);
    expect(ok('mix', mix('steamBurst', ['red', 'blue']))).toBe(true);
    expect(ok('mix', mix('toxicTide', ['blue', 'green']))).toBe(false);
    // Splash needs the same Purple, which would then land on the wrong card.
    expect(ok('mix', mix('splash', ['red', 'blue']))).toBe(false);
    expect(ok('mix', cast('ember'))).toBe(false);
  });

  it('has a Next only on explain-only steps, and not over the open Spellbook or on the Victory popup’s last step', () => {
    expect(stepHasNext(step('dice-pool'), { bookOpen: false })).toBe(true);
    expect(stepHasNext(step('shop-dice'), { bookOpen: false })).toBe(true);
    expect(stepHasNext(step('mix-hints'), { bookOpen: true })).toBe(false);
    expect(stepHasNext(step('victory'), { bookOpen: false })).toBe(true);
    expect(stepHasNext(step('mastery-gain'), { bookOpen: false })).toBe(false);
    expect(stepHasNext(step('cast-ember'), { bookOpen: false })).toBe(false);
  });
});
