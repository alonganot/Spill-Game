import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AchievementId } from '../engine';
import { ACHIEVEMENT_GOALS, ACHIEVEMENT_ORDER, COMPLETION_ACHIEVEMENTS } from '../data/achievements';
import { CHARACTER_ORDER, CHARACTERS } from '../data/characters';
import { VAULT_DICE, VAULT_DIE_ORDER } from '../data/vault';
import { PET_ORDER } from '../data/pets';
import { FLOOR_ORDER } from '../data/floors';
import { CHROMA, FINISH_DIE_ORDER, FINISH_ORDER, FINISHES, isDieFinishKey, SKIN_ORDER, SKIN_PRICES, SKINS, STARTER_DIE_ORDER } from '../data/cosmetics';
import { DICE } from '../data/dice';
import {
  buyFinish,
  buySkin,
  convertEssence,
  equipFinish,
  chromaAdsLeft,
  chromaPaid,
  grantAdChroma,
  equippedFinish,
  isFinishDieUnlocked,
  isFinishOwned,
  equippedSkin,
  equipSkin,
  isSkinOwnerUnlocked,
  earnedAchievements,
  grantAchievements,
  grantProgressAchievements,
  canBuyCharacter,
  canBuyDie,
  isDieUnlocked,
  unlockDie,
  clearFloor,
  unlockEverything,
  completeTutorial,
  DEFAULT_META,
  GRANTED_RUNS_KEPT,
  grantDailyEssence,
  grantEssence,
  hasMoreProgress,
  overallEndlessBest,
  recordEndlessStep,
  canBuyPet,
  selectPet,
  isPetUnlocked,
  unlockPet,
  isFloorUnlocked,
  loadMeta,
  META_KEY,
  parseMeta,
  progressionSummary,
  recordLastFoe,
  recordHeroClear,
  saveMeta,
  selectCharacter,
  selectFloor,
  unlockCharacter,
  rainbowUnlocked,
  unlockedColors,
  winRate,
  type MetaSave,
  convertGems,
  gemBalance,
  isGemRevivePaid,
  payGemRevive,
  payPurchase,
  refundPurchase,
} from './metaSave';
import { changeMeta, getMeta, resetMetaStore } from './useMeta';

const rich: MetaSave = { ...DEFAULT_META, essence: 2600, lifetimeEssence: 2600 };

describe('parseMeta', () => {
  it('reads back saved progress', () => {
    const meta: MetaSave = {
      version: 1,
      essence: 120,
      unlocked: ['apprentice', 'tank'],
      selected: 'tank',
      grantedRuns: ['1:2:3'],
      highestFloorCleared: 2,
      selectedFloor: 3,
      unlockedDice: ['storm', 'alchemist'],
      characterFloorClears: { apprentice: [1, 2], tank: [1] },
      tutorialCompleted: false,
      achievements: { tower_climber: 1_700_000_000_000 },
      lifetimeEssence: 4000,
      lastFoe: 'grandSmudge',
      unlockedPets: ['quill', 'hum'],
      selectedPet: 'hum',
      bestEndless: { tank: { step: 18, floor: 3 } },
      daily: { lastPaid: 20261217, lastWon: 20261216, daysWon: 9 },
      journal: {
        totals: { met: { puddleSlime: 4 }, defeated: { puddleSlime: 3 }, casts: { ember: 7 }, mixes: { purple: 2, yellow: 1 }, gold: 90, damage: 210, poison: 14 },
        runs: { tank: 3, apprentice: 1 },
        wins: { tank: 1 },
      },
      chroma: 3500,
      lifetimeChroma: 30000,
      ownedSkins: ['tank.2', 'hum.1'],
      equippedSkins: { tank: 'tank.2', hum: 'hum.1' },
      ownedFinishes: ['standard.gold', 'alchemist.wood'],
      equippedFinishes: { standard: 'gold' },
      chromaAds: { day: 20261217, count: 3 },
      purchases: {
        '2000001': { product: 'bundleSmall', essence: 1000, chroma: 2000, gems: 50 },
        '2000002': { product: 'gems20', essence: 0, chroma: 0, gems: 20, taken: { essence: 0, chroma: 0, gems: 15 } },
      },
      gemsSpent: 32,
      essenceFromGems: 100,
      gemRevives: ['7:1000:80'],
    };
    expect(parseMeta(JSON.stringify(meta))).toEqual(meta);
  });

  it('drops a last enemy that has no sprite', () => {
    expect(parseMeta(JSON.stringify({ ...DEFAULT_META, lastFoe: 'nobody' })).lastFoe).toBeNull();
    expect(parseMeta(JSON.stringify({ ...DEFAULT_META, lastFoe: 7 })).lastFoe).toBeNull();
    expect(recordLastFoe(DEFAULT_META, undefined)).toBe(DEFAULT_META);
    expect(recordLastFoe(DEFAULT_META, 'theBlot').lastFoe).toBe('theBlot');
  });

  it('falls back to the default for missing, corrupt, or other-version data', () => {
    for (const text of [null, '', '{oops', 'null', '7', '[]', JSON.stringify({ ...rich, version: 2 })]) {
      expect(parseMeta(text), String(text)).toEqual(DEFAULT_META);
    }
  });

  it('repairs bad fields one by one, keeping the good ones', () => {
    const parsed = parseMeta(
      JSON.stringify({ version: 1, essence: -5, unlocked: ['tank', 'wizard', 3], selected: 'healer', grantedRuns: ['a', 4] }),
    );
    expect(parsed).toEqual({
      ...DEFAULT_META,
      unlocked: ['apprentice', 'tank'],
      grantedRuns: ['a'],
      tutorialCompleted: true,
      lifetimeEssence: CHARACTERS.tank.unlockCost,
    });
    expect(parseMeta(JSON.stringify({ version: 1, essence: 1.5, unlocked: 'all' })).essence).toBe(0);
    expect(parseMeta(JSON.stringify({ version: 1, essence: 40 }))).toEqual({ ...DEFAULT_META, essence: 40, lifetimeEssence: 40, tutorialCompleted: true });
  });

  it('always has the Apprentice unlocked, once', () => {
    expect(parseMeta(JSON.stringify({ version: 1, unlocked: [] })).unlocked).toEqual(['apprentice']);
    expect(parseMeta(JSON.stringify({ version: 1, unlocked: ['apprentice', 'apprentice'] })).unlocked).toEqual(['apprentice']);
  });
});

