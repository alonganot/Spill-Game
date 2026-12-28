import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultRunConfig, runConfigFor } from '../data/run';
import { ECONOMY } from '../data/economy';
import { BASE_COLORS, TERTIARY_COLORS } from '../data/colors';
import { META_KEY } from './metaSave';

const files = import.meta.glob<string>('../../docs/steam/saves/*.json', { eager: true, query: '?raw', import: 'default' });
import {
  applyRunAction,
  createRun,
  createSeededRng,
  findRecipe,
  nextNodes,
  type BattleAction,
  type Rng,
  type RunAction,
  type RunState,
} from '../engine';
import { botAction } from '../engine/testBot';
import { CHARACTERS } from '../data/characters';
import { BASE_PALETTE } from '../data/floors';
import { rollSlots } from './rollSlots';
// A real v13 run from before the map (Milestone 22): the Steam boss save until Milestone 22.4 Stage 3.
import V13_RUN from './testdata/run-v13.json?raw';
// A real v14 run from before Jade (Milestone 23): the Steam boss save until Milestone 23 Stage 3.
import V14_RUN from './testdata/run-v14.json?raw';
// A real v15 run from before Bleed and Ignite (Milestone 27): the Steam boss save until Milestone 27 Stage 7.
import V15_RUN from './testdata/run-v15.json?raw';
// A real v16 run from before Rainbow (Milestone 30): the Steam boss save until Milestone 30 Stage 4.
import V16_RUN from './testdata/run-v16.json?raw';
// A real v17 run from before spells could keep Amped (Milestone 32): the Steam boss save until Milestone 32 Stage 1.
import V17_RUN from './testdata/run-v17.json?raw';
import {
  canRestart,
  clearRun,
  dailySetup,
  findRoll,
  loadRun,
  OLD_SAVE_KEYS,
  parseSave,
  petCleansIn,
  petUpgradesIn,
  replayRun,
  SAVE_KEY,
  saveRun,
  saveSetup,
  seededSetup,
  setupConfig,
  type RunSave,
  type RunSetup,
} from './runSave';

const config = defaultRunConfig();
/** The setup `config` is built from: the Apprentice on Floor 1 with every paint. */
const SETUP: RunSetup = { characterId: 'apprentice', floor: 1, unlockedColors: [...BASE_COLORS], unlockedDice: [], pet: null, unlockedTertiaries: [...TERTIARY_COLORS], rainbowUnlocked: true };

/** The first seed from 1 that `ok` accepts (a test's bot run of a certain kind). */
function firstSeed(ok: (seed: number) => boolean): number {
  for (let seed = 1; seed <= 100; seed++) if (ok(seed)) return seed;
  throw new Error('no seed found');
}

function pick<T>(items: readonly T[], rng: Rng): T {
  return items[Math.floor(rng() * items.length)]!;
}

/** A spread of actions for the current phase: mostly sensible, some that will fail. */
function candidateActions(run: RunState, rng: Rng): RunAction[] {
  const battle: BattleAction[] = [{ type: 'endTurn' }];
  if (run.battle) {
    const { pool } = run.battle;
    for (const attack of config.battle.attacks) battle.push({ type: 'trigger', attackId: attack.id });
    for (let i = 0; i < pool.length; i++) {
      for (let j = i + 1; j < pool.length; j++) {
        const [a, b] = [pool[i]!, pool[j]!];
        if (findRecipe(config.battle.recipes, a, b)) battle.push({ type: 'mix', colors: [a, b] });
      }
    }
  }
  const repaint = { dieIndex: 0, faceIndex: Math.floor(rng() * 6), color: pick(run.shopRepaint.draftChoices ?? BASE_COLORS, rng) };
  return [
    ...battle.map((action): RunAction => ({ type: 'battle', action })),
    { type: 'continue' },
    { type: 'chooseReward', index: Math.floor(rng() * 4), repaint: { dieIndex: repaint.dieIndex, faceIndex: repaint.faceIndex } },
    { type: 'buyDie', offerIndex: Math.floor(rng() * 2) },
    { type: 'buySpotlightRepaint', face: { dieIndex: repaint.dieIndex, faceIndex: repaint.faceIndex } },
    { type: 'buyDraftRepaint' },
    { type: 'pickDraftRepaint', target: repaint },
    { type: 'cancelDraftRepaint' },
    { type: 'buyHeal' },
    { type: 'buyCapUpgrade' },
    { type: 'buyBrush' },
    { type: 'leaveShop' },
    ...nextNodes(run).map((node): RunAction => ({ type: 'chooseNode', nodeId: node.id })),
    { type: 'chooseNode', nodeId: 'nowhere' },
    { type: 'restHeal' },
    { type: 'restPolish', face: { dieIndex: repaint.dieIndex, faceIndex: repaint.faceIndex } },
    ...[0, 1, 2].map((index): RunAction => ({
      type: 'chooseEvent',
      index,
      face: { dieIndex: repaint.dieIndex, faceIndex: repaint.faceIndex },
      attackId: pick(config.battle.attacks, rng).id,
    })),
    { type: 'leaveEvent' },
  ];
}

