import { applyAction, createBattle } from './battle';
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
  BaseColor,
  InterestRule,
  RepaintTarget,
  RewardOption,
  Rng,
  RunAction,
  RunActionResult,
  RunConfig,
  RunError,
  RunState,
  ShopDieOffer,
  ShopRepaint,
  ShopUpgrades,
  StageDefinition,
  VictoryGold,
} from './types';

type Started = { state: RunState; events: BattleEvent[] };

/** No Spotlight color: the state outside a shop. */
export const NO_SHOP_REPAINT: ShopRepaint = { spotlight: null, spotlightSold: false };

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

/** Starts a new run: draws its fights, then starts the first one. */
export function createRun(config: RunConfig, rng: Rng): Started {
  const initial: RunState = {
    stages: drawStages(config.encounters, rng),
    stageIndex: 0,
    phase: 'battle',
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
  };
  return startStage(initial, 0, config, rng);
}

export function currentStage(run: Pick<RunState, 'stages' | 'stageIndex'>): StageDefinition | undefined {
  return run.stages[run.stageIndex];
}

/** Battle config for the current stage: the run's dice, HP, enemies, and spells (`+` forms included). */
export function battleConfigFor(run: RunState, config: RunConfig): BattleConfig {
  const stage = currentStage(run);
  if (!stage) throw new Error(`No stage at index ${run.stageIndex}`);
  return {
    ...config.battle,
    playerMaxHp: run.maxHp,
    playerStartHp: run.hp,
    dice: run.dice,
    attacks: runAttacks(run, config),
    enemies: stage.enemies,
  };
}

