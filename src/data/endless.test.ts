import { describe, expect, it } from 'vitest';
import { createSeededRng, drawEndlessStage } from '../engine';
import { FLOOR_ENCOUNTERS } from './encounters';
import { ENDLESS_SCALING, endlessSlots } from './endless';
import { arenaFor, FLOOR_ORDER, FLOORS } from './floors';
import { endlessConfig, runConfigFor } from './run';
import { enemySprite } from './sprites';

const key = (group: readonly { id: string }[]) => group.map((e) => e.id).join('+');

describe.each(FLOOR_ORDER)('Endless fights on Floor %i', (floor) => {
  it("repeats Act 3's pattern, with a choice in every slot and no repeated group", () => {
    const slots = endlessSlots(floor);
    expect(slots.map((s) => s.kind)).toEqual(['normal', 'normal', 'elite', 'normal', 'boss']);
    for (const { groups } of slots) {
      expect(groups.length).toBeGreaterThanOrEqual(2);
      expect(new Set(groups.map(key)).size).toBe(groups.length);
    }
  });

  it('generates 100 valid fights: groups of this Floor or an earlier one of its Arena, climbing with no cap', () => {
    const config = endlessConfig(floor);
    const rng = createSeededRng(floor);
    const allowed = new Set(
      FLOOR_ORDER.filter((f) => f <= floor && arenaFor(f) === arenaFor(floor)).flatMap((f) =>
        FLOOR_ENCOUNTERS[f].filter((s) => s.act === 3 || s.kind === 'boss').flatMap((s) => s.groups.map((g) => `${s.kind}:${key(g)}`)),
      ),
    );
    const bases = new Map(config.slots.flatMap((s) => s.groups.map((g) => [key(g), g] as const)));
    for (let n = 1; n <= 100; n++) {
      const stage = drawEndlessStage(config, n, rng);
      // Fight 15 + n: every 5th one is a boss, and the one two before it an elite.
      expect(stage.kind).toBe(n % 5 === 0 ? 'boss' : n % 5 === 3 ? 'elite' : 'normal');
      expect(allowed.has(`${stage.kind}:${key(stage.enemies)}`), key(stage.enemies)).toBe(true);
      expect(stage.enemies.length).toBeGreaterThanOrEqual(2);
      expect(stage.enemies.length).toBeLessThanOrEqual(3);
      const base = bases.get(key(stage.enemies))!;
      stage.enemies.forEach((enemy, i) => {
        expect(enemySprite(enemy.id), enemy.id).toBeDefined();
        expect(enemy.maxHp).toBe(Math.round(base[i]!.maxHp * (1 + n * ENDLESS_SCALING.hpPerFight)));
        for (const intent of enemy.intents) if (intent.type === 'stain') expect(intent.faces ?? 1).toBe(FLOORS[floor].stainFaces);
      });
    }
  });

  it('is in the run config', () => {
    expect(runConfigFor('apprentice', floor).endless).toEqual(endlessConfig(floor));
  });
});

it("toughens the first Floor's extra boss like the rest of Act 3", () => {
  const smudge = endlessSlots(1).at(-1)!.groups[1]![1]!;
  const act2 = FLOOR_ENCOUNTERS[1][9]!.groups[0]![1]!;
  expect([smudge.id, act2.id]).toEqual(['grandSmudge', 'grandSmudge']);
  expect(smudge.maxHp).toBeGreaterThan(act2.maxHp);
});
