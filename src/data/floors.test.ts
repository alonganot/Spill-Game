import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../engine/rng';
import { applyRunAction, createRun } from '../engine/run';
import { botAction } from '../engine/testBot';
import { upgradableSpells } from '../engine/upgrades';
import type { AttackDefinition, BaseColor, RunConfig, RunState } from '../engine/types';
import { CHARACTERS } from './characters';
import { BASE_COLORS, MIX_RECIPES, TERTIARY_COLORS } from './colors';
import {
  arenaFor,
  BASE_PALETTE,
  DEFAULT_FLOOR,
  floorBaseUnlocks,
  FLOOR_ORDER,
  FLOORS,
  floorPaintUnlock,
  floorTertiaryUnlocks,
  floorUnlocking,
  isFlameForgeFloor,
  isFloorId,
  MEDAL_FLOORS,
  medalFloorOf,
  paintUnlockFloor,
  unlockedColorsFor,
  rainbowUnlockedFor,
  unlockedTertiariesFor,
} from './floors';
import { FLOOR_ENCOUNTERS, floorBoss } from './encounters';
import { defaultRunConfig, floorEncounters, runConfigFor, runRecipes, spellAvailable } from './run';

const LOCKED = ['white', 'black', 'gold'] as const;

/** Every color a config's spells, mixes, shop dice, or repaint could put in play. */
function colorsInPlay(cfg: RunConfig): Set<string> {
  const colors = new Set<string>(cfg.repaintColors);
  for (const a of cfg.battle.attacks) for (const c of Object.keys(a.cost)) colors.add(c);
  for (const r of cfg.battle.recipes) for (const c of r.inputs) colors.add(c);
  for (const o of cfg.shopDice) for (const f of o.die.faces) colors.add(f);
  return colors;
}

/** Plays the run to its first shop with the test bot, so its stock is drawn. */
function firstShop(cfg: RunConfig, seed: number): RunState {
  const rng = createSeededRng(seed);
  let { state: run } = createRun(cfg, rng);
  for (let guard = 0; guard < 2000 && run.phase !== 'shop' && run.phase !== 'defeat'; guard++) {
    const result = applyRunAction(run, botAction(run, cfg), cfg, rng);
    if (!result.ok) throw new Error(result.error);
    run = result.state;
  }
  return run;
}

