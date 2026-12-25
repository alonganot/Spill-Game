import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { defaultRunConfig } from '../data/run';
import { applyRunAction, createRun, createSeededRng, runStep, type CleanColor, type DieDefinition } from '../engine';
import { botAction } from '../engine/testBot';
import { setLocale } from '../i18n';
import { arenaFor, type FloorId } from '../data/floors';
import { BRUSH_ORDER } from '../data/brushes';
import { MASTERY_STATS } from '../data/mastery';
import { CARD_COLORS, CARD_HEIGHT, CARD_WIDTH, fitText, petFavoriteHex, runCardData, runCardLayout, runCardText, type Box, type RunCardData } from './runCard';

const die: DieDefinition = { id: 'standard', faces: ['red', 'blue', 'green', 'red', 'dirty', 'green'] };

function card(changes: Partial<RunCardData> = {}): RunCardData {
  return {
    won: true,
    seed: 123456,
    seeded: false,
    daily: null,
    characterId: 'warrior',
    pet: null,
    floor: 3,
    fight: 27,
    fights: 27,
    turns: 1234,
    dice: [die, die],
    brushes: [],
    mastery: [],
    ...changes,
  };
}

afterEach(() => setLocale('en'));

describe('runCardData', () => {
  it('reads a finished run', () => {
    const cfg = defaultRunConfig();
    const rng = createSeededRng(7);
    let { state: run } = createRun(cfg, rng);
    while (run.phase !== 'victory' && run.phase !== 'defeat') {
      const result = applyRunAction(run, botAction(run, cfg), cfg, rng);
      if (!result.ok) throw new Error(result.error);
      run = result.state;
    }
    expect(runCardData(run, { seed: 7, seeded: true, daily: null, characterId: 'apprentice', floor: 1 })).toEqual({
      won: run.phase === 'victory',
      seed: 7,
      seeded: true,
      daily: null,
      characterId: 'apprentice',
      pet: null,
      floor: 1,
      fight: runStep(run),
      fights: 27,
      turns: run.stats.turns,
      dice: run.dice,
      brushes: run.brushes,
      mastery: [],
    });
  });
});

describe('runCardData in Endless', () => {
  it('still says Victory after a loss, with the fight reached and no total', () => {
    const run = createRun(defaultRunConfig(), createSeededRng(7), 7).state;
    // Endless step 31 (the 4th row of the first Endless map), lost.
    const route = { ...run.route!, map: { ...run.route!.map, act: 4 }, node: run.route!.map.rows[3]![0]!.id, steps: 30 };
    const data = runCardData({ ...run, phase: 'defeat', endless: { won: 3 }, route }, { seed: 7, seeded: false, daily: null, characterId: 'apprentice', floor: 1 });
    expect(data).toMatchObject({ won: true, fight: 31 });
    expect(data.fights).toBeUndefined();
  });
});

describe('runCardText', () => {
  it('says how the run went', () => {
    expect(runCardText(card())).toEqual({
      badge: 'Victory',
      character: 'Warrior',
      pet: 'No pet',
      facts: [
        { label: 'Arena 1', value: 'Floor 3' },
        { label: 'Step', value: '27/27' },
        { label: 'Turns', value: '1,234' },
        { label: 'Seed', value: '123456' },
      ],
      diceTitle: 'Final dice',
      dice: ['Standard', 'Standard'],
      mastery: [],
    });
  });

  it('shows a loss, the pet, Arena 2, and the Seeded tag', () => {
    const text = runCardText(card({ won: false, fight: 4, floor: 6, seeded: true, pet: { id: 'hum', favoriteColor: 'orange' } }));
    expect(text.badge).toBe('Defeat');
    expect(text.pet).toBe('Hum');
    expect(text.facts).toMatchObject([{ label: 'Arena 2', value: 'Floor 6' }, { value: '4/27' }, {}, { value: '123456', tag: 'Seeded' }]);
  });

  it("shows a daily's modifier in place of the pet's name, and tags its seed", () => {
    const text = runCardText(card({ seed: 20261217, daily: 'brittle', pet: { id: 'scrape' } as RunCardData['pet'] }));
    expect(text.pet).toBe('Daily · Brittle');
    expect(text.facts[3]).toEqual({ label: 'Seed', value: '20261217', tag: 'Daily' });
  });

  it('shows a step with no total for a run with no end', () => {
    expect(runCardText(card({ fight: 25, fights: undefined })).facts[1]).toEqual({ label: 'Step', value: '25' });
  });

  it('follows the language', async () => {
    await setLocale('es');
    expect(runCardText(card({ won: false }))).toMatchObject({ badge: 'Derrota', character: 'Guerrero', pet: 'Sin mascota' });
  });
});

