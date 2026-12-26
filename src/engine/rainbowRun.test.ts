import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_GOALS } from '../data/achievements';
import { paintTiersFor, RAINBOW_REPAINT_CHANCE } from '../data/colors';
import { dailyConfig } from '../data/daily';
import { EVENTS, RAINBOW_EVENT_CHANCE, SPILLMASTER } from '../data/events';
import { unlockedColorsFor, unlockedTertiariesFor, type FloorId } from '../data/floors';
import { runConfigFor } from '../data/run';
import { tutorialRunConfig } from '../data/tutorial';
import { runAchievements } from './achievements';
import { drawEvent, eventDefinition } from './events';
import { drawPaints, paintTier, repaintDice } from './paint';
import { createSeededRng } from './rng';
import { applyRunAction, createRun, runWon } from './run';
import { botAction, type BotOptions } from './testBot';
import { countingRng, fixedDie, noopRng, sequenceRng, testPet } from './testUtils';
import type { Color, Rng, RunAction, RunConfig, RunState } from './types';

// Getting Rainbow paint in a run (Milestone 30, RULES.md §4): repaint draws, the Spillmaster, Prismatic Touch, and the bot.

const cfg = runConfigFor('apprentice');
const dice = cfg.startingDice;
const FACE = { dieIndex: 0, faceIndex: 0 };

const fresh = (config: RunConfig = cfg): RunState => createRun(config, createSeededRng(1), 1).state;

function act(run: RunState, action: RunAction, config: RunConfig = cfg, rng: Rng = noopRng) {
  const result = applyRunAction(run, action, config, rng);
  if (!result.ok) throw new Error(`${action.type} failed: ${result.error}`);
  return result;
}

describe('the Rainbow roll of a repaint draw', () => {
  it('comes before the tier, and takes no other draw when it hits', () => {
    expect(drawPaints(dice, cfg, 1, sequenceRng([RAINBOW_REPAINT_CHANCE - 0.001]))).toEqual(['rainbow']);
    expect(drawPaints(dice, cfg, 1, sequenceRng([RAINBOW_REPAINT_CHANCE, 0, 0]))).toEqual(['red']);
    const rng = countingRng();
    drawPaints(dice, cfg, 1, rng);
    expect(rng.draws()).toBe(1);
  });

  it('draws nothing at a chance of 0: the same paints from the same draws as without Rainbow', () => {
    const off = { ...cfg, rainbowRepaintChance: 0 };
    const without = { ...off, paintTiers: off.paintTiers.filter((t) => t.tier !== 'mythic') };
    for (let seed = 1; seed <= 200; seed++) expect(drawPaints(dice, off, 3, createSeededRng(seed))).toEqual(drawPaints(dice, without, 3, createSeededRng(seed)));
    const rng = countingRng();
    drawPaints(dice, off, 1, rng);
    expect(rng.draws()).toBe(2); // the tier and the color
  });

  it('comes up about 5% of the time', () => {
    const rng = createSeededRng(3);
    let hits = 0;
    for (let i = 0; i < 20000; i++) if (drawPaints(dice, cfg, 1, rng)[0] === 'rainbow') hits++;
    expect(hits / 20000).toBeGreaterThan(0.044);
    expect(hits / 20000).toBeLessThan(0.056);
  });

  it('puts at most one Rainbow in a Draft, in any of its places', () => {
    const always = { ...cfg, rainbowRepaintChance: 1 };
    const places = new Set<number>();
    for (let seed = 1; seed <= 400; seed++) {
      expect(drawPaints(dice, always, 3, createSeededRng(seed)).filter((c) => c === 'rainbow')).toHaveLength(1);
      const draft = drawPaints(dice, cfg, 3, createSeededRng(seed));
      expect(new Set(draft).size).toBe(3);
      if (draft.includes('rainbow')) places.add(draft.indexOf('rainbow'));
    }
    expect(places).toEqual(new Set([0, 1, 2]));
  });

  it('does not roll while every face is Rainbow, but does for one last face', () => {
    const rng = countingRng();
    expect(drawPaints([fixedDie('rainbow')], cfg, 1, rng)).toEqual(['red']);
    expect(rng.draws()).toBe(2);
    expect(drawPaints([fixedDie('rainbow'), fixedDie('red')], cfg, 1, noopRng)).toEqual(['rainbow']);
  });

  it("doesn't stop every unlocked paint coming into play when none fits", () => {
    const onlyRed: RunConfig = { ...cfg, paintTiers: [{ tier: 'primary', weight: 60, colors: ['red'] }, { tier: 'mythic', weight: 0, colors: ['rainbow'] }] };
    expect(drawPaints([fixedDie('red')], onlyRed, 1, sequenceRng([0.5]))).toEqual(['red']);
  });

  it('is Mythic, whatever paints are unlocked, and can be painted on a face', () => {
    expect(paintTiersFor([]).find((t) => t.tier === 'mythic')).toEqual({ tier: 'mythic', weight: 0, colors: ['rainbow'] });
    expect(paintTier('rainbow', cfg)).toBe('mythic');
    expect(repaintDice(dice, { ...FACE, color: 'rainbow' }, cfg)![0]!.faces[0]).toBe('rainbow');
    expect(repaintDice([fixedDie('rainbow')], { ...FACE, color: 'rainbow' }, cfg)).toBeNull();
  });

  it('is off in the tutorial', () => {
    expect(tutorialRunConfig()).toMatchObject({ rainbowRepaintChance: 0, map: null });
  });
});

