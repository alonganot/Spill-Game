import type { EncounterSlot, EnemyDefinition } from '../engine/types';
import { ENEMIES as E, toughened } from './enemies';
import type { FloorId } from './floors';

/** Act 3 enemies: the same faces, tougher. */
const ACT3_HP = 1.35;
const ACT3_POWER = 1.25;
export const late = (enemy: EnemyDefinition) => toughened(enemy, ACT3_HP, ACT3_POWER);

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

/** Shorthands for Arena 2's tables. */
const { dustScarab: scarab, sandWisp: wisp, sandstormDjinn: djinn, magmaCrab: crab, emberMite: mite } = E;
const { moltenSentinel: sentinel, hourglassMite: hourglass, aetherJelly: jelly, chronoWeaver: weaver } = E;
const { brassAutomaton: brass, coinMimic: mimic, gildedBastion: bastion, quicksilverOoze: ooze, prismShade: shade } = E;

/**
 * Arena 2 (Milestone 18.3): each Floor brings two regulars, an elite, and a boss with the new intents
 * (Drag, Hide, Scramble, Thorns), mixed with earlier Floors' enemies. Fight 3 keeps to a light Arena 1 elite (Ink Blob
 * or Glaze Golem) and fight 5 to the Rust Golem with one minion, as on Floor 5 (18.3 Stage 4: heavier ones made Arena 2's
 * first act a wall); fight 10 puts an earlier elite at the head of the group, and the Floor's own elite shows up from fight 8.
 */

/** Floor 6: Dust Scarab, Sand Wisp, Sandstorm Djinn (elite), and the Pharaoh of the Shifting Sands (Hide and Scramble). */
const FLOOR_6: readonly EncounterSlot[] = [
  // Act 1
  { kind: 'normal', act: 1, groups: [[wisp], [E.crackleHound], [E.emberNewt]] },
  { kind: 'normal', act: 1, groups: [[scarab], [E.thinnerSlug], [E.sporeMoth]] },
  { kind: 'elite', act: 1, groups: [[E.inkBlob], [E.glazeGolem]] },
  { kind: 'normal', act: 1, groups: [[wisp, E.drip], [scarab, E.leechDrip], [E.crackleHound, wisp]] },
  { kind: 'boss', act: 1, groups: [[E.drip, E.rustGolem], [scarab, E.rustGolem]] },
  // Act 2
  { kind: 'normal', act: 2, groups: [[wisp, E.shardGolem], [scarab, E.crackleHound], [wisp, E.thinnerSlug]] },
  { kind: 'normal', act: 2, groups: [[scarab, wisp], [E.shardGolem, E.emberNewt], [scarab, E.sporeMoth]] },
  { kind: 'elite', act: 2, groups: [[djinn, E.drip], [E.voidPainter, wisp]] },
  { kind: 'normal', act: 2, groups: [[wisp, scarab, E.drip], [E.crackleHound, E.shardGolem, wisp], [scarab, E.thinnerSlug, E.leechDrip]] },
  { kind: 'boss', act: 2, groups: [[E.drip, E.voidPainter, E.drip], [scarab, E.solventWraith]] },
  // Act 3
  { kind: 'normal', act: 3, groups: [[late(wisp), late(E.shardGolem)], [late(scarab), late(E.crackleHound), late(E.leechDrip)]] },
  { kind: 'normal', act: 3, groups: [[late(E.inkBlob), late(wisp)], [late(scarab), late(E.thinnerSlug), late(E.emberNewt)]] },
  { kind: 'elite', act: 3, groups: [[late(djinn), late(scarab)], [late(E.voidPainter), late(wisp)]] },
  { kind: 'normal', act: 3, groups: [[late(wisp), late(E.glazeGolem), late(scarab)], [late(E.shardGolem), late(scarab), late(E.crackleHound)]] },
  { kind: 'boss', act: 3, groups: [[late(wisp), E.pharaohOfSands, late(scarab)]] },
];

