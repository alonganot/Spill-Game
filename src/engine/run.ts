import { applyAction, applyStain, withFace, cleanableFaces, createBattle, reviveBattle } from './battle';
import { battleBrushes, brushNumbers, brushPoolSize, drawBrush, gainBrush, shopPrice } from './brushes';
import { drawEvent, eventDefinition, isLeaveChoice, takeEventChoice } from './events';
import { generateActMap, mapNode } from './map';
import { addMasteryGain, drawMasteryColors, masteryAmount, masteryAmounts, masteryGain, masteryStatusConfig } from './mastery';
import { drawPaints, paintTier, repaintDice } from './paint';
import { petNumbers, petPoolSize } from './pets';
import { emptyRunStats, foldStats, tallyStep } from './stats';
import { toughened } from './toughened';
import {
  canUpgrade,
  drawDistinct,
  NO_SHOP_UPGRADES,
  rollShopUpgrades,
  runAttacks,
  targetedUpgradePrice,
  upgradableSpells,
} from './upgrades';
import type {
  BaseColor,
  BattleConfig,
  BattleEvent,
  DieDefinition,
  EncounterSlot,
  EndlessConfig,
  EnemyDefinition,
  Color,
  InterestRule,
  MapNode,
  RunMapConfig,
  MixRecipe,
  RepaintTarget,
  RewardOption,
  Rng,
  RunAction,
  RunActionResult,
  RunConfig,
  RunError,
  RunPet,
  RunRoute,
  RunState,
  SecondaryColor,
  ShopDieOffer,
  StainRecord,
  ShopRepaint,
  ShopUpgrades,
  StageDefinition,
  VictoryGold,
} from './types';

export { drawPaints, paintTier, repaintDice };

type Started = { state: RunState; events: BattleEvent[] };

/** No Spotlight color and no Draft: the state outside a shop. */
export const NO_SHOP_REPAINT: ShopRepaint = { spotlight: null, spotlightSold: false, draftSold: false, draftChoices: null };

/**
 * Picks the run's fights: one enemy group from each slot, drawn from the run RNG
 * in slot order. A slot with a single group draws nothing.
 */
export function drawStages(encounters: readonly EncounterSlot[], rng: Rng): StageDefinition[] {
  return encounters.map(({ kind, act, groups }) => {
    const enemies = groups.length === 1 ? groups[0] : groups[Math.floor(rng() * groups.length)];
    if (!enemies) throw new Error(`No enemy group for a ${kind} fight in act ${act}`);
    return { enemies, kind, act };
  });
}

/**
 * A fed pet's favorite color (RULES.md §4, Pets: Hum): one of the secondary colors the run can
 * mix (`secondary`: the secondary colors, so never a base one), drawn evenly from the run RNG.
 * Null when the run can mix none.
 */
export function drawFavoriteColor(
  recipes: readonly MixRecipe[],
  secondary: readonly SecondaryColor[],
  rng: Rng,
  primaries: readonly BaseColor[] = [],
): BaseColor | SecondaryColor | null {
  const made = [...new Set(recipes.map((r) => r.output))].filter((c): c is SecondaryColor => (secondary as readonly Color[]).includes(c));
  const colors: (BaseColor | SecondaryColor)[] = [...primaries, ...made];
  if (colors.length === 0) return null;
  return colors[Math.min(Math.floor(rng() * colors.length), colors.length - 1)]!;
}

const BASE: ReadonlySet<Color> = new Set<BaseColor>(['red', 'blue', 'green', 'white', 'black', 'gold']);

/**
 * The pet a run carries (RULES.md §4, Pets). Only a fed pet draws from the run RNG, so a run
 * without one (or with any other pet) draws exactly what it did before pets.
 */
function startPet(config: RunConfig, rng: Rng): RunPet | null {
  if (config.pet === null) return null;
  // Hum's favorite is a primary paint (the run's primary tier) or a Secondary color the run can make (RULES.md §4, Pets).
  const primaries = (config.paintTiers.find((t) => t.tier === 'primary')?.colors ?? []).filter((c): c is BaseColor => BASE.has(c));
  const favoriteColor = config.pet.kind === 'fed' ? drawFavoriteColor(config.battle.recipes, config.secondaryColors, rng, primaries) : null;
  return { id: config.pet.id, favoriteColor };
}

/**
 * Starts a new run. A map run (RULES.md §4, Map) draws its pet's favorite color and opens Act 1's map, drawn from
 * `seed` (`mapRng`), to choose a row 1 node. Its Mastery colors come from `seed` too. A run without a map (the tutorial) draws its fights and its pet's
 * favorite color, then starts the first fight.
 */