describe('the Spillmaster', () => {
  const others = EVENTS.map((e) => e.id);

  it('comes on his own roll, with Rainbow and no other draw', () => {
    const rng = countingRng();
    expect(drawEvent([], dice, cfg, rng)).toEqual({ id: 'spillmaster', paint: 'rainbow', result: null });
    expect(rng.draws()).toBe(1);
    expect(drawEvent([], dice, cfg, sequenceRng([RAINBOW_EVENT_CHANCE, 0, 0])).id).not.toBe('spillmaster');
    expect(eventDefinition(cfg, 'spillmaster')).toBe(SPILLMASTER);
  });

  it('comes about 5% of the time', () => {
    const rng = createSeededRng(4);
    let hits = 0;
    for (let i = 0; i < 20000; i++) if (drawEvent([], dice, cfg, rng).id === 'spillmaster') hits++;
    expect(hits / 20000).toBeGreaterThan(0.044);
    expect(hits / 20000).toBeLessThan(0.056);
  });

  it('never comes twice, even once every other event was met, and rolls nothing more', () => {
    const sure: RunConfig = { ...cfg, map: { ...cfg.map!, rareEvent: { event: SPILLMASTER, chance: 1 } } };
    const none: RunConfig = { ...cfg, map: { ...cfg.map!, rareEvent: null } };
    for (const seen of [['spillmaster'], ['spillmaster', ...others], [...others, 'spillmaster']]) {
      for (let seed = 1; seed <= 40; seed++) {
        const event = drawEvent(seen, dice, sure, createSeededRng(seed));
        expect(event.id).not.toBe('spillmaster');
        expect(event).toEqual(drawEvent(seen, dice, none, createSeededRng(seed)));
      }
    }
  });

  it('rolls nothing at a chance of 0, or while every face is Rainbow', () => {
    const none: RunConfig = { ...cfg, map: { ...cfg.map!, rareEvent: null } };
    const zero: RunConfig = { ...cfg, map: { ...cfg.map!, rareEvent: { event: SPILLMASTER, chance: 0 } } };
    const full = [fixedDie('rainbow')];
    for (let seed = 1; seed <= 40; seed++) {
      expect(drawEvent([], dice, zero, createSeededRng(seed))).toEqual(drawEvent([], dice, none, createSeededRng(seed)));
      expect(drawEvent([], full, cfg, createSeededRng(seed))).toEqual(drawEvent([], full, none, createSeededRng(seed)));
    }
  });

  it("leaves the other events' paint Secondary, even with Rainbow sure to come up", () => {
    const config: RunConfig = { ...cfg, rainbowRepaintChance: 1, map: { ...cfg.map!, rareEvent: null } };
    let painted = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const { paint } = drawEvent([], dice, config, createSeededRng(seed));
      if (paint && ++painted) expect(paintTier(paint, config)).toBe('secondary');
    }
    expect(painted).toBeGreaterThan(0);
  });

  it('paints one face Rainbow for free, and Leave meets him all the same', () => {
    const at = atEvent();
    const painted = act(at, { type: 'chooseEvent', index: 0, face: FACE }).state;
    expect(painted.dice[0]!.faces[0]).toBe('rainbow');
    expect(painted).toMatchObject({ gold: at.gold, hp: at.hp, maxHp: at.maxHp });
    const left = act(at, { type: 'chooseEvent', index: 1 }).state;
    expect(left).toMatchObject({ phase: 'map', dice: at.dice });
    expect(left.route!.seenEvents).toContain('spillmaster');
  });
});