describe('floors', () => {
  it('lists Floors 1-10 in order, Floor 1 first', () => {
    expect(FLOOR_ORDER).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(DEFAULT_FLOOR).toBe(1);
    for (const id of FLOOR_ORDER) expect(FLOORS[id].id).toBe(id);
    expect(isFloorId(3)).toBe(true);
    expect(isFloorId(10)).toBe(true);
    for (const bad of [0, 11, 2.5, '2', null]) expect(isFloorId(bad)).toBe(false);
  });

  it('splits the tower into Arena 1 (Floors 1-5) and Arena 2 (Floors 6-10)', () => {
    expect(FLOOR_ORDER.map(arenaFor)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2]);
    expect(FLOOR_ORDER.filter(isFlameForgeFloor)).toEqual([6, 7, 8, 9, 10]);
  });

  it('maps each Floor to its medal slot: Floor N and Floor N + 5 share medal N', () => {
    expect(MEDAL_FLOORS).toEqual([1, 2, 3, 4, 5]);
    expect(FLOOR_ORDER.map(medalFloorOf)).toEqual([1, 2, 3, 4, 5, 1, 2, 3, 4, 5]);
  });

  it('has the RULES.md §4 numbers for Floors 6-10', () => {
    const arena2 = ([6, 7, 8, 9, 10] as const).map((id) => FLOORS[id]);
    expect(arena2.map((f) => f.enemyHpScale)).toEqual([1.19, 1.21, 1.23, 1.25, 1.28]);
    expect(arena2.map((f) => f.enemyPowerScale)).toEqual([1.16, 1.17, 1.18, 1.19, 1.21]);
    expect(arena2.map((f) => f.essenceMultiplier)).toEqual([2.25, 2.5, 2.75, 3, 3.5]);
  });

  it('gets harder and pays more Essence on every Floor', () => {
    const f = FLOOR_ORDER.map((id) => FLOORS[id]);
    expect(f[0]).toMatchObject({ enemyHpScale: 1, enemyPowerScale: 1, essenceMultiplier: 1 });
    for (let i = 1; i < f.length; i++) {
      expect(f[i]!.enemyHpScale).toBeGreaterThan(f[i - 1]!.enemyHpScale);
      expect(f[i]!.enemyPowerScale).toBeGreaterThan(f[i - 1]!.enemyPowerScale);
      expect(f[i]!.essenceMultiplier).toBeGreaterThan(f[i - 1]!.essenceMultiplier);
    }
  });

  it('a Stain turns 1 face Dirty on Floors 1-2, 2 on 3-4, 3 on 5-9, and 4 on 10', () => {
    expect(FLOOR_ORDER.map((id) => FLOORS[id].stainFaces)).toEqual([1, 1, 2, 2, 3, 3, 3, 3, 3, 4]);
  });

  it('Floors 2, 3, and 4 unlock White, Black, and Gold, Floors 5-9 a Tertiary color, and Floor 10 Rainbow (RULES.md §4)', () => {
    expect(FLOOR_ORDER.map((id) => FLOORS[id].unlocks)).toEqual([
      [],
      ['white'],
      ['black'],
      ['gold'],
      ['yellow'],
      ['teal'],
      ['amber'],
      ['violet'],
      ['silver'],
      ['rainbow'],
    ]);
    expect(LOCKED.map(floorUnlocking)).toEqual([2, 3, 4]);
    expect((['yellow', 'teal', 'amber', 'violet', 'silver'] as const).map(floorUnlocking)).toEqual([5, 6, 7, 8, 9]);
    expect(floorBaseUnlocks(2)).toEqual(['white']);
    expect(floorBaseUnlocks(5)).toEqual([]);
    expect(floorTertiaryUnlocks(2)).toEqual([]);
    expect(floorTertiaryUnlocks(5)).toEqual(['yellow']);
    expect(floorBaseUnlocks(10)).toEqual([]);
    expect(floorTertiaryUnlocks(10)).toEqual([]);
    expect(FLOOR_ORDER.map(floorPaintUnlock)).toEqual([undefined, 'white', 'black', 'gold', undefined, undefined, undefined, undefined, undefined, 'rainbow']);
  });

  it('unlocks Rainbow only once Floor 10 is cleared (Milestone 30)', () => {
    expect([0, 5, 9, 10].map(rainbowUnlockedFor)).toEqual([false, false, false, true]);
    expect(paintUnlockFloor('rainbow')).toBe(10);
    const [locked, open] = [false, true].map((rainbow) => runConfigFor('apprentice', 10, unlockedColorsFor(9), [], null, unlockedTertiariesFor(9), rainbow));
    expect(locked).toMatchObject({ rainbowRepaintChance: 0, map: { rareEvent: null } });
    expect(open!.rainbowRepaintChance).toBeGreaterThan(0);
    expect(open!.map!.rareEvent).not.toBeNull();
  });

  it('opens Tertiary colors as Floors 5-9 are cleared', () => {
    expect(unlockedTertiariesFor(4)).toEqual([]);
    expect(unlockedTertiariesFor(5)).toEqual(['yellow']);
    expect(unlockedTertiariesFor(7)).toEqual(['yellow', 'teal', 'amber']);
    expect(unlockedTertiariesFor(10)).toEqual(['yellow', 'teal', 'amber', 'violet', 'silver']);
  });

  it('unlocks colors as Floors are cleared', () => {
    expect(BASE_PALETTE).toEqual(['red', 'blue', 'green']);
    expect(unlockedColorsFor(0)).toEqual(['red', 'blue', 'green']);
    expect(unlockedColorsFor(1)).toEqual(['red', 'blue', 'green']);
    expect(unlockedColorsFor(2)).toEqual(['red', 'blue', 'green', 'white']);
    expect(unlockedColorsFor(3)).toEqual(['red', 'blue', 'green', 'white', 'black']);
    expect(unlockedColorsFor(4)).toEqual([...BASE_COLORS]);
    expect(unlockedColorsFor(5)).toEqual([...BASE_COLORS]);
    expect(unlockedColorsFor(10)).toEqual([...BASE_COLORS]);
  });

  it('the Healer needs White and the Demon needs Black; everyone else needs nothing', () => {
    expect(CHARACTERS.healer.requiredColor).toBe('white');
    expect(CHARACTERS.demon.requiredColor).toBe('black');
    for (const id of ['apprentice', 'warrior', 'tank', 'venom'] as const) expect(CHARACTERS[id].requiredColor).toBeUndefined();
  });
});