export function createRun(config: RunConfig, rng: Rng, seed = 0): Started {
  const stages = config.map ? [] : drawStages(config.encounters, rng);
  const pet = startPet(config, rng);
  const route: RunRoute | null = config.map && {
    seed,
    acts: config.map.acts,
    map: generateActMap(config.map.rules, seed, 1),
    node: null,
    steps: 0,
    restPaint: null,
    event: null,
    seenEvents: [],
  };
  const initial: RunState = {
    stages,
    stageIndex: 0,
    route,
    phase: route ? 'map' : 'battle',
    endless: null,
    hp: config.battle.playerMaxHp,
    maxHp: config.battle.playerMaxHp,
    gold: config.startingGold,
    dice: [...config.startingDice],
    diceCap: config.startingDiceCap,
    purchases: { repaint: 0, cap: 0, upgrade: 0 },
    upgradedSpells: [],
    battle: null,
    rewardOffers: [],
    shopStock: [],
    shopUpgrades: NO_SHOP_UPGRADES,
    shopRepaint: NO_SHOP_REPAINT,
    stats: emptyRunStats(route !== null),
    pet,
    stains: [],
    brushes: [],
    shopBrush: null,
    masteryColors: drawMasteryColors(config, seed),
    paintMastery: {},
    revivesUsed: [],
  };
  if (route) return { state: initial, events: [] };
  const { state, events } = startStage(initial, 0, config, rng);
  return { state: { ...state, stats: { ...state.stats, tally: tallyStep(state.stats.tally, null, state, events) } }, events };
}

/**
 * Draws Endless fight `n` (1 is the first one after the final fight) from the run RNG, its enemies toughened for it.
 * Without a map the fights repeat `slots` in order; a map node names its slot (`slotIndex`), and `n` is its Endless step.
 */
export function drawEndlessStage(
  { slots, hpPerFight, powerPerFight }: EndlessConfig,
  n: number,
  rng: Rng,
  slotIndex = (n - 1) % slots.length,
): StageDefinition {
  const slot = slots[slotIndex];
  if (!slot) throw new Error('Endless Mode needs at least one fight slot');
  const [stage] = drawStages([slot], rng);
  const enemies = stage!.enemies.map((e) => toughened(e, 1 + n * hpPerFight, 1 + n * powerPerFight));
  return { ...stage!, enemies };
}

/** Whether the run is won: it finished with a win, or went on to Endless Mode after one (RULES.md §4). */
export function runWon(run: Pick<RunState, 'phase' | 'endless'>): boolean {
  return run.phase === 'victory' || run.endless !== null;
}

/**
 * Whether the current fight is the one that wins the run: the last Act's Boss on a map run, the last fight without
 * one. Endless has no final fight.
 */
export function onFinalFight(run: Pick<RunState, 'stages' | 'stageIndex' | 'endless' | 'route' | 'phase'>): boolean {
  if (run.endless !== null) return false;
  if (!run.route) return run.stageIndex >= run.stages.length - 1;
  const { map, node, acts } = run.route;
  return run.phase === 'battle' && map.act === acts && node !== null && mapNode(map, node)?.kind === 'boss';
}

/** Steps a map run takes to win (RULES.md §4, Map: 27); fights for a run without a map. */
export function runLength(config: Pick<RunConfig, 'map' | 'encounters'>): number {
  return config.map ? config.map.acts * config.map.rules.rows : config.encounters.length;
}

/**
 * The step the run is on, counted over the whole run (Endless's first is 28): the current node's on a map run (or the
 * steps cleared at an Act's start), the current fight's without a map.
 */
export function runStep(run: Pick<RunState, 'route' | 'stageIndex'>): number {
  if (!run.route) return run.stageIndex + 1;
  const { map, node, steps } = run.route;
  const here = node === null ? undefined : mapNode(map, node);
  return here ? (map.act - 1) * map.rows.length + here.row : steps;
}

/** The nodes a map run can move to now: row 1 at an Act's start, then those the last cleared node leads to. Empty off the map. */
export function nextNodes(run: Pick<RunState, 'route' | 'phase'>): MapNode[] {
  if (run.phase !== 'map' || !run.route) return [];
  const { map, node } = run.route;
  if (node === null) return [...(map.rows[0] ?? [])];
  return (mapNode(map, node)?.next ?? []).map((id) => mapNode(map, id)!);
}

export function currentStage(run: Pick<RunState, 'stages' | 'stageIndex'>): StageDefinition | undefined {
  return run.stages[run.stageIndex];
}

/**
 * The enemy a run is about, for the main menu's title scene: the fight being fought, the next
 * one while in Reward or the shop, and once the run is over the fight that ended it (the one
 * lost, or the final boss). Of a group, the one with the most max HP (a boss over its minions).
 */
export function runFoe(run: Pick<RunState, 'stages' | 'stageIndex' | 'phase'>): string | undefined {
  const between = run.phase === 'reward' || run.phase === 'shop';
  const stage = (between ? run.stages[run.stageIndex + 1] : undefined) ?? currentStage(run);
  let foe: EnemyDefinition | undefined;
  for (const enemy of stage?.enemies ?? []) if (!foe || enemy.maxHp > foe.maxHp) foe = enemy;
  return foe?.id;
}

/**
 * The pool's size in this run: smaller with Prism Beetle or Tock (RULES.md §4, Pets), larger with Wide Flat (Brushes), then
 * with Overflow (Paint Mastery).
 */
