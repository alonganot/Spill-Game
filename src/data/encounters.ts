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

/**
 * Each Floor's encounter table, before the Floor's enemy scaling. Floors 2-5
 * reuse Floor 1's until their own enemies and bosses arrive (Milestone 10.7, Task 4).
 */
export const FLOOR_ENCOUNTERS: Readonly<Record<FloorId, readonly EncounterSlot[]>> = {
  1: FLOOR_1,
  2: FLOOR_1,
  3: FLOOR_1,
  4: FLOOR_1,
  5: FLOOR_1,
};