describe('replayRun', () => {
  it('accepts a free reroll (Luck), read back from storage and replayed', () => {
    const lucky: typeof config = { ...config, mastery: { ...config.mastery!, draw: { base: 6, secondary: 10, tertiary: 5 }, thresholds: { base: 1, secondary: 1, tertiary: 1 } }, startingDice: [{ id: 'violet', faces: ['violet'] }, ...config.startingDice] };
    const rng = createSeededRng(3);
    let run = createRun(lucky, rng, 3).state;
    const actions: RunAction[] = [];
    let rerolls = 0;
    for (let n = 0; n < 400 && rerolls === 0 && run.phase !== 'victory' && run.phase !== 'defeat'; n++) {
      const free: RunAction = { type: 'battle', action: { type: 'freeReroll' } };
      const tried = applyRunAction(run, free, lucky, rng);
      const action = tried.ok ? free : botAction(run, lucky);
      const result = tried.ok ? tried : applyRunAction(run, action, lucky, rng);
      if (!result.ok) throw new Error(result.error);
      if (tried.ok) rerolls++;
      run = result.state;
      actions.push(action);
    }
    expect(rerolls).toBe(1);
    const save = parseSave(JSON.stringify({ version: 18, ...SETUP, seed: 3, seeded: false, actions }));
    const replayed = replayRun(save!, lucky);
    expect(replayed?.run).toEqual(run);
    // The tray shows the free reroll's dice after a reload.
    expect(replayed?.lastRoll?.colors[0]).toBe('violet');
    // An older or broken save with a reroll it never had doesn't replay.
    expect(replayRun({ ...save!, actions: [...actions, ...Array<RunAction>(9).fill({ type: 'battle', action: { type: 'freeReroll' } })] }, lucky)).toBeNull();
  });

  it('rebuilds exactly the live run from its seed and successful actions', () => {
    let replays = 0;
    const phasesSeen = new Set<string>();
    let furthestStage = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const rng = createSeededRng(seed);
      // A separate rng chooses actions, so it never disturbs the game's rolls.
      const chooser = createSeededRng(seed * 7919);
      let run = createRun(config, rng, seed).state;
      const actions: RunAction[] = [];

      for (let n = 0; n < 600 && run.phase !== 'victory' && run.phase !== 'defeat'; n++) {
        const action = pick(candidateActions(run, chooser), chooser);
        const result = applyRunAction(run, action, config, rng);
        // Failed actions are rejected before any roll, so they are never saved.
        if (!result.ok) continue;
        run = result.state;
        actions.push(action);
        phasesSeen.add(run.phase);
        furthestStage = Math.max(furthestStage, run.stageIndex);

        if (actions.length % 10 === 0) {
          const replayed = replayRun({ version: 18, ...SETUP, seed, seeded: false, actions: [...actions] }, config);
          expect(replayed?.run).toEqual(run);
          replays++;
        }
      }
      const final = replayRun({ version: 18, ...SETUP, seed, seeded: false, actions }, config);
      expect(final?.run).toEqual(run);
      // The replayed rng carries on exactly where the live one is.
      expect(final?.rng()).toBe(rng());
    }
    expect(replays).toBeGreaterThan(50);
    // The random play gets far enough to cover rewards and the shop, not just fight 1.
    expect(phasesSeen).toContain('reward');
    expect(phasesSeen).toContain('shop');
    expect(phasesSeen).toContain('event');
    expect(furthestStage).toBeGreaterThanOrEqual(2);
  }, 30_000); // Many whole runs: the default 5 s is too short on a busy machine.

  it("recovers the current fight's latest roll, so a restored battle shows the dice as rolled", () => {
    const rng = createSeededRng(5);
    const choose: RunAction = { type: 'chooseNode', nodeId: nextNodes(createRun(config, createSeededRng(5), 5).state)[0]!.id };
    const started = applyRunAction(createRun(config, rng, 5).state, choose, config, rng);
    if (!started.ok) throw new Error(started.error);
    let run = started.state;
    let roll = started.events.find((e) => e.type === 'rolled');
    expect(roll).toBeDefined();
    const actions: RunAction[] = [choose];
    expect(replayRun({ version: 18, ...SETUP, seed: 5, seeded: false, actions }, config)?.lastRoll).toEqual(roll);

    // End a turn (a new roll), then cast a spell (no roll): the roll from the end of turn is kept.
    const endTurn: RunAction = { type: 'battle', action: { type: 'endTurn' } };
    const ended = applyRunAction(run, endTurn, config, rng);
    if (!ended.ok) throw new Error(ended.error);
    run = ended.state;
    actions.push(endTurn);
    roll = ended.events.find((e) => e.type === 'rolled');
    expect(roll).toBeDefined();
    const spell = config.battle.attacks.find((a) =>
      Object.entries(a.cost).every(([color, n]) => run.battle!.pool.filter((c) => c === color).length >= (n ?? 0)),
    );
    expect(spell).toBeDefined();
    if (spell) {
      const cast: RunAction = { type: 'battle', action: { type: 'trigger', attackId: spell.id, target: 0 } };
      const result = applyRunAction(run, cast, config, rng);
      if (!result.ok) throw new Error(result.error);
      expect(result.events.some((e) => e.type === 'rolled')).toBe(false);
      actions.push(cast);
    }
    expect(replayRun({ version: 18, ...SETUP, seed: 5, seeded: false, actions }, config)?.lastRoll).toEqual(roll);
  });

  it('has no roll outside a battle', () => {
    const rng = createSeededRng(1);
    let run = createRun(config, rng, 1).state;
    const actions: RunAction[] = [];
    expect(replayRun({ version: 18, ...SETUP, seed: 1, seeded: false, actions }, config)?.lastRoll).toBeNull();
    while (run.phase === 'map' || run.phase === 'battle') {
      const action = botAction(run, config);
      run = applyRunAction(run, action, config, rng).state;
      actions.push(action);
    }
    expect(run.phase).toBe('reward');
    expect(replayRun({ version: 18, ...SETUP, seed: 1, seeded: false, actions }, config)?.lastRoll).toBeNull();
  });

  it("replays a character run with that character's dice and HP", () => {
    const cfg = runConfigFor('tank');
    const rng = createSeededRng(11);
    let run = createRun(cfg, rng, 11).state;
    const actions: RunAction[] = [];
    for (let i = 0; i < 60 && run.phase !== 'victory' && run.phase !== 'defeat'; i++) {
      const action = botAction(run, cfg);
      const result = applyRunAction(run, action, cfg, rng);
      if (!result.ok) throw new Error(result.error);
      run = result.state;
      actions.push(action);
    }
    const save: RunSave = { version: 18, ...SETUP, characterId: 'tank', seed: 11, seeded: false, actions };
    const replayed = replayRun(save, setupConfig(saveSetup(save)));
    expect(replayed?.run).toEqual(run);
    expect(replayed?.run.maxHp).toBe(42);
  });

  it('replays a run with its own Floor, paints, and drawn fights', () => {
    const setup: RunSetup = { characterId: 'warrior', floor: 3, unlockedColors: BASE_PALETTE, unlockedDice: [], pet: null, unlockedTertiaries: [], rainbowUnlocked: false };
    const cfg = setupConfig(setup);
    expect(cfg).toEqual(runConfigFor('warrior', 3, BASE_PALETTE, [], null, [], false));
    const rng = createSeededRng(21);
    let run = createRun(cfg, rng, 21).state;
    const actions: RunAction[] = [];
    for (let i = 0; i < 80 && run.phase !== 'victory' && run.phase !== 'defeat'; i++) {
      const action = botAction(run, cfg);
      const result = applyRunAction(run, action, cfg, rng);
      if (!result.ok) throw new Error(result.error);
      run = result.state;
      actions.push(action);
    }
    const save: RunSave = { version: 18, ...setup, seed: 21, seeded: false, actions };
    expect(saveSetup(save)).toEqual(setup);
    const replayed = replayRun(save, setupConfig(saveSetup(save)));
    expect(replayed?.run).toEqual(run);
    expect(replayed?.run.route!.map).toEqual(createRun(cfg, createSeededRng(21), 21).state.route!.map);
  });

  it("keeps Quill's free upgrade from the last action, so a restored Reward still shows it", () => {
    const setup: RunSetup = { ...SETUP, pet: 'quill' };
    const cfg = setupConfig(setup);
    // Plays seeds with the bot until Quill upgrades a spell (after every 2nd fight won) at a Reward.
    for (let seed = 1; seed <= 30; seed++) {
      const rng = createSeededRng(seed);
      let run = createRun(cfg, rng, seed).state;
      const actions: RunAction[] = [];
      while (run.phase !== 'victory' && run.phase !== 'defeat' && actions.length < 400) {
        const action = botAction(run, cfg);
        const result = applyRunAction(run, action, cfg, rng);
        if (!result.ok) throw new Error(result.error);
        run = result.state;
        actions.push(action);
        if (run.phase !== 'reward') continue;
        const upgraded = petUpgradesIn(result.events);
        if (upgraded.length === 0) continue;
        expect(upgraded).toHaveLength(1);
        const replayed = replayRun({ version: 18, ...setup, seed, seeded: false, actions }, cfg);
        expect(replayed?.petUpgrades).toEqual(upgraded);
        expect(replayed?.run.upgradedSpells).toContain(upgraded[0]);
        // Picking the reward moves on: the notice is gone.
        const picked = applyRunAction(run, { type: 'chooseReward', index: 0 }, cfg, rng);
        expect(petUpgradesIn(picked.ok ? picked.events : [])).toEqual([]);
        return;
      }
    }
    throw new Error('no seed reached a Reward with a Quill upgrade');
  });

  it("pairs Suds's fee with the face it cleaned, and ignores a Sanctuary clean with no fee", () => {
    expect(
      petCleansIn([
        { type: 'cleaned', die: 1, face: 1, to: 'blue' },
        { type: 'petActed', pet: 'suds' },
        { type: 'petFee', amount: 2 },
        { type: 'cleaned', die: 0, face: 3, to: 'red' },
        { type: 'petFee', amount: 2 },
        { type: 'cleaned', die: 2, face: 0, to: 'green' },
      ]),
    ).toEqual([
      { die: 0, face: 3, to: 'red', fee: 2 },
      { die: 2, face: 0, to: 'green', fee: 2 },
    ]);
    expect(petCleansIn([{ type: 'petFee', amount: 2 }])).toEqual([]);
  });

  it("keeps Suds's cleaning from the last action, so a restored Reward still shows it", () => {
    // Floor 3 has Stains; the bot plays seeds until Suds cleans a face after a win.
    const setup: RunSetup = { ...SETUP, floor: 3, pet: 'suds' };
    const cfg = setupConfig(setup);
    for (let seed = 1; seed <= 40; seed++) {
      const rng = createSeededRng(seed);
      let run = createRun(cfg, rng, seed).state;
      const actions: RunAction[] = [];
      while (run.phase !== 'victory' && run.phase !== 'defeat' && actions.length < 600) {
        const action = botAction(run, cfg);
        const result = applyRunAction(run, action, cfg, rng);
        if (!result.ok) throw new Error(result.error);
        run = result.state;
        actions.push(action);
        const cleans = petCleansIn(result.events);
        if (cleans.length === 0) continue;
        expect(run.phase).toBe('reward');
        for (const { die, face, to } of cleans) expect(run.dice[die]!.faces[face]).toBe(to);
        const replayed = replayRun({ version: 18, ...setup, seed, seeded: false, actions }, cfg);
        expect(replayed?.petCleans).toEqual(cleans);
        return;
      }
    }
    throw new Error('no seed reached a Reward after Suds cleaned');
  });

  it('returns null when a saved action no longer applies', () => {
    const save: RunSave = { version: 18, ...SETUP, seed: 5, seeded: false, actions: [{ type: 'leaveShop' }] };
    expect(replayRun(save, config)).toBeNull();
  });
});