export function runPoolSize(config: RunConfig, run: Partial<Pick<RunState, 'brushes' | 'paintMastery'>> = {}): number {
  const { brushes = [], paintMastery = {} } = run;
  const size = brushPoolSize(petPoolSize(config.battle.maxPoolSize, config.pet), battleBrushes({ brushes }, config));
  return size + masteryAmount(masteryAmounts({ paintMastery }, config), 'overflow');
}

/** A Shop price for this run: Haggler's Brush lowers it (RULES.md §4, Brushes). */
export function runShopPrice(run: Pick<RunState, 'brushes'>, config: RunConfig, price: number): number {
  return shopPrice(price, battleBrushes(run, config));
}

/** Battle config for the current stage: the run's dice, HP, enemies, spells (`+` forms included), pet, its favorite color, Brushes, and Paint Mastery. */
export function battleConfigFor(run: RunState, config: RunConfig): BattleConfig {
  const stage = currentStage(run);
  if (!stage) throw new Error(`No stage at index ${run.stageIndex}`);
  const mastery = masteryAmounts(run, config);
  return {
    ...config.battle,
    status: masteryStatusConfig(config.battle.status, mastery),
    maxPoolSize: runPoolSize(config, run),
    pet: config.pet,
    brushes: battleBrushes(run, config),
    mastery,
    petColor: run.pet?.favoriteColor ?? null,
    playerMaxHp: run.maxHp,
    playerStartHp: run.hp,
    dice: run.dice,
    stains: run.stains,
    basePaints: config.repaintColors,
    attacks: runAttacks(run, config),
    enemies: stage.enemies,
  };
}

/** Draft Repaint's price: it climbs with every repaint bought in a shop (Spotlight included). */
export function draftRepaintPrice(run: RunState, config: RunConfig): number {
  const { draftRepaintPrice: base, draftRepaintPriceStep: step } = config.economy.shop;
  return runShopPrice(run, config, base + step * run.purchases.repaint);
}

export function capUpgradePrice(run: RunState, config: RunConfig): number {
  const { capPrice: base, capPriceStep: step } = config.economy.shop;
  return runShopPrice(run, config, base + step * run.purchases.cap);
}

/** Interest a won fight pays on `gold` held: +1g per `step` gold, capped at `max` (RULES.md §4). */
export function calculateGoldInterest(gold: number, { step, max }: InterestRule): number {
  if (step <= 0) return 0;
  return Math.max(0, Math.min(max, Math.floor(gold / step)));
}

/**
 * What winning the current fight pays: base gold for its kind, a bonus per color left in the pool
 * (none with Gilt, RULES.md §4 Pets), interest on the gold held before this fight's gold is added,
 * Golden Bristle's gold (RULES.md §4, Brushes), and Fortune's (Paint Mastery) at the level the fight was fought with.
 */
export function victoryGold(run: RunState, config: RunConfig): VictoryGold {
  const stage = currentStage(run);
  const base = stage ? config.economy.goldPerWin[stage.kind] : 0;
  // Dirty drops are worth nothing, here too (RULES.md §4).
  const leftover = run.battle?.pool.filter((c) => c !== 'dirty').length ?? 0;
  const perColor = petNumbers(config.pet, 'gilt') ? 0 : config.economy.leftoverColorGold;
  const bonus = leftover * perColor;
  const interestRule = config.economy.interest;
  const interest = calculateGoldInterest(run.gold, interestRule);
  const brushGold = stage ? (brushNumbers(battleBrushes(run, config), 'golden_bristle')?.goldPerWin ?? 0) : 0;
  const masteryGold = stage ? masteryAmount(masteryAmounts(run, config), 'fortune') : 0;
  return { base, leftover, perColor, bonus, held: run.gold, interest, interestRule, brushGold, masteryGold, total: base + bonus + interest + brushGold + masteryGold };
}

/** The HP reviving by `id` gives now (RULES.md §4, Reviving), or null: the fight isn't lost, or the run has no such revive left. */
export function reviveHp(run: Pick<RunState, 'phase' | 'battle' | 'maxHp' | 'revivesUsed'>, config: Pick<RunConfig, 'revives'>, id: string): number | null {
  if (run.phase !== 'battle' || run.battle?.phase !== 'defeat') return null;
  const revive = Object.hasOwn(config.revives, id) ? config.revives[id]! : null;
  if (!revive || run.revivesUsed.filter((used) => used === id).length >= revive.uses) return null;
  return Math.min(run.maxHp, revive.hp);
}

/** Gold the run earned mid-fight from these events (Gold spells and Bounty payouts). */
export function goldFromEvents(events: readonly BattleEvent[]): number {
  return events.reduce((sum, e) => (e.type === 'goldGained' ? sum + e.amount : sum), 0);
}

/**
 * These dice with every face these events stained turned Dirty, and every face Sanctuary cleaned back
 * to its color before the Stain, in event order (the same dice when there were none).
 */
export function stainsFromEvents(dice: DieDefinition[], events: readonly BattleEvent[]): DieDefinition[] {
  return events.reduce((d, e) => {
    if (e.type === 'stained') return applyStain(d, e.die, e.face);
    if (e.type === 'cleaned') return withFace(d, e.die, e.face, e.to);
    return d;
  }, dice);
}

