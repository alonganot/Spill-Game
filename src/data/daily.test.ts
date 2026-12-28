import { describe, expect, it } from 'vitest';
import { applyRunAction, createRun, createSeededRng, dayKey, isDayKey, type EnemyDefinition, type RunConfig } from '../engine';
import { drawDaily } from '../engine/daily';
import { botAction } from '../engine/testBot';
import type { CharacterId } from './characters';
import { DAILY_CATALOG, DAILY_CHARACTERS, DAILY_MODIFIERS, dailyConfig, dailyFor, dailyPets, isDailyModifierId, type DailyModifierId } from './daily';
import { STANDARD_DIE } from './dice';
import { unlockedColorsFor, unlockedTertiariesFor, type FloorId } from './floors';
import { PET_ORDER, type PetId } from './pets';
import { runConfigFor } from './run';

const daysFrom = (year: number, count: number) =>
  Array.from({ length: count }, (_, i) => {
    const date = new Date(Date.UTC(year, 0, 1 + i));
    return dayKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  });

const floorConfig = (id: CharacterId, floor: FloorId, pet: PetId | null = null) =>
  runConfigFor(id, floor, unlockedColorsFor(floor - 1), [], pet, unlockedTertiariesFor(floor - 1));

describe('dailyFor', () => {
  it('never changes a known day (a change here changes everyone\'s daily)', () => {
    expect([20261214, 20261217, 20261220].map(dailyFor)).toMatchInlineSnapshot(`
      [
        {
          "characterId": "apprentice",
          "day": 20261214,
          "floor": 1,
          "modifier": "headStart",
          "pet": "quill",
        },
        {
          "characterId": "warrior",
          "day": 20261217,
          "floor": 4,
          "modifier": "boomTown",
          "pet": "hum",
        },
        {
          "characterId": "apprentice",
          "day": 20261220,
          "floor": 7,
          "modifier": "inkStorm",
          "pet": "smear",
        },
      ]
    `);
  });

  // The nine characters dailies drew from before the Spillmaster, in their order: any other list redraws the days to come.
  it('leaves the Spillmaster out, so every day keeps the character it had before him', () => {
    const before = ['apprentice', 'warrior', 'tank', 'venom', 'pyro', 'demon', 'healer', 'support', 'plaguemancer'] as const;
    expect(DAILY_CHARACTERS).toEqual(before);
    for (const day of daysFrom(2027, 730)) expect(dailyFor(day)).toEqual(drawDaily(day, { ...DAILY_CATALOG, characters: before }));
  });

  it('brings every character and modifier round, about evenly', () => {
    const days = daysFrom(2027, 2000);
    expect(days.every(isDayKey)).toBe(true);
    const draws = days.map(dailyFor);
    for (const id of DAILY_CHARACTERS) {
      const share = draws.filter((d) => d.characterId === id).length / days.length;
      expect(share * DAILY_CHARACTERS.length, id).toBeGreaterThan(0.7);
      expect(share * DAILY_CHARACTERS.length, id).toBeLessThan(1.3);
    }
    for (const modifier of DAILY_MODIFIERS) {
      const share = draws.filter((d) => d.modifier === modifier).length / days.length;
      expect(share * DAILY_MODIFIERS.length, modifier).toBeGreaterThan(0.7);
      expect(share * DAILY_MODIFIERS.length, modifier).toBeLessThan(1.3);
    }
    for (const pet of PET_ORDER) expect(draws.filter((d) => d.pet === pet).length, pet).toBeGreaterThan(50);
    for (const { modifier, floor, pet } of draws) expect(dailyPets(modifier, floor)).toContain(pet);
  });

  it('brings Cinder only once the Floor has Gold, Snare once it has Yellow, and never Prism Beetle with Small Palette', () => {
    expect(dailyPets('boomTown', 4)).toEqual(PET_ORDER.filter((id) => id !== 'cinder' && id !== 'snare'));
    expect(dailyPets('boomTown', 5)).toEqual(PET_ORDER.filter((id) => id !== 'snare'));
    expect(dailyPets('boomTown', 6)).toEqual(PET_ORDER);
    expect(dailyPets('smallPalette', 6)).toEqual(PET_ORDER.filter((id) => id !== 'prism_beetle'));
  });
});

