import { describe, expect, it } from 'vitest';
import { titleFighterPixel, titleLogoPixel, titlePetPixel } from './MainMenu';

// The desktop main menu never scrolls (DESIGN.md §7, Main Menu): the logo follows the window's
// height and the fighters the side columns, in whole pixels.
describe('main menu sizes on desktop', () => {
  it('scales the logo with the height, 8 to 20 pixels per sprite pixel', () => {
    expect(titleLogoPixel(600)).toBe(12);
    expect(titleLogoPixel(720)).toBe(15);
    expect(titleLogoPixel(1080)).toBe(20);
    expect(titleLogoPixel(300)).toBe(8);
  });

  it('fits the fighters to their side column and the height, 4 to 12 pixels per sprite pixel', () => {
    // 900×600: each side column is 222px wide, so a fighter is 7 × 22 = 154px.
    expect(titleFighterPixel(900, 600)).toBe(7);
    expect(titleFighterPixel(1280, 720)).toBe(12);
    expect(titleFighterPixel(1920, 1080)).toBe(12);
    expect(titleFighterPixel(900, 200)).toBe(4);
    // With the pet at the hero's back, the pair still fits the column.
    expect(titleFighterPixel(1280, 720, true)).toBe(10);
    expect(titleFighterPixel(960, 640, true)).toBe(6);
    expect(titlePetPixel(10)).toBe(5);
    expect(titlePetPixel(4)).toBe(2);
  });
});