/** A run standing at the Spillmaster. */
function atEvent(): RunState {
  const run = fresh();
  return { ...run, phase: 'event', route: { ...run.route!, event: { id: 'spillmaster', paint: 'rainbow', result: null }, seenEvents: ['spillmaster'] } };
}

/** A run in a shop with 100 gold, its Spotlight Rainbow, and `draftChoices` waiting. */
function inShop(draftChoices: Color[] | null = null): RunState {
  return { ...fresh(), phase: 'shop', gold: 100, shopRepaint: { spotlight: 'rainbow', spotlightSold: false, draftSold: draftChoices !== null, draftChoices } };
}

/** A run at a Reward whose third offer is a paint tube of `color`. */
function atReward(color: Color): RunState {
  return { ...fresh(), phase: 'reward', rewardOffers: [{ type: 'gold', amount: 1 }, { type: 'heal', amount: 1 }, { type: 'repaint', color }] };
}

function atRest(restPaint: Color): RunState {
  const run = fresh();
  return { ...run, phase: 'rest', route: { ...run.route!, restPaint } };
}

describe('Prismatic Touch', () => {
  const earns = (before: RunState, action: RunAction) => {
    const { state: after, events } = act(before, action);
    return runAchievements({ before, after, action, events }, cfg, ACHIEVEMENT_GOALS).includes('rainbow_touch');
  };

  it.each<[string, RunState, RunAction]>([
    ['a paint tube', atReward('rainbow'), { type: 'chooseReward', index: 2, repaint: FACE }],
    ['a Spotlight Repaint', inShop(), { type: 'buySpotlightRepaint', face: FACE }],
    ['a Draft Repaint', inShop(['blue', 'rainbow', 'green']), { type: 'pickDraftRepaint', target: { ...FACE, color: 'rainbow' } }],
    ['Polish', atRest('rainbow'), { type: 'restPolish', face: FACE }],
    ['the Spillmaster', atEvent(), { type: 'chooseEvent', index: 0, face: FACE }],
  ])('is earned with %s', (_, before, action) => {
    expect(earns(before, action)).toBe(true);
  });

  it('is not earned by another paint, by passing Rainbow up, or by a face that was Rainbow already', () => {
    expect(earns(atReward('white'), { type: 'chooseReward', index: 2, repaint: FACE })).toBe(false);
    expect(earns(atReward('rainbow'), { type: 'chooseReward', index: 0 })).toBe(false);
    expect(earns(inShop(['blue', 'rainbow', 'green']), { type: 'cancelDraftRepaint' })).toBe(false);
    expect(earns(atEvent(), { type: 'chooseEvent', index: 1 })).toBe(false);
    const had = atRest('white');
    const rainbow = had.dice.map((d, i) => (i === 1 ? { ...d, faces: d.faces.map((): Color => 'rainbow') } : d));
    expect(earns({ ...had, dice: rainbow }, { type: 'restPolish', face: FACE })).toBe(false);
  });
});

