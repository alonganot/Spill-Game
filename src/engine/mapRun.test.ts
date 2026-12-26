import { describe, expect, it } from 'vitest';
import { dailyConfig } from '../data/daily';
import { ECONOMY, ESSENCE } from '../data/economy';
import { MAP_RULES, MAP_SLOTS } from '../data/map';
import { runConfigFor } from '../data/run';
import { FLOOR_ORDER } from '../data/floors';
import { eventDefinition } from './events';
import { generateActMap, mapNode } from './map';
import { runEndlessEssence, runEssence } from './meta';
import { createSeededRng } from './rng';
import { applyRunAction, createRun, currentStage, nextNodes, onFinalFight, runLength, runStep, runWon } from './run';
import { botAction, type BotOptions } from './testBot';
import type { ActMap, EncounterSlot, MapNodeKind, RunAction, RunConfig, RunState, Rng } from './types';

const weak = (slots: readonly EncounterSlot[]) => slots.map((s) => ({ ...s, groups: s.groups.map((g) => g.map((e) => ({ ...e, maxHp: 1 }))) }));

/** The Apprentice's Floor 1 run with every enemy down to 1 HP, so the bot always wins (Endless's too). */
function easyConfig(): RunConfig {
  const cfg = runConfigFor('apprentice');
  return { ...cfg, encounters: weak(cfg.encounters), endless: { ...cfg.endless!, slots: weak(cfg.endless!.slots) } };
}

function act(run: RunState, action: RunAction, cfg: RunConfig, rng: Rng): RunState {
  const result = applyRunAction(run, action, cfg, rng);
  if (!result.ok) throw new Error(`${JSON.stringify(action)} failed: ${result.error}`);
  return result.state;
}

/** Plays with the bot until `stop` (or the run is over), keeping every action. */
function play(cfg: RunConfig, seed: number, stop: (run: RunState) => boolean = () => false, options: BotOptions = {}) {
  const rng = createSeededRng(seed);
  let run = createRun(cfg, rng, seed).state;
  const actions: RunAction[] = [];
  const visited: MapNodeKind[] = [];
  for (let guard = 0; guard < 50000 && run.phase !== 'victory' && run.phase !== 'defeat' && !stop(run); guard++) {
    const action = botAction(run, cfg, options);
    if (action.type === 'chooseNode') visited.push(mapNode(run.route!.map, action.nodeId)!.kind);
    run = act(run, action, cfg, rng);
    actions.push(action);
  }
  return { run, actions, visited, rng };
}

/** A one-row-per-kind map: row 1 a Fight, then the given kinds in order, ending on the Boss. */
function lineMap(actNumber: number, kinds: MapNodeKind[]): ActMap {
  const all: MapNodeKind[] = ['fight', ...kinds, 'boss'];
  return {
    act: actNumber,
    rows: all.map((kind, r) => [{ id: `a${actNumber}r${r + 1}n0`, row: r + 1, index: 0, kind, next: r + 1 < all.length ? [`a${actNumber}r${r + 2}n0`] : [] }]),
  };
}

/** A fresh run, on the map, with `map` in place of Act 1's and its last node `node` cleared. */
function onMap(cfg: RunConfig, map: ActMap, node: string | null = null): RunState {
  const run = createRun(cfg, createSeededRng(1), 1).state;
  return { ...run, route: { ...run.route!, map, node } };
}

describe('a map run starts', () => {
  it("opens Act 1's map on row 1, with no fight yet", () => {
    const cfg = runConfigFor('apprentice');
    const { state, events } = createRun(cfg, createSeededRng(5), 5);
    expect(state.phase).toBe('map');
    expect(state.battle).toBeNull();
    expect(state.stages).toEqual([]);
    expect(events).toEqual([]);
    expect(state.route).toMatchObject({ seed: 5, acts: 3, node: null, steps: 0 });
    expect(state.route!.map).toEqual(generateActMap(MAP_RULES, 5, 1));
    expect(nextNodes(state).map((n) => n.id)).toEqual(state.route!.map.rows[0]!.map((n) => n.id));
    expect(runStep(state)).toBe(0);
    expect(runLength(cfg)).toBe(27);
  });

  it('a run without a map (the tutorial) still starts its first fight', () => {
    const cfg = { ...runConfigFor('apprentice'), map: null };
    const { state } = createRun(cfg, createSeededRng(5));
    expect(state.phase).toBe('battle');
    expect(state.route).toBeNull();
    expect(state.stages).toHaveLength(cfg.encounters.length);
  });
});