/**
 * The run's Stain records after these events: each stained face's color before the Stain (a face
 * stained again replaces its record). Only faces still Dirty in `dice` keep theirs, so a cleaned,
 * repainted, or replaced face drops it.
 */
export function stainRecords(stains: readonly StainRecord[], events: readonly BattleEvent[], dice: readonly DieDefinition[]): StainRecord[] {
  let records = [...stains];
  for (const e of events) {
    if (e.type !== 'stained') continue;
    records = [...records.filter((r) => r.dieIndex !== e.die || r.faceIndex !== e.face), { dieIndex: e.die, faceIndex: e.face, from: e.from }];
  }
  return records.filter((r) => dice[r.dieIndex]?.faces[r.faceIndex] === 'dirty');
}

/** Applies a run action. Invalid actions return the unchanged run and an error. Its stats follow every action. */
export function applyRunAction(run: RunState, action: RunAction, config: RunConfig, rng: Rng): RunActionResult {
  const result = applyRunActionRules(run, action, config, rng);
  if (!result.ok) return result;
  const stains = stainRecords(result.state.stains, result.events, result.state.dice);
  return { ...result, state: { ...result.state, stains, stats: foldStats(run, result.state, action, result.events) } };
}

function applyRunActionRules(run: RunState, action: RunAction, config: RunConfig, rng: Rng): RunActionResult {
  const fail = (error: RunError): RunActionResult => ({ ok: false, state: run, error });
  const done = (state: RunState, events: BattleEvent[] = []): RunActionResult => ({ ok: true, state, events });

  // Ending an Endless run works anywhere, a pending Draft included.
  if (action.type === 'endRun') return endRun();

  // A bought Draft must be picked (or, for a Draft Repaint, cancelled) before anything else happens in the shop.
  if (run.phase === 'shop' && run.shopUpgrades.draftChoices && action.type !== 'pickDraftUpgrade') {
    return fail('draft_pending');
  }
  if (
    run.phase === 'shop' &&
    run.shopRepaint.draftChoices &&
    action.type !== 'pickDraftRepaint' &&
    action.type !== 'cancelDraftRepaint'
  ) {
    return fail('draft_pending');
  }

  switch (action.type) {
    case 'battle': {
      if (run.phase !== 'battle' || !run.battle) return fail('wrong_phase');
      const result = applyAction(run.battle, action.action, battleConfigFor(run, config), rng);
      if (!result.ok) return fail(result.error);
      // Gold earned mid-fight goes straight into the run's gold (so it counts as held for interest),
      // and a Stain marks the run's own dice, for the rest of the run (until Sanctuary or a repaint cleans it).
      return done(
        {
          ...run,
          gold: run.gold + goldFromEvents(result.events),
          dice: stainsFromEvents(run.dice, result.events),
          battle: result.state,
        },
        result.events,
      );
    }

    case 'revive': {
      if (run.phase !== 'battle' || run.battle?.phase !== 'defeat') return fail('wrong_phase');
      const hp = reviveHp(run, config, action.id);
      if (hp === null) return fail('no_revive');
      const { state: battle, events } = reviveBattle(run.battle, hp, battleConfigFor(run, config), rng);
      return done({ ...run, battle, revivesUsed: [...run.revivesUsed, action.id] }, events);
    }

    case 'continue':
    case 'enterEndless': {
      const goOn = action.type === 'enterEndless';
      if (run.phase !== 'battle' || !run.battle) return fail('wrong_phase');
      const { battle } = run;
      const final = onFinalFight(run);
      if (goOn && (!final || !config.endless)) return fail('wrong_phase');
      if (battle.phase === 'player') return fail('battle_not_over');
      if (battle.phase === 'defeat') return goOn ? fail('wrong_phase') : done({ ...run, phase: 'defeat', hp: 0, battle: null });

      const stage = currentStage(run)!;
      // The leftover paint counts toward Mastery first (RULES.md §4), before Quill, Suds, and the Reward.
      const won = addMasteryGain({
        ...run,
        hp: battle.player.hp,
        gold: run.gold + victoryGold(run, config).total,
        battle: null,
      }, masteryGain(run, config), config);
      // On the map the won fight is a step cleared; going on to Endless starts its count.
      const paid = run.route ? clearStep(won) : won;
      if (goOn) paid.endless = { won: 0 };
      if (final && !goOn) return done({ ...paid, phase: 'victory' });
      // In Endless without a map, the next fight is drawn now (before the Reward's draws), so the menu can show its enemy.
      if (!run.route && config.endless && (goOn || run.endless)) {
        const endlessWon = run.endless ? run.endless.won + 1 : 0;
        paid.endless = { won: endlessWon };
        paid.stages = [...run.stages, drawEndlessStage(config.endless, endlessWon + 1, rng)];
      }
      // Quill's free upgrade and Suds's cleaning come before the Reward, so the Reward's draws see them.
      const events: BattleEvent[] = [];
      const after = sudsCleans(quillUpgrades(paid, config, rng, events), config, rng, events);
      return done({ ...after, phase: 'reward', rewardOffers: rewardOffersFor(after, stage, config, rng) }, events);
    }

    case 'chooseReward': {
      if (run.phase !== 'reward') return fail('wrong_phase');
      const offer = run.rewardOffers[action.index];
      if (!offer) return fail('invalid_target');
      let next: RunState;
      if (offer.type === 'gold') next = { ...run, gold: run.gold + offer.amount };
      else if (offer.type === 'heal') next = heal(run, offer.amount);
      else if (offer.type === 'upgrade') {
        if (!canUpgrade(run, config, offer.attackId)) return fail('not_upgradable');
        next = upgrade(run, offer.attackId);
      } else if (offer.type === 'brush') {
        next = gainBrush(run, config, offer.brush);
      } else {
        if (!action.repaint) return fail('invalid_target');
        const dice = repaintDice(run.dice, { ...action.repaint, color: offer.color }, config);
        if (!dice) return fail('invalid_target');
        next = { ...run, dice };
      }
      // A Reward always leads to a shop, on the map too (RULES.md §4, Run Loop).
      return done(arriveAtShop({ ...next, rewardOffers: [] }, config, rng));
    }

    case 'chooseNode': {
      if (run.phase !== 'map' || !run.route || !config.map) return fail('wrong_phase');
      const node = nextNodes(run).find((n) => n.id === action.nodeId);
      if (!node) return fail('not_reachable');
      const at: RunState = { ...run, route: { ...run.route, node: node.id } };
      switch (node.kind) {
        case 'fight':
        case 'elite':
        case 'boss': {
          const started = startStage({ ...at, stages: [...at.stages, nodeStage(at, node, config, rng)] }, at.stages.length, config, rng);
          return done(started.state, started.events);
        }
        case 'rest': {
          const [paint] = drawPaints(at.dice, config, 1, rng);
          return done({ ...at, phase: 'rest', route: { ...at.route!, restPaint: paint ?? null } });
        }
        case 'event': {
          const event = drawEvent(at.route!.seenEvents, at.dice, config, rng);
          return done({ ...at, phase: 'event', route: { ...at.route!, event, seenEvents: [...at.route!.seenEvents, event.id] } });
        }
      }
      return fail('not_reachable');
    }

    case 'restHeal': {
      if (run.phase !== 'rest') return fail('wrong_phase');
      return done(leaveRest(heal(run, Math.ceil(run.maxHp * config.economy.rest.healShare))));
    }

    case 'restPolish': {
      if (run.phase !== 'rest' || !run.route) return fail('wrong_phase');
      const color = run.route.restPaint;
      if (!color) return fail('invalid_target');
      const dice = repaintDice(run.dice, { ...action.face, color }, config);
      if (!dice) return fail('invalid_target');
      return done(leaveRest({ ...run, dice }));
    }

    case 'chooseEvent': {
      if (run.phase !== 'event' || !run.route?.event) return fail('wrong_phase');
      const choice = eventDefinition(config, run.route.event.id).choices[action.index];
      // Walking away leaves at once; any other choice shows its result until the event is left.
      if (choice && isLeaveChoice(choice) && !run.route.event.result) return done(leaveEvent(run));
      const taken = takeEventChoice(run, config, action.index, { face: action.face, attackId: action.attackId }, rng);
      return taken.ok ? done(taken.state) : fail(taken.error);
    }

    case 'leaveEvent': {
      if (run.phase !== 'event' || !run.route?.event?.result) return fail('wrong_phase');
      return done(leaveEvent(run));
    }

    case 'buySpotlightRepaint': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      const { spotlight, spotlightSold } = run.shopRepaint;
      if (spotlightSold) return fail('sold_out');
      if (!spotlight) return fail('invalid_target');
      return buyRepaint(runShopPrice(run, config, config.economy.shop.spotlightRepaintPrice), { ...action.face, color: spotlight }, { spotlightSold: true });
    }

    case 'buyDraftRepaint': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      if (run.shopRepaint.draftSold) return fail('sold_out');
      const price = draftRepaintPrice(run, config);
      if (run.gold < price) return fail('not_enough_gold');
      const choices = drawPaints(run.dice, config, config.economy.shop.draftRepaintChoices, rng);
      return done({
        ...run,
        gold: run.gold - price,
        purchases: { ...run.purchases, repaint: run.purchases.repaint + 1 },
        shopRepaint: { ...run.shopRepaint, draftSold: true, draftChoices: choices },
      });
    }

    case 'pickDraftRepaint': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      const choices = run.shopRepaint.draftChoices;
      if (!choices) return fail('no_draft_pending');
      if (!choices.includes(action.target.color)) return fail('invalid_target');
      const dice = repaintDice(run.dice, action.target, config);
      if (!dice) return fail('invalid_target');
      return done({ ...run, dice, shopRepaint: { ...run.shopRepaint, draftChoices: null } });
    }

    case 'cancelDraftRepaint': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      if (!run.shopRepaint.draftChoices) return fail('no_draft_pending');
      return done({ ...run, shopRepaint: { ...run.shopRepaint, draftChoices: null } });
    }

    case 'buyHeal': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      const { healAmount } = config.economy.shop;
      const healPrice = runShopPrice(run, config, config.economy.shop.healPrice);
      if (run.hp >= run.maxHp) return fail('already_full_hp');
      if (run.gold < healPrice) return fail('not_enough_gold');
      return done(heal({ ...run, gold: run.gold - healPrice }, healAmount));
    }

    case 'buyCapUpgrade': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      if (run.diceCap >= config.maxDiceCap) return fail('cap_max_reached');
      const price = capUpgradePrice(run, config);
      if (run.gold < price) return fail('not_enough_gold');
      return done({
        ...run,
        diceCap: run.diceCap + 1,
        gold: run.gold - price,
        purchases: { ...run.purchases, cap: run.purchases.cap + 1 },
      });
    }

    case 'buyDie': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      const offer = run.shopStock[action.offerIndex];
      if (!offer) return fail('invalid_target');
      if (offer.sold) return fail('sold_out');
      const { replaceIndex } = action;
      const replacing = replaceIndex !== undefined;
      if (replacing && (!Number.isInteger(replaceIndex) || !run.dice[replaceIndex])) return fail('invalid_target');
      if (!replacing && run.dice.length >= run.diceCap) return fail('dice_cap_reached');
      const price = runShopPrice(run, config, offer.price);
      if (run.gold < price) return fail('not_enough_gold');
      return done({
        ...run,
        gold: run.gold - price,
        // A replaced die keeps its place, so the roll order stays the same.
        dice: replacing ? run.dice.map((d, i) => (i === replaceIndex ? offer.die : d)) : [...run.dice, offer.die],
        shopStock: run.shopStock.map((o, i) => (i === action.offerIndex ? { ...o, sold: true } : o)),
      });
    }

    case 'buySpotlightUpgrade': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      const { spotlight, spotlightSold } = run.shopUpgrades;
      if (spotlightSold) return fail('sold_out');
      if (!spotlight || !canUpgrade(run, config, spotlight)) return fail('not_upgradable');
      return buyUpgrade(run, runShopPrice(run, config, config.economy.shop.spotlightPrice), spotlight, { spotlightSold: true });
    }

    case 'buyDraftUpgrade': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      if (run.shopUpgrades.draftSold) return fail('sold_out');
      const spells = upgradableSpells(run, config);
      if (spells.length === 0) return fail('not_upgradable');
      const price = runShopPrice(run, config, config.economy.shop.draftPrice);
      if (run.gold < price) return fail('not_enough_gold');
      const choices = drawDistinct(spells, config.economy.shop.draftChoices, rng).map((a) => a.id);
      return done({
        ...run,
        gold: run.gold - price,
        shopUpgrades: { ...run.shopUpgrades, draftSold: true, draftChoices: choices },
      });
    }

    case 'pickDraftUpgrade': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      const choices = run.shopUpgrades.draftChoices;
      if (!choices) return fail('no_draft_pending');
      if (!choices.includes(action.attackId) || !canUpgrade(run, config, action.attackId)) return fail('invalid_target');
      return done({
        ...upgrade(run, action.attackId),
        purchases: { ...run.purchases, upgrade: run.purchases.upgrade + 1 },
        shopUpgrades: { ...run.shopUpgrades, draftChoices: null },
      });
    }

    case 'buyTargetedUpgrade': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      if (run.shopUpgrades.targetedSold) return fail('sold_out');
      if (!canUpgrade(run, config, action.attackId)) return fail('not_upgradable');
      return buyUpgrade(run, targetedUpgradePrice(run, config), action.attackId, { targetedSold: true });
    }

    case 'buyBrush': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      const offer = run.shopBrush;
      if (!offer) return fail('invalid_target');
      if (offer.sold) return fail('sold_out');
      const price = runShopPrice(run, config, config.economy.shop.brushPrice);
      if (run.gold < price) return fail('not_enough_gold');
      return done({ ...gainBrush({ ...run, gold: run.gold - price }, config, offer.brush), shopBrush: { ...offer, sold: true } });
    }

    case 'leaveShop': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      const left: RunState = { ...run, shopStock: [], shopUpgrades: NO_SHOP_UPGRADES, shopRepaint: NO_SHOP_REPAINT, shopBrush: null };
      // On the map the shop follows a won fight, whose step is already cleared: back to the map (a new Act's after a Boss).
      if (left.route && config.map) return done(afterShop(left, config.map.rules));
      const started = startStage(
        left,
        run.stageIndex + 1,
        config,
        rng,
      );
      return done(started.state, started.events);
    }
  }

  /** Ends Endless: a lost fight ends it lost, anything else leaves it there (a won fight counts and pays). Draws nothing. */
  function endRun(): RunActionResult {
    if (!run.endless || run.phase === 'victory' || run.phase === 'defeat') return fail('wrong_phase');
    const over: RunState = {
      ...run,
      phase: 'victory',
      battle: null,
      rewardOffers: [],
      shopStock: [],
      shopUpgrades: NO_SHOP_UPGRADES,
      shopRepaint: NO_SHOP_REPAINT,
      shopBrush: null,
      route: run.route && { ...run.route, restPaint: null, event: null },
    };
    const { battle } = run;
    if (!battle) return done(over);
    if (battle.phase === 'defeat') return done({ ...over, phase: 'defeat', hp: 0 });
    const left = { ...over, hp: battle.player.hp };
    if (battle.phase !== 'victory') return done(left);
    const paid = addMasteryGain({ ...left, gold: run.gold + victoryGold(run, config).total }, masteryGain(run, config), config);
    return done(run.route ? clearStep(paid) : { ...paid, endless: { won: run.endless.won + 1 } });
  }

  /** Pays for a shop repaint, paints the face, and counts it toward the Draft price. */
  function buyRepaint(price: number, target: RepaintTarget, sold: Partial<ShopRepaint>): RunActionResult {
    if (run.gold < price) return fail('not_enough_gold');
    const dice = repaintDice(run.dice, target, config);
    if (!dice) return fail('invalid_target');
    return done({
      ...run,
      dice,
      gold: run.gold - price,
      purchases: { ...run.purchases, repaint: run.purchases.repaint + 1 },
      shopRepaint: { ...run.shopRepaint, ...sold },
    });
  }

  /** Pays for a shop upgrade, upgrades the spell, and marks that option sold for this visit. */
  function buyUpgrade(state: RunState, price: number, attackId: string, sold: Partial<ShopUpgrades>): RunActionResult {
    if (state.gold < price) return fail('not_enough_gold');
    return done({
      ...upgrade(state, attackId),
      gold: state.gold - price,
      purchases: { ...state.purchases, upgrade: state.purchases.upgrade + 1 },
      shopUpgrades: { ...state.shopUpgrades, ...sold },
    });
  }
}