describe('rollSlots', () => {
  it('puts each die at its place in the roll, skipping the dice a Drag held back', () => {
    expect(rollSlots(undefined, 3)).toEqual([0, 1, 2]);
    expect(rollSlots({}, 2)).toEqual([0, 1]);
    expect(rollSlots({ dragged: [1] }, 4)).toEqual([0, null, 1, 2]);
    expect(rollSlots({ dragged: [0, 3] }, 4)).toEqual([null, 0, 1, null]);
  });
});

describe('findRoll', () => {
  it("finds a turn's roll, or a Reroll as the roll it shows (Milestone 18)", () => {
    const rolled = { type: 'rolled', colors: ['red'], faces: [0], discarded: [] } as const;
    expect(findRoll([{ type: 'mixed', inputs: ['red', 'blue'], output: 'purple' }, rolled])).toBe(rolled);
    expect(findRoll([{ type: 'rerolled', thrown: ['blue'], colors: ['green', 'red'], faces: [2, 0], discarded: ['red'] }])).toEqual({
      type: 'rolled',
      colors: ['green', 'red'],
      faces: [2, 0],
      discarded: ['red'],
    });
    expect(findRoll([{ type: 'victory' }])).toBeNull();
  });
});

describe('seededSetup', () => {
  it('plays a typed seed on Floor 1 with the base paints, so everyone sharing it gets the same run', () => {
    expect(seededSetup('tank', null)).toEqual({
      characterId: 'tank',
      floor: 1,
      unlockedColors: ['red', 'blue', 'green'],
      unlockedDice: [],
      pet: null,
      unlockedTertiaries: [],
      rainbowUnlocked: false,
    });
    const a = createRun(setupConfig(seededSetup('apprentice', null)), createSeededRng(12)).state;
    const b = createRun(setupConfig(seededSetup('apprentice', null)), createSeededRng(12)).state;
    expect(a).toEqual(b);
  });

  it('allows the Spillmaster (Milestone 32): only his own die brings Rainbow and Gold', () => {
    const setup = seededSetup('spillmaster', null);
    expect(setup).toEqual({ ...seededSetup('tank', null), characterId: 'spillmaster' });
    const config = setupConfig(setup);
    expect(config).toMatchObject({ startingDice: CHARACTERS.spillmaster.dice, rainbowRepaintChance: 0, repaintColors: BASE_PALETTE });
    const save: RunSave = { version: 18, ...setup, seed: 12, seeded: true, actions: [] };
    expect(parseSave(JSON.stringify(save))).toEqual(save);
  });

  it('keeps the selected pet, so the seed, character, and pet together reproduce a run', () => {
    expect(seededSetup('tank', 'hum').pet).toBe('hum');
    const a = createRun(setupConfig(seededSetup('apprentice', 'hum')), createSeededRng(12)).state;
    const b = createRun(setupConfig(seededSetup('apprentice', 'hum')), createSeededRng(12)).state;
    expect(a.pet).toEqual(b.pet);
    expect(a).toEqual(b);
  });
});

