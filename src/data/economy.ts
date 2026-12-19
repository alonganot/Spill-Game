import type { EconomyConfig, EssenceConfig } from '../engine/types';

// Paid once when a run is won or lost; seeded runs pay nothing (RULES.md §4). Per step cleared on the map
// (Milestone 22), so the path never changes it: a won run is 27 steps.
export const ESSENCE: EssenceConfig = {
  goldDivisor: 5,
  perStep: 3,
  victoryBonus: 30,
};

// Gold interest on every won fight (RULES.md §4): +1g per 5g held, at most +5g (25g+).
export const INTEREST_GOLD_STEP = 5;
export const MAX_INTEREST_GOLD = 5;

// A reward and a shop follow every one of the 15 fights, so each stop gives
// little and prices climb. Tuned with the balance simulation test.
export const ECONOMY: EconomyConfig = {
  // Trimmed 12/25/31 -> 10/23/29 when gold interest arrived (Issue #11), so a spender
  // earns about what it did before and saving is what pays.
  goldPerWin: { normal: 10, elite: 23, boss: 29 },
  // Paid per color still in the pool when a fight is won (RULES.md §4).
  leftoverColorGold: 1,
  interest: { step: INTEREST_GOLD_STEP, max: MAX_INTEREST_GOLD },
  // Heal raised 6/10/14 -> 8/13/16 so it can compete with spending the gold on shop heals.
  rewards: {
    normal: { gold: 20, heal: 8 },
    elite: { gold: 34, heal: 13 },
    boss: { gold: 42, heal: 16 },
  },
  upgradeRewardChance: 0.5,
  // Rest node (Milestone 22.2): Heal 30% of max HP, rounded up, or Polish (one free repaint). Retuned in 22.4.
  rest: { healShare: 0.3 },
  shop: {
    // Repaint works like spell upgrades (Milestone 14, Issue #18): a cheap Spotlight color,
    // and a Draft of rolled colors whose price climbs per shop repaint. Each once per visit.
    // Spotlight 8 -> 12 once it could draw Secondary paints (Healer and Demon ran ~50% at 8).
    spotlightRepaintPrice: 12,
    draftRepaintPrice: 15,
    draftRepaintPriceStep: 5,
    draftRepaintChoices: 3,
    healPrice: 14,
    healAmount: 6,
    capPrice: 50,
    capPriceStep: 40,
    diceForSale: 2,
    spotlightPrice: 25,
    draftPrice: 35,
    draftChoices: 3,
    targetedPrice: 60,
    targetedPriceStep: 10,
    // One Brush for sale each visit (Milestone 22.4, RULES.md §4 Brushes). Tuned in 22.4 Stage 3.
    brushPrice: 60,
  },
};