/** Targeted Repaint's price: it climbs with every repaint bought in a shop (Spotlight included). */
export function targetedRepaintPrice(run: RunState, config: RunConfig): number {
  const { targetedRepaintPrice: base, targetedRepaintPriceStep: step } = config.economy.shop;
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
 * What winning the current fight pays: base gold for its kind, a bonus per color left in the pool,
 * and interest on the gold held before this fight's gold is added.
 */
export function victoryGold(run: RunState, config: RunConfig): VictoryGold {
  const stage = currentStage(run);
  const base = stage ? config.economy.goldPerWin[stage.kind] : 0;
  const leftover = run.battle?.pool.length ?? 0;
  const perColor = config.economy.leftoverColorGold;
  const bonus = leftover * perColor;
  const interestRule = config.economy.interest;
  const interest = calculateGoldInterest(run.gold, interestRule);
  return { base, leftover, perColor, bonus, held: run.gold, interest, interestRule, total: base + bonus + interest };
}

/** Gold the run earned mid-fight from these events (Gold spells and Bounty payouts). */
export function goldFromEvents(events: readonly BattleEvent[]): number {
  return events.reduce((sum, e) => (e.type === 'goldGained' ? sum + e.amount : sum), 0);
}

/** Applies a run action. Invalid actions return the unchanged run and an error. */
export function applyRunAction(run: RunState, action: RunAction, config: RunConfig, rng: Rng): RunActionResult {
  const fail = (error: RunError): RunActionResult => ({ ok: false, state: run, error });
  const done = (state: RunState, events: BattleEvent[] = []): RunActionResult => ({ ok: true, state, events });

  // A bought Draft must be picked before anything else happens in the shop.
  if (run.phase === 'shop' && run.shopUpgrades.draftChoices && action.type !== 'pickDraftUpgrade') {
    return fail('draft_pending');
  }

  switch (action.type) {
    case 'battle': {
      if (run.phase !== 'battle' || !run.battle) return fail('wrong_phase');
      const result = applyAction(run.battle, action.action, battleConfigFor(run, config), rng);
      if (!result.ok) return fail(result.error);
      // Gold earned mid-fight goes straight into the run's gold (so it counts as held for interest).
      return done({ ...run, gold: run.gold + goldFromEvents(result.events), battle: result.state }, result.events);
    }

    case 'continue': {
      if (run.phase !== 'battle' || !run.battle) return fail('wrong_phase');
      const { battle } = run;
      if (battle.phase === 'player') return fail('battle_not_over');
      if (battle.phase === 'defeat') return done({ ...run, phase: 'defeat', hp: 0, battle: null });

      const stage = currentStage(run)!;
      const won: RunState = {
        ...run,
        hp: battle.player.hp,
        gold: run.gold + victoryGold(run, config).total,
        battle: null,
      };
      if (run.stageIndex >= run.stages.length - 1) return done({ ...won, phase: 'victory' });
      return done({ ...won, phase: 'reward', rewardOffers: rewardOffersFor(won, stage, config, rng) });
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
      const shopRepaint: ShopRepaint = { spotlight: drawPaint(next.dice, config, rng), spotlightSold: false };
      return done({ ...next, phase: 'shop', rewardOffers: [], shopStock, shopUpgrades, shopRepaint });
    }

    case 'buySpotlightRepaint': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      const { spotlight, spotlightSold } = run.shopRepaint;
      if (spotlightSold) return fail('sold_out');
      if (!spotlight) return fail('invalid_target');
      return buyRepaint(config.economy.shop.spotlightRepaintPrice, { ...action.face, color: spotlight }, { spotlightSold: true });
    }

    case 'buyTargetedRepaint': {
      if (run.phase !== 'shop') return fail('wrong_phase');
      return buyRepaint(targetedRepaintPrice(run, config), action.target, {});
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

  /** Pays for a shop repaint, paints the face, and counts it toward the Targeted price. */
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

/** Gold, Heal, and a third offer: a Free Spell Upgrade (at `upgradeRewardChance`, while a spell is left) or a Free paint tube of a drawn color. */
function rewardOffersFor(run: RunState, stage: StageDefinition, config: RunConfig, rng: Rng): RewardOption[] {
  const amounts = config.economy.rewards[stage.kind];
  const offers: RewardOption[] = [{ type: 'gold', amount: amounts.gold }, { type: 'heal', amount: amounts.heal }];
  const spells = upgradableSpells(run, config);
  if (spells.length > 0 && rng() < config.economy.upgradeRewardChance) {
    const [spell] = drawDistinct(spells, 1, rng);
    return [...offers, { type: 'upgrade', attackId: spell!.id }];
  }
  return [...offers, { type: 'repaint', color: drawPaint(run.dice, config, rng) }];
}

/**
 * A paint color for a Spotlight Repaint or a paint tube: an unlocked base color that some face
 * lacks, so it can always be used (any unlocked color if every one already covers every face).
 */
function drawPaint(dice: readonly DieDefinition[], config: RunConfig, rng: Rng): BaseColor {
  const usable = config.repaintColors.filter((c) => dice.some((die) => die.faces.some((f) => f !== c)));
  return drawColor(usable.length > 0 ? usable : config.repaintColors, rng);
}

/** One of the given colors, drawn from the run RNG. */
function drawColor(colors: readonly BaseColor[], rng: Rng): BaseColor {
  const color = colors[Math.floor(rng() * colors.length)];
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

/**
 * Returns new dice with one face repainted, or null if the target is invalid, the color
 * is still locked (not in `repaintColors`), or it wouldn't change anything.
 */
export function repaintDice(
  dice: readonly DieDefinition[],
  { dieIndex, faceIndex, color }: RepaintTarget,
  config: RunConfig,
): DieDefinition[] | null {
  const die = dice[dieIndex];
  if (!config.repaintColors.includes(color)) return null;
  if (!die || faceIndex < 0 || faceIndex >= die.faces.length || die.faces[faceIndex] === color) return null;
  const faces = die.faces.map((f, i) => (i === faceIndex ? color : f));
  return dice.map((d, i) => (i === dieIndex ? { ...d, faces } : d));
}
