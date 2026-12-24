import nebulaUrl from '../assets/ui/nebula.png';
import crucibleUrl from '../assets/ui/nebula-crucible.png';
import { arenaFor, type ArenaId } from '../data/floors';
import type { Color } from '../engine';
import { BRUSH_SPRITE, heroSkinSprite, petSkinSprite, TITLE_SPRITE, type SpriteSheet } from '../data/sprites';
import { dropPalette, dropRows } from './PaintDrop';
import { toRuns } from './PixelSprite';
import {
  CARD_COLORS,
  CARD_HEIGHT,
  CARD_WIDTH,
  fitText,
  petFavoriteHex,
  runCardLayout,
  runCardText,
  type Box,
  type CardFact,
  type CardToken,
  type RunCardData,
  type RunCardText,
  type SpriteBox,
} from './runCard';

// Draws the run card (DESIGN.md §7) on a canvas, on the player's machine: no server, no DOM screenshot.

type Colors = Readonly<Record<CardToken, string>>;
interface Fonts {
  /** `--font-pixel`: names, headings, values. */
  pixel: string;
  /** `--font-body`: small labels, in bold. */
  body: string;
}

const SKY: Readonly<Record<ArenaId, string>> = { 1: nebulaUrl, 2: crucibleUrl };
const PIXEL_WEIGHT = 600;
const BODY_WEIGHT = 700;
const LABEL_SIZE = 16;

/** The page's font stacks, which follow the language (Chinese adds its own pixel font). */
function pageFonts(): Fonts {
  const style = getComputedStyle(document.documentElement);
  return { pixel: style.getPropertyValue('--font-pixel').trim(), body: style.getPropertyValue('--font-body').trim() };
}

const pixelFont = (fonts: Fonts, size: number) => `${PIXEL_WEIGHT} ${size}px ${fonts.pixel}`;
const bodyFont = (fonts: Fonts, size: number) => `${BODY_WEIGHT} ${size}px ${fonts.body}`;

/**
 * Loads the faces the card's own text needs: a page that hasn't shown a glyph yet (a Chinese one,
 * say) may not have fetched its font. A font that can't load falls back like it does on the page.
 */
async function loadFonts(fonts: Fonts, text: RunCardText): Promise<void> {
  const all = [text.badge, text.character, text.pet, text.diceTitle, ...text.dice, ...text.mastery, ...text.facts.flatMap((f) => [f.label, f.value, f.tag ?? ''])].join('');
  await Promise.allSettled([document.fonts.load(pixelFont(fonts, 32), all), document.fonts.load(bodyFont(fonts, 16), all)]);
}

/** The Arena's sky, or null if it can't load: the card is still worth having on a plain one. */
async function loadSky(arena: ArenaId): Promise<HTMLImageElement | null> {
  const image = new Image();
  image.src = SKY[arena];
  try {
    await image.decode();
    return image;
  } catch {
    return null;
  }
}

/** Draws a finished run's card, in the current language. */
export async function renderRunCard(data: RunCardData): Promise<HTMLCanvasElement> {
  const arena = arenaFor(data.floor);
  // Read before the first wait, so a language change meanwhile can't mix two languages.
  const text = runCardText(data);
  const fonts = pageFonts();
  const [sky] = await Promise.all([loadSky(arena), loadFonts(fonts, text)]);

  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas');
  ctx.imageSmoothingEnabled = false;
  ctx.textBaseline = 'middle';

  const colors = CARD_COLORS[arena];
  const layout = runCardLayout(data);
  const pen = new Pen(ctx, colors, fonts);

  pen.sky(sky);
  pen.sprite(TITLE_SPRITE, 'logo', layout.logo);
  pen.ground(layout.hero);
  if (data.pet && layout.pet) pen.sprite(petSkinSprite(data.pet.id, data.skins?.pet, petFavoriteHex(data.pet)), 'idle', layout.pet);
  pen.sprite(heroSkinSprite(data.characterId, data.skins?.hero), 'idle', layout.hero);
  layout.brushes.forEach((box, i) => pen.sprite(BRUSH_SPRITE, data.brushes[i]!, box));
  layout.mastery.forEach(({ drop, level }, i) => {
    pen.drop(data.mastery[i]!.color, drop);
    pen.text(text.mastery[i]!, level, { size: drop.scale === 3 ? 24 : 16 });
  });

  pen.frame(layout.plate);
  pen.text(text.character, layout.character, { size: 32, align: 'center' });
  pen.text(text.pet, layout.petName, { size: 20, align: 'center', color: '--muted' });

  pen.frame(layout.panel);
  pen.badge(text.badge, layout.badge, data.won ? '--coin' : '--danger');
  text.facts.forEach((fact, i) => pen.fact(fact, layout.facts[i]!));
  pen.text(text.diceTitle, layout.diceTitle, { size: 20, color: '--muted' });
  layout.dice.forEach(({ tile, name, drops }, i) => {
    pen.tile(tile);
    pen.text(text.dice[i]!, name, { size: 20 });
    drops.forEach((box, face) => pen.drop(data.dice[i]!.faces[face]!, box));
  });
  pen.edge();
  return canvas;
}