describe('Floors in the meta save', () => {
  it('keeps the Essence and unlocks of a save from before Floors, starting at Floor 1', () => {
    const old = { version: 1, essence: 1250, unlocked: ['apprentice', 'tank'], selected: 'tank', grantedRuns: ['k'] };
    expect(parseMeta(JSON.stringify(old))).toEqual({
      ...old,
      highestFloorCleared: 0,
      bestEndless: {},
      daily: DEFAULT_META.daily,
      journal: DEFAULT_META.journal,
      selectedFloor: 1,
      unlockedDice: [],
      characterFloorClears: {},
      tutorialCompleted: true,
      achievements: {},
      // The balance plus the Tank's 500.
      lifetimeEssence: 1750,
      lastFoe: null,
      unlockedPets: [],
      selectedPet: null,
      chroma: 0,
      lifetimeChroma: 0,
      ownedSkins: [],
      equippedSkins: {},
      ownedFinishes: [],
      equippedFinishes: {},
      chromaAds: null,
      purchases: {},
      gemsSpent: 0,
      essenceFromGems: 0,
      gemRevives: [],
    });
  });

  it('counts a bought Healer as Floor 2 cleared and a bought Demon as Floor 3 cleared', () => {
    const parse = (unlocked: string[], highestFloorCleared?: number) =>
      parseMeta(JSON.stringify({ version: 1, essence: 10, unlocked, selected: 'apprentice', grantedRuns: [], highestFloorCleared }));
    expect(parse(['apprentice', 'healer']).highestFloorCleared).toBe(2);
    expect(parse(['apprentice', 'demon']).highestFloorCleared).toBe(3);
    expect(parse(['apprentice', 'healer', 'demon']).highestFloorCleared).toBe(3);
    expect(parse(['apprentice', 'warrior']).highestFloorCleared).toBe(0);
    // A higher saved Floor is never lowered, and the paints follow.
    expect(parse(['apprentice', 'healer'], 4).highestFloorCleared).toBe(4);
    expect(unlockedColors(parse(['apprentice', 'demon']))).toEqual(['red', 'blue', 'green', 'white', 'black']);
    // The characters stay unlocked and selectable.
    const demon = parseMeta(JSON.stringify({ version: 1, essence: 0, unlocked: ['apprentice', 'demon'], selected: 'demon', grantedRuns: [] }));
    expect(demon).toMatchObject({ unlocked: ['apprentice', 'demon'], selected: 'demon' });
  });

  it('repairs bad Floor fields: out-of-range or non-integer clears, and a locked or unknown selected Floor', () => {
    const parse = (fields: object) => parseMeta(JSON.stringify({ version: 1, essence: 5, ...fields }));
    expect(parse({ highestFloorCleared: -2 }).highestFloorCleared).toBe(0);
    expect(parse({ highestFloorCleared: 9 }).highestFloorCleared).toBe(9);
    expect(parse({ highestFloorCleared: 14 }).highestFloorCleared).toBe(10);
    expect(parse({ highestFloorCleared: 2.5 }).highestFloorCleared).toBe(0);
    expect(parse({ highestFloorCleared: '3' }).highestFloorCleared).toBe(0);
    expect(parse({ highestFloorCleared: 1, selectedFloor: 2 }).selectedFloor).toBe(2);
    expect(parse({ highestFloorCleared: 1, selectedFloor: 3 }).selectedFloor).toBe(1);
    expect(parse({ highestFloorCleared: 5, selectedFloor: 6 }).selectedFloor).toBe(6);
    expect(parse({ highestFloorCleared: 5, selectedFloor: 7 }).selectedFloor).toBe(1);
    expect(parse({ highestFloorCleared: 10, selectedFloor: 10 }).selectedFloor).toBe(10);
    expect(parse({ highestFloorCleared: 10, selectedFloor: 11 }).selectedFloor).toBe(1);
    expect(parse({ selectedFloor: 'top' }).selectedFloor).toBe(1);
    expect(parse({ highestFloorCleared: 'x' }).essence).toBe(5);
  });

  it('opens one Floor above the highest cleared', () => {
    expect([1, 2, 3, 4, 5].map((f) => isFloorUnlocked(DEFAULT_META, f as 1))).toEqual([true, false, false, false, false]);
    const two = { ...DEFAULT_META, highestFloorCleared: 2 };
    expect([1, 2, 3, 4, 5].map((f) => isFloorUnlocked(two, f as 1))).toEqual([true, true, true, false, false]);
    const five = { ...DEFAULT_META, highestFloorCleared: 5 };
    expect(FLOOR_ORDER.filter((f) => isFloorUnlocked(five, f))).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('selects only open Floors', () => {
    expect(selectFloor(DEFAULT_META, 2)).toBe(DEFAULT_META);
    expect(selectFloor({ ...DEFAULT_META, highestFloorCleared: 1 }, 2).selectedFloor).toBe(2);
    expect(selectFloor({ ...DEFAULT_META, highestFloorCleared: 9 }, 10).selectedFloor).toBe(10);
  });

  it('a first clear opens the next Floor, unlocks its paint, and selects the new Floor; a repeat changes nothing', () => {
    let { meta, cleared } = clearFloor(DEFAULT_META, 1);
    expect(cleared).toEqual({ floor: 1, openedFloor: 2 });
    expect(meta).toMatchObject({ highestFloorCleared: 1, selectedFloor: 2 });
    expect(unlockedColors(meta)).toEqual(['red', 'blue', 'green']);

    ({ meta, cleared } = clearFloor(meta, 2));
    expect(cleared).toEqual({ floor: 2, openedFloor: 3, color: 'white' });
    expect(unlockedColors(meta)).toContain('white');

    const again = clearFloor(meta, 1);
    expect(again.cleared).toBeNull();
    expect(again.meta).toBe(meta);

    expect(clearFloor({ ...DEFAULT_META, highestFloorCleared: 3 }, 4).cleared).toEqual({ floor: 4, openedFloor: 5, color: 'gold' });

    // Floors 5-9 open Arena 2's next Floor and a Tertiary color, no base paint.
    const five = clearFloor({ ...DEFAULT_META, highestFloorCleared: 4, selectedFloor: 5 }, 5);
    expect(five.cleared).toEqual({ floor: 5, openedFloor: 6, tertiary: 'yellow' });
    expect(five.meta).toMatchObject({ highestFloorCleared: 5, selectedFloor: 6 });
    expect(unlockedColors(five.meta)).toEqual(['red', 'blue', 'green', 'white', 'black', 'gold']);
    expect(clearFloor({ ...DEFAULT_META, highestFloorCleared: 8 }, 9).cleared).toEqual({ floor: 9, openedFloor: 10, tertiary: 'silver' });

    const top = clearFloor({ ...DEFAULT_META, highestFloorCleared: 9, selectedFloor: 10 }, 10);
    // Floor 10 opens no Floor, but unlocks Rainbow (Milestone 30).
    expect(top.cleared).toEqual({ floor: 10, color: 'rainbow' });
    expect([rainbowUnlocked({ highestFloorCleared: 9 }), rainbowUnlocked(top.meta)]).toEqual([false, true]);
    expect(top.meta).toMatchObject({ highestFloorCleared: 10, selectedFloor: 10 });
  });

  it('the Healer and Demon can only be bought once White and Black are unlocked', () => {
    const rich = { ...DEFAULT_META, essence: 5000 };
    expect(canBuyCharacter(rich, 'healer')).toBe(false);
    expect(unlockCharacter(rich, 'healer')).toBeNull();
    expect(unlockCharacter(rich, 'demon')).toBeNull();
    expect(canBuyCharacter(rich, 'warrior')).toBe(true);

    const white = { ...rich, highestFloorCleared: 2 };
    expect(unlockCharacter(white, 'healer')).toMatchObject({ essence: 3000, selected: 'apprentice' });
    expect(unlockCharacter(white, 'demon')).toBeNull();
    expect(unlockCharacter({ ...rich, highestFloorCleared: 3 }, 'demon')).toMatchObject({ essence: 3000 });
  });
});

describe('new characters (Issue #17)', () => {
  it('Pyro needs Floor 1 cleared, Support White (Floor 2), Plaguemancer Black (Floor 3)', () => {
    const rich = { ...DEFAULT_META, essence: 5000 };
    for (const id of ['pyro', 'support', 'plaguemancer'] as const) expect(unlockCharacter(rich, id)).toBeNull();
    expect(unlockCharacter({ ...rich, highestFloorCleared: 1 }, 'pyro')).toMatchObject({ essence: 4000 });
    expect(unlockCharacter({ ...rich, highestFloorCleared: 1 }, 'support')).toBeNull();
    expect(unlockCharacter({ ...rich, highestFloorCleared: 2 }, 'support')).toMatchObject({ essence: 2500 });
    expect(unlockCharacter({ ...rich, highestFloorCleared: 2 }, 'plaguemancer')).toBeNull();
    expect(unlockCharacter({ ...rich, highestFloorCleared: 3 }, 'plaguemancer')).toMatchObject({ essence: 2500 });
  });

  it("buying a character doesn't unlock its vault die", () => {
    const meta = unlockCharacter({ ...DEFAULT_META, essence: 5000, highestFloorCleared: 1 }, 'pyro');
    expect(meta?.unlockedDice).toEqual([]);
  });

  it("owning Pyro doesn't count as a Floor 1 clear on load (only the Healer and Demon carry over)", () => {
    const text = JSON.stringify({ ...DEFAULT_META, highestFloorCleared: 0, unlocked: ['apprentice', 'pyro'] });
    expect(parseMeta(text).highestFloorCleared).toBe(0);
  });

  it('a saved Pyro, Support, or Plaguemancer survives a reload', () => {
    const text = JSON.stringify({ ...DEFAULT_META, highestFloorCleared: 3, unlocked: ['apprentice', 'pyro', 'support', 'plaguemancer'], selected: 'plaguemancer' });
    expect(parseMeta(text)).toMatchObject({ unlocked: ['apprentice', 'pyro', 'support', 'plaguemancer'], selected: 'plaguemancer' });
  });
});

describe('unlocking and selecting', () => {
  it('spends the cost and unlocks, leaving the selected character alone', () => {
    expect(unlockCharacter(rich, 'warrior')).toEqual({ ...rich, essence: 2100, unlocked: ['apprentice', 'warrior'], selected: 'apprentice' });
    const tank = { ...rich, unlocked: ['apprentice', 'tank'] as MetaSave['unlocked'], selected: 'tank' as const };
    expect(unlockCharacter(tank, 'venom')?.selected).toBe('tank');
    // The Demon also needs Black unlocked (Floor 3 cleared).
    expect(unlockCharacter({ ...rich, highestFloorCleared: 3 }, 'demon')).toMatchObject({ essence: 600, selected: 'apprentice' });
  });

  it("can't unlock twice, or without enough Essence", () => {
    const once = unlockCharacter(rich, 'venom')!;
    expect(unlockCharacter(once, 'venom')).toBeNull();
    expect(unlockCharacter({ ...DEFAULT_META, essence: 499 }, 'venom')).toBeNull();
    expect(unlockCharacter({ ...DEFAULT_META, essence: 500 }, 'venom')).toMatchObject({ essence: 0 });
    expect(unlockCharacter({ ...DEFAULT_META, essence: 1999 }, 'healer')).toBeNull();
    expect(unlockCharacter(DEFAULT_META, 'apprentice')).toBeNull();
  });

  it('selects only unlocked characters', () => {
    expect(selectCharacter(DEFAULT_META, 'tank')).toBe(DEFAULT_META);
    const withTank = unlockCharacter(rich, 'tank')!;
    expect(selectCharacter(withTank, 'apprentice').selected).toBe('apprentice');
  });
});

describe('vault dice', () => {
  it('starts with none and keeps old saves (no field) at none', () => {
    expect(DEFAULT_META.unlockedDice).toEqual([]);
    expect(parseMeta(JSON.stringify({ version: 1, essence: 900 })).unlockedDice).toEqual([]);
  });

  it('repairs a bad list: unknown ids and repeats dropped, non-arrays emptied, Essence kept', () => {
    const parse = (unlockedDice: unknown) => parseMeta(JSON.stringify({ version: 1, essence: 77, unlockedDice }));
    expect(parse(['rose', 'nope', 'rose', 3, 'golden'])).toMatchObject({ essence: 77, unlockedDice: ['rose', 'golden'] });
    expect(parse('alchemist').unlockedDice).toEqual([]);
    expect(parse(null).unlockedDice).toEqual([]);
  });

  it('gates every die behind Floor 1, and the paint dice behind their Floors', () => {
    const at = (highestFloorCleared: number) => ({ ...rich, highestFloorCleared });
    expect(canBuyDie(at(0), 'alchemist')).toBe(false);
    expect(canBuyDie(at(1), 'alchemist')).toBe(true);
    expect(canBuyDie(at(1), 'rose')).toBe(false);
    expect(canBuyDie(at(2), 'rose')).toBe(true);
    expect(canBuyDie(at(2), 'void')).toBe(false);
    expect(canBuyDie(at(3), 'void')).toBe(true);
    expect(canBuyDie(at(3), 'golden')).toBe(false);
    expect(canBuyDie(at(4), 'golden')).toBe(true);
    expect(unlockDie(at(0), 'storm')).toBeNull();
  });

  it('spends Essence once per die, and refuses when short', () => {
    const meta = { ...rich, essence: 650, highestFloorCleared: 1 };
    const once = unlockDie(meta, 'magma');
    expect(once).toMatchObject({ essence: 350, unlockedDice: ['magma'] });
    expect(isDieUnlocked(once!, 'magma')).toBe(true);
    expect(unlockDie(once!, 'magma')).toBeNull();
    const twice = unlockDie(once!, 'storm');
    expect(twice).toMatchObject({ essence: 50, unlockedDice: ['magma', 'storm'] });
    expect(unlockDie(twice!, 'alchemist')).toBeNull();
    // Unlocking a die never changes the character choice.
    expect(twice!.selected).toBe(meta.selected);
  });
});

describe('pets in the meta save (Milestone 17)', () => {
  const earned = (...ids: AchievementId[]): MetaSave => ({
    ...rich,
    achievements: Object.fromEntries(ids.map((id) => [id, 1])),
  });

  it('starts a save from before pets with none, keeping everything else', () => {
    const old = { version: 1, essence: 900, unlocked: ['apprentice', 'warrior'], highestFloorCleared: 2, unlockedDice: ['storm'] };
    const parsed = parseMeta(JSON.stringify(old));
    expect(parsed.unlockedPets).toEqual([]);
    expect(parsed).toMatchObject({ essence: 900, unlocked: ['apprentice', 'warrior'], highestFloorCleared: 2, unlockedDice: ['storm'] });
    expect(DEFAULT_META.unlockedPets).toEqual([]);
  });

  it('repairs a bad pet list: unknown ids and repeats dropped, non-arrays emptied', () => {
    const parse = (unlockedPets: unknown) => parseMeta(JSON.stringify({ version: 1, essence: 77, unlockedPets }));
    expect(parse(['gilt', 'dragon', 'gilt', 3, 'scrape'])).toMatchObject({ essence: 77, unlockedPets: ['gilt', 'scrape'] });
    expect(parse('gilt').unlockedPets).toEqual([]);
    expect(parse(null).unlockedPets).toEqual([]);
  });

  it("counts bought pets in an old save's lifetime Essence", () => {
    const old = { version: 1, essence: 100, unlockedPets: ['quill', 'cinder'] };
    expect(parseMeta(JSON.stringify(old)).lifetimeEssence).toBe(100 + 500 + 1000);
  });

  it('gates a pet behind its achievement, and Cinder behind Gold too', () => {
    expect(canBuyPet(rich, 'quill')).toBe(false);
    expect(canBuyPet(earned('tower_climber'), 'quill')).toBe(true);
    expect(canBuyPet(earned('tower_climber'), 'hum')).toBe(false);
    expect(canBuyPet(earned('pyro_chain'), 'cinder')).toBe(false);
    expect(canBuyPet({ ...earned('pyro_chain'), highestFloorCleared: 4 }, 'cinder')).toBe(true);
    // Snare needs Yellow, a Tertiary color: Floor 5 cleared.
    expect(canBuyPet({ ...earned('master_of_the_spectrum'), highestFloorCleared: 4 }, 'snare')).toBe(false);
    expect(canBuyPet({ ...earned('master_of_the_spectrum'), highestFloorCleared: 5 }, 'snare')).toBe(true);
    expect(canBuyPet(earned('jade_purifier'), 'suds')).toBe(true);
    expect(canBuyPet(earned('fortress'), 'tock')).toBe(true);
    expect(unlockPet(rich, 'quill')).toBeNull();
  });

  it('spends Essence once per pet, and refuses when short', () => {
    const meta = { ...earned('tower_climber', 'palette_overflow'), essence: 1300 };
    const once = unlockPet(meta, 'quill');
    expect(once).toMatchObject({ essence: 800, unlockedPets: ['quill'] });
    expect(isPetUnlocked(once!, 'quill')).toBe(true);
    expect(unlockPet(once!, 'quill')).toBeNull();
    const twice = unlockPet(once!, 'hum');
    expect(twice).toMatchObject({ essence: 50, unlockedPets: ['quill', 'hum'] });
    expect(unlockPet({ ...twice!, essence: 749, unlockedPets: ['quill'] }, 'hum')).toBeNull();
  });

  it('picks an unlocked pet for the next run, or none', () => {
    const owned: MetaSave = { ...DEFAULT_META, unlockedPets: ['gilt'] };
    expect(DEFAULT_META.selectedPet).toBeNull();
    const picked = selectPet(owned, 'gilt');
    expect(picked.selectedPet).toBe('gilt');
    expect(selectPet(picked, 'gilt')).toBe(picked);
    expect(selectPet(picked, 'hum')).toBe(picked);
    expect(selectPet(picked, null).selectedPet).toBeNull();
  });

  it('reads back the picked pet only while it is unlocked', () => {
    const parse = (patch: object) => parseMeta(JSON.stringify({ version: 1, unlockedPets: ['gilt'], ...patch })).selectedPet;
    expect(parse({ selectedPet: 'gilt' })).toBe('gilt');
    expect(parse({ selectedPet: 'hum' })).toBeNull();
    expect(parse({ selectedPet: 'dragon' })).toBeNull();
    expect(parse({})).toBeNull();
    expect(parseMeta(JSON.stringify(selectPet({ ...DEFAULT_META, unlockedPets: ['gilt'] }, 'gilt'))).selectedPet).toBe('gilt');
  });

  it('hasMoreProgress counts pets as unlocks', () => {
    expect(hasMoreProgress({ ...DEFAULT_META, unlockedPets: ['gilt'] }, { ...DEFAULT_META, essence: 900 })).toBe(true);
  });
});

describe('Floor medals and progression (Issue #26)', () => {
  it('keeps a save from before medals (no field) whole, with no medals', () => {
    const old = { version: 1, essence: 900, unlocked: ['apprentice', 'warrior'], highestFloorCleared: 2, unlockedDice: ['storm'] };
    const parsed = parseMeta(JSON.stringify(old));
    expect(parsed.characterFloorClears).toEqual({});
    expect(parsed.essence).toBe(900);
    expect(parsed.unlocked).toEqual(['apprentice', 'warrior']);
    expect(parsed.highestFloorCleared).toBe(2);
    expect(parsed.unlockedDice).toEqual(['storm']);
  });

  it('repairs bad medals: unknown characters and Floors dropped, repeats removed, lists sorted', () => {
    const clears = { warrior: [3, 1, 11, 0, 'x', 1], bogus: [2], tank: 'all', venom: [12] };
    expect(parseMeta(JSON.stringify({ version: 1, characterFloorClears: clears })).characterFloorClears).toEqual({ warrior: [1, 3] });
    for (const bad of [null, 'yes', [1, 2], 4]) {
      expect(parseMeta(JSON.stringify({ version: 1, essence: 5, characterFloorClears: bad }))).toEqual({
        ...DEFAULT_META,
        essence: 5,
        lifetimeEssence: 5,
        tutorialCompleted: true,
      });
    }
  });

  it('records a medal per character and Floor once', () => {
    const won = recordHeroClear(DEFAULT_META, 'warrior', 2);
    expect(won.characterFloorClears).toEqual({ warrior: [2] });
    expect(recordHeroClear(won, 'warrior', 2)).toBe(won);
    expect(recordHeroClear(won, 'warrior', 1).characterFloorClears).toEqual({ warrior: [1, 2] });
  });

  it('keeps Floor 6-10 wins (Flame-forged medals) in characterFloorClears, through a save and back', () => {
    const won = recordHeroClear(recordHeroClear(DEFAULT_META, 'warrior', 8), 'warrior', 10);
    expect(won.characterFloorClears).toEqual({ warrior: [8, 10] });
    expect(parseMeta(JSON.stringify(won)).characterFloorClears).toEqual({ warrior: [8, 10] });
  });

  it("sums Floors, purchasable characters, vault dice, every character's medals and Flame-forged medals, achievements, and pets", () => {
    // 10 Floors + 8 characters + 6 dice + 9 characters × 5 medals + 9 × 5 Flame-forged
    // + 54 achievements (not Workshop Completionist) + 10 pets = 178.
    expect(progressionSummary(DEFAULT_META)).toMatchObject({ completedCount: 0, totalCount: 178, percentage: 0 });
    const some = progressionSummary({
      ...DEFAULT_META,
      highestFloorCleared: 2,
      unlocked: ['apprentice', 'tank'],
      characterFloorClears: { apprentice: [1, 2, 6], tank: [1] },
      achievements: { tower_climber: 1, pure_light: 1, workshop_completionist: 1 },
      unlockedPets: ['quill'],
    });
    // 10 of 178 is 5.6%; Workshop Completionist itself isn't counted.
    expect(some).toMatchObject({ completedCount: 10, percentage: 5 });
    expect(some.breakdown).toEqual({
      floors: { done: 2, total: 10 },
      characters: { done: 1, total: 8 },
      dice: { done: 0, total: 6 },
      medals: { done: 3, total: 45 },
      flameForged: { done: 1, total: 45 },
      achievements: { done: 2, total: 54 },
      pets: { done: 1, total: 10 },
    });
  });
});

describe('hasMoreProgress', () => {
  const meta = (patch: Partial<MetaSave>): MetaSave => ({ ...DEFAULT_META, ...patch });

  it('ranks the higher Floor cleared first, even over more Essence', () => {
    expect(hasMoreProgress(meta({ highestFloorCleared: 2 }), meta({ highestFloorCleared: 1, essence: 5000 }))).toBe(true);
    expect(hasMoreProgress(meta({ highestFloorCleared: 1, essence: 5000 }), meta({ highestFloorCleared: 2 }))).toBe(false);
  });

  it('then unlocks, then medals, then Essence', () => {
    expect(hasMoreProgress(meta({ unlocked: ['apprentice', 'warrior'] }), meta({ essence: 900 }))).toBe(true);
    expect(hasMoreProgress(meta({ characterFloorClears: { apprentice: [1] } }), meta({ essence: 900 }))).toBe(true);
    expect(hasMoreProgress(meta({ essence: 901 }), meta({ essence: 900 }))).toBe(true);
  });

  it('breaks a last tie by the further Endless fight', () => {
    const far = meta({ bestEndless: { tank: { step: 22, floor: 1 } } });
    const near = meta({ bestEndless: { warrior: { step: 18, floor: 2 } } });
    expect(hasMoreProgress(far, near)).toBe(true);
    expect(hasMoreProgress(near, far)).toBe(false);
    expect(hasMoreProgress(far, meta({ essence: 1 }))).toBe(false);
  });

  it('then by more daily wins', () => {
    const won = meta({ daily: { lastPaid: 20261217, lastWon: 20261217, daysWon: 1 } });
    expect(hasMoreProgress(won, DEFAULT_META)).toBe(true);
    expect(hasMoreProgress(DEFAULT_META, won)).toBe(false);
  });

  it('is false for equal progress', () => {
    expect(hasMoreProgress(DEFAULT_META, DEFAULT_META)).toBe(false);
  });
});

describe('achievements in the meta save (Milestone 16)', () => {
  it('drops unknown ids and bad times', () => {
    const achievements = { fortress: 5, nope: 3, glass_cannon: -1, by_a_thread: 'now', untouchable: 1.5 };
    expect(parseMeta(JSON.stringify({ version: 1, achievements })).achievements).toEqual({ fortress: 5 });
    expect(parseMeta(JSON.stringify({ version: 1, achievements: [1] })).achievements).toEqual({});
  });

  it('counts the Essence spent on unlocks into lifetime Essence for older saves, never less than the balance', () => {
    const old = { version: 1, essence: 300, unlocked: ['apprentice', 'demon'], unlockedDice: ['golden'] };
    const spent = CHARACTERS.demon.unlockCost + VAULT_DICE.golden.unlockCost;
    expect(parseMeta(JSON.stringify(old)).lifetimeEssence).toBe(300 + spent);
    expect(parseMeta(JSON.stringify({ version: 1, essence: 300, lifetimeEssence: 10 })).lifetimeEssence).toBe(300);
  });

  it('grantEssence adds to lifetime Essence too, and spending leaves it', () => {
    const paid = grantEssence(rich, 'run', 500);
    expect(paid.lifetimeEssence).toBe(3100);
    expect(unlockCharacter(paid, 'warrior')!.lifetimeEssence).toBe(3100);
  });

  it('grantAchievements keeps the first time and returns the same object when nothing is new', () => {
    const once = grantAchievements(DEFAULT_META, ['fortress', 'fortress'], 10);
    expect(once.achievements).toEqual({ fortress: 10 });
    expect(grantAchievements(once, ['fortress'], 20)).toBe(once);
    expect(grantAchievements(once, ['by_a_thread'], 20).achievements).toEqual({ fortress: 10, by_a_thread: 20 });
  });

  it('grantProgressAchievements reads Floors, paints, the roster, medals, and lifetime Essence', () => {
    expect(grantProgressAchievements(DEFAULT_META, 1)).toBe(DEFAULT_META);
    const floor2 = clearFloor(DEFAULT_META, 1).meta;
    const twice = clearFloor(floor2, 2).meta;
    expect(earnedAchievements(grantProgressAchievements(twice, 1)).sort()).toEqual(['pure_light', 'tower_climber']);
    const all: MetaSave = {
      ...DEFAULT_META,
      highestFloorCleared: 5,
      unlocked: [...CHARACTER_ORDER],
      unlockedDice: [...VAULT_DIE_ORDER],
      characterFloorClears: Object.fromEntries(CHARACTER_ORDER.map((id) => [id, [1, 2, 3, 4, 5]])),
      lifetimeEssence: ACHIEVEMENT_GOALS.lifetimeEssence,
    };
    // Everything but the run achievements: Completion isn't 100% yet, so no Workshop Completionist.
    expect(earnedAchievements(grantProgressAchievements(all, 1)).sort()).toEqual(
      [
        'tower_climber',
        'pure_light',
        'dark_abyss',
        'golden_touch',
        'master_of_the_spectrum',
        'full_roster',
        'chroma_champion',
        'essence_millionaire',
      ].sort(),
    );
  });

  it('grants Workshop Completionist in the same change as the achievements that bring Completion to 100%', () => {
    // The progress achievements come from the meta itself; hold every other one already.
    const metaIds = new Set<string>([
      'tower_climber',
      'pure_light',
      'dark_abyss',
      'golden_touch',
      'master_of_the_spectrum',
      'full_roster',
      'chroma_champion',
      'essence_millionaire',
    ]);
    const runOnes = COMPLETION_ACHIEVEMENTS.filter((id) => !metaIds.has(id));
    const almost: MetaSave = {
      ...DEFAULT_META,
      highestFloorCleared: 9,
      unlocked: [...CHARACTER_ORDER],
      unlockedDice: [...VAULT_DIE_ORDER],
      unlockedPets: [...PET_ORDER],
      // Every medal and Flame-forged medal but Floor 5's and 10's: clearing them is the last step.
      characterFloorClears: Object.fromEntries(CHARACTER_ORDER.map((id) => [id, [1, 2, 3, 4, 6, 7, 8, 9]])),
      lifetimeEssence: ACHIEVEMENT_GOALS.lifetimeEssence,
      achievements: Object.fromEntries(runOnes.map((id) => [id, 1])),
    };
    expect(earnedAchievements(grantProgressAchievements(almost, 2))).not.toContain('workshop_completionist');
    const done: MetaSave = {
      ...almost,
      highestFloorCleared: 10,
      characterFloorClears: Object.fromEntries(CHARACTER_ORDER.map((id) => [id, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]])),
    };
    const granted = grantProgressAchievements(done, 2);
    expect(granted.achievements).toMatchObject({ master_of_the_spectrum: 2, chroma_champion: 2, workshop_completionist: 2 });
    expect(earnedAchievements(granted)).toHaveLength(ACHIEVEMENT_ORDER.length);
    expect(progressionSummary(granted).percentage).toBe(100);
  });

  it('holds Workshop Completionist back while a pet is still locked', () => {
    const everything: MetaSave = {
      ...DEFAULT_META,
      highestFloorCleared: 10,
      unlocked: [...CHARACTER_ORDER],
      unlockedDice: [...VAULT_DIE_ORDER],
      unlockedPets: PET_ORDER.slice(1),
      characterFloorClears: Object.fromEntries(CHARACTER_ORDER.map((id) => [id, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]])),
      lifetimeEssence: ACHIEVEMENT_GOALS.lifetimeEssence,
      achievements: Object.fromEntries(COMPLETION_ACHIEVEMENTS.map((id) => [id, 1])),
    };
    expect(earnedAchievements(grantProgressAchievements(everything, 2))).not.toContain('workshop_completionist');
    const allPets = grantProgressAchievements({ ...everything, unlockedPets: [...PET_ORDER] }, 2);
    expect(allPets.achievements.workshop_completionist).toBe(2);
  });

  it("grants Milestone 29's progress achievements a save already qualifies for", () => {
    const has = (patch: Partial<MetaSave>) => earnedAchievements(grantProgressAchievements({ ...DEFAULT_META, ...patch }, 1));
    expect(has({ highestFloorCleared: 5 })).not.toContain('arena_two_conqueror');
    expect(has({ highestFloorCleared: 6 })).toContain('arena_two_conqueror');
    expect(has({ highestFloorCleared: 9 })).not.toContain('chroma_leviathan_slayer');
    expect(has({ highestFloorCleared: 10 })).toContain('chroma_leviathan_slayer');
    expect(has({ characterFloorClears: { tank: [6, 7, 8, 9], warrior: [10] } })).not.toContain('flame_forged_champion');
    expect(has({ characterFloorClears: { tank: [6, 7, 8, 9, 10] } })).toContain('flame_forged_champion');
    // Reaching step 36 isn't clearing it.
    expect(has({ bestEndless: { tank: { step: 36, floor: 1 } } })).not.toContain('beyond_the_end');
    expect(has({ bestEndless: { tank: { step: 37, floor: 1 } } })).toContain('beyond_the_end');
    const daily = (daysWon: number) => has({ daily: { ...DEFAULT_META.daily, daysWon } });
    expect(daily(0)).not.toContain('daily_devotee');
    expect(daily(2)).toContain('daily_devotee');
    expect(daily(2)).not.toContain('daily_streak');
    expect(daily(3)).toContain('daily_streak');
    expect(has({ unlockedPets: PET_ORDER.slice(1) })).not.toContain('best_friends');
    expect(has({ unlockedPets: [...PET_ORDER] })).toContain('best_friends');
  });

  it('keeps a pet bought under its old achievement, and asks for the new one otherwise (Milestone 29)', () => {
    const old = { version: 1, essence: 5000, highestFloorCleared: 4, unlockedPets: ['cinder'], selectedPet: 'cinder', achievements: { trial_by_fire: 1, double_trouble: 1, clean_slate: 1 } };
    const meta = parseMeta(JSON.stringify(old));
    expect(meta).toMatchObject({ unlockedPets: ['cinder'], selectedPet: 'cinder' });
    expect(canBuyPet(meta, 'prism_beetle')).toBe(false);
    expect(canBuyPet(meta, 'suds')).toBe(false);
    expect(canBuyPet({ ...meta, achievements: { tertiary_master: 1, jade_purifier: 1 } }, 'prism_beetle')).toBe(true);
  });

  it('hasMoreProgress counts achievements before Essence', () => {
    const earned = { ...DEFAULT_META, achievements: { fortress: 1 } };
    expect(hasMoreProgress(earned, { ...DEFAULT_META, essence: 900 })).toBe(true);
  });
});