/** A map node cleared (RULES.md §4, Map): one more step, and in Endless one more Endless step. */
function clearStep(run: RunState): RunState {
  if (!run.route) return run;
  return {
    ...run,
    route: { ...run.route, steps: run.route.steps + 1, restPaint: null },
    endless: run.endless && { won: run.endless.won + 1 },
  };
}

/** Leaves a Rest node, its choice made: the step is cleared, back to the map. */
function leaveRest(run: RunState): RunState {
  return { ...clearStep(run), phase: 'map' };
}

/** Leaves an Event node: the step is cleared, back to the map. */
function leaveEvent(run: RunState): RunState {
  const left = clearStep(run);
  return { ...left, phase: 'map', route: { ...left.route!, event: null } };
}

/** After a map fight's Reward and shop: back to the map, or after a Boss on to the next Act's (an Endless map past the last Act). */
function afterShop(run: RunState, rules: RunMapConfig['rules']): RunState {
  const route = run.route!;
  const node = route.node === null ? undefined : mapNode(route.map, route.node);
  if (node?.kind !== 'boss') return { ...run, phase: 'map' };
  const map = generateActMap(rules, route.seed, route.map.act + 1);
  return { ...run, phase: 'map', route: { ...route, map, node: null } };
}

/**
 * Arrives at a shop. Its draws, in order: dice for sale, the Spotlight spell, the Spotlight color, and the Brush for sale
 * (RULES.md §4, Brushes: none, and no draw, once the run has every Brush or can get none).
 */