describe('pets in the run save', () => {
  /** Plays `setup` on `seed` with the bot for up to 80 actions. */
  function played(setup: RunSetup, seed: number): { run: RunState; save: RunSave } {
    const cfg = setupConfig(setup);
    const rng = createSeededRng(seed);
    let run = createRun(cfg, rng, seed).state;
    const actions: RunAction[] = [];
    for (let i = 0; i < 80 && run.phase !== 'victory' && run.phase !== 'defeat'; i++) {
      const action = botAction(run, cfg);
      const result = applyRunAction(run, action, cfg, rng);
      if (!result.ok) throw new Error(result.error);
      run = result.state;
      actions.push(action);
    }
    return { run, save: { version: 18, ...setup, seed, seeded: false, actions } };
  }

  it("carries a run's pet, and Hum's favorite color, through save and load", () => {
    const { run, save } = played({ ...SETUP, pet: 'hum' }, 31);
    expect(run.pet).toEqual({ id: 'hum', favoriteColor: expect.any(String) });
    const loaded = parseSave(JSON.stringify(save));
    expect(loaded?.pet).toBe('hum');
    const replayed = replayRun(loaded!, setupConfig(saveSetup(loaded!)));
    expect(replayed?.run).toEqual(run);
    expect(replayed?.run.pet).toEqual(run.pet);
  });

  it('carries a pet without a favorite color, and no pet', () => {
    for (const pet of ['gilt', null] as const) {
      const { run, save } = played({ ...SETUP, pet }, 32);
      expect(run.pet).toEqual(pet === null ? null : { id: pet, favoriteColor: null });
      const loaded = parseSave(JSON.stringify(save))!;
      expect(replayRun(loaded, setupConfig(saveSetup(loaded)))?.run).toEqual(run);
    }
  });

  it('rejects a save with an unknown pet, or none recorded', () => {
    const save = { version: 18, ...SETUP, seed: 5, seeded: false, actions: [] };
    expect(parseSave(JSON.stringify({ ...save, pet: 'scrape' }))?.pet).toBe('scrape');
    expect(parseSave(JSON.stringify({ ...save, pet: 'dragon' }))).toBeNull();
    expect(parseSave(JSON.stringify({ ...save, pet: 3 }))).toBeNull();
    const { pet: _, ...noPet } = save;
    expect(parseSave(JSON.stringify(noPet))).toBeNull();
  });
});

describe('Tertiary colors in the run save (Milestone 18)', () => {
  const save = { version: 18, ...SETUP, seed: 5, seeded: false, actions: [] };

  it('keeps the Tertiary colors a run started with', () => {
    expect(parseSave(JSON.stringify({ ...save, unlockedTertiaries: ['yellow', 'teal'] }))?.unlockedTertiaries).toEqual([
      'yellow',
      'teal',
    ]);
  });

  it('reads a v13 save from before 18.2 (no unlockedTertiaries) as having none, so it replays the same', () => {
    const { unlockedTertiaries: _, ...old } = save;
    expect(parseSave(JSON.stringify(old))?.unlockedTertiaries).toEqual([]);
  });

  it('rejects an unknown or repeated Tertiary color, or a base one', () => {
    for (const bad of [['gold'], ['yellow', 'yellow'], ['navy'], 'yellow'])
      expect(parseSave(JSON.stringify({ ...save, unlockedTertiaries: bad }))).toBeNull();
  });
});

