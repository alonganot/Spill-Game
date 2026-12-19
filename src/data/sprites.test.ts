import { describe, expect, it } from 'vitest';
import { ENEMIES } from './enemies';
import { CHARACTER_ORDER } from './characters';
import { PET_ORDER } from './pets';
import {
  CAULDRON_SPRITE,
  COIN_ICON,
  BOOK_CORNER_SPRITE,
  BOOK_FLOURISH_SPRITE,
  DAILY_ICON,
  ENEMY_SPRITES,
  FLASK_SPRITE,
  FORBID_SPRITE,
  enemySprite,
  HERO_SPRITE,
  HERO_SPRITES,
  MEDAL_PALETTES,
  MEDAL_SOCKET_PALETTE,
  MEDAL_SPRITE,
  FLAME_AURA_SPRITE,
  FLAME_AURAS,
  FLAME_RIM_SPRITE,
  flameForged,
  OVERLAY_SPRITES,
  PET_SPRITES,
  petSprite,
  STAIN_SPRITE,
  MAP_NODE_SPRITE,
  BRUSH_SPRITE,
  TITLE_SPRITE,
  TRANSPARENT,
  type SpriteSheet,
} from './sprites';

const sheets: [string, SpriteSheet][] = [
  ...Object.entries(ENEMY_SPRITES).map(([id, sheet]): [string, SpriteSheet] => [id, sheet]),
  ['hero', HERO_SPRITE],
  ...Object.entries(HERO_SPRITES).map(([id, sheet]): [string, SpriteSheet] => [`hero:${id}`, sheet]),
  ['title', TITLE_SPRITE],
  ['cauldron', CAULDRON_SPRITE],
  ['flask', FLASK_SPRITE],
  ...Object.entries(MEDAL_PALETTES).map(([floor, palette]): [string, SpriteSheet] => [
    `medal:${floor}`,
    { palette, frames: { medal: MEDAL_SPRITE.frames.medal } },
  ]),
  ['medal:socket', { palette: MEDAL_SOCKET_PALETTE, frames: { socket: MEDAL_SPRITE.frames.socket } }],
  ['medal', MEDAL_SPRITE],
  ['flame:aura', FLAME_AURA_SPRITE],
  ['flame:rim', FLAME_RIM_SPRITE],
  ['flame:forged', flameForged({ ...MEDAL_SPRITE, palette: MEDAL_PALETTES[5] }, 'aura')],
  ['coin', COIN_ICON],
  ['book:corner', BOOK_CORNER_SPRITE],
  ['book:flourish', BOOK_FLOURISH_SPRITE],
  ['daily', DAILY_ICON],
  ['forbid', FORBID_SPRITE],
  ['stain', STAIN_SPRITE],
  ['map:nodes', MAP_NODE_SPRITE],
  ['brushes', BRUSH_SPRITE],
  ...Object.entries(OVERLAY_SPRITES).map(([id, sheet]): [string, SpriteSheet] => [`overlay:${id}`, sheet]),
  ...Object.entries(PET_SPRITES).map(([id, sheet]): [string, SpriteSheet] => [`pet:${id}`, sheet]),
];

describe('sprites', () => {
  it('has a sprite for every enemy', () => {
    for (const id of Object.keys(ENEMIES)) expect(enemySprite(id), id).toBeDefined();
    expect(enemySprite('nobody')).toBeUndefined();
    expect(enemySprite('toString')).toBeUndefined();
  });

  it.each(sheets)('%s: every frame is a rectangle of the same size', (_, sheet) => {
    const frames = Object.values(sheet.frames);
    const [first] = frames;
    expect(first).toBeDefined();
    const height = first!.length;
    const width = first![0]!.length;
    expect(width).toBeGreaterThan(0);
    for (const rows of frames) {
      expect(rows).toHaveLength(height);
      for (const row of rows) expect(row).toHaveLength(width);
    }
  });

  it.each(sheets)('%s: every pixel char is in the palette', (_, sheet) => {
    for (const [name, rows] of Object.entries(sheet.frames)) {
      for (const char of rows.join('')) {
        if (char !== TRANSPARENT) expect(sheet.palette[char], `${name}: '${char}'`).toBeDefined();
      }
    }
  });

  it('every character has a 22×22 hero sprite, like the enemies, and the Apprentice is the original hero', () => {
    expect(HERO_SPRITES.apprentice).toBe(HERO_SPRITE);
    for (const id of CHARACTER_ORDER) {
      const sheet = HERO_SPRITES[id];
      expect(sheet.frames.idle, id).toHaveLength(22);
      expect(sheet.frames.idle[0], id).toHaveLength(22);
    }
    // The new heroes look different from each other and from the Apprentice.
    const looks = new Set(CHARACTER_ORDER.map((id) => JSON.stringify([HERO_SPRITES[id].frames.idle, HERO_SPRITES[id].palette])));
    expect(looks.size).toBe(CHARACTER_ORDER.length);
  });

  it('a Flame-forged medal is the medal set inside the aura, the aura showing around it', () => {
    const medal = MEDAL_SPRITE.frames.medal;
    for (const size of ['aura', 'rim'] as const) {
      const { sheet: aura, left, top } = FLAME_AURAS[size];
      const forged = flameForged(MEDAL_SPRITE, size);
      for (const frame of ['a', 'b'] as const) {
        const rows = forged.frames[frame];
        rows.forEach((row, y) =>
          [...row].forEach((c, x) => {
            const m = medal[y - top]?.[x - left];
            expect(c).toBe(m && m !== TRANSPARENT ? m : aura.frames[frame][y]![x]);
          }),
        );
        // Some fire shows in every frame.
        expect(rows.join('')).toMatch(/[ROY]/);
      }
    }
  });

  it('enemy sprites are 22×22', () => {
    for (const sheet of Object.values(ENEMY_SPRITES)) {
      expect(sheet.frames.idle).toHaveLength(22);
      expect(sheet.frames.idle[0]).toHaveLength(22);
    }
  });

  it('every pet has its own 22×22 sprite, and Hum wears its favorite color', () => {
    for (const id of PET_ORDER) {
      expect(PET_SPRITES[id].frames.idle, id).toHaveLength(22);
      expect(PET_SPRITES[id].frames.idle[0], id).toHaveLength(22);
      // Every pose too (Scrape's armed and asleep, Hum's furious): a short row would shift the pet.
      for (const [frame, rows] of Object.entries(PET_SPRITES[id].frames as Record<string, readonly string[]>)) {
        expect(rows, `${id} ${frame}`).toHaveLength(22);
        for (const row of rows) expect(row, `${id} ${frame}`).toHaveLength(22);
      }
    }
    const looks = new Set(PET_ORDER.map((id) => JSON.stringify(PET_SPRITES[id].frames.idle)));
    expect(looks.size).toBe(PET_ORDER.length);
    expect(petSprite('hum', '#ff9229').palette.F).toBe('#ff9229');
    expect(petSprite('hum').palette.F).toBe(PET_SPRITES.hum.palette.F);
    expect(petSprite('gilt', '#ff9229')).toBe(PET_SPRITES.gilt);
  });
});