describe('grantEssence', () => {
  it('pays a run once', () => {
    const paid = grantEssence(DEFAULT_META, 'run-1', 87);
    expect(paid).toMatchObject({ essence: 87, grantedRuns: ['run-1'] });
    expect(grantEssence(paid, 'run-1', 87)).toBe(paid);
    expect(grantEssence(paid, 'run-2', 25).essence).toBe(112);
  });

  it('remembers only the latest run keys', () => {
    let meta = DEFAULT_META;
    for (let i = 0; i < GRANTED_RUNS_KEPT + 5; i++) meta = grantEssence(meta, `run-${i}`, 1);
    expect(meta.grantedRuns).toHaveLength(GRANTED_RUNS_KEPT);
    expect(meta.grantedRuns.at(-1)).toBe(`run-${GRANTED_RUNS_KEPT + 4}`);
    expect(meta.essence).toBe(GRANTED_RUNS_KEPT + 5);
  });
});

describe('Chroma and cosmetics in the meta save (Milestone 24)', () => {
  const owner: MetaSave = { ...DEFAULT_META, unlocked: ['apprentice', 'tank'], unlockedPets: ['hum'], chroma: 20000, lifetimeChroma: 20000 };

  it('a run pays its Essence x10 in Chroma too, once per run key', () => {
    const paid = grantEssence(DEFAULT_META, 'run-1', 87.9);
    expect(paid).toMatchObject({ essence: 87, chroma: 87 * CHROMA.perRunEssence, lifetimeChroma: 870 });
    expect(grantEssence(paid, 'run-1', 87)).toBe(paid);
    expect(grantEssence(paid, 'run-2', 0)).toMatchObject({ chroma: 870, grantedRuns: ['run-1', 'run-2'] });
    expect(grantEssence(DEFAULT_META, 'neg', -5)).toMatchObject({ essence: 0, chroma: 0 });
  });

  it('the run end never claims more Chroma than was ever gained', () => {
    const paid = grantEssence(DEFAULT_META, 'run-1', 87);
    expect(chromaPaid(paid, 87)).toBe(870);
    // Won for 184 Essence before Chroma existed, then 40 from Endless: only Endless's was paid.
    const updated = grantEssence({ ...DEFAULT_META, essence: 184, lifetimeEssence: 184 }, 'endless', 40);
    expect(chromaPaid(updated, 184 + 40)).toBe(400);
  });

  it("a run's Chroma buys a skin and a finish that the next session still wears", () => {
    // 500 Essence pays 5,000 Chroma: a Recolor (2,000) and Wood (3,000).
    let meta = grantEssence({ ...DEFAULT_META, unlocked: ['apprentice'] }, 'run-1', 500);
    meta = equipSkin(buySkin(meta, 'apprentice.1')!, 'apprentice', 'apprentice.1');
    meta = equipFinish(buyFinish(meta, 'standard', 'wood')!, 'standard', 'wood');
    const next = parseMeta(JSON.stringify(meta));
    expect(next).toMatchObject({ chroma: 0, lifetimeChroma: 5000, equippedFinishes: { standard: 'wood' }, equippedSkins: { apprentice: 'apprentice.1' } });
    expect(equippedFinish(next, 'standard')).toBe('wood');
  });

  it('a daily pays Chroma only with the Essence of its first finished attempt', () => {
    const paid = grantDailyEssence(DEFAULT_META, 20261221, 'a', 30);
    expect(paid.chroma).toBe(300);
    expect(grantDailyEssence(paid, 20261221, 'b', 90)).toBe(paid);
  });

  it('converts Essence to Chroma at 1 -> 10, one way, only what is held', () => {
    const start: MetaSave = { ...DEFAULT_META, essence: 50, lifetimeEssence: 80 };
    const done = convertEssence(start, 20)!;
    expect(done).toMatchObject({ essence: 30, lifetimeEssence: 80, chroma: 20 * CHROMA.perConvertedEssence, lifetimeChroma: 200 });
    expect(convertEssence(start, 50)).toMatchObject({ essence: 0, chroma: 500 });
    for (const bad of [0, -1, 1.5, 51, Number.NaN, Infinity]) expect(convertEssence(start, bad), String(bad)).toBeNull();
  });

  it('has 3 skins for each of the 9 characters and 10 pets, at the decided prices', () => {
    expect(SKIN_ORDER).toHaveLength(57);
    expect(Object.keys(SKINS)).toHaveLength(57);
    for (const id of CHARACTER_ORDER) expect([1, 2, 3].map((t) => SKINS[`${id}.${t}` as keyof typeof SKINS].price)).toEqual([2000, 6000, 15000]);
    for (const id of PET_ORDER) expect([1, 2, 3].map((t) => SKINS[`${id}.${t}` as keyof typeof SKINS].price)).toEqual([1500, 4500, 10000]);
    expect(SKIN_PRICES.pet[3]).toBe(10000);
    // A Recolor adds no effect; the higher tiers do.
    for (const s of SKIN_ORDER) expect(s.vfx === null).toBe(s.tier === 1);
    expect(FINISH_ORDER.map((id) => FINISHES[id].price)).toEqual([0, 3000, 5000, 8000]);
  });

  it('buys a skin once, with Chroma, only for an unlocked character or pet', () => {
    const bought = buySkin(owner, 'tank.3')!;
    expect(bought).toMatchObject({ chroma: 5000, ownedSkins: ['tank.3'], lifetimeChroma: 20000, essence: 0 });
    expect(buySkin(bought, 'tank.3')).toBeNull();
    // Too expensive now.
    expect(buySkin(bought, 'apprentice.2')).toBeNull();
    expect(buySkin(bought, 'hum.2')).toMatchObject({ chroma: 500 });
    // Locked owners.
    expect(isSkinOwnerUnlocked(owner, 'warrior.1')).toBe(false);
    expect(buySkin(owner, 'warrior.1')).toBeNull();
    expect(buySkin(owner, 'quill.1')).toBeNull();
    // Essence never buys a skin.
    expect(buySkin({ ...owner, chroma: 0, essence: 99999 }, 'tank.1')).toBeNull();
  });

  it('equips only an owned skin on its own owner, and takes it off again', () => {
    const bought = buySkin(owner, 'tank.1')!;
    expect(equipSkin(owner, 'tank', 'tank.1')).toBe(owner);
    expect(equipSkin(bought, 'apprentice', 'tank.1')).toBe(bought);
    const worn = equipSkin(bought, 'tank', 'tank.1');
    expect(equippedSkin(worn, 'tank')).toBe('tank.1');
    expect(equipSkin(worn, 'tank', 'tank.1')).toBe(worn);
    const off = equipSkin(worn, 'tank', null);
    expect(equippedSkin(off, 'tank')).toBeNull();
    expect(off.equippedSkins).toEqual({});
    expect(equipSkin(off, 'tank', null)).toBe(off);
  });

  it('buys and equips a finish for one die; Arcane Crystal is every die\'s from the start', () => {
    expect(DEFAULT_META).toMatchObject({ ownedFinishes: [], equippedFinishes: {} });
    expect(isFinishOwned(owner, 'standard', 'arcane')).toBe(true);
    expect(equippedFinish(owner, 'standard')).toBe('arcane');
    expect(equipFinish(owner, 'standard', 'wood')).toBe(owner);
    const bought = buyFinish(owner, 'standard', 'gold')!;
    expect(bought).toMatchObject({ chroma: 12000, ownedFinishes: ['standard.gold'] });
    expect(buyFinish(bought, 'standard', 'gold')).toBeNull();
    expect(buyFinish(bought, 'standard', 'arcane')).toBeNull();
    expect(buyFinish({ ...owner, chroma: 2999 }, 'standard', 'wood')).toBeNull();
    // Bought for one die only.
    expect(isFinishOwned(bought, 'ember', 'gold')).toBe(false);
    const worn = equipFinish(bought, 'standard', 'gold');
    expect(worn.equippedFinishes).toEqual({ standard: 'gold' });
    expect(equippedFinish(worn, 'standard')).toBe('gold');
    expect(equippedFinish(worn, 'ember')).toBe('arcane');
    expect(equipFinish(worn, 'ember', 'gold')).toBe(worn);
    expect(equipFinish(worn, 'standard', 'arcane').equippedFinishes).toEqual({});
    // A die id that can't wear a finish wears the default.
    expect(equippedFinish(worn, 'nope')).toBe('arcane');
  });

  it('a vault die gets finishes only once it is unlocked', () => {
    expect(isFinishDieUnlocked(owner, 'standard')).toBe(true);
    expect(isFinishDieUnlocked(owner, 'alchemist')).toBe(false);
    expect(buyFinish(owner, 'alchemist', 'wood')).toBeNull();
    const unlocked: MetaSave = { ...owner, unlockedDice: ['alchemist'] };
    expect(buyFinish(unlocked, 'alchemist', 'wood')).toMatchObject({ ownedFinishes: ['alchemist.wood'] });
  });

  it('has every starter and vault die in two tiers, and a key for each finish of each', () => {
    expect(FINISH_DIE_ORDER).toEqual([...STARTER_DIE_ORDER, ...VAULT_DIE_ORDER]);
    expect(STARTER_DIE_ORDER).toEqual(Object.keys(DICE));
    for (const die of FINISH_DIE_ORDER) {
      for (const finish of FINISH_ORDER.slice(1)) expect(isDieFinishKey(`${die}.${finish}`)).toBe(true);
      expect(isDieFinishKey(`${die}.arcane`)).toBe(false);
    }
    expect(isDieFinishKey('wood')).toBe(false);
    expect(isDieFinishKey('nope.wood')).toBe(false);
  });

  it('old saves start at 0 Chroma with nothing owned, and keep everything else', () => {
    const old = parseMeta(JSON.stringify({ version: 1, essence: 40, lifetimeEssence: 90 }));
    expect(old).toMatchObject({ essence: 40, chroma: 0, lifetimeChroma: 0, ownedSkins: [], equippedSkins: {}, ownedFinishes: [], equippedFinishes: {} });
  });

  it('repairs damaged cosmetics field by field, keeping the good ones', () => {
    const parsed = parseMeta(
      JSON.stringify({
        version: 1,
        essence: 12,
        chroma: -3,
        lifetimeChroma: 'lots',
        ownedSkins: ['tank.1', 'tank.1', 'tank.9', 'wizard.1', 4, 'hum.3'],
        // Not owned, someone else's, unknown owner, and one good.
        equippedSkins: { tank: 'tank.2', apprentice: 'tank.1', wizard: 'tank.1', hum: 'hum.3' },
        // Twice, a die-less finish, an unknown die, the default, and junk.
        ownedFinishes: ['tide.stone', 'tide.stone', 'stone', 'glass.wood', 'tide.arcane', null],
        // Not owned, an unknown die, the default, and one good.
        equippedFinishes: { standard: 'gold', glass: 'stone', moss: 'arcane', tide: 'stone' },
      }),
    );
    expect(parsed).toMatchObject({
      essence: 12,
      chroma: 0,
      // What the owned cosmetics cost, at least.
      lifetimeChroma: SKINS['tank.1'].price + SKINS['hum.3'].price + FINISHES.stone.price,
      ownedSkins: ['tank.1', 'hum.3'],
      equippedSkins: { hum: 'hum.3' },
      ownedFinishes: ['tide.stone'],
      equippedFinishes: { tide: 'stone' },
    });
    expect(parseMeta(JSON.stringify({ version: 1, chroma: 1.5, equippedSkins: [], ownedSkins: 'all', ownedFinishes: {} }))).toMatchObject({
      chroma: 0,
      ownedSkins: [],
      equippedSkins: {},
      ownedFinishes: [],
    });
    // Lifetime Chroma is never below the balance.
    expect(parseMeta(JSON.stringify({ version: 1, chroma: 500, lifetimeChroma: 100 })).lifetimeChroma).toBe(500);
  });

  it('Chroma and cosmetics never count toward Completion or its achievement', () => {
    let all: MetaSave = { ...owner, chroma: 1e7 };
    for (const s of SKIN_ORDER) all = { ...all, ownedSkins: [...all.ownedSkins, s.id] };
    for (const f of FINISH_ORDER.slice(1)) all = buyFinish(all, 'standard', f)!;
    all = equipFinish(equipSkin(all, 'tank', 'tank.3'), 'standard', 'gold');
    expect(progressionSummary(all)).toEqual(progressionSummary(owner));
    expect(grantProgressAchievements(all, 1).achievements).toEqual(grantProgressAchievements(owner, 1).achievements);
  });

  it('hasMoreProgress keeps the save with more Chroma when all else ties, and converting changes nothing', () => {
    const rich: MetaSave = { ...DEFAULT_META, essence: 500, lifetimeEssence: 500 };
    const converted = convertEssence(rich, 500)!;
    expect(hasMoreProgress(converted, rich)).toBe(false);
    expect(hasMoreProgress(rich, converted)).toBe(false);
    const skinned = buyFinish({ ...converted, chroma: converted.chroma + 3000, lifetimeChroma: converted.lifetimeChroma + 3000 }, 'standard', 'wood')!;
    expect(hasMoreProgress(skinned, rich)).toBe(true);
  });
});