describe('vault dice in the run save', () => {
  it('reads a save from before the Vault (no unlockedDice) as having none, so it replays the same', () => {
    const { unlockedDice: _, ...old } = { version: 18, ...SETUP, seed: 5, seeded: false, actions: [] };
    expect(parseSave(JSON.stringify(old))).toEqual({ ...old, unlockedDice: [] });
  });

  it("keeps a run's vault dice, and rejects unknown or repeated ids", () => {
    const save = { version: 18, ...SETUP, unlockedDice: ['alchemist', 'rose'], seed: 5, seeded: false, actions: [] };
    expect(parseSave(JSON.stringify(save))?.unlockedDice).toEqual(['alchemist', 'rose']);
    expect(saveSetup(save as RunSave).unlockedDice).toEqual(['alchemist', 'rose']);
    expect(parseSave(JSON.stringify({ ...save, unlockedDice: ['standard'] }))).toBeNull();
    expect(parseSave(JSON.stringify({ ...save, unlockedDice: ['rose', 'rose'] }))).toBeNull();
    expect(parseSave(JSON.stringify({ ...save, unlockedDice: 'rose' }))).toBeNull();
  });

  it("puts the run's vault dice in its shop pool (once their paints are unlocked)", () => {
    const setup: RunSetup = { ...SETUP, unlockedColors: BASE_PALETTE, unlockedDice: ['alchemist', 'rose'] };
    const cfg = setupConfig(setup);
    const ids = cfg.shopDice.map((o) => o.die.id);
    expect(ids).toContain('alchemist');
    // Rose needs White, which this run doesn't have.
    expect(ids).not.toContain('rose');
    expect(setupConfig({ ...setup, unlockedDice: [] }).shopDice.map((o) => o.die.id)).not.toContain('alchemist');
  });
});

describe('parseSave', () => {
  const good: RunSave = { version: 18, ...SETUP, seed: 42, seeded: true, actions: [{ type: 'battle', action: { type: 'endTurn' } }] };

  it('reads back a saved run with its character, Floor, and paints', () => {
    expect(parseSave(JSON.stringify(good))).toEqual(good);
    const healer: RunSave = { ...good, characterId: 'healer', floor: 4, unlockedColors: ['red', 'blue', 'green', 'white'] };
    expect(parseSave(JSON.stringify(healer))).toEqual(healer);
    const summit: RunSave = { ...good, floor: 10 };
    expect(parseSave(JSON.stringify(summit))).toEqual(summit);
  });

  it('rejects missing, corrupt, outdated, and malformed saves', () => {
    const bad = [
      null,
      '',
      '{not json',
      'null',
      '42',
      JSON.stringify({ ...good, version: 1 }),
      // A v2-format save under the new key (old shop dice, so it would replay differently).
      JSON.stringify({ ...good, version: 2 }),
      // A v3 save (before spell upgrades): reward and shop draws changed, so it would replay differently.
      JSON.stringify({ ...good, version: 3 }),
      // A v4 save (before Miasma's Block and the Hush rule): it could replay differently.
      JSON.stringify({ ...good, version: 4 }),
      // A v5 save (before the Gold spells joined the upgrade draws): its draws would differ.
      JSON.stringify({ ...good, version: 5 }),
      // A v6 save (fixed fights, no Floor): its fights and draws would differ.
      JSON.stringify({ ...good, version: 6 }),
      // A v11 save (Stain last in its enemies' cycles, one face): its fights would differ.
      JSON.stringify({ ...good, version: 11 }),
      // A v12 save (a 5-Floor tower, before Milestone 18's paints, spells, and intents).
      JSON.stringify({ ...good, version: 12 }),
      JSON.stringify({ ...good, seed: -1 }),
      JSON.stringify({ ...good, seed: 1.5 }),
      JSON.stringify({ ...good, seed: '42' }),
      JSON.stringify({ ...good, seeded: 'yes' }),
      JSON.stringify({ ...good, actions: 'none' }),
      JSON.stringify({ ...good, actions: [{ type: 'cheat' }] }),
      JSON.stringify({ ...good, actions: [null] }),
      // A character this version doesn't know would start with the wrong dice.
      JSON.stringify({ ...good, characterId: 'wizard' }),
      JSON.stringify({ ...good, characterId: 7 }),
      JSON.stringify({ ...good, characterId: undefined }),
      // A Floor or paint list this version doesn't know would replay different fights or draws.
      JSON.stringify({ ...good, floor: undefined }),
      JSON.stringify({ ...good, floor: 0 }),
      JSON.stringify({ ...good, floor: 11 }),
      JSON.stringify({ ...good, floor: '2' }),
      JSON.stringify({ ...good, unlockedColors: undefined }),
      JSON.stringify({ ...good, unlockedColors: 'red' }),
      JSON.stringify({ ...good, unlockedColors: ['red', 'purple'] }),
      JSON.stringify({ ...good, unlockedColors: ['red', 'red'] }),
      // Red, Blue, and Green are always unlocked; a list without them is corrupt.
      JSON.stringify({ ...good, unlockedColors: [] }),
      JSON.stringify({ ...good, unlockedColors: ['red', 'blue', 'white'] }),
    ];
    for (const text of bad) expect(parseSave(text), String(text)).toBeNull();
  });
});

