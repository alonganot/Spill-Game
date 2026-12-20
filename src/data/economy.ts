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

// A reward and a shop follow every won fight (about 17 a 27-step run since Milestone 22), so each stop gives
// little and prices climb. Tuned with the balance simulation test.
export const ECONOMY: EconomyConfig = {
  // Trimmed 12/25/31 -> 10/23/29 when gold interest arrived (Issue #11), so a spender
  // earns about what it did before and saving is what pays. 10/23/29 -> 7/18/24 in Milestone 22.4: the map's
  // longer run has more shops, and Brushes add power, so the bot won about 31% on Floor 1 at the old pay.
  goldPerWin: { normal: 7, elite: 18, boss: 24 },
  // Paid per color still in the pool when a fight is won (RULES.md §4).
  leftoverColorGold: 1,
  interest: { step: INTEREST_GOLD_STEP, max: MAX_INTEREST_GOLD },
  // Heal raised 6/10/14 -> 8/13/16 so it can compete with spending the gold on shop heals.
  // Gold 20/34/42 -> 16/28/36 in Milestone 22.4, with the fight pay above.
  rewards: {
    normal: { gold: 16, heal: 8 },
    elite: { gold: 28, heal: 13 },
    boss: { gold: 36, heal: 16 },
  },
  upgradeRewardChance: 0.5,
  // Rest node (Milestone 22.2): Heal 30% of max HP, rounded up, or Polish (one free repaint). 40% changed nothing for
  // the bot in 22.4 (it rests only when hurt), so it stays.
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
    // One Brush for sale each visit (Milestone 22.4, RULES.md §4 Brushes). 80 made the bot stronger in 22.4 Stage 3
    // (it spent the gold on dice and upgrades instead), so the price stayed and the gold income came down.
    brushPrice: 60,
  },
};
