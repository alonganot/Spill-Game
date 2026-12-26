import type { Color } from '../engine';
import type { SpriteSheet } from '../data/sprites';
import { BLACK_RIM, COLOR_HEX, DIRTY_RIM, DIRTY_SPECK, NAVY_RIM, RAINBOW_BANDS, SILVER_SHINE } from './fx';
import { PixelSprite } from './PixelSprite';

// A 12×12 drop of paint: dark outline, a highlight down its left side, and
// a shaded bottom right. The only drop in the game: pool chips, slots, previews,
// and dice faces (where it leaves a row of face above and below it) all use it.
export const DROP_ROWS = [
  '.....kk.....',
  '....kcck....',
  '...kchcck...',
  '...khccck...',
  '..khccccck..',
  '..khccccck..',
  '.khccccccck.',
  '.khccccccck.',
  '.kcccccccdk.',
  '.kccccccddk.',
  '..kccccddk..',
  '...kkkkkk...',
];

// Dirty paint (Issue #36): the same drop, flecked with tar specks (x) so it reads as grime, not a paint.
export const DIRTY_DROP_ROWS = [
  '.....kk.....',
  '....kcck....',
  '...kchxck...',
  '...khccck...',
  '..khccxcck..',
  '..khxcccck..',
  '.khccccxcck.',
  '.khcxccccck.',
  '.kcccccxcdk.',
  '.kcxccccddk.',
  '..kccxcddk..',
  '...kkkkkk...',
];

// Amber paint (Milestone 18): the same drop, molten, with a bright Yellow core and glowing specks (x).
export const AMBER_DROP_ROWS = [
  '.....kk.....',
  '....kcck....',
  '...kchcck...',
  '...khcxck...',
  '..khccccck..',
  '..khcxxcck..',
  '.khcxxxxcck.',
  '.khccxxccck.',
  '.kcxccccxdk.',
  '.kccccccddk.',
  '..kccccddk..',
  '...kkkkkk...',
];

// Rainbow paint (Milestone 30): the same drop, its paint in slanted bands (1 to 6, `RAINBOW_BANDS`) two pixels wide.
export const RAINBOW_DROP_ROWS = DROP_ROWS.map((row, y) => bandRow(row, y, 'cd'));

/** One row of a sprite with its `paint` pixels in Rainbow's bands. */
export function bandRow(row: string, y: number, paint: string): string {
  return [...row].map((px, x) => (paint.includes(px) ? String((Math.floor((x + y) / 2) % RAINBOW_BANDS.length) + 1) : px)).join('');
}

/** The drop's pixel rows for a color: Dirty gets its specks, Amber its molten core, Rainbow its bands. */
export function dropRows(color: Color): readonly string[] {
  if (color === 'dirty') return DIRTY_DROP_ROWS;
  if (color === 'amber') return AMBER_DROP_ROWS;
  if (color === 'rainbow') return RAINBOW_DROP_ROWS;
  return DROP_ROWS;
}