interface TextStyle {
  size: number;
  color?: CardToken;
  align?: 'left' | 'center';
}

/** The card's drawing steps, all in whole pixels. */
class Pen {
  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly colors: Colors,
    private readonly fonts: Fonts,
  ) {}

  private fill(color: string, x: number, y: number, width: number, height: number) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, width, height);
  }

  /** The Arena's nebula, covering the card at a whole scale, under a wash that keeps paint and sprites first. */
  sky(image: HTMLImageElement | null) {
    this.fill(this.colors['--bg-deep'], 0, 0, CARD_WIDTH, CARD_HEIGHT);
    if (!image) return;
    const scale = Math.ceil(Math.max(CARD_WIDTH / image.width, CARD_HEIGHT / image.height));
    const width = image.width * scale;
    const height = image.height * scale;
    this.ctx.drawImage(image, Math.round((CARD_WIDTH - width) / 2), Math.round((CARD_HEIGHT - height) * 0.4), width, height);
    this.ctx.globalAlpha = 0.35;
    this.fill(this.colors['--bg-deep'], 0, 0, CARD_WIDTH, CARD_HEIGHT);
    this.ctx.globalAlpha = 1;
  }

  sprite<Frame extends string>(sheet: SpriteSheet<Frame>, frame: Frame, { x, y, scale }: SpriteBox) {
    for (const run of toRuns(sheet.frames[frame], sheet.palette)) {
      this.fill(run.color, x + run.x * scale, y + run.y * scale, run.width * scale, scale);
    }
  }

  /** A drop of paint. */
  drop(color: Color, box: SpriteBox) {
    this.sprite({ palette: dropPalette(color), frames: { drop: dropRows(color) } }, 'drop', box);
  }

  /** A stepped patch of the Arena's stone under the hero's feet. */
  ground(hero: SpriteBox) {
    const step = hero.scale;
    const middle = hero.x + hero.width / 2;
    const top = hero.y + hero.height - 2 * step;
    [8, 11, 12, 11, 8].forEach((half, row) => {
      this.fill(this.colors[row === 0 ? '--stone' : '--stone-dark'], middle - half * step, top + (row * step) / 2, 2 * half * step, step / 2);
    });
  }

  /** A framed panel: a dark fill, the silver border between two dark lines, and a gem on each corner. */
  frame({ x, y, width, height }: Box) {
    const c = this.colors;
    this.fill(c['--frame-dark'], x - 3, y - 3, width + 6, height + 6);
    this.fill(c['--frame'], x, y, width, height);
    this.fill(c['--frame-dark'], x + 3, y + 3, width - 6, height - 6);
    this.fill(c['--surface'], x + 6, y + 6, width - 12, height - 12);
    for (const gemX of [x + 1, x + width - 2]) for (const gemY of [y + 1, y + height - 2]) this.gem(gemX, gemY);
  }

  /** A small stepped diamond centered on a frame's corner. */
  private gem(x: number, y: number) {
    const steps = [1, 2, 3, 4, 3, 2, 1];
    const pixel = 2;
    const draw = (color: string, shrink: number) =>
      steps.forEach((half, row) => {
        const size = half - shrink;
        if (size > 0) this.fill(color, x - size * pixel, y + (row - 3) * pixel, 2 * size * pixel, pixel);
      });
    draw(this.colors['--frame-light'], 0);
    draw(this.colors['--gem'], 1);
  }

  /** A die's tile: a recessed plate with a stone edge. */
  tile({ x, y, width, height }: Box) {
    this.fill(this.colors['--stone'], x, y, width, height);
    this.fill(this.colors['--recess'], x + 2, y + 2, width - 4, height - 4);
  }

  /** The card's own border. */
  edge() {
    const { ctx } = this;
    ([['--frame-dark', 0], ['--frame', 4], ['--frame-dark', 8]] as const).forEach(([token, inset]) => {
      ctx.strokeStyle = this.colors[token];
      ctx.lineWidth = 4;
      ctx.strokeRect(inset + 2, inset + 2, CARD_WIDTH - 2 * inset - 4, CARD_HEIGHT - 2 * inset - 4);
    });
  }

  /** Pixel-font text in a box, vertically centered, shrunk to fit its width. Returns the width it took. */
  text(text: string, box: Box, { size, color = '--text', align = 'left' }: TextStyle): number {
    const { ctx } = this;
    const fitted = fitText(text, box.width, size, (line, s) => {
      ctx.font = pixelFont(this.fonts, s);
      return ctx.measureText(line).width;
    });
    ctx.font = pixelFont(this.fonts, fitted);
    const width = Math.min(box.width, Math.ceil(ctx.measureText(text).width));
    const x = align === 'center' ? Math.round(box.x + (box.width - width) / 2) : box.x;
    this.shadowed(text, x, Math.round(box.y + box.height / 2), box.width, this.colors[color]);
    return width;
  }

  /** Text over a hard 2px shadow, squeezed into `maxWidth` if it still runs over. */
  private shadowed(text: string, x: number, y: number, maxWidth: number, color: string) {
    this.ctx.fillStyle = this.colors['--bg-deep'];
    this.ctx.fillText(text, x, y + 2, maxWidth);
    this.ctx.fillStyle = color;
    this.ctx.fillText(text, x, y, maxWidth);
  }

  /** Victory in gold or Defeat in red, on a recessed plate framed in the same color. */
  badge(text: string, box: Box, color: CardToken) {
    this.fill(this.colors[color], box.x, box.y, box.width, box.height);
    this.fill(this.colors['--recess'], box.x + 4, box.y + 4, box.width - 8, box.height - 8);
    this.text(text, { x: box.x + 20, y: box.y, width: box.width - 40, height: box.height }, { size: 48, color, align: 'center' });
  }

  /** A fact: its small muted label over its value, and the value's tag. */
  fact({ label, value, tag }: CardFact, box: Box) {
    const { ctx } = this;
    ctx.font = bodyFont(this.fonts, LABEL_SIZE);
    this.shadowed(label, box.x, box.y + 10, box.width, this.colors['--muted']);

    const tagPad = 8;
    const tagGap = 12;
    // The tag takes at most half the row, so the value always has room.
    const tagWidth = tag ? Math.min(box.width / 2, Math.ceil(ctx.measureText(tag).width) + 2 * tagPad) : 0;
    const valueBox = { x: box.x, y: box.y + 20, width: box.width - (tag ? tagWidth + tagGap : 0), height: 36 };
    const width = this.text(value, valueBox, { size: 32 });
    if (!tag) return;
    const x = box.x + width + tagGap;
    this.fill(this.colors['--accent'], x, valueBox.y + 6, tagWidth, 24);
    ctx.font = bodyFont(this.fonts, LABEL_SIZE);
    ctx.fillStyle = this.colors['--ink'];
    ctx.fillText(tag, x + tagPad, valueBox.y + 19, tagWidth - 2 * tagPad);
  }
}