describe('floorEncounters', () => {
  it('leaves Floor 1 as it is', () => {
    expect(floorEncounters(1)).toBe(FLOOR_ENCOUNTERS[1]);
  });

  it('scales every enemy up, Floor by Floor, keeping kinds, acts, and ids', () => {
    for (let i = 1; i < FLOOR_ORDER.length; i++) {
      const lowerId = FLOOR_ORDER[i - 1]!;
      const higherId = FLOOR_ORDER[i]!;
      // Compare like with like: only Floors that share a table (each Floor's own enemies arrive later).
      if (FLOOR_ENCOUNTERS[lowerId] !== FLOOR_ENCOUNTERS[higherId]) continue;
      const lower = floorEncounters(lowerId);
      floorEncounters(higherId).forEach((slot, s) => {
        expect(slot.kind).toBe(lower[s]!.kind);
        expect(slot.act).toBe(lower[s]!.act);
        slot.groups.forEach((group, g) =>
          group.forEach((enemy, e) => {
            const before = lower[s]!.groups[g]![e]!;
            expect(enemy.id).toBe(before.id);
            // Rounding can hold a small enemy's HP for a Floor (13 × 1.30 and 13 × 1.34 both round to 17).
            expect(enemy.maxHp).toBeGreaterThanOrEqual(before.maxHp);
            enemy.intents.forEach((intent, n) => {
              const was = before.intents[n]!;
              if (intent.type === 'attack' && was.type === 'attack') expect(intent.amount).toBeGreaterThanOrEqual(was.amount);
            });
          }),
        );
      });
    }
  });

  it("puts the Floor's Stain count on every Stain intent, and nothing else changes kind", () => {
    for (const id of FLOOR_ORDER) {
      const raw = FLOOR_ENCOUNTERS[id];
      const scaled = floorEncounters(id);
      let stains = 0;
      raw.forEach((slot, s) =>
        slot.groups.forEach((group, g) =>
          group.forEach((enemy, e) =>
            enemy.intents.forEach((intent, n) => {
              const after = scaled[s]!.groups[g]![e]!.intents[n]!;
              expect(after.type).toBe(intent.type);
              if (after.type !== 'stain') return;
              stains++;
              expect(after.faces ?? 1, `Floor ${id} ${enemy.id}`).toBe(FLOORS[id].stainFaces);
            }),
          ),
        ),
      );
      expect(stains, `Floor ${id} has Stainers`).toBeGreaterThan(0);
    }
  });

  it("applies the Floor's scaling to every enemy, the final boss included", () => {
    for (const id of FLOOR_ORDER) {
      const raw = FLOOR_ENCOUNTERS[id];
      const scaled = floorEncounters(id);
      raw.forEach((slot, s) =>
        slot.groups.forEach((group, g) =>
          group.forEach((enemy, e) => {
            const after = scaled[s]!.groups[g]![e]!;
            expect(after.id).toBe(enemy.id);
            expect(after.maxHp, `Floor ${id} ${enemy.id}`).toBe(Math.round(enemy.maxHp * FLOORS[id].enemyHpScale));
          }),
        ),
      );
    }
  });
});