/** Floor 7: Magma Crab, Ember Mite, Molten Sentinel (elite), and Ignis, the Crucible King (Thorns and Burn). */
const FLOOR_7: readonly EncounterSlot[] = [
  // Act 1
  { kind: 'normal', act: 1, groups: [[mite], [wisp], [E.crackleHound]] },
  { kind: 'normal', act: 1, groups: [[crab], [scarab], [E.emberNewt]] },
  { kind: 'elite', act: 1, groups: [[E.inkBlob], [E.glazeGolem]] },
  { kind: 'normal', act: 1, groups: [[mite, E.drip], [crab, E.leechDrip], [wisp, mite]] },
  { kind: 'boss', act: 1, groups: [[E.drip, E.rustGolem], [mite, E.rustGolem]] },
  // Act 2
  { kind: 'normal', act: 2, groups: [[mite, scarab], [crab, wisp], [mite, E.shardGolem]] },
  { kind: 'normal', act: 2, groups: [[crab, mite], [scarab, E.crackleHound], [wisp, crab]] },
  { kind: 'elite', act: 2, groups: [[sentinel, E.drip], [djinn, mite]] },
  { kind: 'normal', act: 2, groups: [[mite, crab, E.drip], [wisp, scarab, mite], [crab, E.shardGolem, E.leechDrip]] },
  { kind: 'boss', act: 2, groups: [[E.drip, djinn, E.drip], [crab, E.voidPainter]] },
  // Act 3
  { kind: 'normal', act: 3, groups: [[late(mite), late(scarab)], [late(crab), late(wisp), late(E.leechDrip)]] },
  { kind: 'normal', act: 3, groups: [[late(E.solventWraith), late(mite)], [late(crab), late(E.crackleHound), late(wisp)]] },
  { kind: 'elite', act: 3, groups: [[late(sentinel), late(mite)], [late(djinn), late(crab)]] },
  { kind: 'normal', act: 3, groups: [[late(mite), late(E.shardGolem), late(crab)], [late(scarab), late(crab), late(wisp)]] },
  { kind: 'boss', act: 3, groups: [[late(mite), E.ignisCrucibleKing, late(crab)]] },
];

/** Floor 8: Hourglass Mite, Aether Jelly, Chrono Weaver (elite), and the Aether Archon (Drag, and heals the whole group). */
const FLOOR_8: readonly EncounterSlot[] = [
  // Act 1
  { kind: 'normal', act: 1, groups: [[hourglass], [mite], [wisp]] },
  { kind: 'normal', act: 1, groups: [[jelly], [crab], [scarab]] },
  { kind: 'elite', act: 1, groups: [[E.inkBlob], [E.glazeGolem]] },
  { kind: 'normal', act: 1, groups: [[hourglass, E.drip], [jelly, E.leechDrip], [mite, hourglass]] },
  { kind: 'boss', act: 1, groups: [[E.drip, E.rustGolem], [jelly, E.rustGolem]] },
  // Act 2
  { kind: 'normal', act: 2, groups: [[hourglass, crab], [jelly, mite], [hourglass, scarab]] },
  { kind: 'normal', act: 2, groups: [[jelly, hourglass], [crab, wisp], [mite, jelly]] },
  { kind: 'elite', act: 2, groups: [[weaver, E.drip], [sentinel, hourglass]] },
  { kind: 'normal', act: 2, groups: [[hourglass, jelly, E.drip], [mite, crab, hourglass], [jelly, scarab, E.leechDrip]] },
  { kind: 'boss', act: 2, groups: [[E.drip, sentinel, E.drip], [jelly, djinn]] },
  // Act 3
  { kind: 'normal', act: 3, groups: [[late(hourglass), late(crab)], [late(jelly), late(mite), late(E.leechDrip)]] },
  { kind: 'normal', act: 3, groups: [[late(E.voidPainter), late(hourglass)], [late(jelly), late(wisp), late(mite)]] },
  { kind: 'elite', act: 3, groups: [[late(weaver), late(jelly)], [late(sentinel), late(hourglass)]] },
  { kind: 'normal', act: 3, groups: [[late(hourglass), late(crab), late(jelly)], [late(scarab), late(jelly), late(mite)]] },
  { kind: 'boss', act: 3, groups: [[late(hourglass), E.aetherArchon, late(jelly)]] },
];