function arriveAtShop(run: RunState, config: RunConfig, rng: Rng): RunState {
  const shopStock = rollShopStock(config, rng);
  const shopUpgrades = rollShopUpgrades(run, config, rng);
  const shopRepaint: ShopRepaint = { ...NO_SHOP_REPAINT, spotlight: drawPaint(run.dice, config, rng) };
  const brush = drawBrush(run, config, rng);
  return { ...run, phase: 'shop', shopStock, shopUpgrades, shopRepaint, shopBrush: brush && { brush, sold: false } };
}

/**
 * The fight a map node starts, its group drawn from the run RNG (RULES.md §4, Map): from its Act's slot for its kind and
 * row (`map.slots`). Past the last Act it's Endless's slot, toughened for its Endless step (a Boss for a few more).
 */
function nodeStage(run: RunState, node: MapNode, config: RunConfig, rng: Rng): StageDefinition {
  const { slots, acts } = config.map!;
  const index = node.kind === 'boss' ? slots.boss : node.kind === 'elite' ? slots.elite : slots.fightByRow[node.row - 1];
  if (index === undefined) throw new Error(`No encounter slot for a ${node.kind} node on row ${node.row}`);
  const act = run.route!.map.act;
  if (act > acts) {
    if (!config.endless || !run.endless) throw new Error('An Endless map needs Endless Mode');
    const step = run.endless.won + 1 + (node.kind === 'boss' ? config.endless.bossExtraSteps : 0);
    return drawEndlessStage(config.endless, step, rng, index);
  }
  const slot = config.encounters[(act - 1) * slots.perAct + index];
  if (!slot) throw new Error(`No encounter slot ${index} in act ${act}`);
  return drawStages([slot], rng)[0]!;
}