describe('modifiers', () => {
  const base = floorConfig('tank', 3);
  const apply = (id: DailyModifierId, config: RunConfig = base) => dailyConfig(config, id);
  const enemiesOf = (config: RunConfig) => config.encounters.flatMap((slot) => slot.groups.flat());
  /** Each enemy of the run next to what the modifier made of it. */
  const pairs = (id: DailyModifierId): [EnemyDefinition, EnemyDefinition][] => {
    const changed = enemiesOf(apply(id));
    return enemiesOf(base).map((enemy, i) => [enemy, changed[i]!]);
  };

  it('knows its ids, and nothing else', () => {
    expect(new Set(DAILY_MODIFIERS).size).toBe(8);
    expect(DAILY_MODIFIERS.every(isDailyModifierId)).toBe(true);
    for (const bad of ['toString', 'ThinCanvas', '', null, 1]) expect(isDailyModifierId(bad)).toBe(false);
  });

  it('none leaves a way to Endless Mode, or touches the config it started from', () => {
    const before = structuredClone(base);
    for (const id of DAILY_MODIFIERS) expect(apply(id).endless).toBeNull();
    expect(base).toEqual(before);
  });

  it('Thin Canvas: half max HP (rounded up), a Standard die, and a dice cap of 4 (the limit stays)', () => {
    expect(apply('thinCanvas')).toEqual({
      ...base,
      endless: null,
      battle: { ...base.battle, playerMaxHp: 21 },
      startingDice: [...base.startingDice, STANDARD_DIE],
      startingDiceCap: 4,
    });
    expect(apply('thinCanvas', floorConfig('support', 1)).battle.playerMaxHp).toBe(18);
  });

  it('Ink Storm: every enemy Stains one face as its last action (one that already Stains is unchanged), and you get a Standard die', () => {
    expect(apply('inkStorm').startingDice).toEqual([...base.startingDice, STANDARD_DIE]);
    for (const [before, after] of pairs('inkStorm')) {
      if (before.intents.some((i) => i.type === 'stain')) expect(after).toEqual(before);
      else expect(after.intents).toEqual([...before.intents, { type: 'stain', faces: 1 }]);
      expect(after.maxHp).toBe(before.maxHp);
    }
  });

  it('Boom Town: fight and reward gold x2, every price x1.5; amounts, interest, and leftover paint stay', () => {
    const { economy, shopDice } = apply('boomTown');
    expect(economy.goldPerWin).toEqual({ normal: 14, elite: 36, boss: 48 });
    expect(economy.rewards).toEqual({ normal: { gold: 32, heal: 8 }, elite: { gold: 56, heal: 13 }, boss: { gold: 72, heal: 16 } });
    expect(economy.shop).toEqual({
      spotlightRepaintPrice: 18,
      draftRepaintPrice: 23,
      draftRepaintPriceStep: 8,
      draftRepaintChoices: 3,
      healPrice: 21,
      healAmount: 6,
      capPrice: 75,
      capPriceStep: 60,
      diceForSale: 2,
      spotlightPrice: 38,
      draftPrice: 53,
      draftChoices: 3,
      targetedPrice: 90,
      targetedPriceStep: 15,
      brushPrice: 90,
    });
    expect(shopDice.map((o) => o.price)).toEqual(base.shopDice.map((o) => Math.round(o.price * 1.5)));
    expect(economy).toMatchObject({ interest: base.economy.interest, leftoverColorGold: base.economy.leftoverColorGold });
  });

  it('Head Start: 80 gold, and fights pay half; rewards stay', () => {
    const config = apply('headStart');
    expect(config.startingGold).toBe(80);
    expect(config.economy).toEqual({ ...base.economy, goldPerWin: { normal: 4, elite: 9, boss: 12 } });
    expect(createRun(config, createSeededRng(1)).state.gold).toBe(80);
  });

  it.each([
    ['brittle', 0.65, 1.35],
    ['thickPaint', 1.3, 0.8],
  ] as const)('%s: enemy HP x%s, Attack and Poison x%s; Block and Heal stay', (id, hp, hit) => {
    for (const [before, after] of pairs(id)) {
      expect(after.maxHp).toBe(Math.round(before.maxHp * hp));
      expect(after.intents).toEqual(
        before.intents.map((i) => {
          if (i.type === 'attack') return { ...i, amount: Math.round(i.amount * hit) };
          return i.type === 'poison' ? { ...i, stacks: Math.round(i.stacks * hit) } : i;
        }),
      );
    }
  });

  it('Wildfire: each Burn stack deals 8', () => {
    expect(apply('wildfire').battle).toEqual({ ...base.battle, status: { ...base.battle.status, burnDamage: 8 } });
  });

  it('Small Palette: a pool of 7 and a Standard die, under the usual dice cap', () => {
    expect(apply('smallPalette')).toEqual({
      ...base,
      endless: null,
      battle: { ...base.battle, maxPoolSize: 7 },
      startingDice: [...base.startingDice, STANDARD_DIE],
    });
  });

  // The week's easiest and hardest Floors, so each modifier meets both Arenas' enemies.
  it.each(DAILY_MODIFIERS)('the bot finishes runs with %s, with no refused action', (id) => {
    for (const [i, characterId] of DAILY_CHARACTERS.entries()) {
      for (const floor of [1, 7] as const) {
        // Each character with another of the pets the day could bring.
        const pets = dailyPets(id, floor);
        const config = apply(id, floorConfig(characterId, floor, pets[i % pets.length]));
        const rng = createSeededRng(20261214);
        let { state: run } = createRun(config, rng);
        for (let guard = 0; guard < 20000 && run.phase !== 'victory' && run.phase !== 'defeat'; guard++) {
          const action = botAction(run, config, { endless: true });
          const result = applyRunAction(run, action, config, rng);
          if (!result.ok) throw new Error(`${characterId} F${floor}: ${JSON.stringify(action)} failed with ${result.error}`);
          run = result.state;
        }
        expect(['victory', 'defeat'], `${characterId} F${floor}`).toContain(run.phase);
        expect(run.endless).toBeNull();
      }
    }
  }, 60_000);
});