describe('meta storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    resetMetaStore();
  });

  function stubStorage() {
    const items = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    });
    return items;
  }

  it('saves and loads progress under its own key', () => {
    const items = stubStorage();
    saveMeta(rich);
    expect(items.has(META_KEY)).toBe(true);
    expect(loadMeta()).toEqual(rich);
  });

  it('the shared store saves each change and ignores no-op changes', () => {
    const items = stubStorage();
    resetMetaStore();
    expect(getMeta()).toEqual(DEFAULT_META);
    changeMeta((m) => grantEssence(m, 'k', 30));
    expect(parseMeta(items.get(META_KEY) ?? null).essence).toBe(30);
    items.delete(META_KEY);
    changeMeta((m) => grantEssence(m, 'k', 30));
    expect(items.has(META_KEY)).toBe(false);
    expect(getMeta().essence).toBe(30);
  });

  it("a change starts from storage, so another tab's progress isn't overwritten", () => {
    const items = stubStorage();
    resetMetaStore();
    items.set(META_KEY, JSON.stringify({ ...DEFAULT_META, essence: 600 }));
    expect(getMeta().essence).toBe(600);
    // Another tab finishes a run and saves 640.
    items.set(META_KEY, JSON.stringify({ ...DEFAULT_META, essence: 640, grantedRuns: ['other-tab'] }));
    changeMeta((m) => unlockCharacter(m, 'warrior') ?? m);
    const saved = parseMeta(items.get(META_KEY) ?? null);
    expect(saved).toMatchObject({ essence: 140, unlocked: ['apprentice', 'warrior'], grantedRuns: ['other-tab'] });
    expect(getMeta()).toEqual(saved);
  });

  it('never throws when storage is unavailable', () => {
    const fail = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail, removeItem: fail });
    expect(loadMeta()).toEqual(DEFAULT_META);
    expect(() => saveMeta(rich)).not.toThrow();
    resetMetaStore();
    expect(() => changeMeta((m) => ({ ...m, essence: 5 }))).not.toThrow();
    expect(getMeta().essence).toBe(5);
  });
});