describe('a mix that names its color (Milestone 30)', () => {
  const saved = (action: unknown) => parseSave(JSON.stringify({ version: 18, ...SETUP, seed: 1, seeded: false, actions: [{ type: 'battle', action }] }));

  it('reads back with its color, and without one', () => {
    const named = { type: 'mix', colors: ['rainbow', 'red'], output: 'pink' };
    expect(saved(named)?.actions).toEqual([{ type: 'battle', action: named }]);
    expect(saved({ type: 'mix', colors: ['red', 'blue'] })).not.toBeNull();
  });

  it('replays exactly after a reload', { timeout: 20000 }, () => {
    // The first seed whose run mixes with Rainbow, up to that mix.
    for (let seed = 1; seed <= 100; seed++) {
      const rng = createSeededRng(seed);
      let run = createRun(config, rng, seed).state;
      const actions: RunAction[] = [];
      while (run.phase !== 'victory' && run.phase !== 'defeat') {
        const action = botAction(run, config);
        run = applyRunAction(run, action, config, rng).state;
        actions.push(action);
        if (action.type !== 'battle' || action.action.type !== 'mix' || !action.action.colors.includes('rainbow')) continue;
        const loaded = parseSave(JSON.stringify({ version: 18, ...SETUP, seed, seeded: false, actions }));
        expect(replayRun(loaded!, config)?.run).toEqual(run);
        return;
      }
    }
    throw new Error('no run mixed with Rainbow');
  });

  it('rejects a color no mix makes, one on another action, and a fight action that is missing', () => {
    for (const output of ['red', 'rainbow', 'dirty', 'plaid', 3, null]) expect(saved({ type: 'mix', colors: ['rainbow', 'red'], output })).toBeNull();
    expect(saved({ type: 'endTurn', output: 'pink' })).toBeNull();
    expect(saved(undefined)).toBeNull();
  });
});

describe('save storage', () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubStorage() {
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    });
    return items;
  }

  it('saves, loads, and clears a run', () => {
    const items = stubStorage();
    const save: RunSave = { version: 18, ...SETUP, seed: 7, seeded: false, actions: [] };
    saveRun(save);
    expect(items.has(SAVE_KEY)).toBe(true);
    expect(loadRun()).toEqual(save);
    clearRun();
    expect(loadRun()).toBeNull();
  });

  it('deletes saves from earlier versions when loading', () => {
    const items = stubStorage();
    for (const key of OLD_SAVE_KEYS) items.set(key, '{"version":1,"seed":3,"seeded":false,"actions":[]}');
    expect(loadRun()).toBeNull();
    for (const key of OLD_SAVE_KEYS) expect(items.has(key)).toBe(false);
  });

  it('drops a real v13 run (from before the map) cleanly, keeping the meta save', () => {
    const items = stubStorage();
    const v13 = V13_RUN;
    expect(JSON.parse(v13).version).toBe(13);
    items.set('spill.run.v13', v13);
    items.set(META_KEY, '{"essence":1250}');
    expect(loadRun()).toBeNull();
    expect(items.has('spill.run.v13')).toBe(false);
    expect(items.get(META_KEY)).toBe('{"essence":1250}');
    // Even under the new key, a v13 save isn't read: its actions can't replay on the map.
    expect(parseSave(v13)).toBeNull();
  });

  it('drops a real v14 run (from before Jade) cleanly, keeping the meta save', () => {
    const items = stubStorage();
    const v14 = V14_RUN;
    expect(JSON.parse(v14).version).toBe(14);
    items.set('spill.run.v14', v14);
    items.set(META_KEY, '{"essence":1250}');
    expect(loadRun()).toBeNull();
    expect(items.has('spill.run.v14')).toBe(false);
    expect(items.get(META_KEY)).toBe('{"essence":1250}');
    // Even under the new key, a v14 save isn't read: Jade changes its paint draws.
    expect(parseSave(v14)).toBeNull();
  });

  it('drops a real v15 run (from before Bleed and Ignite) cleanly, keeping the meta save', () => {
    const items = stubStorage();
    const v15 = V15_RUN;
    expect(JSON.parse(v15).version).toBe(15);
    items.set('spill.run.v15', v15);
    items.set(META_KEY, '{"essence":1250}');
    expect(loadRun()).toBeNull();
    expect(items.has('spill.run.v15')).toBe(false);
    expect(items.get(META_KEY)).toBe('{"essence":1250}');
    // Even under the new key, a v15 save isn't read: the new spells change its upgrade draws.
    expect(parseSave(v15)).toBeNull();
  });

  it('drops a real v16 run (from before Rainbow) cleanly, keeping the meta save', () => {
    const items = stubStorage();
    const v16 = V16_RUN;
    expect(JSON.parse(v16).version).toBe(16);
    items.set('spill.run.v16', v16);
    items.set(META_KEY, '{"essence":1250}');
    expect(loadRun()).toBeNull();
    expect(items.has('spill.run.v16')).toBe(false);
    expect(items.get(META_KEY)).toBe('{"essence":1250}');
    // Even under the new key, a v16 save isn't read: its repaints and events never rolled for Rainbow.
    expect(parseSave(v16)).toBeNull();
  });

  it('drops a real v17 run (from before spells could keep Amped) cleanly, keeping the meta save', () => {
    const items = stubStorage();
    const v17 = V17_RUN;
    expect(JSON.parse(v17).version).toBe(17);
    items.set('spill.run.v17', v17);
    items.set(META_KEY, '{"essence":1250}');
    expect(loadRun()).toBeNull();
    expect(items.has('spill.run.v17')).toBe(false);
    expect(items.get(META_KEY)).toBe('{"essence":1250}');
    // Even under the new key, a v17 save isn't read: a spell that now keeps Amped could change its fights.
    expect(parseSave(v17)).toBeNull();
  });

  it('keeps Essence and unlocks when dropping an old run save', () => {
    const items = stubStorage();
    items.set('spill.run.v8', '{"version":8,"seed":3,"seeded":false,"actions":[]}');
    items.set(META_KEY, '{"essence":1250}');
    expect(OLD_SAVE_KEYS).toContain('spill.run.v8');
    expect(OLD_SAVE_KEYS).toContain('spill.run.v10');
    expect(OLD_SAVE_KEYS).toContain('spill.run.v11');
    expect(OLD_SAVE_KEYS).toContain('spill.run.v12');
    expect(OLD_SAVE_KEYS).toContain('spill.run.v13');
    expect(OLD_SAVE_KEYS).toContain('spill.run.v14');
    expect(OLD_SAVE_KEYS).toContain('spill.run.v15');
    expect(OLD_SAVE_KEYS).toContain('spill.run.v16');
    expect(OLD_SAVE_KEYS).toContain('spill.run.v17');
    expect(loadRun()).toBeNull();
    expect(items.has('spill.run.v8')).toBe(false);
    expect(items.get(META_KEY)).toBe('{"essence":1250}');
  });

  it('ignores a corrupted save', () => {
    stubStorage().set(SAVE_KEY, '{"version":8,"seed":');
    expect(loadRun()).toBeNull();
  });

  it('never throws when storage is unavailable', () => {
    const fail = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail, removeItem: fail });
    expect(() => saveRun({ version: 18, ...SETUP, seed: 1, seeded: false, actions: [] })).not.toThrow();
    expect(loadRun()).toBeNull();
    expect(() => clearRun()).not.toThrow();
  });
});

