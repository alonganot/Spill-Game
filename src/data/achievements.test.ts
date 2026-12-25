import { describe, expect, it } from 'vitest';
import { ACHIEVEMENT_CATEGORIES, ACHIEVEMENT_CATEGORY, ACHIEVEMENT_ICONS, ACHIEVEMENT_ORDER, type IconArt } from './achievements';

/**
 * What a piece looks like once a locked icon greys it: a drop, die, or medal loses its color, and the
 * star and the sparkle are the same plus sign.
 */
function greyed(art: IconArt | undefined): string {
  switch (art?.kind) {
    case undefined:
      return 'none';
    case 'drop':
      // Black has a light rim and Amber a molten core, so they keep a look of their own.
      return art.color === 'black' || art.color === 'amber' ? `drop ${art.color}` : 'drop';
    case 'die':
    case 'medal':
    case 'forgedMedal':
      return art.kind;
    case 'particle':
      return art.particle === 'sparkle' ? 'particle star' : `particle ${art.particle}`;
    default:
      return JSON.stringify(art);
  }
}

describe('achievement categories', () => {
  it('puts every achievement under a real category, and leaves no filter empty', () => {
    for (const id of ACHIEVEMENT_ORDER) expect(ACHIEVEMENT_CATEGORIES, id).toContain(ACHIEVEMENT_CATEGORY[id]);
    expect(new Set(Object.values(ACHIEVEMENT_CATEGORY)).size).toBe(ACHIEVEMENT_CATEGORIES.length);
  });
});

describe('achievement icons (DESIGN.md §8)', () => {
  it('gives every achievement an icon no other one looks like, even greyed while locked', () => {
    const looks = new Map<string, string>();
    for (const id of ACHIEVEMENT_ORDER) {
      const { art, corner } = ACHIEVEMENT_ICONS[id];
      const look = `${greyed(art)} + ${greyed(corner)}`;
      expect(looks.get(look), `${id} looks like it`).toBeUndefined();
      looks.set(look, id);
    }
  });
});