describe('tutorial flag (Issue #23)', () => {
  it('is off for a brand-new player', () => {
    expect(DEFAULT_META.tutorialCompleted).toBe(false);
    expect(parseMeta(null).tutorialCompleted).toBe(false);
    expect(parseMeta(JSON.stringify({ version: 1 })).tutorialCompleted).toBe(false);
  });

  it('counts a save from before the tutorial as done once the player has played', () => {
    const played = [
      { essence: 3 },
      { highestFloorCleared: 1 },
      { unlocked: ['apprentice', 'warrior'] },
      { grantedRuns: ['1:2:3'] },
    ];
    for (const fields of played) {
      expect(parseMeta(JSON.stringify({ version: 1, ...fields })).tutorialCompleted, JSON.stringify(fields)).toBe(true);
    }
  });

  it('keeps a saved value and ignores a bad one', () => {
    expect(parseMeta(JSON.stringify({ version: 1, tutorialCompleted: true })).tutorialCompleted).toBe(true);
    expect(parseMeta(JSON.stringify({ version: 1, essence: 50, tutorialCompleted: false })).tutorialCompleted).toBe(false);
    expect(parseMeta(JSON.stringify({ version: 1, tutorialCompleted: 'yes' })).tutorialCompleted).toBe(false);
    expect(parseMeta(JSON.stringify({ version: 1, essence: 50, tutorialCompleted: 1 })).tutorialCompleted).toBe(true);
  });

  it('is marked done once, keeping everything else', () => {
    const done = completeTutorial(rich);
    expect(done).toEqual({ ...rich, tutorialCompleted: true });
    expect(completeTutorial(done)).toBe(done);
  });
});