describe('chooseNode', () => {
  const cfg = easyConfig();

  it('accepts only a node of the next row, and only on the map', () => {
    const run = createRun(cfg, createSeededRng(3), 3).state;
    const row2 = run.route!.map.rows[1]![0]!.id;
    expect(applyRunAction(run, { type: 'chooseNode', nodeId: row2 }, cfg, createSeededRng(3))).toMatchObject({ ok: false, error: 'not_reachable' });
    expect(applyRunAction(run, { type: 'chooseNode', nodeId: 'nowhere' }, cfg, createSeededRng(3))).toMatchObject({ ok: false, error: 'not_reachable' });
    const fight = act(run, { type: 'chooseNode', nodeId: run.route!.map.rows[0]![1]!.id }, cfg, createSeededRng(3));
    expect(applyRunAction(fight, { type: 'chooseNode', nodeId: row2 }, cfg, createSeededRng(3))).toMatchObject({ ok: false, error: 'wrong_phase' });
  });

  it("a Fight node draws its group from its row's slot and starts the fight", () => {
    const real = runConfigFor('apprentice');
    const run = createRun(real, createSeededRng(3), 3).state;
    const node = run.route!.map.rows[0]![0]!;
    const fight = act(run, { type: 'chooseNode', nodeId: node.id }, real, createSeededRng(3));
    expect(fight.phase).toBe('battle');
    expect(fight.route!.node).toBe(node.id);
    expect(fight.stages).toHaveLength(1);
    expect(real.encounters[MAP_SLOTS.fightByRow[0]!]!.groups).toContainEqual(currentStage(fight)!.enemies);
    expect(currentStage(fight)!.enemies).toHaveLength(1);
    expect(runStep(fight)).toBe(1);
  });

  it("an Elite node draws from the Act's elite slot and a Boss from its boss slot", () => {
    const real = runConfigFor('apprentice');
    const map = lineMap(2, ['elite', 'fight', 'fight', 'fight', 'rest']);
    const elite = act(onMap(real, map, 'a2r1n0'), { type: 'chooseNode', nodeId: 'a2r2n0' }, real, createSeededRng(2));
    expect(currentStage(elite)!.kind).toBe('elite');
    expect(real.encounters[MAP_SLOTS.perAct + MAP_SLOTS.elite]!.groups).toContainEqual(currentStage(elite)!.enemies);
    const boss = act(onMap(real, map, 'a2r6n0'), { type: 'chooseNode', nodeId: 'a2r7n0' }, real, createSeededRng(2));
    expect(currentStage(boss)!.kind).toBe('boss');
    expect(real.encounters[MAP_SLOTS.perAct + MAP_SLOTS.boss]!.groups).toContainEqual(currentStage(boss)!.enemies);
  });

  it('each node draws its own group, so over many seeds every group of a slot is met', () => {
    const real = runConfigFor('apprentice');
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const run = createRun(real, createSeededRng(seed), seed).state;
      for (const node of nextNodes(run)) {
        const fight = act(run, { type: 'chooseNode', nodeId: node.id }, real, createSeededRng(seed * 7 + node.index));
        seen.add(currentStage(fight)!.enemies.map((e) => e.id).join('+'));
      }
    }
    expect(seen.size).toBe(real.encounters[MAP_SLOTS.fightByRow[0]!]!.groups.length);
  });

  it('an Event node opens a Mystery Event; leaving it clears the step', () => {
    const run = onMap(cfg, lineMap(1, ['event', 'fight', 'fight', 'fight', 'rest']), 'a1r1n0');
    const at = act(run, { type: 'chooseNode', nodeId: 'a1r2n0' }, cfg, createSeededRng(2));
    expect(at.phase).toBe('event');
    expect(at.route!.event).toMatchObject({ result: null });
    expect(at.route!.seenEvents).toEqual([at.route!.event!.id]);
    const leave = eventDefinition(cfg, at.route!.event!.id).choices.findIndex((c) => c.id === 'leave');
    const index = leave >= 0 ? leave : 0;
    let after = act(at, { type: 'chooseEvent', index }, cfg, createSeededRng(3));
    if (after.phase === 'event') after = act(after, { type: 'leaveEvent' }, cfg, createSeededRng(3));
    expect(after.phase).toBe('map');
    expect(after.route).toMatchObject({ node: 'a1r2n0', steps: 1, event: null });
  });

  it("a won fight goes Reward, then a shop, then the map, clearing the fight's step once", () => {
    const run = onMap(cfg, lineMap(1, ['fight', 'event', 'fight', 'fight', 'rest']), 'a1r1n0');
    const rng = createSeededRng(2);
    let state = act({ ...run, gold: 100 }, { type: 'chooseNode', nodeId: 'a1r2n0' }, cfg, rng);
    while (state.phase === 'battle') state = act(state, botAction(state, cfg), cfg, rng);
    expect(state.phase).toBe('reward');
    expect(state.route).toMatchObject({ node: 'a1r2n0', steps: 1 });
    const shop = act({ ...state, hp: 5 }, { type: 'chooseReward', index: 0 }, cfg, rng);
    expect(shop.phase).toBe('shop');
    expect(shop.rewardOffers).toEqual([]);
    expect(shop.shopStock.length).toBeGreaterThan(0);
    expect(shop.shopRepaint.spotlight).not.toBeNull();
    expect(runStep(shop)).toBe(2);
    const bought = act(shop, { type: 'buyHeal' }, cfg, rng);
    const left = act(bought, { type: 'leaveShop' }, cfg, rng);
    expect(left.phase).toBe('map');
    expect(left.route).toMatchObject({ node: 'a1r2n0', steps: 1 });
    expect(left.shopStock).toEqual([]);
    expect(nextNodes(left).map((n) => n.id)).toEqual(['a1r3n0']);
  });
});

