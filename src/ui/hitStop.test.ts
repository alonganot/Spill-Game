import { afterEach, describe, expect, it, vi } from 'vitest';
import { BIG_HIT } from '../audio/sfxPresets';
import { FLOOR_ENCOUNTERS } from '../data/encounters';
import { bossIndex, type BattleEvent } from '../engine';
import { beatDuration } from './anim';
import { HIT_STOP_MS, hitStopMs, isHeavyHit, shakesArena } from './hitStop';

type Source = 'attack' | 'poison' | 'burn' | 'pet';
const onEnemy = (amount: number, enemy = 0, source: Source = 'attack', blocked = 0): BattleEvent => ({ type: 'damaged', target: 'enemy', enemy, amount, blocked, source });
const onYou = (amount: number, source: Source = 'attack'): BattleEvent => ({ type: 'damaged', target: 'player', amount, blocked: 0, source });
const cast: BattleEvent = { type: 'triggered', attackId: 'ember', target: 0 };
const ampedUsed: BattleEvent = { type: 'statusEnded', target: 'player', status: 'amped' };

/** The freeze of every beat, with the enemies' HP as each beat shows it. */
const freezes = (events: BattleEvent[], hp: number[], reduced = false) =>
  events.map((e, i) => {
    if (e.type === 'damaged' && e.target === 'enemy') hp = hp.map((v, n) => (n === e.enemy ? v - e.amount : v));
    return hitStopMs(events, i, hp, reduced);
  });

describe('hitStopMs', () => {
  it('freezes a heavy hit, by you or on you, and no lighter one', () => {
    expect(freezes([cast, onEnemy(BIG_HIT)], [50])).toEqual([0, HIT_STOP_MS.heavy]);
    expect(freezes([onYou(BIG_HIT)], [50])).toEqual([HIT_STOP_MS.heavy]);
    expect(freezes([cast, onEnemy(BIG_HIT - 1), onYou(BIG_HIT - 1)], [50])).toEqual([0, 0, 0]);
  });

  it('counts HP lost, not what Block soaked up', () => {
    expect(freezes([onEnemy(2, 0, 'attack', 20)], [50])).toEqual([0]);
  });

  it('does not call a big tick a heavy hit', () => {
    expect(freezes([onEnemy(12, 0, 'poison'), onYou(12, 'burn')], [50])).toEqual([0, 0]);
    expect(isHeavyHit(onEnemy(12, 0, 'pet'))).toBe(true);
  });

  it('freezes only the first damage of an Amped spell, over a heavy hit', () => {
    expect(freezes([cast, ampedUsed, onEnemy(4), onEnemy(4)], [50])).toEqual([0, 0, HIT_STOP_MS.amped, 0]);
    expect(freezes([cast, ampedUsed, onEnemy(12), onEnemy(12)], [50])).toEqual([0, 0, HIT_STOP_MS.amped, HIT_STOP_MS.heavy]);
  });

  it('passes over a fully blocked hit and Thorns to the first damage an Amped spell really deals', () => {
    const events = [cast, ampedUsed, onEnemy(0, 0, 'attack', 5), onYou(3), onEnemy(4, 1)];
    expect(freezes(events, [50, 50])).toEqual([0, 0, 0, 0, HIT_STOP_MS.amped]);
  });

  it('never freezes for an Amped spell that deals no damage', () => {
    const block: BattleEvent = { type: 'blockGained', target: 'player', amount: 10 };
    expect(freezes([cast, ampedUsed, block], [50])).toEqual([0, 0, 0]);
    expect(freezes([cast, ampedUsed, onEnemy(0, 0, 'attack', 8)], [50])).toEqual([0, 0, 0]);
  });

  it('freezes longest for a defeat, by a spell or by a tick', () => {
    expect(freezes([cast, ampedUsed, onEnemy(12)], [12])).toEqual([0, 0, HIT_STOP_MS.defeat]);
    expect(freezes([onEnemy(2, 0, 'poison')], [2])).toEqual([HIT_STOP_MS.defeat]);
    expect(freezes([onEnemy(1, 0, 'burn')], [1])).toEqual([HIT_STOP_MS.defeat]);
    // Your own defeat is no enemy's.
    expect(freezes([onYou(3)], [50])).toEqual([0]);
  });

  it('judges each enemy an area spell hits on its own beat', () => {
    expect(freezes([cast, onEnemy(3, 0), onEnemy(6, 1), onEnemy(10, 2)], [3, 40, 40])).toEqual([0, HIT_STOP_MS.defeat, 0, HIT_STOP_MS.heavy]);
    expect(freezes([cast, ampedUsed, onEnemy(6, 0), onEnemy(6, 1), onEnemy(6, 2)], [40, 40, 6])).toEqual([
      0, 0, HIT_STOP_MS.amped, 0, HIT_STOP_MS.defeat,
    ]);
  });

  it('never freezes under reduced motion, or past the last beat', () => {
    expect(freezes([cast, ampedUsed, onEnemy(12), onYou(12)], [12], true)).toEqual([0, 0, 0, 0]);
    expect(hitStopMs([onEnemy(12)], 1, [0], false)).toBe(0);
  });
});

describe('beat durations', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('leave room for the longest freeze and the 350ms shake', () => {
    expect(beatDuration(onEnemy(12))).toBe(450);
    expect(HIT_STOP_MS.defeat + 350).toBeLessThan(beatDuration(onEnemy(12)));
  });

  it('are still none under reduced motion', () => {
    vi.stubGlobal('window', { matchMedia: () => ({ matches: true }) });
    expect(beatDuration(onEnemy(12))).toBe(0);
  });
});

describe('shakesArena', () => {
  it('shakes for a heavy hit on you, not one on an enemy', () => {
    expect(shakesArena(onYou(BIG_HIT), [50], null)).toBe(true);
    expect(shakesArena(onYou(BIG_HIT - 1), [50], null)).toBe(false);
    expect(shakesArena(onEnemy(30), [20], 0)).toBe(false);
    expect(shakesArena(null, [50], 0)).toBe(false);
  });

  it("shakes for the Boss's defeat, not its escort's or an ordinary enemy's", () => {
    expect(shakesArena(onEnemy(5, 1), [9, 0], 1)).toBe(true);
    expect(shakesArena(onEnemy(2, 1, 'poison'), [9, 0], 1)).toBe(true);
    expect(shakesArena(onEnemy(5, 0), [0, 40], 1)).toBe(false);
    expect(shakesArena(onEnemy(5, 0), [0], null)).toBe(false);
  });

  it('takes the toughest enemy as the Boss, never a Drip beside it', () => {
    expect(bossIndex([{ maxHp: 8 }, { maxHp: 60 }, { maxHp: 8 }])).toBe(1);
    for (const slot of Object.values(FLOOR_ENCOUNTERS).flat().filter((s) => s.kind === 'boss')) {
      for (const group of slot.groups) expect(group[bossIndex(group)]!.id).not.toBe('drip');
    }
  });
});