describe('Endless bests (Milestone 20)', () => {
  it('keeps the highest step per character with its Floor; a tie or a lower one changes nothing', () => {
    const first = recordEndlessStep(DEFAULT_META, 'tank', 2, 17);
    expect(first.bestEndless).toEqual({ tank: { step: 17, floor: 2 } });
    expect(recordEndlessStep(first, 'tank', 5, 17)).toBe(first);
    expect(recordEndlessStep(first, 'tank', 5, 16)).toBe(first);
    const more = recordEndlessStep(recordEndlessStep(first, 'tank', 1, 18), 'warrior', 3, 21);
    expect(more.bestEndless).toEqual({ tank: { step: 18, floor: 1 }, warrior: { step: 21, floor: 3 } });
    expect(overallEndlessBest(more)).toEqual({ characterId: 'warrior', step: 21, floor: 3 });
    expect(overallEndlessBest(DEFAULT_META)).toBeNull();
    // Step 0 isn't a step.
    expect(recordEndlessStep(DEFAULT_META, 'tank', 1, 0)).toBe(DEFAULT_META);
  });

  it('survives a save and load; old saves have none, and bad entries cost nothing else', () => {
    const meta: MetaSave = { ...DEFAULT_META, essence: 5, tutorialCompleted: true, lifetimeEssence: 5, bestEndless: { tank: { step: 19, floor: 4 } } };
    expect(parseMeta(JSON.stringify(meta))).toEqual(meta);
    expect(parseMeta(JSON.stringify({ version: 1, essence: 5 })).bestEndless).toEqual({});
    const bad = {
      tank: { step: 0, floor: 1 },
      nobody: { step: 20, floor: 1 },
      venom: { step: 20, floor: 99 },
      warrior: null,
      demon: { step: 16.5, floor: 1 },
      pyro: { step: 16, floor: 1 },
    };
    expect(parseMeta(JSON.stringify({ version: 1, essence: 5, bestEndless: bad }))).toMatchObject({ essence: 5, bestEndless: { pyro: { step: 16, floor: 1 } } });
    expect(Object.keys(parseMeta(JSON.stringify({ version: 1, bestEndless: bad })).bestEndless)).toEqual(['pyro']);
    for (const bestEndless of [[1], 'x', null]) expect(parseMeta(JSON.stringify({ version: 1, bestEndless })).bestEndless).toEqual({});
  });

  it('moves a best saved in fights (before Milestone 22) to the step it stands for', () => {
    // Endless fight 1 was fight 16, after the Floor's 15; it is step 28, after the 27-step run.
    const old = { tank: { fight: 16, floor: 1 }, warrior: { fight: 22, floor: 3 }, pyro: { fight: 15, floor: 1 }, venom: { fight: 'x', floor: 1 } };
    expect(parseMeta(JSON.stringify({ version: 1, bestEndless: old })).bestEndless).toEqual({
      tank: { step: 28, floor: 1 },
      warrior: { step: 34, floor: 3 },
    });
  });
});