/** Mixes a #rrggbb color toward white (amount > 0) or black (amount < 0). */
function shade(hex: string, amount: number): string {
  const target = amount > 0 ? 255 : 0;
  const t = Math.abs(amount);
  const channel = (i: number) => {
    const value = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
    return Math.round(value + (target - value) * t)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

/** Gold paint's shine (`--paint-gold-shine`). */
const GOLD_SHINE = '#fff1a8';

/** The drop's colors: outline (k), paint (c), highlight (h), shade (d), Dirty's specks (x), and Rainbow's bands (1 to 6), all literal so the run card's canvas can draw them. */
export function dropPalette(color: Color): Record<'k' | 'c' | 'h' | 'd' | 'x', string> & Record<string, string> {
  const base = COLOR_HEX[color];
  // Black paint gets a light rim (and a stronger highlight) so it reads on the dark background.
  if (color === 'black') return { k: BLACK_RIM, c: base, h: shade(base, 0.35), d: '#120e1a', x: base };
  // Dirty paint is murky tar: a light mud rim (like Black's) so it reads on the dark UI, a dull sheen, and tar specks.
  if (color === 'dirty') return { k: DIRTY_RIM, c: base, h: shade(base, 0.25), d: shade(base, -0.4), x: DIRTY_SPECK };
  // Gold paint is metallic: a near-white shine and a deep bronze shade, so it reads apart from Orange.
  if (color === 'gold') return { k: '#14121a', c: base, h: GOLD_SHINE, d: shade(base, -0.45), x: base };
  // Navy paint (Milestone 18) is as deep as Black, so it gets its own light rim too.
  if (color === 'navy') return { k: NAVY_RIM, c: base, h: shade(base, 0.4), d: shade(base, -0.45), x: base };
  // Silver paint is metallic like Gold: a pure white shine and a cool steel shade, apart from Grey and White.
  if (color === 'silver') return { k: '#14121a', c: base, h: SILVER_SHINE, d: shade(base, -0.4), x: base };
  // Amber paint is molten: its core and specks glow Yellow, so it reads apart from Orange.
  if (color === 'amber') return { k: '#14121a', c: base, h: shade(base, 0.45), d: shade(base, -0.35), x: COLOR_HEX.yellow };
  const plain = { k: '#14121a', c: base, h: shade(base, 0.45), d: shade(base, -0.3), x: base };
  if (color === 'rainbow') return { ...plain, h: '#ffffff', ...Object.fromEntries(RAINBOW_BANDS.map((hex, i) => [String(i + 1), hex])) };
  return plain;
}

/** `dropPalette` for the page: Rainbow's bands read their CSS properties, which `.rainbow-paint` moves. */
export function livePalette(color: Color): Record<string, string> {
  const palette = dropPalette(color);
  if (color !== 'rainbow') return palette;
  return { ...palette, ...Object.fromEntries(RAINBOW_BANDS.map((hex, i) => [String(i + 1), `var(--rainbow-${i + 1}, ${hex})`])) };
}

/** The class that moves Rainbow's bands, on its drop and die sprites (global.css); none for any other paint. */
export function paintClass(color: Color): string | undefined {
  return color === 'rainbow' ? 'rainbow-paint' : undefined;
}

function dropSheet(color: Color): SpriteSheet<'drop'> {
  return { palette: livePalette(color), frames: { drop: dropRows(color) } };
}

// Built once so the memoized sprite sees a stable sheet per color.
const DROP_SHEETS: Record<Color, SpriteSheet<'drop'>> = {
  red: dropSheet('red'),
  blue: dropSheet('blue'),
  green: dropSheet('green'),
  purple: dropSheet('purple'),
  cyan: dropSheet('cyan'),
  orange: dropSheet('orange'),
  white: dropSheet('white'),
  black: dropSheet('black'),
  gold: dropSheet('gold'),
  pink: dropSheet('pink'),
  grey: dropSheet('grey'),
  crimson: dropSheet('crimson'),
  blight: dropSheet('blight'),
  frost: dropSheet('frost'),
  navy: dropSheet('navy'),
  jade: dropSheet('jade'),
  yellow: dropSheet('yellow'),
  teal: dropSheet('teal'),
  amber: dropSheet('amber'),
  violet: dropSheet('violet'),
  silver: dropSheet('silver'),
  dirty: dropSheet('dirty'),
  rainbow: dropSheet('rainbow'),
};

/** A pixel paint drop in a color. `size` is the largest side in CSS px (12px art, whole-pixel scaling). */
export function PaintDrop({ color, size = 39, label = '' }: { color: Color; size?: number; label?: string }) {
  return <PixelSprite sprite={DROP_SHEETS[color]} frame="drop" size={size} label={label} className={color === 'rainbow' ? `paint-drop ${paintClass(color)}` : 'paint-drop'} />;
}
