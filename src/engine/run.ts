import { applyAction, applyStain, cleanableFaces, createBattle } from './battle';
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
  BattleConfig,
  BattleEvent,
  DieDefinition,
  EncounterSlot,
  EndlessConfig,
  EnemyDefinition,
  Color,
  InterestRule,
  MixRecipe,
  PaintTier,
  RepaintTarget,
  RewardOption,
  Rng,
  RunAction,
  RunActionResult,
  RunConfig,
  RunError,
  RunPet,
  RunState,
  SecondaryColor,
  ShopDieOffer,
  StainRecord,
  ShopRepaint,
  ShopUpgrades,
  StageDefinition,
  VictoryGold,
} from './types';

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
export function drawFavoriteColor(recipes: readonly MixRecipe[], secondary: readonly SecondaryColor[], rng: Rng): SecondaryColor | null {
  const colors = [...new Set(recipes.map((r) => r.output))].filter((c): c is SecondaryColor =>
    (secondary as readonly Color[]).includes(c),
  );
  if (colors.length === 0) return null;
  return colors[Math.min(Math.floor(rng() * colors.length), colors.length - 1)]!;
}

/**
 * The pet a run carries (RULES.md §4, Pets). Only a fed pet draws from the run RNG, so a run
 * without one (or with any other pet) draws exactly what it did before pets.
 */
function startPet(config: RunConfig, rng: Rng): RunPet | null {
  if (config.pet === null) return null;
  const favoriteColor = config.pet.kind === 'fed' ? drawFavoriteColor(config.battle.recipes, config.secondaryColors, rng) : null;
  return { id: config.pet.id, favoriteColor };
}

/** Starts a new run: draws its fights and its pet's favorite color, then starts the first fight. */
export function createRun(config: RunConfig, rng: Rng): Started {
  const stages = drawStages(config.encounters, rng);
  const pet = startPet(config, rng);
  const initial: RunState = {
    stages,
    stageIndex: 0,
    phase: 'battle',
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
    stats: emptyRunStats(),
    pet,
    stains: [],
  };
  const { state, events } = startStage(initial, 0, config, rng);
  return { state: { ...state, stats: { ...state.stats, tally: tallyStep(state.stats.tally, null, state, events) } }, events };
}

/** Draws Endless fight `n` (1 is the first one after the final fight) from the run RNG, its enemies toughened for it. */
export function drawEndlessStage({ slots, hpPerFight, powerPerFight }: EndlessConfig, n: number, rng: Rng): StageDefinition {
  const slot = slots[(n - 1) % slots.length];
  if (!slot) throw new Error('Endless Mode needs at least one fight slot');
  const [stage] = drawStages([slot], rng);
  const enemies = stage!.enemies.map((e) => toughened(e, 1 + n * hpPerFight, 1 + n * powerPerFight));
  return { ...stage!, enemies };
}

/** Whether the run is won: it finished with a win, or went on to Endless Mode after one (RULES.md §4). */
export function runWon(run: Pick<RunState, 'phase' | 'endless'>): boolean {
  return run.phase === 'victory' || run.endless !== null;
}

