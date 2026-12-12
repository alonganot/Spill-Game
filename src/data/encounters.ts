import type { EncounterSlot, EnemyDefinition } from '../engine/types';
import { ENEMIES as E, toughened } from './enemies';
import type { FloorId } from './floors';

/** Act 3 enemies: the same faces, tougher. */
const ACT3_HP = 1.35;
const ACT3_POWER = 1.25;
const late = (enemy: EnemyDefinition) => toughened(enemy, ACT3_HP, ACT3_POWER);

/**
 * Floor 1's fights (RULES.md §4): 15 slots in 3 acts of 5, each with the enemy
 * groups the run RNG picks one from. Fights 1-3 are one enemy; from fight 4 on
 * there are always 2-3. Elites are fights 3, 8, and 13; bosses (with minions)
 * 5, 10, and 15. Fight 15 is always the Floor's own boss. The first group of
 * every slot is the run's fixed fight from before fights were drawn.
 */
const FLOOR_1: readonly EncounterSlot[] = [
  // Act 1
  { kind: 'normal', act: 1, groups: [[E.puddleSlime], [E.thornSprite]] },
  { kind: 'normal', act: 1, groups: [[E.thornSprite], [E.puddleSlime]] },
  { kind: 'elite', act: 1, groups: [[E.inkBlob], [E.rustGolem]] },
  { kind: 'normal', act: 1, groups: [[E.puddleSlime, E.drip], [E.thornSprite, E.drip]] },
  { kind: 'boss', act: 1, groups: [[E.drip, E.rustGolem, E.drip], [E.thornSprite, E.rustGolem]] },
  // Act 2
  {
    kind: 'normal',
    act: 2,
    groups: [
      [E.moldPuff, E.cinderImp],
      [E.gnatSwarm, E.cinderImp],
      [E.moldPuff, E.gnatSwarm],
    ],
  },
  {
    kind: 'normal',
    act: 2,
    groups: [
      [E.gnatSwarm, E.varnishShell],
      [E.moldPuff, E.varnishShell],
      [E.cinderImp, E.varnishShell],
    ],
  },
  { kind: 'elite', act: 2, groups: [[E.smearKnight, E.drip], [E.inkBlob, E.cinderImp, E.drip]] },
  {
    kind: 'normal',
    act: 2,
    groups: [
      [E.moldPuff, E.gnatSwarm, E.cinderImp],
      [E.cinderImp, E.varnishShell, E.drip],
      [E.gnatSwarm, E.moldPuff, E.drip],
    ],
  },
  { kind: 'boss', act: 2, groups: [[E.drip, E.grandSmudge, E.drip], [E.moldPuff, E.grandSmudge]] },
  // Act 3
  {
    kind: 'normal',
    act: 3,
    groups: [
      [late(E.cinderImp), late(E.varnishShell), late(E.gnatSwarm)],
      [late(E.moldPuff), late(E.cinderImp), late(E.gnatSwarm)],
    ],
  },
  {
    kind: 'normal',
    act: 3,
    groups: [
      [late(E.inkBlob), late(E.moldPuff)],
      [late(E.thornSprite), late(E.varnishShell), late(E.drip)],
    ],
  },
  {
    kind: 'elite',
    act: 3,
    groups: [
      [late(E.smearKnight), late(E.thornSprite)],
      [late(E.inkBlob), late(E.gnatSwarm), late(E.drip)],
    ],
  },
  {
    kind: 'normal',
    act: 3,
    groups: [
      [late(E.gnatSwarm), late(E.rustGolem), late(E.moldPuff)],
      [late(E.varnishShell), late(E.rustGolem), late(E.cinderImp)],
    ],
  },
  { kind: 'boss', act: 3, groups: [[late(E.drip), E.theBlot, late(E.drip)]] },
];