describe('a Rest node', () => {
  const cfg = easyConfig();
  const atRest = (hp: number) => {
    const run = onMap(cfg, lineMap(1, ['fight', 'rest', 'fight', 'fight', 'event']), 'a1r2n0');
    return act({ ...run, hp }, { type: 'chooseNode', nodeId: 'a1r3n0' }, cfg, createSeededRng(4));
  };

  it('draws a paint for Polish on arrival', () => {
    const rest = atRest(10);
    expect(rest.phase).toBe('rest');
    expect(rest.route!.restPaint).not.toBeNull();
    expect(applyRunAction(rest, { type: 'leaveShop' }, cfg, createSeededRng(4))).toMatchObject({ ok: false, error: 'wrong_phase' });
  });

  it('Heal restores 30% of max HP, rounded up, and clears the step', () => {
    const rest = atRest(10);
    const healed = act(rest, { type: 'restHeal' }, cfg, createSeededRng(4));
    expect(healed.hp).toBe(10 + Math.ceil(rest.maxHp * ECONOMY.rest.healShare));
    expect(healed.phase).toBe('map');
    expect(healed.route).toMatchObject({ steps: 1, restPaint: null });
    expect(act(atRest(rest.maxHp - 1), { type: 'restHeal' }, cfg, createSeededRng(4)).hp).toBe(rest.maxHp);
  });

  it("Polish paints one face to the drawn paint, Dirty faces included, and refuses a face it wouldn't change", () => {
    const rest = atRest(10);
    const paint = rest.route!.restPaint!;
    const face = rest.dice[0]!.faces.findIndex((c) => c !== paint);
    const polished = act(rest, { type: 'restPolish', face: { dieIndex: 0, faceIndex: face } }, cfg, createSeededRng(4));
    expect(polished.dice[0]!.faces[face]).toBe(paint);
    expect(polished.phase).toBe('map');
    expect(polished.route!.steps).toBe(1);
    const dirty = { ...rest, dice: rest.dice.map((d, i) => (i === 0 ? { ...d, faces: d.faces.map((c, f) => (f === 0 ? ('dirty' as const) : c)) } : d)) };
    expect(act(dirty, { type: 'restPolish', face: { dieIndex: 0, faceIndex: 0 } }, cfg, createSeededRng(4)).dice[0]!.faces[0]).toBe(paint);
    const same = rest.dice[0]!.faces.findIndex((c) => c === paint);
    if (same >= 0) expect(applyRunAction(rest, { type: 'restPolish', face: { dieIndex: 0, faceIndex: same } }, cfg, createSeededRng(4)).ok).toBe(false);
    expect(applyRunAction(rest, { type: 'restPolish', face: { dieIndex: 9, faceIndex: 0 } }, cfg, createSeededRng(4))).toMatchObject({ ok: false, error: 'invalid_target' });
  });
});