describe('the Steam saves (docs/steam/saves/)', () => {
  // Each replays to the moment its store screenshot shows.
  it.each([
    ['mixing', 'battle'],
    ['statuses', 'battle'],
    ['boss', 'battle'],
    ['shop', 'shop'],
    ['map', 'map'],
    ['event', 'event'],
  ] as const)('%s.json is a v18 run that replays to its %s moment', (name, phase) => {
    expect(SAVE_KEY).toBe('spill.run.v18');
    const save = parseSave(files[`../../docs/steam/saves/${name}.json`]!);
    expect(save).not.toBeNull();
    const replayed = replayRun(save!, setupConfig(saveSetup(save!)));
    expect(replayed?.run.phase).toBe(phase);
    if (phase === 'battle') expect(replayed!.run.battle!.phase).toBe('player');
  });
});

describe('Mystery Events in the run save', () => {
  it('a reload returns to the same event, before its choice and after it', () => {
    let checked = 0;
    let results = 0;
    for (let seed = 1; seed <= 40 && (checked < 2 || results < 1); seed++) {
      const rng = createSeededRng(seed);
      let run = createRun(config, rng, seed).state;
      const actions: RunAction[] = [];
      const reload = () => replayRun({ version: 18, ...SETUP, seed, seeded: false, actions: [...actions] }, config)!;
      while (run.phase !== 'victory' && run.phase !== 'defeat') {
        const action = botAction(run, config);
        run = applyRunAction(run, action, config, rng).state;
        actions.push(action);
        if (run.phase !== 'event') continue;
        // Standing at the event, its choice not taken yet; then, unless the bot walked away, with its result shown.
        expect(run.route!.event!.result).toBeNull();
        expect(reload().run).toEqual(run);
        const choice = botAction(run, config);
        run = applyRunAction(run, choice, config, rng).state;
        actions.push(choice);
        if (run.phase === 'event') {
          expect(reload().run).toEqual(run);
          results++;
        }
        checked++;
        break;
      }
    }
    expect(checked).toBeGreaterThanOrEqual(2);
    expect(results).toBeGreaterThanOrEqual(1);
  });
});

describe('Endless Mode in the run save', () => {
  it('a saved Endless run replays exactly, its drawn fights and next draws included', () => {
    const setup: RunSetup = { ...SETUP, characterId: 'support' };
    const cfg = setupConfig(setup);
    // The first seed whose bot run is won and gets past the first Endless map (searched, so balance changes don't break it).
    const seed = firstSeed((s) => {
      const r = createSeededRng(s);
      let state = createRun(cfg, r, s).state;
      while (state.phase !== 'victory' && state.phase !== 'defeat') state = applyRunAction(state, botAction(state, cfg, { endless: true }), cfg, r).state;
      return (state.endless?.won ?? 0) > 9;
    });
    const rng = createSeededRng(seed);
    let run = createRun(cfg, rng, seed).state;
    const actions: RunAction[] = [];
    let win: RunState | null = null;
    // One check in each phase met on the first Endless map, since every replay starts from the run's start.
    const phases = new Set<string>();
    while (run.phase !== 'victory' && run.phase !== 'defeat') {
      const action = botAction(run, cfg, { endless: true });
      const result = applyRunAction(run, action, cfg, rng);
      if (!result.ok) throw new Error(result.error);
      run = result.state;
      actions.push(action);
      if (action.type === 'enterEndless') win = run;
      if (!run.endless || run.endless.won > 7 || phases.has(run.phase)) continue;
      phases.add(run.phase);
      const loaded = parseSave(JSON.stringify({ version: 18, ...setup, seed, seeded: false, actions }))!;
      const replayed = replayRun(loaded, setupConfig(saveSetup(loaded)))!;
      expect(replayed.run).toEqual(run);
      expect(replayed.winState).toEqual(win);
    }
    expect(run.endless).not.toBeNull();
    expect([...phases]).toEqual(expect.arrayContaining(['map', 'battle', 'reward']));
    // The replayed rng carries on exactly where the live one is.
    const final = replayRun({ version: 18, ...setup, seed, seeded: false, actions }, cfg)!;
    expect(final.run).toEqual(run);
    expect(final.rng()).toBe(rng());
  }, 60_000); // Whole bot runs into Endless, a shop after every fight.

  it('reads back what the run knew as it went on, and drops only that when it is malformed', () => {
    const save = { version: 18, ...SETUP, seed: 2, seeded: false, actions: [] };
    const read = (endless?: unknown) => parseSave(JSON.stringify({ ...save, endless }));
    expect(read({ bestBefore: 17, firstClear: true })).toEqual({ ...save, endless: { bestBefore: 17, firstClear: true } });
    for (const bad of [undefined, null, 'x', {}, { bestBefore: -1, firstClear: true }, { bestBefore: 17, firstClear: 1 }]) {
      expect(read(bad)).toEqual(save);
    }
  });
});