/** Floor 9: Brass Automaton, Coin Mimic, Gilded Bastion (elite), and The Iron Sovereign (tanky, Thorns). */
const FLOOR_9: readonly EncounterSlot[] = [
  // Act 1
  { kind: 'normal', act: 1, groups: [[mimic], [hourglass], [mite]] },
  { kind: 'normal', act: 1, groups: [[brass], [jelly], [wisp]] },
  { kind: 'elite', act: 1, groups: [[E.inkBlob], [E.glazeGolem]] },
  { kind: 'normal', act: 1, groups: [[mimic, E.drip], [brass, E.leechDrip], [hourglass, mimic]] },
  { kind: 'boss', act: 1, groups: [[E.drip, E.rustGolem], [mimic, E.rustGolem]] },
  // Act 2
  { kind: 'normal', act: 2, groups: [[mimic, jelly], [brass, hourglass], [mimic, crab]] },
  { kind: 'normal', act: 2, groups: [[brass, mimic], [jelly, mite], [hourglass, brass]] },
  { kind: 'elite', act: 2, groups: [[bastion, E.drip], [weaver, mimic]] },
  { kind: 'normal', act: 2, groups: [[mimic, brass, E.drip], [hourglass, jelly, mimic], [brass, crab, E.leechDrip]] },
  { kind: 'boss', act: 2, groups: [[E.drip, weaver, E.drip], [brass, sentinel]] },
  // Act 3
  { kind: 'normal', act: 3, groups: [[late(mimic), late(jelly)], [late(brass), late(hourglass), late(E.leechDrip)]] },
  { kind: 'normal', act: 3, groups: [[late(djinn), late(mimic)], [late(brass), late(mite), late(hourglass)]] },
  { kind: 'elite', act: 3, groups: [[late(bastion), late(mimic)], [late(weaver), late(brass)]] },
  { kind: 'normal', act: 3, groups: [[late(mimic), late(crab), late(brass)], [late(jelly), late(brass), late(hourglass)]] },
  { kind: 'boss', act: 3, groups: [[late(mimic), E.ironSovereign, late(brass)]] },
];

/** Floor 10, the summit: Quicksilver Ooze, Prism Shade, The Grand Alchemist (elite), and the Chroma Leviathan (every new intent). */
const FLOOR_10: readonly EncounterSlot[] = [
  // Act 1
  { kind: 'normal', act: 1, groups: [[ooze], [mimic], [hourglass]] },
  { kind: 'normal', act: 1, groups: [[shade], [brass], [jelly]] },
  { kind: 'elite', act: 1, groups: [[E.inkBlob], [E.glazeGolem]] },
  { kind: 'normal', act: 1, groups: [[ooze, E.drip], [shade, E.leechDrip], [mimic, ooze]] },
  { kind: 'boss', act: 1, groups: [[E.drip, E.rustGolem], [ooze, E.rustGolem]] },
  // Act 2
  { kind: 'normal', act: 2, groups: [[ooze, brass], [shade, mimic], [ooze, jelly]] },
  { kind: 'normal', act: 2, groups: [[shade, ooze], [brass, hourglass], [mimic, shade]] },
  { kind: 'elite', act: 2, groups: [[E.grandAlchemist, E.drip], [bastion, ooze]] },
  { kind: 'normal', act: 2, groups: [[ooze, shade, E.drip], [mimic, brass, ooze], [shade, jelly, E.leechDrip]] },
  { kind: 'boss', act: 2, groups: [[E.drip, bastion, E.drip], [shade, weaver]] },
  // Act 3
  { kind: 'normal', act: 3, groups: [[late(ooze), late(brass)], [late(shade), late(mimic), late(E.leechDrip)]] },
  { kind: 'normal', act: 3, groups: [[late(sentinel), late(ooze)], [late(shade), late(hourglass), late(mimic)]] },
  { kind: 'elite', act: 3, groups: [[late(E.grandAlchemist), late(shade)], [late(bastion), late(ooze)]] },
  { kind: 'normal', act: 3, groups: [[late(ooze), late(brass), late(shade)], [late(jelly), late(shade), late(mimic)]] },
  { kind: 'boss', act: 3, groups: [[late(ooze), E.chromaLeviathan, late(shade)]] },
];

/** Each Floor's encounter table, before the Floor's enemy scaling. */
export const FLOOR_ENCOUNTERS: Readonly<Record<FloorId, readonly EncounterSlot[]>> = {
  1: FLOOR_1,
  2: FLOOR_2,
  3: FLOOR_3,
  4: FLOOR_4,
  5: FLOOR_5,
  6: FLOOR_6,
  7: FLOOR_7,
  8: FLOOR_8,
  9: FLOOR_9,
  10: FLOOR_10,
};

/** A Floor's final boss: the strongest enemy in its fight 15. */
export function floorBoss(floor: FloorId): EnemyDefinition {
  const group = FLOOR_ENCOUNTERS[floor].at(-1)!.groups[0]!;
  return group.reduce((boss, e) => (e.maxHp > boss.maxHp ? e : boss));
}