describe('fitText', () => {
  // Each letter is half as wide as the font size.
  const measure = (text: string, size: number) => (text.length * size) / 2;

  it('keeps the size asked for when the text fits, else steps down to the first that does', () => {
    expect(fitText('abcd', 64, 32, measure)).toBe(32);
    expect(fitText('abcde', 64, 32, measure)).toBe(24);
  });

  it('stops at the smallest size', () => {
    expect(fitText('a'.repeat(100), 64, 32, measure)).toBe(16);
  });
});

describe('card colors by Floor', () => {
  it('uses the red-and-orange Arena 2 colors for Floors 6-10 and the blue Arena 1 ones for Floors 1-5', () => {
    for (let floor = 1; floor <= 10; floor++) {
      const colors = CARD_COLORS[arenaFor(floor as FloorId)];
      expect(colors['--accent'], `Floor ${floor}`).toBe(floor >= 6 ? '#ffb04a' : '#6be6ff');
      expect(colors['--bg-deep'], `Floor ${floor}`).toBe(floor >= 6 ? '#0a0506' : '#05060c');
    }
  });
});

describe('runCardLayout', () => {
  const inside = (inner: Box, outer: Box) =>
    inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
  const apart = (a: Box, b: Box) => a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

  it.each([1, 2, 3, 4, 5, 6])('keeps everything in its panel and apart, on whole pixels, with %i dice', (count) => {
    const layout = runCardLayout(card({ dice: Array(count).fill(die), pet: { id: 'quill', favoriteColor: null } }));
    const right = [layout.badge, ...layout.facts, layout.diceTitle, ...layout.dice.map((d) => d.tile)];
    expect(layout.dice).toHaveLength(count);
    // Each die's name and faces sit inside its own tile, apart from each other.
    for (const d of layout.dice) {
      const inner = [d.name, ...d.drops];
      for (const box of inner) expect(inside(box, d.tile)).toBe(true);
      inner.forEach((a, i) => inner.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
      expect([d.name, ...d.drops].every((b) => [b.x, b.y, b.width, b.height].every(Number.isInteger))).toBe(true);
    }
    for (const box of right) expect(inside(box, layout.panel)).toBe(true);
    right.forEach((a, i) => right.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
    for (const box of [layout.character, layout.petName]) expect(inside(box, layout.plate)).toBe(true);

    const whole: Box = { x: 0, y: 0, width: CARD_WIDTH, height: CARD_HEIGHT };
    for (const box of [...right, layout.panel, layout.plate, layout.logo, layout.hero, layout.pet!]) {
      expect(inside(box, whole)).toBe(true);
      expect([box.x, box.y, box.width, box.height].every(Number.isInteger)).toBe(true);
    }
    expect(apart(layout.logo, layout.hero)).toBe(true);
    expect(apart(layout.logo, layout.pet!)).toBe(true);
    expect(apart(layout.hero, layout.plate)).toBe(true);
  });

  it('puts the dice in two columns, read across', () => {
    const [first, second, third] = runCardLayout(card({ dice: Array(6).fill(die) })).dice.map((d) => d.name);
    expect(second!.y).toBe(first!.y);
    expect(second!.x).toBeGreaterThan(first!.x);
    expect(third!.x).toBe(first!.x);
    expect(third!.y).toBeGreaterThan(first!.y);
  });

  it.each([1, 9, 10, 12])('puts %i Brushes in one row between the logo and the hero, on whole pixels', (count) => {
    const brushes = BRUSH_ORDER.slice(0, count);
    for (const pet of [null, { id: 'quill' as const, favoriteColor: null }]) {
      const layout = runCardLayout(card({ brushes, pet }));
      expect(layout.brushes).toHaveLength(count);
      const left: Box = { x: 36, y: 0, width: 384, height: CARD_HEIGHT };
      for (const box of layout.brushes) {
        expect(inside(box, left)).toBe(true);
        expect([box.x, box.y, box.width, box.height].every(Number.isInteger)).toBe(true);
        for (const other of [layout.logo, layout.hero, ...(layout.pet ? [layout.pet] : [])]) expect(apart(box, other)).toBe(true);
      }
      layout.brushes.forEach((a, i) => layout.brushes.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
    }
    expect(runCardLayout(card()).brushes).toEqual([]);
  });

  it.each([1, 5, 6, 21])('puts %i Mastery stats under the Brushes, clear of the logo and the hero, on whole pixels', (count) => {
    const mastery = (Object.keys(MASTERY_STATS) as CleanColor[]).slice(0, count).map((color) => ({ color, level: 8 }));
    for (const brushes of [[], BRUSH_ORDER.slice(0, 9), BRUSH_ORDER]) {
      const layout = runCardLayout(card({ mastery, brushes, pet: { id: 'quill', favoriteColor: null } }));
      expect(layout.mastery).toHaveLength(count);
      const left: Box = { x: 36, y: 0, width: 384, height: CARD_HEIGHT };
      const boxes = [...layout.brushes, ...layout.mastery.flatMap(({ drop, level }) => [drop, level])];
      for (const box of boxes) {
        expect(inside(box, left)).toBe(true);
        expect([box.x, box.y, box.width, box.height].every(Number.isInteger)).toBe(true);
        for (const other of [layout.logo, layout.hero, layout.pet!]) expect(apart(box, other)).toBe(true);
      }
      boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => expect(apart(a, b)).toBe(true)));
    }
    expect(runCardText(card({ mastery })).mastery[0]).toBe('VIII');
  });

  it('leaves the hero in place without a pet', () => {
    const without = runCardLayout(card());
    expect(without.pet).toBeNull();
    expect(without.hero).toEqual(runCardLayout(card({ pet: { id: 'gilt', favoriteColor: null } })).hero);
  });
});

describe('petFavoriteHex', () => {
  it("is the favorite color's paint, or null without one", () => {
    expect(petFavoriteHex({ id: 'hum', favoriteColor: 'orange' })).toBe('#ff9229');
    expect(petFavoriteHex({ id: 'gilt', favoriteColor: null })).toBeNull();
  });
});

describe('CARD_COLORS', () => {
  const css = (name: string) => readFileSync(fileURLToPath(new URL(name, import.meta.url)), 'utf8');
  /** The `--token: #hex` values in a piece of CSS, following one `var()`. */
  function tokens(text: string): Record<string, string> {
    const raw = Object.fromEntries([...text.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]));
    return Object.fromEntries(Object.entries(raw).map(([key, value]) => [key, raw[/^var\((--[\w-]+)\)$/.exec(value)?.[1] ?? ''] ?? value]));
  }
  const page = tokens(css('./global.css'));
  const warm = /^body:has\(\.arena-2:not\(\[hidden\] \*\)\) \{([^}]*)\}/m.exec(css('./theme.css'))![1]!;

  it("match the page's tokens in each Arena", () => {
    expect(page).toMatchObject(CARD_COLORS[1]);
    expect({ ...page, ...tokens(warm) }).toMatchObject(CARD_COLORS[2]);
  });
});
