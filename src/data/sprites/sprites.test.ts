import { describe, expect, it } from 'vitest';
import { ENEMIES } from '../enemies';
import { CHARACTER_ORDER } from '../characters';
import { PET_ORDER } from '../pets';
import {
  CAULDRON_SPRITE,
  COIN_ICON,
  CHROMA_ICON,
  STATUS_ICONS,
  SKULL_ICON,
  MAGE_HAT_ICON,
  BOOK_CORNER_SPRITE,
  BOOK_FLOURISH_SPRITE,
  DAILY_ICON,
  ENEMY_SPRITES,
  ENEMY_WOUNDS,
  type EnemyWounds,
  EVENT_FIGURE_SPRITES,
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
  SKIN_FX_SPRITES,
  PET_SPRITES,
  petSprite,
  STAIN_SPRITE,
  MAP_NODE_SPRITE,
  BRUSH_SPRITE,
  TITLE_SPRITE,
  TRANSPARENT,
  type SpriteSheet,
  HERO_SKIN_SPRITES,
  PET_SKIN_SPRITES,
  heroSkinSprite,
  petSkinSprite,
  AURA_PAD,
  auraSheets,
  MYTHIC_CORNER_SPRITE,
  SPILLMASTER_SPRITE,
  skinVfx,
} from '.';
import { SKIN_TIERS } from '../cosmetics';
import { EVENT_FIGURE_ORDER } from '../eventFigures';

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
  ['chroma', CHROMA_ICON],
  ['statuses', STATUS_ICONS],
  ['skull', SKULL_ICON],
  ['mage hat', MAGE_HAT_ICON],
  ['book:corner', BOOK_CORNER_SPRITE],
  ['book:flourish', BOOK_FLOURISH_SPRITE],
  ['mythic:corner', MYTHIC_CORNER_SPRITE],
  ['mythic:halo', auraSheets(SPILLMASTER_SPRITE).halo],
  ['mythic:rim', auraSheets(SPILLMASTER_SPRITE).rim],
  ...auraSheets(SPILLMASTER_SPRITE).phases.map((sheet, i): [string, SpriteSheet] => [`mythic:phase ${i}`, sheet]),
  ['daily', DAILY_ICON],
  ['forbid', FORBID_SPRITE],
  ['stain', STAIN_SPRITE],
  ['map:nodes', MAP_NODE_SPRITE],
  ['brushes', BRUSH_SPRITE],
  ...Object.entries(OVERLAY_SPRITES).map(([id, sheet]): [string, SpriteSheet] => [`overlay:${id}`, sheet]),
  ...Object.entries(SKIN_FX_SPRITES).map(([id, sheet]): [string, SpriteSheet] => [`skinfx:${id}`, sheet]),
  ...Object.entries(EVENT_FIGURE_SPRITES).map(([id, sheet]): [string, SpriteSheet] => [`event:${id}`, sheet]),
  ...Object.entries(PET_SPRITES).map(([id, sheet]): [string, SpriteSheet] => [`pet:${id}`, sheet]),
  ...Object.entries(HERO_SKIN_SPRITES).flatMap(([id, tiers]) =>
    SKIN_TIERS.map((tier): [string, SpriteSheet] => [`skin:hero:${id}.${tier}`, tiers[tier]]),
  ),
  ...Object.entries(PET_SKIN_SPRITES).flatMap(([id, tiers]) =>
    SKIN_TIERS.map((tier): [string, SpriteSheet] => [`skin:pet:${id}.${tier}`, tiers[tier]]),
  ),
];