/**
 * Moves to a stage and starts its fight, whose Cleansing (RULES.md §4, Paint Mastery) may clean a face of the run's dice;
 * past the last stage, the run is won.
 */
function startStage(run: RunState, stageIndex: number, config: RunConfig, rng: Rng): Started {
  const next: RunState = { ...run, stageIndex };
  if (!currentStage(next)) return { state: { ...next, phase: 'victory', battle: null }, events: [] };
  const { state: battle, events } = createBattle(battleConfigFor(next, config), rng);
  return { state: { ...next, phase: 'battle', battle, dice: stainsFromEvents(next.dice, events) }, events };
}

/**
 * Quill (RULES.md §4, Pets), after a won fight: on every `winsPerUpgrade`th fight won (the run's fights are its stages,
 * so the fight just won is win `stageIndex + 1`), a random upgradable spell upgraded for free, drawn from the run RNG
 * (no draw once none is left). Other pets change nothing.
 */
function quillUpgrades(run: RunState, config: RunConfig, rng: Rng, events: BattleEvent[]): RunState {
  const every = petNumbers(config.pet, 'quill')?.winsPerUpgrade ?? 0;
  if (every <= 0 || (run.stageIndex + 1) % every !== 0) return run;
  const [spell] = drawDistinct(upgradableSpells(run, config), 1, rng);
  if (!spell) return run;
  events.push({ type: 'petActed', pet: 'quill' }, { type: 'petUpgraded', attackId: spell.id });
  return upgrade(run, spell.id);
}