describe('runConfigFor with Floors and unlocked colors', () => {
  it('defaults to Floor 1 with every color: the full game', () => {
    expect(runConfigFor('apprentice')).toEqual(defaultRunConfig());
    expect(defaultRunConfig()).toMatchObject({ floor: 1, essenceMultiplier: 1, repaintColors: BASE_COLORS });
  });

  it('carries the Floor, its scaling, and its Essence multiplier', () => {
    const cfg = runConfigFor('apprentice', 4, BASE_PALETTE);
    expect(cfg).toMatchObject({ floor: 4, essenceMultiplier: FLOORS[4].essenceMultiplier });
    expect(cfg.encounters).toEqual(floorEncounters(4));
  });

  it('starts a run on every Arena 2 Floor with its own scaling and Essence multiplier', () => {
    for (const floor of [6, 7, 8, 9, 10] as const) {
      const cfg = runConfigFor('apprentice', floor);
      expect(cfg).toMatchObject({ floor, essenceMultiplier: FLOORS[floor].essenceMultiplier });
      expect(cfg.encounters).toHaveLength(15);
      expect(cfg.encounters.at(-1)!.groups.flat().map((e) => e.id)).toContain(floorBoss(floor).id);
    }
  });

  it('with only the base palette: no White, Black, or Gold anywhere', () => {
    const cfg = runConfigFor('apprentice', 1, BASE_PALETTE);
    expect(cfg.repaintColors).toEqual(['red', 'blue', 'green']);
    for (const c of LOCKED) expect(colorsInPlay(cfg).has(c)).toBe(false);
    expect(cfg.shopDice.map((o) => o.die.id)).not.toEqual(expect.arrayContaining(['cleric']));
    expect(cfg.shopDice.map((o) => o.die.id).sort()).toEqual(['ash', 'dusk', 'ember', 'lagoon', 'moss', 'standard', 'tide']);
    expect(cfg.battle.recipes.map((r) => r.output)).toEqual(['purple', 'cyan', 'orange']);
    // Every Red/Blue/Green spell is still there.
    const names = cfg.battle.attacks.map((a) => a.id);
    for (const id of ['ember', 'splash', 'prism', 'sporeCloud']) expect(names).toContain(id);
  });

  it('each unlock adds its paint, its shop dice, and its spells', () => {
    const white = runConfigFor('apprentice', 3, unlockedColorsFor(2));
    expect(white.repaintColors).toContain('white');
    expect(white.shopDice.map((o) => o.die.id)).toContain('cleric');
    expect(white.shopDice.map((o) => o.die.id)).not.toContain('monochrome');
    expect(white.battle.attacks.map((a) => a.id)).toEqual(expect.arrayContaining(['purify', 'mend', 'frostbite']));
    expect(colorsInPlay(white).has('black')).toBe(false);

    const black = runConfigFor('apprentice', 4, unlockedColorsFor(3));
    expect(black.shopDice.map((o) => o.die.id)).toEqual(expect.arrayContaining(['cleric', 'occult', 'monochrome']));
    expect(black.battle.attacks.map((a) => a.id)).toEqual(expect.arrayContaining(['hex', 'eclipse', 'soulSiphon']));
    expect(colorsInPlay(black).has('gold')).toBe(false);

    const all = runConfigFor('apprentice', 5, unlockedColorsFor(4));
    expect(all.battle.attacks).toEqual(defaultRunConfig().battle.attacks);
    expect(all.repaintColors).toEqual(BASE_COLORS);
  });

  it("a character's own dice colors count as unlocked for its spells, but not for the shop or repaint", () => {
    const healer = runConfigFor('healer', 1, BASE_PALETTE);
    expect(healer.battle.attacks.map((a) => a.id)).toEqual(expect.arrayContaining(['purify', 'aegis', 'mend']));
    expect(healer.repaintColors).toEqual(['red', 'blue', 'green']);
    expect(healer.shopDice.some((o) => o.die.faces.includes('white'))).toBe(false);
    expect(healer.battle.attacks.some((a) => 'black' in a.cost)).toBe(false);
  });

  it('a run never draws a shop die, spell upgrade, or reward with a locked color', () => {
    const cfg = runConfigFor('apprentice', 1, BASE_PALETTE);
    const locked = (colors: readonly string[]) => colors.some((c) => (LOCKED as readonly string[]).includes(c));
    for (let seed = 1; seed <= 20; seed++) {
      const shop = firstShop(cfg, seed);
      if (shop.phase !== 'shop') continue;
      for (const offer of shop.shopStock) expect(locked(offer.die.faces)).toBe(false);
      for (const spell of upgradableSpells(shop, cfg)) expect(locked(Object.keys(spell.cost))).toBe(false);
      const spotlight = cfg.battle.attacks.find((a) => a.id === shop.shopUpgrades.spotlight);
      if (spotlight) expect(locked(Object.keys(spotlight.cost))).toBe(false);
    }
  });

  it('opens Navy, and Hush with it, once Black is unlocked (Milestone 18)', () => {
    const white = runConfigFor('apprentice', 3, unlockedColorsFor(2), [], null, []);
    expect(white.battle.recipes.map((r) => r.output)).not.toContain('navy');
    expect(white.battle.attacks.map((a) => a.id)).not.toContain('hush');
    const black = runConfigFor('apprentice', 4, unlockedColorsFor(3), [], null, []);
    expect(black.battle.recipes.map((r) => r.output)).toContain('navy');
    expect(black.battle.attacks.map((a) => a.id)).toContain('hush');
    expect(black.paintTiers.find((t) => t.tier === 'secondary')!.colors).toContain('navy');
    // The Demon's own Black faces open Navy for its spells, even on the base palette.
    expect(runConfigFor('demon', 1, BASE_PALETTE, [], null, []).battle.attacks.map((a) => a.id)).toContain('hush');
  });

  it('mixes a Tertiary color only once its Floor is cleared and its inputs can be made', () => {
    const tertiaries = (cfg: RunConfig) => cfg.battle.recipes.map((r) => r.output).filter((c) => (TERTIARY_COLORS as readonly string[]).includes(c));
    // Floor 5 with every base paint, but Floor 5 not yet cleared: no Tertiary.
    expect(tertiaries(runConfigFor('apprentice', 5, unlockedColorsFor(4), [], null, unlockedTertiariesFor(4)))).toEqual([]);
    // Floor 5 cleared opens Yellow; Floor 9 cleared opens all five.
    expect(tertiaries(runConfigFor('apprentice', 6, unlockedColorsFor(5), [], null, unlockedTertiariesFor(5)))).toEqual(['yellow']);
    expect(tertiaries(runConfigFor('apprentice', 10, unlockedColorsFor(9), [], null, unlockedTertiariesFor(9)))).toEqual([...TERTIARY_COLORS]);
    // Open, but missing an input's paint: no White or Black, so nothing; no Gold, so no Amber.
    expect(tertiaries(runConfigFor('apprentice', 1, BASE_PALETTE, [], null, TERTIARY_COLORS))).toEqual([]);
    expect(tertiaries(runConfigFor('apprentice', 4, unlockedColorsFor(3), [], null, TERTIARY_COLORS))).toEqual(['yellow', 'teal', 'violet', 'silver']);
    // A seeded run (base palette, none open) and the tutorial mix no Tertiary.
    expect(tertiaries(runConfigFor('apprentice', 1, BASE_PALETTE, [], null, []))).toEqual([]);
  });

  it('runRecipes needs a Tertiary\'s Secondary input to be mixable first', () => {
    // Blue and White, but no Green or Black: Teal (Blight + Blue) can't be made even when open.
    const outputs = runRecipes(MIX_RECIPES, ['red', 'blue', 'white'], ['teal', 'violet']).map((r) => r.output);
    expect(outputs).toEqual(['purple', 'pink', 'frost', 'violet']);
  });

  it('keeps a spell that costs a Tertiary color only when the run can mix it', () => {
    const spell: AttackDefinition = { id: 'test', cost: { yellow: 1, black: 1 }, effects: [{ type: 'damage', amount: 1 }] };
    const colors: BaseColor[] = ['red', 'blue', 'green', 'white', 'black'];
    expect(spellAvailable(spell, runRecipes(MIX_RECIPES, colors, ['yellow']), colors)).toBe(true);
    expect(spellAvailable(spell, runRecipes(MIX_RECIPES, colors, []), colors)).toBe(false);
    const noBlack: BaseColor[] = ['red', 'blue', 'green', 'white'];
    expect(spellAvailable(spell, runRecipes(MIX_RECIPES, noBlack, ['yellow']), noBlack)).toBe(false);
  });

  it('keeps unlocked colors in BASE_COLORS order whatever order they come in', () => {
    const cfg = runConfigFor('apprentice', 1, ['gold', 'green', 'red', 'blue'] as BaseColor[]);
    expect(cfg.repaintColors).toEqual(['red', 'blue', 'green', 'gold']);
  });
});

describe('paintUnlockFloor', () => {
  it('gives the Floor whose first clear makes each paint usable (0: from the start)', () => {
    expect(['red', 'blue', 'green', 'purple', 'cyan', 'orange'].map((c) => paintUnlockFloor(c as never))).toEqual([0, 0, 0, 0, 0, 0]);
    expect(paintUnlockFloor('white')).toBe(2);
    expect(paintUnlockFloor('pink')).toBe(2);
    expect(paintUnlockFloor('frost')).toBe(2);
    expect(paintUnlockFloor('black')).toBe(3);
    expect(paintUnlockFloor('navy')).toBe(3);
    expect(paintUnlockFloor('grey')).toBe(3);
    expect(paintUnlockFloor('gold')).toBe(4);
    expect(['yellow', 'teal', 'amber', 'violet', 'silver'].map((c) => paintUnlockFloor(c as never))).toEqual([5, 6, 7, 8, 9]);
  });
});