describe('moving through the Acts', () => {
  const cfg = easyConfig();

  it("a Boss's Reward leads to a shop, and leaving it to the next Act's map", () => {
    const { run } = play(cfg, 8, (r) => r.phase === 'reward' && r.route!.map.act === 1 && mapNode(r.route!.map, r.route!.node!)!.kind === 'boss');
    expect(run.route!.steps).toBe(9);
    const shop = act(run, { type: 'chooseReward', index: 0 }, cfg, createSeededRng(8));
    expect(shop.phase).toBe('shop');
    expect(shop.route!.map.act).toBe(1);
    const next = act(shop, { type: 'leaveShop' }, cfg, createSeededRng(8));
    expect(next.phase).toBe('map');
    expect(next.route!.map).toEqual(generateActMap(MAP_RULES, 8, 2));
    expect(next.route!.node).toBeNull();
    expect(next.route!.steps).toBe(9);
    expect(runStep(next)).toBe(9);
  });

  it('a won run clears all 27 steps, its last a Boss, with a fight on every fight node and a shop after every Reward', () => {
    for (const seed of [1, 2, 3]) {
      const { run, visited, actions } = play(cfg, seed);
      expect(run.phase).toBe('victory');
      expect(runWon(run)).toBe(true);
      expect(run.route!.steps).toBe(27);
      expect(visited).toHaveLength(27);
      expect(visited.filter((k) => k === 'boss')).toHaveLength(3);
      expect(run.stages).toHaveLength(visited.filter((k) => k === 'fight' || k === 'elite' || k === 'boss').length);
      // Every won fight but the final Boss has a Reward, then a shop, then the map: no node is chosen in between.
      const rewards = actions.filter((a) => a.type === 'chooseReward').length;
      expect(rewards).toBe(run.stages.length - 1);
      expect(actions.filter((a) => a.type === 'leaveShop')).toHaveLength(rewards);
      let since: string | null = null;
      for (const a of actions) {
        if (a.type === 'chooseReward') since = 'reward';
        else if (a.type === 'leaveShop') {
          expect(since).toBe('reward');
          since = null;
        } else if (a.type === 'chooseNode') expect(since).toBeNull();
      }
    }
  });

  it('only the last Act\'s Boss is the final fight', () => {
    const { run } = play(cfg, 4, (r) => r.phase === 'battle' && r.battle!.phase === 'victory' && mapNode(r.route!.map, r.route!.node!)!.kind === 'boss');
    expect(run.route!.map.act).toBe(1);
    expect(onFinalFight(run)).toBe(false);
    const final = play(cfg, 4, (r) => r.phase === 'battle' && r.route!.map.act === 3 && mapNode(r.route!.map, r.route!.node!)!.kind === 'boss').run;
    expect(onFinalFight(final)).toBe(true);
  });

  it('the bot finishes a run through the map on every Floor (win or lose), and only loses in a fight', () => {
    for (const floor of FLOOR_ORDER) {
      const real = runConfigFor('apprentice', floor);
      const { run } = play(real, 11 + floor);
      expect(['victory', 'defeat'], `Floor ${floor}`).toContain(run.phase);
      if (run.phase === 'defeat') expect(run.route!.steps).toBeLessThan(27);
    }
  }, 60_000); // Ten whole runs, a shop after every fight.

  it('a daily runs through the map too, and ends at the final Boss', () => {
    const daily = dailyConfig(easyConfig(), 'thinCanvas');
    expect(daily.endless).toBeNull();
    const { run } = play(daily, 20260101, () => false, { endless: true });
    expect(run.phase).toBe('victory');
    expect(run.route!.steps).toBe(27);
    expect(run.endless).toBeNull();
  });
});

describe('the same seed, the same run', () => {
  it('gives the same maps and replays its actions exactly', () => {
    const cfg = runConfigFor('apprentice');
    const first = play(cfg, 77);
    const rng = createSeededRng(77);
    let run = createRun(cfg, rng, 77).state;
    for (const action of first.actions) run = act(run, action, cfg, rng);
    expect(run).toEqual(first.run);
  });

  it("the maps don't depend on what the player does", () => {
    const cfg = easyConfig();
    const a = play(cfg, 9, (r) => r.route!.map.act === 2).run;
    const run = createRun(cfg, createSeededRng(9), 9).state;
    const other = act(run, { type: 'chooseNode', nodeId: nextNodes(run).at(-1)!.id }, cfg, createSeededRng(123));
    expect(other.route!.map).toEqual(createRun(cfg, createSeededRng(9), 9).state.route!.map);
    expect(a.route!.map).toEqual(generateActMap(MAP_RULES, 9, 2));
  });
});