describe('the bot with Rainbow', () => {
  it('takes it wherever it is offered, when its spells lack a base paint', () => {
    // The Tank's dice are short of Red; the Apprentice's have enough of everything to start with.
    const tank = runConfigFor('tank');
    const own = (run: RunState): RunState => ({ ...run, dice: [...tank.startingDice] });
    expect(botAction(own(atReward('rainbow')), tank)).toMatchObject({ type: 'chooseReward', index: 2 });
    expect(botAction(own(inShop(['green', 'rainbow', 'blue'])), tank)).toMatchObject({ type: 'pickDraftRepaint', target: { color: 'rainbow' } });
    expect(botAction(own(atRest('rainbow')), tank)).toMatchObject({ type: 'restPolish' });
    expect(botAction(own(atEvent()), tank)).toMatchObject({ type: 'chooseEvent', index: 0 });
    expect(botAction({ ...own(inShop()), gold: 12 }, tank)).toMatchObject({ type: 'buySpotlightRepaint' });
  });

  it('names the color a Rainbow mix should make', () => {
    const blast = { id: 'blast', cost: { purple: 1 }, effects: [{ type: 'damage' as const, amount: 8 }] };
    const config = { ...cfg, battle: { ...cfg.battle, attacks: [blast] }, mastery: null };
    const fight = act(fresh(config), { type: 'chooseNode', nodeId: fresh(config).route!.map.rows[0]![0]!.id }, config).state;
    const run = { ...fight, battle: { ...fight.battle!, pool: ['red', 'rainbow'] as Color[] } };
    const action = botAction(run, config);
    expect(action).toMatchObject({ type: 'battle', action: { type: 'mix', output: 'purple' } });
    expect(act(run, action, config).state.battle!.pool).toEqual(['purple']);
  });

  it("doesn't count a Rainbow as a drop that feeds Hum", () => {
    // The same spell in Blue and in Red, Hum's favorite: only a real Red drop makes the second one better.
    const effects = [{ type: 'damage' as const, amount: 3 }];
    const attacks = [{ id: 'inBlue', cost: { blue: 1 }, effects }, { id: 'inRed', cost: { red: 1 }, effects }];
    const config = { ...cfg, battle: { ...cfg.battle, attacks }, mastery: null, pet: testPet('hum', { meterSize: 4, spellMultiplier: 2, stingHp: 2 }) };
    const start = fresh(config);
    const fight = act({ ...start, pet: { id: 'hum', favoriteColor: 'red' } }, { type: 'chooseNode', nodeId: start.route!.map.rows[0]![0]!.id }, config).state;
    const casts = (pool: Color[]) => botAction({ ...fight, battle: { ...fight.battle!, pool, enemies: fight.battle!.enemies.map((e) => ({ ...e, hp: 30, maxHp: 30 })) } }, config);
    expect(casts(['rainbow'])).toMatchObject({ action: { type: 'trigger', attackId: 'inBlue' } });
    expect(casts(['blue', 'red'])).toMatchObject({ action: { type: 'trigger', attackId: 'inRed' } });
  });
});

/** Plays a whole bot run, then plays its actions again from the same seed: both must end the same. */
function playTwice(config: RunConfig, seed: number, options: BotOptions = {}): { run: RunState; actions: RunAction[] } {
  const rng = createSeededRng(seed);
  let run = createRun(config, rng, seed).state;
  const actions: RunAction[] = [];
  while (run.phase !== 'victory' && run.phase !== 'defeat') {
    if (actions.length > 20000) throw new Error(`seed ${seed}: run never ended`);
    const action = botAction(run, config, options);
    run = act(run, action, config, rng).state;
    actions.push(action);
    expect(run.route!.seenEvents.filter((id) => id === 'spillmaster').length).toBeLessThanOrEqual(1);
  }
  const again = createSeededRng(seed);
  expect(actions.reduce((r, a) => act(r, a, config, again).state, createRun(config, again, seed).state)).toEqual(run);
  return { run, actions };
}

describe('whole runs with Rainbow', () => {
  /** A Floor as a player reaching it plays it, with Rainbow so likely that every run uses it. */
  const often = (config: RunConfig): RunConfig => ({
    ...config,
    rainbowRepaintChance: 0.5,
    map: { ...config.map!, rareEvent: { event: SPILLMASTER, chance: 0.5 } },
  });
  const onFloor = (floor: FloorId) => runConfigFor('apprentice', floor, unlockedColorsFor(floor - 1), [], null, unlockedTertiariesFor(floor - 1));
  const mixesRainbow = (a: RunAction) => a.type === 'battle' && a.action.type === 'mix' && a.action.colors.includes('rainbow');

  it.each([1, 5, 10] as const)('the bot finishes them on Floor %s, and they replay exactly', { timeout: 30000 }, (floor) => {
    for (let seed = 1; seed <= 4; seed++) playTwice(onFloor(floor), seed);
    const actions = [1, 2, 3, 4].flatMap((seed) => playTwice(often(onFloor(floor)), seed).actions);
    expect(actions.some(mixesRainbow)).toBe(true);
  });

  it('in Endless Mode', { timeout: 30000 }, () => {
    const config = often(runConfigFor('support'));
    let endless = 0;
    for (let seed = 1; seed <= 6 && endless < 2; seed++) {
      const { run } = playTwice(config, seed, { endless: true });
      if (runWon(run) && run.endless) endless++;
    }
    expect(endless).toBeGreaterThan(0);
  });

  it('in a daily', { timeout: 30000 }, () => {
    for (let seed = 1; seed <= 3; seed++) playTwice(dailyConfig(often(onFloor(3)), 'inkStorm'), seed);
  });
});