/**
 * Suds (RULES.md §4, Pets), after a won fight: up to `facesPerWin` random Dirty faces (among those whose
 * color before the Stain the run knows) cleaned back to that color, drawn from the run RNG, each one paid
 * for first. It stops, drawing nothing more, once no such face is left or the gold can't pay the fee.
 * The cleaned faces' Stain records drop in `applyRunAction`. Other pets change nothing.
 */
function sudsCleans(run: RunState, config: RunConfig, rng: Rng, events: BattleEvent[]): RunState {
  const suds = petNumbers(config.pet, 'suds');
  if (!suds) return run;
  let next = run;
  for (let n = 0; n < suds.facesPerWin; n++) {
    const dirty = cleanableFaces(next.dice, next.stains);
    if (dirty.length === 0 || next.gold < suds.goldPerFace) break;
    const face = dirty[Math.min(Math.floor(rng() * dirty.length), dirty.length - 1)]!;
    const cleaned: BattleEvent = { type: 'cleaned', die: face.dieIndex, face: face.faceIndex, to: face.from };
    events.push({ type: 'petActed', pet: 'suds' }, { type: 'petFee', amount: suds.goldPerFace }, cleaned);
    next = { ...next, gold: next.gold - suds.goldPerFace, dice: stainsFromEvents(next.dice, [cleaned]) };
  }
  return next;
}

/**
 * Gold, Heal, and a third offer: a Free Spell Upgrade (at `upgradeRewardChance`, while a spell is left)
 * or a Free paint tube of a drawn color. With Quill it's always the paint tube (no upgrade chance drawn).
 * An Elite or Boss Reward then draws a fourth offer, a Brush the run lacks (RULES.md §4, Brushes; none once it has them all).
 */
function rewardOffersFor(run: RunState, stage: StageDefinition, config: RunConfig, rng: Rng): RewardOption[] {
  const amounts = config.economy.rewards[stage.kind];
  const offers: RewardOption[] = [{ type: 'gold', amount: amounts.gold }, { type: 'heal', amount: amounts.heal }];
  const spells = petNumbers(config.pet, 'quill') ? [] : upgradableSpells(run, config);
  if (spells.length > 0 && rng() < config.economy.upgradeRewardChance) {
    const [spell] = drawDistinct(spells, 1, rng);
    offers.push({ type: 'upgrade', attackId: spell!.id });
  } else {
    offers.push({ type: 'repaint', color: drawPaint(run.dice, config, rng) });
  }
  const brush = stage.kind === 'normal' ? null : drawBrush(run, config, rng);
  return brush ? [...offers, { type: 'brush', brush }] : offers;
}

/** A paint color for a Spotlight Repaint or a paint tube (one `drawPaints` color). */
function drawPaint(dice: readonly DieDefinition[], config: RunConfig, rng: Rng): Color {
  const [color] = drawPaints(dice, config, 1, rng);
  if (!color) throw new Error('A run needs at least one repaint color');
  return color;
}

/** Picks distinct random dice for sale. */
function rollShopStock(config: RunConfig, rng: Rng): ShopDieOffer[] {
  return drawDistinct(config.shopDice, config.economy.shop.diceForSale, rng).map((offer) => ({ ...offer, sold: false }));
}

function upgrade(run: RunState, attackId: string): RunState {
  return { ...run, upgradedSpells: [...run.upgradedSpells, attackId] };
}

function heal(run: RunState, amount: number): RunState {
  return { ...run, hp: Math.min(run.maxHp, run.hp + amount) };
}