describe('the Journal in the meta save (Milestone 21)', () => {
  const read = (journal: unknown) => parseMeta(JSON.stringify({ version: 1, essence: 5, journal }));

  it('a save from before it starts at zero, and a damaged one costs nothing else', () => {
    for (const bad of [undefined, null, 'x', 7, [], { totals: 3, runs: 'x', wins: [2] }]) {
      expect(read(bad)).toMatchObject({ essence: 5 });
      expect(read(bad).journal).toEqual(DEFAULT_META.journal);
    }
  });

  it('repairs bad fields one by one, keeping the good ones', () => {
    const totals = {
      met: { puddleSlime: 2, nobody: 4, constructor: 1, inkBlob: -1 },
      defeated: { puddleSlime: 1.5, thornSprite: 3 },
      casts: { ember: 6, fireball: 2, ripple: '3' },
      mixes: { purple: 1, red: 4, dirty: 2 },
      gold: -3,
      damage: 'lots',
      poison: 12,
    };
    expect(read({ totals, runs: { tank: 1, wizard: 9 }, wins: { tank: 2, venom: 0 } }).journal).toEqual({
      // Never fewer met than defeated, or played than won.
      totals: { met: { puddleSlime: 2, thornSprite: 3 }, defeated: { thornSprite: 3 }, casts: { ember: 6 }, mixes: { purple: 1 }, gold: 0, damage: 0, poison: 12 },
      runs: { tank: 2 },
      wins: { tank: 2 },
    });
  });
});

describe('winRate', () => {
  it('is wins out of 100 runs, rounded down, and null with no runs', () => {
    expect(winRate({ runs: {}, wins: {} }, 'tank')).toBeNull();
    expect(winRate({ runs: { tank: 4 }, wins: {} }, 'tank')).toBe(0);
    expect(winRate({ runs: { tank: 50 }, wins: { tank: 29 } }, 'tank')).toBe(58);
    expect(winRate({ runs: { tank: 200 }, wins: { tank: 199 } }, 'tank')).toBe(99);
    expect(winRate({ runs: { tank: 3 }, wins: { tank: 3 } }, 'tank')).toBe(100);
  });
});

describe('the Daily Challenge in the meta save (Milestone 20)', () => {
  const read = (daily?: unknown) => parseMeta(JSON.stringify({ version: 1, essence: 5, daily }));

  it('old saves have no daily record, and a bad one costs nothing else', () => {
    for (const bad of [undefined, null, 'x', 7, []]) expect(read(bad)).toMatchObject({ essence: 5, daily: DEFAULT_META.daily });
  });

  it('repairs bad fields one by one, and keeps the counts consistent', () => {
    expect(read({ lastPaid: 20260230, lastWon: 20261216, daysWon: -1 }).daily).toEqual({
      lastPaid: null,
      lastWon: 20261216,
      daysWon: 1,
    });
    // No last day won: the count stays.
    expect(read({ lastPaid: 20261217, lastWon: null, daysWon: 9 }).daily).toEqual({
      lastPaid: 20261217,
      lastWon: null,
      daysWon: 9,
    });
  });

  it('pays a day once, whichever attempt it was', () => {
    const paid = grantDailyEssence(DEFAULT_META, 20261217, 'a', 30);
    expect(paid).toMatchObject({ essence: 30, lifetimeEssence: 30, grantedRuns: ['a'], daily: { lastPaid: 20261217 } });
    expect(grantDailyEssence(paid, 20261217, 'b', 90)).toBe(paid);
    expect(grantDailyEssence(paid, 20261216, 'c', 90)).toBe(paid);
    expect(grantDailyEssence(paid, 20261218, 'd', 10).essence).toBe(40);
  });
});