describe('the Rainbow unlock in the run save (Milestone 30)', () => {
  const save = { version: 18, ...SETUP, seed: 5, seeded: false, actions: [] };

  it('keeps whether the run started with Rainbow unlocked, and plays with it', () => {
    for (const rainbowUnlocked of [true, false]) {
      const back = parseSave(JSON.stringify({ ...save, rainbowUnlocked }))!;
      expect(back.rainbowUnlocked).toBe(rainbowUnlocked);
      expect(setupConfig(back).rainbowRepaintChance > 0).toBe(rainbowUnlocked);
      expect(setupConfig(back).map!.rareEvent !== null).toBe(rainbowUnlocked);
    }
  });

  it("rejects a save that doesn't say", () => {
    for (const bad of [undefined, null, 1, 'yes']) expect(parseSave(JSON.stringify({ ...save, rainbowUnlocked: bad }))).toBeNull();
  });

  it('is off in every daily and typed seed, whatever the player has cleared', () => {
    for (let day = 20261214; day <= 20261220; day++) expect(dailySetup(day).rainbowUnlocked).toBe(false);
    expect(seededSetup('apprentice', null).rainbowUnlocked).toBe(false);
  });
});

describe('the Daily Challenge in the run save', () => {
  const DAY = 20261217; // A Thursday: Floor 4.

  it("a day's setup is fixed: its Floor's paints, its pet, and no vault dice", () => {
    expect(dailySetup(DAY)).toEqual({
      characterId: 'warrior',
      floor: 4,
      unlockedColors: ['red', 'blue', 'green', 'white', 'black'],
      unlockedDice: [],
      pet: 'hum',
      unlockedTertiaries: [],
      rainbowUnlocked: false,
      daily: { day: DAY, modifier: 'boomTown' },
    });
    // Sunday, Floor 7: Floors 5 and 6 opened their Tertiary colors.
    expect(dailySetup(20261220)).toMatchObject({ floor: 7, unlockedTertiaries: ['yellow', 'teal'] });
  });

  it('a saved daily keeps the pet it was saved with, even after new pets change what the day draws', () => {
    // This day drew Quill before Milestone 21's pets, and draws Hum now.
    const saved: RunSetup = { ...dailySetup(DAY), pet: 'quill' };
    const loaded = parseSave(JSON.stringify({ version: 18, ...saved, seed: DAY, seeded: false, actions: [] }))!;
    expect(saveSetup(loaded).pet).toBe('quill');
    expect(setupConfig(saveSetup(loaded)).pet?.id).toBe('quill');
  });

  it('plays with its modifier, and has no Endless Mode', () => {
    const cfg = setupConfig(dailySetup(DAY));
    expect(cfg.economy.goldPerWin.normal).toBe(ECONOMY.goldPerWin.normal * 2);
    expect(cfg.endless).toBeNull();
  });

  it('replays exactly after a reload, with the modifier it was saved with', () => {
    // Not this day's modifier: as if the rotation had changed since the run started.
    const setup: RunSetup = { ...dailySetup(DAY), daily: { day: DAY, modifier: 'inkStorm' } };
    const cfg = setupConfig(setup);
    const rng = createSeededRng(DAY);
    let run = createRun(cfg, rng, DAY).state;
    const actions: RunAction[] = [];
    while (run.phase !== 'victory' && run.phase !== 'defeat' && run.stageIndex < 2) {
      const action = botAction(run, cfg);
      const result = applyRunAction(run, action, cfg, rng);
      if (!result.ok) throw new Error(result.error);
      run = result.state;
      actions.push(action);
    }
    const loaded = parseSave(JSON.stringify({ version: 18, ...setup, seed: DAY, seeded: false, actions }))!;
    expect(saveSetup(loaded)).toEqual(setup);
    const replayed = replayRun(loaded, setupConfig(saveSetup(loaded)))!;
    expect(replayed.run).toEqual(run);
    expect(replayed.rng()).toBe(rng());
  });

  it('drops a save whose daily it does not know, rather than replaying it without its modifier', () => {
    const save = { version: 18, ...dailySetup(DAY), seed: DAY, seeded: false, actions: [] };
    expect(parseSave(JSON.stringify(save))).toEqual(save);
    for (const daily of [null, 'x', {}, { day: DAY }, { day: DAY, modifier: 'fromTheFuture' }, { day: DAY, modifier: 'toString' }, { day: 20260230, modifier: 'brittle' }]) {
      expect(parseSave(JSON.stringify({ ...save, daily })), JSON.stringify(daily)).toBeNull();
    }
    // A run that isn't a daily has no such field, then and now.
    expect(parseSave(JSON.stringify({ ...save, daily: undefined }))).not.toHaveProperty('daily');
  });

  it("a past day's run can't be restarted; today's and any other run can", () => {
    expect(canRestart(dailySetup(DAY), DAY)).toBe(true);
    expect(canRestart(dailySetup(DAY), 20261218)).toBe(false);
    expect(canRestart(SETUP, DAY)).toBe(true);
  });
});