/** Floor 2: Turp Bat, Lacquer Beetle, Glaze Golem (elite), and the Varnish Colossus (tanky). Mixes in earlier Floors' enemies; fight 15 is the Floor boss. */
const FLOOR_2: readonly EncounterSlot[] = [
  // Act 1
  { kind: 'normal', act: 1, groups: [[E.turpBat], [E.lacquerBeetle], [E.puddleSlime]] },
  { kind: 'normal', act: 1, groups: [[E.lacquerBeetle], [E.turpBat], [E.thornSprite]] },
  { kind: 'elite', act: 1, groups: [[E.glazeGolem], [E.inkBlob]] },
  { kind: 'normal', act: 1, groups: [[E.turpBat, E.drip], [E.lacquerBeetle, E.drip], [E.puddleSlime, E.turpBat]] },
  { kind: 'boss', act: 1, groups: [[E.drip, E.rustGolem, E.drip], [E.turpBat, E.rustGolem]] },
  // Act 2
  { kind: 'normal', act: 2, groups: [[E.turpBat, E.cinderImp], [E.lacquerBeetle, E.moldPuff], [E.gnatSwarm, E.turpBat]] },
  { kind: 'normal', act: 2, groups: [[E.turpBat, E.varnishShell], [E.lacquerBeetle, E.gnatSwarm], [E.moldPuff, E.lacquerBeetle]] },
  { kind: 'elite', act: 2, groups: [[E.glazeGolem, E.drip], [E.smearKnight, E.turpBat]] },
  { kind: 'normal', act: 2, groups: [[E.turpBat, E.lacquerBeetle, E.cinderImp], [E.moldPuff, E.gnatSwarm, E.turpBat], [E.lacquerBeetle, E.varnishShell, E.drip]] },
  { kind: 'boss', act: 2, groups: [[E.drip, E.grandSmudge, E.drip], [E.lacquerBeetle, E.grandSmudge]] },
  // Act 3
  { kind: 'normal', act: 3, groups: [[late(E.turpBat), late(E.varnishShell), late(E.gnatSwarm)], [late(E.lacquerBeetle), late(E.cinderImp), late(E.turpBat)]] },
  { kind: 'normal', act: 3, groups: [[late(E.inkBlob), late(E.lacquerBeetle)], [late(E.turpBat), late(E.moldPuff), late(E.drip)]] },
  { kind: 'elite', act: 3, groups: [[late(E.glazeGolem), late(E.turpBat)], [late(E.smearKnight), late(E.lacquerBeetle)]] },
  { kind: 'normal', act: 3, groups: [[late(E.lacquerBeetle), late(E.rustGolem), late(E.turpBat)], [late(E.gnatSwarm), late(E.rustGolem), late(E.moldPuff)]] },
  { kind: 'boss', act: 3, groups: [[late(E.drip), E.varnishColossus, late(E.drip)]] },
];

/** Floor 3: Spore Moth, Ember Newt, Mildew Knight (elite), and the Mildew Queen (heavy Poison). Mixes in earlier Floors' enemies; fight 15 is the Floor boss. */
const FLOOR_3: readonly EncounterSlot[] = [
  // Act 1
  { kind: 'normal', act: 1, groups: [[E.sporeMoth], [E.emberNewt], [E.turpBat]] },
  { kind: 'normal', act: 1, groups: [[E.emberNewt], [E.sporeMoth], [E.lacquerBeetle]] },
  { kind: 'elite', act: 1, groups: [[E.glazeGolem], [E.inkBlob]] },
  { kind: 'normal', act: 1, groups: [[E.sporeMoth, E.drip], [E.emberNewt, E.turpBat], [E.lacquerBeetle, E.sporeMoth]] },
  { kind: 'boss', act: 1, groups: [[E.drip, E.rustGolem, E.drip], [E.sporeMoth, E.rustGolem]] },
  // Act 2
  { kind: 'normal', act: 2, groups: [[E.sporeMoth, E.cinderImp], [E.emberNewt, E.moldPuff], [E.turpBat, E.sporeMoth]] },
  { kind: 'normal', act: 2, groups: [[E.emberNewt, E.varnishShell], [E.sporeMoth, E.lacquerBeetle], [E.gnatSwarm, E.emberNewt]] },
  { kind: 'elite', act: 2, groups: [[E.mildewKnight, E.drip], [E.glazeGolem, E.sporeMoth]] },
  { kind: 'normal', act: 2, groups: [[E.sporeMoth, E.emberNewt, E.turpBat], [E.moldPuff, E.sporeMoth, E.cinderImp], [E.lacquerBeetle, E.emberNewt, E.drip]] },
  { kind: 'boss', act: 2, groups: [[E.drip, E.grandSmudge, E.drip], [E.sporeMoth, E.grandSmudge]] },
  // Act 3
  { kind: 'normal', act: 3, groups: [[late(E.emberNewt), late(E.varnishShell), late(E.sporeMoth)], [late(E.turpBat), late(E.cinderImp), late(E.sporeMoth)]] },
  { kind: 'normal', act: 3, groups: [[late(E.inkBlob), late(E.sporeMoth)], [late(E.lacquerBeetle), late(E.emberNewt), late(E.drip)]] },
  { kind: 'elite', act: 3, groups: [[late(E.mildewKnight), late(E.emberNewt)], [late(E.glazeGolem), late(E.sporeMoth)]] },
  { kind: 'normal', act: 3, groups: [[late(E.sporeMoth), late(E.rustGolem), late(E.emberNewt)], [late(E.lacquerBeetle), late(E.rustGolem), late(E.moldPuff)]] },
  { kind: 'boss', act: 3, groups: [[late(E.sporeMoth), E.mildewQueen, late(E.sporeMoth)]] },
];