describe('Essence by steps', () => {
  const cfg = easyConfig();

  it('a won run pays for all 27 steps', () => {
    const { run } = play(cfg, 2);
    const essence = runEssence(run, cfg, ESSENCE, false)!;
    expect(essence.steps).toBe(27);
    expect(essence.fromSteps).toBe(27 * ESSENCE.perStep);
    expect(essence.victory).toBe(ESSENCE.victoryBonus);
  });

  it('a lost run pays for the steps cleared before the fight it lost, whatever the path', () => {
    const { run } = play(cfg, 2, (r) => r.route!.steps >= 9 && r.phase === 'battle' && r.battle!.phase === 'player');
    const steps = run.route!.steps;
    expect(steps).toBeLessThan(27);
    const lost = { ...run, phase: 'defeat' as const, hp: 0, battle: null };
    const essence = runEssence(lost, cfg, ESSENCE, false)!;
    expect(essence.steps).toBe(steps);
    expect(essence.fromSteps).toBe(steps * ESSENCE.perStep);
    expect(essence.victory).toBe(0);
  });
});

describe('Endless on the map', () => {
  const cfg = easyConfig();

  it('goes on to a new map every 9 steps, from step 28, counting Endless steps', () => {
    const { run } = play(cfg, 6, (r) => r.route!.steps >= 27 + 9 + 2 && r.phase === 'map', { endless: true });
    expect(run.endless).toEqual({ won: run.route!.steps - 27 });
    expect(run.route!.map).toEqual(generateActMap(MAP_RULES, 6, 5));
    expect(runWon(run)).toBe(true);
  });

  it("enters Endless at step 27, through the final Boss's Reward and a shop, so its first node is step 28", () => {
    const reward = play(cfg, 6, (r) => r.endless !== null && r.phase === 'reward', { endless: true }).run;
    expect(reward.route!.map.act).toBe(3);
    expect(act(reward, { type: 'chooseReward', index: 0 }, cfg, createSeededRng(6)).phase).toBe('shop');
    const { run } = play(cfg, 6, (r) => r.endless !== null && r.phase === 'map', { endless: true });
    expect(run.route!.steps).toBe(27);
    expect(run.endless).toEqual({ won: 0 });
    expect(run.route!.map.act).toBe(4);
    const next = act(run, { type: 'chooseNode', nodeId: nextNodes(run)[0]!.id }, cfg, createSeededRng(6));
    expect(runStep(next)).toBe(28);
  });

  it("draws Endless's fights through the map's slots, toughened for their Endless step, a Boss for more", () => {
    const real = runConfigFor('apprentice');
    const base: RunState = { ...onMap(real, lineMap(5, ['fight', 'fight', 'fight', 'fight', 'rest']), 'a5r1n0'), endless: { won: 8 } };
    const fight = act(base, { type: 'chooseNode', nodeId: 'a5r2n0' }, real, createSeededRng(1));
    const groups = real.endless!.slots[MAP_SLOTS.fightByRow[1]!]!.groups;
    const enemy = currentStage(fight)!.enemies[0]!;
    const plain = groups.flat().find((e) => e.id === enemy.id)!;
    expect(enemy.maxHp).toBe(Math.round(plain.maxHp * (1 + 9 * real.endless!.hpPerFight)));
    const boss = act({ ...base, route: { ...base.route!, node: 'a5r6n0' } }, { type: 'chooseNode', nodeId: 'a5r7n0' }, real, createSeededRng(1));
    const bossEnemy = currentStage(boss)!.enemies.reduce((a, b) => (b.maxHp > a.maxHp ? b : a));
    const bossPlain = real.endless!.slots[MAP_SLOTS.boss]!.groups.flat().find((e) => e.id === bossEnemy.id)!;
    expect(bossEnemy.maxHp).toBe(Math.round(bossPlain.maxHp * (1 + (9 + real.endless!.bossExtraSteps) * real.endless!.hpPerFight)));
  });

  it("ending Endless counts a won fight's step, and pays per Endless step", () => {
    const { run, rng } = play(cfg, 6, (r) => r.endless !== null && r.endless.won === 3 && r.phase === 'battle' && r.battle!.phase === 'victory', { endless: true });
    const ended = act(run, { type: 'endRun' }, cfg, rng);
    expect(ended.endless).toEqual({ won: 4 });
    expect(ended.route!.steps).toBe(31);
    expect(runEndlessEssence(ended, cfg, ESSENCE, false)).toMatchObject({ steps: 4, fromSteps: 4 * ESSENCE.perStep });
  });
});