/** A sheet's frame names and its size, which a skin must share with its base. */
function shape(sheet: SpriteSheet): { frames: string[]; width: number; height: number } {
  const idle = Object.values(sheet.frames)[0]!;
  return { frames: Object.keys(sheet.frames), width: idle[0]!.length, height: idle.length };
}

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

  it('the Mythic aura goes around the sprite: never over it, never under his feet, and it moves', () => {
    const { halo, rim, phases } = auraSheets(SPILLMASTER_SPRITE);
    for (const frame of ['idle', 'cast', 'hit'] as const) {
      const hero = SPILLMASTER_SPRITE.frames[frame];
      const layers = [halo, rim, ...phases].map((sheet) => sheet.frames[frame]);
      for (const rows of layers) {
        expect(rows).toHaveLength(22 + 2 * AURA_PAD);
        expect(rows.join('')).toMatch(/[^.]/);
        expect(rows.slice(22 + AURA_PAD).join('')).toMatch(/^\.+$/);
        hero.forEach((row, y) =>
          [...row].forEach((c, x) => {
            if (c !== TRANSPARENT) expect(rows[y + AURA_PAD]![x + AURA_PAD]).toBe(TRANSPARENT);
          }),
        );
      }
      expect(new Set(layers.map((rows) => rows.join('\n'))).size).toBe(layers.length);
    }
    // Made once per sheet, so a beat doesn't work it out again.
    expect(auraSheets(SPILLMASTER_SPRITE).rim).toBe(rim);
  });

  it('enemy sprites are 22×22', () => {
    for (const sheet of Object.values(ENEMY_SPRITES)) {
      expect(sheet.frames.idle).toHaveLength(22);
      expect(sheet.frames.idle[0]).toHaveLength(22);
    }
  });

  it('every enemy has a wounded and a critical look, each 22×22 with its own blink', () => {
    expect(Object.keys(ENEMY_WOUNDS).sort()).toEqual(Object.keys(ENEMIES).sort());
    for (const id of Object.keys(ENEMIES)) {
      const { frames } = enemySprite(id)!;
      expect(Object.keys(frames), id).toEqual(['idle', 'blink', 'wounded', 'woundedBlink', 'critical', 'criticalBlink']);
      for (const [frame, rows] of Object.entries(frames)) {
        expect(rows, `${id} ${frame}`).toHaveLength(22);
        for (const row of rows) expect(row, `${id} ${frame}`).toHaveLength(22);
      }
      expect(new Set(Object.values(frames).map((rows) => rows.join('\n'))).size, id).toBe(6);
    }
  });

  it('a wound only adds colors: the healthy look keeps its own', () => {
    for (const [id, { palette = {} }] of Object.entries(ENEMY_WOUNDS as Record<string, EnemyWounds>)) {
      const healthy = [...enemySprite(id)!.frames.idle, ...enemySprite(id)!.frames.blink].join('');
      for (const char of Object.keys(palette)) expect(healthy, `${id} ${char}`).not.toContain(char);
    }
  });

  it('every event figure has its own 22×22 sprite, and each of its poses looks different', () => {
    for (const id of EVENT_FIGURE_ORDER) {
      const sheet = EVENT_FIGURE_SPRITES[id];
      expect(shape(sheet), id).toEqual({ frames: ['idle', 'blink', 'glad', 'sour'], width: 22, height: 22 });
      expect(new Set(Object.values(sheet.frames).map((rows) => rows.join('\n'))).size, id).toBe(4);
    }
    const looks = new Set(EVENT_FIGURE_ORDER.map((id) => EVENT_FIGURE_SPRITES[id].frames.idle.join('\n')));
    expect(looks.size).toBe(EVENT_FIGURE_ORDER.length);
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

  it('every skin has its base\'s size and frames (Scrape\'s armed and asleep, Hum\'s furious), and looks different', () => {
    for (const id of CHARACTER_ORDER) {
      for (const tier of SKIN_TIERS) {
        const skin = HERO_SKIN_SPRITES[id][tier];
        // The fight's poses: the Spillmaster's own sheet also has his event's (blink, glad, sour).
        expect(shape(skin), `${id}.${tier}`).toEqual({ ...shape(HERO_SPRITES[id]), frames: ['idle', 'cast', 'hit'] });
        // A Recolor may keep the rows: its palette is what changes.
        expect(JSON.stringify([skin.frames, skin.palette]), `${id}.${tier}`).not.toBe(JSON.stringify([HERO_SPRITES[id].frames, HERO_SPRITES[id].palette]));
      }
    }
    for (const id of PET_ORDER) {
      for (const tier of SKIN_TIERS) {
        const skin = PET_SKIN_SPRITES[id][tier];
        expect(shape(skin), `${id}.${tier}`).toEqual(shape(PET_SPRITES[id]));
        expect(JSON.stringify([skin.frames, skin.palette]), `${id}.${tier}`).not.toBe(JSON.stringify([PET_SPRITES[id].frames, PET_SPRITES[id].palette]));
      }
    }
    expect(Object.keys(PET_SKIN_SPRITES.scrape[3].frames)).toEqual(['idle', 'blink', 'armed', 'asleep']);
    expect(Object.keys(PET_SKIN_SPRITES.hum[3].frames)).toEqual(['idle', 'blink', 'furious']);
    // Hum's skins keep its favorite-color belly.
    for (const tier of SKIN_TIERS) expect(PET_SKIN_SPRITES.hum[tier].frames.idle.join('')).toContain('F');
  });

  it('a worn skin draws its sheet; none, or another owner\'s, falls back to the default look', () => {
    expect(heroSkinSprite('warrior', 'warrior.2')).toBe(HERO_SKIN_SPRITES.warrior[2]);
    expect(heroSkinSprite('warrior', null)).toBe(HERO_SPRITES.warrior);
    expect(heroSkinSprite('warrior', 'tank.2')).toBe(HERO_SPRITES.warrior);
    expect(petSkinSprite('gilt', 'gilt.3')).toBe(PET_SKIN_SPRITES.gilt[3]);
    expect(petSkinSprite('gilt', undefined)).toBe(PET_SPRITES.gilt);
    expect(petSkinSprite('gilt', 'hum.1')).toBe(PET_SPRITES.gilt);
    expect(petSkinSprite('hum', 'hum.3', '#ff9229').palette.F).toBe('#ff9229');
    expect(petSkinSprite('hum', 'hum.3').palette.F).toBe(PET_SKIN_SPRITES.hum[3].palette.F);
    expect(petSkinSprite('hum', null, '#ff9229').palette.F).toBe('#ff9229');
    expect(skinVfx('warrior', 'warrior.1')).toBeNull();
    expect(skinVfx('warrior', 'warrior.2')).toEqual({ kind: 'sparkle', strong: false });
    expect(skinVfx('hum', 'hum.3')).toEqual({ kind: 'thunder', strong: true });
    expect(skinVfx('hum', 'warrior.3')).toBeNull();
  });
});
