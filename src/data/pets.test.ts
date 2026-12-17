import { describe, expect, it } from 'vitest';
import { isAchievementId } from './achievements';
import { isPetId, PET_NUMBERS, PET_ORDER, PETS, runPetConfig } from './pets';

describe('pets (RULES.md §4, Pets)', () => {
  it('lists all ten pets once, each under its own id', () => {
    expect(PET_ORDER).toHaveLength(10);
    expect(new Set(PET_ORDER).size).toBe(10);
    expect([...PET_ORDER].sort()).toEqual(Object.keys(PETS).sort());
    for (const id of PET_ORDER) expect(PETS[id].id).toBe(id);
  });

  it('unlocks each pet with a real achievement and 500–1,000 Essence', () => {
    for (const id of PET_ORDER) {
      expect(isAchievementId(PETS[id].unlockAchievement)).toBe(true);
      expect(PETS[id].unlockCost).toBeGreaterThanOrEqual(500);
      expect(PETS[id].unlockCost).toBeLessThanOrEqual(1000);
    }
  });

  it('matches the rules table: kinds, unlocks, Essence, and the paint gate', () => {
    const table = PET_ORDER.map((id) => [id, PETS[id].kind, PETS[id].unlockAchievement, PETS[id].unlockCost, PETS[id].requiredColor]);
    expect(table).toEqual([
      ['scrape', 'tap', 'untouchable', 750, undefined],
      ['quill', 'passive', 'tower_climber', 500, undefined],
      ['hum', 'fed', 'palette_overflow', 750, undefined],
      ['smear', 'everyTurn', 'toxic_overload', 750, undefined],
      ['cinder', 'passive', 'trial_by_fire', 1000, 'gold'],
      ['gilt', 'passive', 'penny_pincher', 750, undefined],
      ['prism_beetle', 'passive', 'double_trouble', 1000, undefined],
      ['suds', 'passive', 'clean_slate', 750, undefined],
      ['tock', 'everyTurn', 'fortress', 1000, undefined],
      ['snare', 'passive', 'master_of_the_spectrum', 1000, 'yellow'],
    ]);
  });

  it('has the starting numbers from the rules', () => {
    expect(PET_NUMBERS).toEqual({
      scrape: { usesPerFight: 2, dropsEaten: 1 },
      quill: { upgradesPerEliteWin: 1 },
      hum: { meterSize: 1, spellMultiplier: 2, stingHp: 1 },
      smear: { poisonPerTurn: 1, startingSelfPoison: 1 },
      cinder: { bountyPerBurn: 1, burnTickReduction: 2 },
      gilt: { goldPerKill: 1, goldPerBounty: 1 },
      prism_beetle: { firstMixDrops: 2, poolSizeChange: -4 },
      suds: { facesPerWin: 1, goldPerFace: 2 },
      tock: { everyTurns: 3, poolSizeChange: -2 },
      snare: { damagePerSkip: 6, startingSelfPoison: 1 },
    });
  });

  it('recognizes pet ids', () => {
    expect(isPetId('hum')).toBe(true);
    expect(isPetId('dragon')).toBe(false);
    expect(isPetId('toString')).toBe(false);
    expect(isPetId(null)).toBe(false);
  });

  it("builds the run config's pet", () => {
    expect(runPetConfig(null)).toBeNull();
    expect(runPetConfig('hum')).toEqual({ id: 'hum', kind: 'fed', numbers: PET_NUMBERS.hum });
    for (const id of PET_ORDER) expect(runPetConfig(id)?.numbers).toBe(PET_NUMBERS[id]);
  });
});
