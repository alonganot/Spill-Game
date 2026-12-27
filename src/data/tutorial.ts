import type { BattleConfig, Color, EnemyDefinition, Rng, RunConfig } from '../engine/types';
import { DICE, STANDARD_DIE } from './dice';
import { BASE_PALETTE } from './floors';
import { runConfigFor } from './run';

/**
 * The practice fight of the tutorial: four Standard dice (the starter die, so
 * what the player learns carries over), a weak slime with a weaker blob beside it,
 * and scripted rolls so the first turn shows damage, aiming, Block, and Poison,
 * and the second a Red + Blue mix.
 */

/** Four Standard dice (the Apprentice starts with two), so each turn has enough paint to teach with. */
export const TUTORIAL_DICE = [DICE.standard, DICE.standard, DICE.standard, DICE.standard] as const;

/**
 * Each turn's roll, in dice order; the script loops after the last turn.
 * Turn 1: Ember on the slime, Ember on the blob (aiming), Ripple (Blue: Block), Thorn (Green: Poison).
 * Turn 2: Red + Blue -> Purple for Steam Burst, a Red left for Ember, and a Green for Thorn.
 */
export const TUTORIAL_ROLLS: readonly (readonly Color[])[] = [
  ['red', 'red', 'blue', 'green'],
  ['red', 'blue', 'red', 'green'],
];

/** The tutorial's main enemy. It borrows the Puddle Slime's sprite (`enemySprite`). */
export const TUTORIAL_ENEMY: EnemyDefinition = {
  id: 'practiceSlime',
  maxHp: 18,
  intents: [
    { type: 'attack', amount: 4 },
    { type: 'poison', stacks: 2 },
    { type: 'attack', amount: 3 },
  ],
};

/**
 * A second, very weak enemy to practice aiming on: one Ember finishes it. It
 * borrows the Ink Blob's sprite (`enemySprite`).
 */
export const TUTORIAL_BLOB: EnemyDefinition = {
  id: 'practiceBlob',
  maxHp: 3,
  intents: [{ type: 'attack', amount: 1 }],
};

/** Where each enemy stands, left to right (also the target index spells are aimed with). */
export const TUTORIAL_SLIME_INDEX = 0;
export const TUTORIAL_BLOB_INDEX = 1;

/** The tower's final boss narrates the tutorial; it uses that enemy's sprite. */
export const TUTORIAL_GUIDE_ID = 'theErasure';

export const TUTORIAL_PLAYER_HP = 40;

/** Gold the practice run starts with ("a loan" from the guide), so the win pays interest and the shop has something to spend. */
export const TUTORIAL_GOLD = 20;

/**
 * The seed for everything the practice run draws after the fight (the reward offers,
 * the shop's dice and Spotlight spell), so they're the same every time, however
 * many turns the fight took. The fight itself rolls from `tutorialRng`.
 */
export const TUTORIAL_SHOP_SEED = 23;

/**
 * The practice run (RULES.md §4, Tutorial): the practice fight, then a reward and a
 * shop, with no map. Its second fight is never played: leaving the shop ends the tutorial.
 * Base paints only (Red, Blue, Green), the four Standard dice with a slot for each,
 * and the reward's third offer is always a Free Spell Upgrade.
 */
export function tutorialRunConfig(): RunConfig {
  const base = runConfigFor('apprentice', 1, BASE_PALETTE, [], null, []);
  return {
    ...base,
    battle: { ...base.battle, playerMaxHp: TUTORIAL_PLAYER_HP },
    // The tutorial stays outside the map (Milestone 22): a fixed fight, its reward, and a shop.
    map: null,
    encounters: [
      { kind: 'normal', act: 1, groups: [[TUTORIAL_ENEMY, TUTORIAL_BLOB]] },
      // The fight after the shop: only there so the practice fight isn't the run's last (which skips the reward).
      { kind: 'normal', act: 1, groups: [[TUTORIAL_ENEMY]] },
    ],
    startingDice: TUTORIAL_DICE,
    startingGold: TUTORIAL_GOLD,
    startingDiceCap: TUTORIAL_DICE.length,
    economy: { ...base.economy, upgradeRewardChance: 1 },
    // No Brushes in the practice run (RULES.md §4, Brushes): its reward and shop stay the same every time.
    brushes: null,
    // No Rainbow paint, and no draw for it: the practice shop stays as it was (Milestone 30).
    rainbowRepaintChance: 0,
    // No Paint Mastery either (RULES.md §4, Paint Mastery).
    mastery: null,
    // Nor a revive (RULES.md §4, Reviving): Try again starts the practice fight over.
    revives: {},
  };
}

/**
 * The practice fight's config: the base-paint spells and mixes (Red, Blue, and
 * Green), the four Standard dice, and the Practice Slime with the Practice Blob.
 */
export function tutorialBattleConfig(): BattleConfig {
  const { battle } = tutorialRunConfig();
  return { ...battle, dice: TUTORIAL_DICE, enemies: [TUTORIAL_ENEMY, TUTORIAL_BLOB] };
}

/**
 * A scripted rng that makes every die land on the scripted face: the engine only
 * draws from the rng to roll dice, one draw per die, in dice order.
 */
export function tutorialRng(): Rng {
  const draws = TUTORIAL_ROLLS.flatMap((roll) =>
    roll.map((color, i) => {
      const faces = (TUTORIAL_DICE[i] ?? STANDARD_DIE).faces as readonly Color[];
      const index = faces.indexOf(color);
      if (index < 0) throw new Error(`Tutorial die ${i} has no ${color} face`);
      return (index + 0.5) / faces.length;
    }),
  );
  let next = 0;
  return () => draws[next++ % draws.length]!;
}