describe('unlockEverything (developer shortcut)', () => {
  it('clears every Floor and unlocks every character, vault die, and pet, keeping the rest', () => {
    const start: MetaSave = { ...DEFAULT_META, essence: 42, unlockedPets: ['gilt'], achievements: { fortress: 1 } };
    const all = unlockEverything(start);
    expect(all.highestFloorCleared).toBe(10);
    expect([...all.unlocked].sort()).toEqual([...CHARACTER_ORDER].sort());
    expect(all.unlockedDice).toHaveLength(VAULT_DIE_ORDER.length);
    expect(all.unlockedPets[0]).toBe('gilt');
    expect([...all.unlockedPets].sort()).toEqual([...PET_ORDER].sort());
    expect(all).toMatchObject({ essence: 42, achievements: { fortress: 1 } });
    // Read back from storage, it stays unlocked.
    expect(parseMeta(JSON.stringify(all))).toMatchObject({ highestFloorCleared: 10, unlockedPets: all.unlockedPets });
    // Nothing left: the same save comes back, so the button can grey out.
    expect(unlockEverything(all)).toBe(all);
  });
});

describe('ads for Chroma (Milestone 31)', () => {
  const TODAY = 20261231;
  /** `meta` after `n` more ads watched on `day`. */
  const watch = (meta: MetaSave, day: number, n: number) => Array.from({ length: n }).reduce<MetaSave>((m) => grantAdChroma(m, day), meta);

  it('pays each ad, up to the day limit, and a new day starts again', () => {
    const one = watch(DEFAULT_META, TODAY, 1);
    expect(one).toMatchObject({ chroma: CHROMA.perAd, lifetimeChroma: CHROMA.perAd, essence: 0, chromaAds: { day: TODAY, count: 1 } });
    expect(chromaAdsLeft(one, TODAY)).toBe(CHROMA.adsPerDay - 1);
    const all = watch(one, TODAY, CHROMA.adsPerDay - 1);
    expect(chromaAdsLeft(all, TODAY)).toBe(0);
    expect(grantAdChroma(all, TODAY)).toBe(all);
    // Midnight, over a new year too.
    expect(chromaAdsLeft(all, 20270101)).toBe(CHROMA.adsPerDay);
    expect(watch(all, 20270101, 1).chromaAds).toEqual({ day: 20270101, count: 1 });
  });

  it('a clock set back gives no new ads', () => {
    const some = watch(DEFAULT_META, TODAY, 3);
    expect(chromaAdsLeft(some, 20261230)).toBe(2);
    const all = watch(some, 20261230, 2);
    expect(all.chromaAds).toEqual({ day: TODAY, count: 5 });
    expect(grantAdChroma(all, 20261230)).toBe(all);
    expect(chromaAdsLeft(all, TODAY)).toBe(0);
  });

  it('a day later than tomorrow is ignored', () => {
    const ahead = watch(DEFAULT_META, 20270105, 5);
    expect(chromaAdsLeft(ahead, TODAY)).toBe(CHROMA.adsPerDay);
    expect(watch(ahead, TODAY, 1).chromaAds).toEqual({ day: TODAY, count: 1 });
  });

  it('reads a damaged record as none', () => {
    for (const chromaAds of [undefined, 7, {}, { day: 20261399, count: 2 }]) {
      expect(parseMeta(JSON.stringify({ ...DEFAULT_META, chromaAds })).chromaAds).toBeNull();
    }
    expect(parseMeta(JSON.stringify({ ...DEFAULT_META, chromaAds: { day: TODAY, count: -2 } })).chromaAds).toEqual({ day: TODAY, count: 0 });
  });
});

describe('Gems and purchases (Milestone 31)', () => {
  const SMALL = { product: 'bundleSmall', essence: 1000, chroma: 2000, gems: 50 };
  const reload = (meta: MetaSave) => parseMeta(JSON.stringify(meta));

  it('an old save has no Gems, and reads back as it was', () => {
    const { purchases: _, gemsSpent: __, essenceFromGems: ___, gemRevives: ____, ...old } = { ...rich, chroma: 40, lifetimeChroma: 40, tutorialCompleted: true };
    const meta = parseMeta(JSON.stringify(old));
    expect(meta).toEqual({ ...old, purchases: {}, gemsSpent: 0, essenceFromGems: 0, gemRevives: [] });
    expect(gemBalance(meta)).toBe(0);
  });

  it('bought Essence never counts as lifetime Essence, reloads included', () => {
    const paid = payPurchase({ ...DEFAULT_META, essence: 120, lifetimeEssence: 300 }, 'a', SMALL);
    expect(paid).toMatchObject({ essence: 1120, lifetimeEssence: 300, chroma: 2000, lifetimeChroma: 2000 });
    expect(reload(paid)).toEqual(paid);
    // Earning goes on from there, and a lost count is made up from what was earned.
    expect(reload(grantEssence(paid, 'run', 10)).lifetimeEssence).toBe(310);
    expect(reload({ ...paid, lifetimeEssence: undefined as unknown as number }).lifetimeEssence).toBe(120);
    const refunded = refundPurchase({ ...paid, essence: 400 }, 'a');
    expect(reload(refunded)).toMatchObject({ essence: 0, lifetimeEssence: 300 });
  });

  it('converts Gems at their rates, never more than are held', () => {
    const paid = payPurchase({ ...DEFAULT_META, essence: 5, lifetimeEssence: 300 }, 'a', SMALL);
    expect(convertGems(paid, 20, 'essence')).toEqual({ ...paid, essence: 1205, gemsSpent: 20, essenceFromGems: 200 });
    const chroma = convertGems(paid, 50, 'chroma')!;
    expect(chroma).toEqual({ ...paid, chroma: 7000, lifetimeChroma: 7000, gemsSpent: 50 });
    expect(gemBalance(chroma)).toBe(0);
    for (const bad of [0, -1, 1.5, 51, Number.NaN]) expect(convertGems(paid, bad, 'essence')).toBeNull();
    expect(convertGems(chroma, 1, 'chroma')).toBeNull();
  });

  it('Essence converted from Gems never counts as lifetime Essence, reloads included', () => {
    const start = payPurchase({ ...DEFAULT_META, essence: 120, lifetimeEssence: 300 }, 'a', SMALL);
    const converted = convertGems(start, 50, 'essence')!;
    expect(reload(converted)).toEqual(converted);
    expect(reload(converted)).toMatchObject({ essence: 1620, lifetimeEssence: 300 });
    // Earning goes on, and a lost count is made up from what was earned.
    expect(reload(grantEssence(converted, 'run', 10)).lifetimeEssence).toBe(310);
    expect(reload({ ...converted, lifetimeEssence: undefined as unknown as number }).lifetimeEssence).toBe(120);
    // Spent or refunded, it stays out.
    expect(reload(refundPurchase(converted, 'a'))).toMatchObject({ essence: 620, lifetimeEssence: 300 });
    expect(reload(convertEssence(converted, 1620)!)).toMatchObject({ essence: 0, lifetimeEssence: 300 });
  });

  it("charges a run's Gem revive once, and never with too few Gems", () => {
    const start = payPurchase(DEFAULT_META, 'a', { ...SMALL, gems: 19 });
    const paid = payGemRevive(start, 'run1')!;
    expect(paid).toEqual({ ...start, gemsSpent: 10, gemRevives: ['run1'] });
    expect(payGemRevive(reload(paid), 'run1')).toEqual(paid);
    expect(payGemRevive(paid, 'run2')).toBeNull();
    expect([isGemRevivePaid(paid, 'run1'), isGemRevivePaid(paid, 'run2'), isGemRevivePaid(paid, null)]).toEqual([true, false, false]);
  });

  it('repairs damaged records of Gems spent', () => {
    const meta = parseMeta(JSON.stringify({ ...DEFAULT_META, essenceFromGems: -3, gemRevives: ['a', 4, 'a'] }));
    expect(meta).toMatchObject({ essenceFromGems: 0, gemRevives: ['a'] });
    expect(parseMeta(JSON.stringify({ ...DEFAULT_META, gemRevives: 'a' })).gemRevives).toEqual([]);
  });

  it('pays an ID once, refunded since or not', () => {
    const paid = payPurchase(DEFAULT_META, 'a', SMALL);
    expect(payPurchase(paid, 'a', SMALL)).toBe(paid);
    const refunded = refundPurchase(paid, 'a');
    expect(refundPurchase(refunded, 'a')).toBe(refunded);
    expect(payPurchase(refunded, 'a', SMALL)).toBe(refunded);
    expect(refundPurchase(DEFAULT_META, 'a')).toBe(DEFAULT_META);
  });

  it('a damaged purchase keeps its ID, so it is never paid again', () => {
    const meta = parseMeta(JSON.stringify({ ...DEFAULT_META, purchases: { a: 7, b: { product: 'gems20', gems: -4, taken: { gems: 90 } } }, gemsSpent: 'x' }));
    expect(meta.purchases).toEqual({
      a: { product: '', essence: 0, chroma: 0, gems: 0 },
      b: { product: 'gems20', essence: 0, chroma: 0, gems: 0, taken: { essence: 0, chroma: 0, gems: 0 } },
    });
    expect(gemBalance(meta)).toBe(0);
    for (const purchases of [undefined, 7, []]) expect(parseMeta(JSON.stringify({ ...DEFAULT_META, purchases })).purchases).toEqual({});
  });
});