/** Whether the current fight is the one that wins the run. Endless has no final fight. */
export function onFinalFight(run: Pick<RunState, 'stages' | 'stageIndex' | 'endless'>): boolean {
  return run.endless === null && run.stageIndex >= run.stages.length - 1;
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

/** The run's pool size: Prism Beetle holds fewer drops (RULES.md §4, Pets). */
export function runPoolSize(config: RunConfig): number {
  return petPoolSize(config.battle.maxPoolSize, config.pet);
}

/** Battle config for the current stage: the run's dice, HP, enemies, spells (`+` forms included), pet, and its favorite color. */
export function battleConfigFor(run: RunState, config: RunConfig): BattleConfig {
  const stage = currentStage(run);
  if (!stage) throw new Error(`No stage at index ${run.stageIndex}`);
  return {
    ...config.battle,
    maxPoolSize: runPoolSize(config),
    pet: config.pet,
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
  return base + step * run.purchases.repaint;
}

export function capUpgradePrice(run: RunState, config: RunConfig): number {
  const { capPrice: base, capPriceStep: step } = config.economy.shop;
  return base + step * run.purchases.cap;
}

/** Interest a won fight pays on `gold` held: +1g per `step` gold, capped at `max` (RULES.md §4). */
export function calculateGoldInterest(gold: number, { step, max }: InterestRule): number {
  if (step <= 0) return 0;
  return Math.max(0, Math.min(max, Math.floor(gold / step)));
}

/**
 * What winning the current fight pays: base gold for its kind, a bonus per color left in the pool
 * (none with Gilt, RULES.md §4 Pets), and interest on the gold held before this fight's gold is added.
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
  return { base, leftover, perColor, bonus, held: run.gold, interest, interestRule, total: base + bonus + interest };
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
    if (e.type === 'cleaned') return d.map((die, i) => (i === e.die ? { ...die, faces: die.faces.map((c, f) => (f === e.face ? e.to : c)) } : die));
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
  const stains = stainRecords(run.stains, result.events, result.state.dice);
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

    case 'continue':
    case 'enterEndless': {
      const goOn = action.type === 'enterEndless';
      if (run.phase !== 'battle' || !run.battle) return fail('wrong_phase');
      const { battle } = run;
      if (goOn && (!onFinalFight(run) || !config.endless)) return fail('wrong_phase');
      if (battle.phase === 'player') return fail('battle_not_over');
      if (battle.phase === 'defeat') return goOn ? fail('wrong_phase') : done({ ...run, phase: 'defeat', hp: 0, battle: null });

      const stage = currentStage(run)!;
      const paid: RunState = {
        ...run,
        hp: battle.player.hp,
        gold: run.gold + victoryGold(run, config).total,
        battle: null,
      };
      if (onFinalFight(run) && !goOn) return done({ ...paid, phase: 'victory' });
      // In Endless, the next fight is drawn now (before the Reward's draws), so the menu can show its enemy.
      if (config.endless && (goOn || run.endless)) {
        const endlessWon = run.endless ? run.endless.won + 1 : 0;
        paid.endless = { won: endlessWon };
        paid.stages = [...run.stages, drawEndlessStage(config.endless, endlessWon + 1, rng)];
      }
      // Quill's free upgrade and Suds's cleaning come before the Reward, so the Reward's draws see them.
      const events: BattleEvent[] = [];
      const won = sudsCleans(stage.kind === 'elite' ? quillUpgrades(paid, config, rng, events) : paid, config, rng, events);
      return done({ ...won, phase: 'reward', rewardOffers: rewardOffersFor(won, stage, config, rng) }, events);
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
      } else {
        if (!action.repaint) return fail('invalid_target');
        const dice = repaintDice(run.dice, { ...action.repaint, color: offer.color }, config);
        if (!dice) return fail('invalid_target');
        next = { ...run, dice };
      }
      // Shop draws, in order: dice for sale, the Spotlight spell, the Spotlight color.
      const shopStock = rollShopStock(config, rng);
      const shopUpgrades = rollShopUpgrades(next, config, rng);
      const shopRepaint: ShopRepaint = { ...NO_SHOP_REPAINT, spotlight: drawPaint(next.dice, config, rng) };
      return done({ ...next, phase: 'shop', rewardOffers: [], shopStock, shopUpgrades, shopRepaint });
    }

    case 'buySpotlightRepaint': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      const { spotlight, spotlightSold } = run.shopRepaint;
      if (spotlightSold) return fail('sold_out');
      if (!spotlight) return fail('invalid_target');
      return buyRepaint(config.economy.shop.spotlightRepaintPrice, { ...action.face, color: spotlight }, { spotlightSold: true });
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
      const { healPrice, healAmount } = config.economy.shop;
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
      if (run.gold < offer.price) return fail('not_enough_gold');
      return done({
        ...run,
        gold: run.gold - offer.price,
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
      return buyUpgrade(run, config.economy.shop.spotlightPrice, spotlight, { spotlightSold: true });
    }

    case 'buyDraftUpgrade': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      if (run.shopUpgrades.draftSold) return fail('sold_out');
      const spells = upgradableSpells(run, config);
      if (spells.length === 0) return fail('not_upgradable');
      const price = config.economy.shop.draftPrice;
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

    case 'leaveShop': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      const started = startStage(
        { ...run, shopStock: [], shopUpgrades: NO_SHOP_UPGRADES, shopRepaint: NO_SHOP_REPAINT },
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
    };
    const { battle } = run;
    if (!battle) return done(over);
    if (battle.phase === 'defeat') return done({ ...over, phase: 'defeat', hp: 0 });
    const left = { ...over, hp: battle.player.hp };
    if (battle.phase !== 'victory') return done(left);
    return done({ ...left, gold: run.gold + victoryGold(run, config).total, endless: { won: run.endless.won + 1 } });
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

/** Moves to a stage and starts its fight; past the last stage, the run is won. */
function startStage(run: RunState, stageIndex: number, config: RunConfig, rng: Rng): Started {
  const next: RunState = { ...run, stageIndex };
  if (!currentStage(next)) return { state: { ...next, phase: 'victory', battle: null }, events: [] };
  const { state: battle, events } = createBattle(battleConfigFor(next, config), rng);
  return { state: { ...next, phase: 'battle', battle }, events };
}

/**
 * Quill (RULES.md §4, Pets), after an elite win: random upgradable spells upgraded for free, drawn
 * from the run RNG (no draw once none is left). Other pets change nothing.
 */
function quillUpgrades(run: RunState, config: RunConfig, rng: Rng, events: BattleEvent[]): RunState {
  const count = petNumbers(config.pet, 'quill')?.upgradesPerEliteWin ?? 0;
  let next = run;
  for (let i = 0; i < count; i++) {
    const [spell] = drawDistinct(upgradableSpells(next, config), 1, rng);
    if (!spell) break;
    events.push({ type: 'petActed', pet: 'quill' }, { type: 'petUpgraded', attackId: spell.id });
    next = upgrade(next, spell.id);
  }
  return next;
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
 */
function rewardOffersFor(run: RunState, stage: StageDefinition, config: RunConfig, rng: Rng): RewardOption[] {
  const amounts = config.economy.rewards[stage.kind];
  const offers: RewardOption[] = [{ type: 'gold', amount: amounts.gold }, { type: 'heal', amount: amounts.heal }];
  const spells = petNumbers(config.pet, 'quill') ? [] : upgradableSpells(run, config);
  if (spells.length > 0 && rng() < config.economy.upgradeRewardChance) {
    const [spell] = drawDistinct(spells, 1, rng);
    return [...offers, { type: 'upgrade', attackId: spell!.id }];
  }
  return [...offers, { type: 'repaint', color: drawPaint(run.dice, config, rng) }];
}

/** A paint color for a Spotlight Repaint or a paint tube (one `drawPaints` color). */
function drawPaint(dice: readonly DieDefinition[], config: RunConfig, rng: Rng): Color {
  const [color] = drawPaints(dice, config, 1, rng);
  if (!color) throw new Error('A run needs at least one repaint color');
  return color;
}

/**
 * Up to `count` distinct paint colors, drawn from the run RNG (RULES.md §4): each draw rolls a
 * rarity tier by weight, then one of its colors evenly. Only colors some face lacks are drawn,
 * so each can be used; a tier left with none shares its weight out among the others. If no
 * color fits any face, every unlocked color is in play instead.
 */
export function drawPaints(dice: readonly DieDefinition[], config: RunConfig, count: number, rng: Rng): Color[] {
  const fits = (c: Color) => dice.some((die) => die.faces.some((f) => f !== c));
  let tiers = config.paintTiers.map((t) => ({ ...t, colors: t.colors.filter(fits) }));
  if (tiers.every((t) => t.colors.length === 0)) tiers = config.paintTiers.map((t) => ({ ...t, colors: [...t.colors] }));
  const drawn: Color[] = [];
  while (drawn.length < count) {
    const open = tiers.filter((t) => t.colors.length > 0 && t.weight > 0);
    const total = open.reduce((sum, t) => sum + t.weight, 0);
    if (open.length === 0 || total <= 0) break;
    let roll = rng() * total;
    const tier = open.find((t) => (roll -= t.weight) < 0) ?? open[open.length - 1]!;
    const color = tier.colors[Math.floor(rng() * tier.colors.length)]!;
    drawn.push(color);
    tiers = tiers.map((t) => ({ ...t, colors: t.colors.filter((c) => c !== color) }));
  }
  return drawn;
}

/** The rarity tier a repaint color belongs to (null if this run can't paint it). */
export function paintTier(color: Color, config: RunConfig): PaintTier | null {
  return config.paintTiers.find((t) => t.colors.includes(color))?.tier ?? null;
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

/**
 * Returns new dice with one face repainted, or null if the target is invalid, the color
 * can't be painted this run (in no `paintTiers` tier), or it wouldn't change anything.
 */
export function repaintDice(
  dice: readonly DieDefinition[],
  { dieIndex, faceIndex, color }: RepaintTarget,
  config: RunConfig,
): DieDefinition[] | null {
  const die = dice[dieIndex];
  if (paintTier(color, config) === null) return null;
  if (!die || faceIndex < 0 || faceIndex >= die.faces.length || die.faces[faceIndex] === color) return null;
  const faces = die.faces.map((f, i) => (i === faceIndex ? color : f));
  return dice.map((d, i) => (i === dieIndex ? { ...d, faces } : d));
}