/** Floor 4: Leech Drip, Thinner Slug, Solvent Wraith (elite), and the Solvent Leech (heals its weakest). Mixes in earlier Floors' enemies; fight 15 is the Floor boss. */
const FLOOR_4: readonly EncounterSlot[] = [
  // Act 1
  { kind: 'normal', act: 1, groups: [[E.thinnerSlug], [E.sporeMoth], [E.turpBat]] },
  { kind: 'normal', act: 1, groups: [[E.thinnerSlug], [E.lacquerBeetle], [E.emberNewt]] },
  { kind: 'elite', act: 1, groups: [[E.glazeGolem], [E.inkBlob]] },
  { kind: 'normal', act: 1, groups: [[E.thinnerSlug, E.leechDrip], [E.sporeMoth, E.leechDrip], [E.turpBat, E.leechDrip]] },
  { kind: 'boss', act: 1, groups: [[E.leechDrip, E.rustGolem, E.leechDrip], [E.thinnerSlug, E.rustGolem]] },
  // Act 2
  { kind: 'normal', act: 2, groups: [[E.thinnerSlug, E.emberNewt], [E.leechDrip, E.sporeMoth, E.leechDrip], [E.turpBat, E.thinnerSlug]] },
  { kind: 'normal', act: 2, groups: [[E.thinnerSlug, E.varnishShell], [E.leechDrip, E.lacquerBeetle, E.leechDrip], [E.emberNewt, E.gnatSwarm]] },
  { kind: 'elite', act: 2, groups: [[E.solventWraith, E.leechDrip], [E.mildewKnight, E.thinnerSlug]] },
  { kind: 'normal', act: 2, groups: [[E.thinnerSlug, E.sporeMoth, E.emberNewt], [E.leechDrip, E.turpBat, E.leechDrip], [E.lacquerBeetle, E.thinnerSlug, E.cinderImp]] },
  { kind: 'boss', act: 2, groups: [[E.leechDrip, E.grandSmudge, E.leechDrip], [E.thinnerSlug, E.grandSmudge]] },
  // Act 3
  { kind: 'normal', act: 3, groups: [[late(E.thinnerSlug), late(E.emberNewt), late(E.turpBat)], [late(E.leechDrip), late(E.varnishShell), late(E.sporeMoth)]] },
  { kind: 'normal', act: 3, groups: [[late(E.inkBlob), late(E.thinnerSlug)], [late(E.lacquerBeetle), late(E.leechDrip), late(E.emberNewt)]] },
  { kind: 'elite', act: 3, groups: [[late(E.solventWraith), late(E.turpBat)], [late(E.mildewKnight), late(E.leechDrip)]] },
  { kind: 'normal', act: 3, groups: [[late(E.thinnerSlug), late(E.rustGolem), late(E.leechDrip)], [late(E.sporeMoth), late(E.glazeGolem), late(E.emberNewt)]] },
  { kind: 'boss', act: 3, groups: [[late(E.leechDrip), E.solventLeech, late(E.leechDrip)]] },
];

/** Floor 5: Shard Golem, Crackle Hound, Void Painter (elite), and The Erasure (heavy hits, Burn, and heals). Mixes in earlier Floors' enemies; fight 15 is the Floor boss. */
const FLOOR_5: readonly EncounterSlot[] = [
  // Act 1
  { kind: 'normal', act: 1, groups: [[E.turpBat], [E.emberNewt], [E.lacquerBeetle]] },
  { kind: 'normal', act: 1, groups: [[E.sporeMoth], [E.thinnerSlug], [E.crackleHound]] },
  { kind: 'elite', act: 1, groups: [[E.inkBlob], [E.glazeGolem]] },
  { kind: 'normal', act: 1, groups: [[E.turpBat, E.drip], [E.sporeMoth, E.leechDrip], [E.crackleHound, E.drip]] },
  { kind: 'boss', act: 1, groups: [[E.drip, E.rustGolem, E.drip], [E.turpBat, E.rustGolem]] },
  // Act 2
  { kind: 'normal', act: 2, groups: [[E.crackleHound, E.thinnerSlug], [E.shardGolem, E.sporeMoth], [E.emberNewt, E.turpBat]] },
  { kind: 'normal', act: 2, groups: [[E.shardGolem, E.crackleHound], [E.lacquerBeetle, E.emberNewt], [E.thinnerSlug, E.varnishShell]] },
  { kind: 'elite', act: 2, groups: [[E.voidPainter, E.drip], [E.glazeGolem, E.crackleHound]] },
  { kind: 'normal', act: 2, groups: [[E.crackleHound, E.sporeMoth], [E.shardGolem, E.turpBat, E.drip], [E.thinnerSlug, E.crackleHound, E.drip]] },
  { kind: 'boss', act: 2, groups: [[E.drip, E.mildewKnight, E.drip], [E.shardGolem, E.glazeGolem]] },
  // Act 3
  { kind: 'normal', act: 3, groups: [[late(E.crackleHound), late(E.shardGolem)], [late(E.thinnerSlug), late(E.emberNewt), late(E.turpBat)]] },
  { kind: 'normal', act: 3, groups: [[late(E.inkBlob), late(E.crackleHound)], [late(E.shardGolem), late(E.leechDrip), late(E.sporeMoth)]] },
  { kind: 'elite', act: 3, groups: [[late(E.voidPainter), late(E.crackleHound)], [late(E.solventWraith), late(E.shardGolem)]] },
  { kind: 'normal', act: 3, groups: [[late(E.crackleHound), late(E.rustGolem), late(E.thinnerSlug)], [late(E.shardGolem), late(E.glazeGolem), late(E.leechDrip)]] },
  { kind: 'boss', act: 3, groups: [[late(E.crackleHound), E.theErasure, late(E.leechDrip)]] },
];

/** Each Floor's encounter table, before the Floor's enemy scaling. */
export const FLOOR_ENCOUNTERS: Readonly<Record<FloorId, readonly EncounterSlot[]>> = {
  1: FLOOR_1,
  2: FLOOR_2,
  3: FLOOR_3,
  4: FLOOR_4,
  5: FLOOR_5,
  // Placeholders until 18.3 gives Arena 2 its own enemies: Floor 5's fights, under each Floor's own scaling.
  6: FLOOR_5,
  7: FLOOR_5,
  8: FLOOR_5,
  9: FLOOR_5,
  10: FLOOR_5,
};

/** A Floor's final boss: the strongest enemy in its fight 15. */
export function floorBoss(floor: FloorId): EnemyDefinition {
  const group = FLOOR_ENCOUNTERS[floor].at(-1)!.groups[0]!;
  return group.reduce((boss, e) => (e.maxHp > boss.maxHp ? e : boss));
}
