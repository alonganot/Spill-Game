import { arenaFor, type ArenaId, type FloorId } from '../data/floors';
import type { CharacterId } from '../data/characters';
import type { DailyModifierId } from '../data/daily';
import { heroSkinSprite, petSkinSprite, TITLE_SPRITE, type SpriteSheet } from '../data/sprites';
import type { SkinId } from '../data/cosmetics';
import type { BrushId } from '../data/brushes';
import { runStep, runWon, type DieDefinition, type MasteryLevel, type RunPet, type RunState } from '../engine';
import { formatNumber, t } from '../i18n';
import { COLOR_HEX } from './fx';
import { characterName, dieName, floorName, modifierName, petName, roman } from './names';

// The run card (DESIGN.md §7): a finished run as a 1200×675 picture. This file is the pure half,
// what the card says and where everything goes; `runCardCanvas.ts` draws it.

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 675;

/** The skins the run's character and pet wear on the card (RULES.md §4, Chroma & Cosmetics). */
export interface RunCardSkins {
  hero: SkinId | null;
  pet: SkinId | null;
}

/** Everything the card shows about a run. */
export interface RunCardData {
  won: boolean;
  seed: number;
  /** The player typed the seed. */
  seeded: boolean;
  /** The Daily Challenge's modifier; null for any other run. */
  daily: DailyModifierId | null;
  characterId: CharacterId;
  pet: RunPet | null;
  /** Their worn skins; left out, the default looks. */
  skins?: RunCardSkins;
  floor: FloorId;
  /** The step reached, from 1 (the fight without a map). */
  fight: number;
  /** How many steps the run has (27; fights without a map); left out when it has no end (Endless). */
  fights?: number;
  turns: number;
  dice: readonly DieDefinition[];
  /** The run's Brushes, in the order it got them (RULES.md §4, Brushes). */
  brushes: readonly BrushId[];
  /** The run's Paint Mastery levels (RULES.md §4), base colors first; none for a run without any. */
  mastery: readonly Pick<MasteryLevel, 'color' | 'level'>[];
}

/** The card's data for a finished run. */
export function runCardData(
  run: Pick<RunState, 'phase' | 'endless' | 'stages' | 'stageIndex' | 'stats' | 'dice' | 'pet' | 'route' | 'brushes'>,
  { seed, seeded, daily, characterId, floor, skins, mastery = [] }: Pick<RunCardData, 'seed' | 'seeded' | 'daily' | 'characterId' | 'floor' | 'skins'> & Partial<Pick<RunCardData, 'mastery'>>,
): RunCardData {
  return {
    ...(skins && { skins }),
    won: runWon(run),
    seed,
    seeded,
    daily,
    characterId,
    pet: run.pet,
    floor,
    fight: runStep(run),
    ...(run.endless === null && { fights: run.route ? run.route.acts * run.route.map.rows.length : run.stages.length }),
    turns: run.stats.turns,
    dice: run.dice,
    brushes: run.brushes,
    mastery: mastery.map(({ color, level }) => ({ color, level })),
  };
}

// ---------- Text ----------

export interface CardFact {
  label: string;
  value: string;
  /** A small tag after the value (Seeded, Daily). */
  tag?: string;
}

export interface RunCardText {
  badge: string;
  character: string;
  /** The line under the character: the pet, or a daily's modifier (its pet is still drawn). */
  pet: string;
  /** Read in rows of two. */
  facts: CardFact[];
  diceTitle: string;
  /** Each die's name, in order. */
  dice: string[];
  /** Each Mastery level's numeral, in order. */
  mastery: string[];
}

/** The card's words, in the current language. */
export function runCardText(data: RunCardData): RunCardText {
  const fight = formatNumber(data.fight);
  const seedTag = data.seeded ? t('seed.seeded') : data.daily ? t('seed.daily') : null;
  return {
    badge: t(data.won ? 'runCard.victory' : 'runCard.defeat'),
    character: characterName(data.characterId),
    pet: data.daily ? t('daily.label', { modifier: modifierName(data.daily) }) : data.pet ? petName(data.pet.id) : t('newRun.noPet'),
    facts: [
      { label: t('floorPick.arena', { arena: arenaFor(data.floor) }), value: floorName(data.floor) },
      {
        label: t('runCard.step'),
        value: data.fights === undefined ? fight : t('runCard.stepOf', { step: fight, total: formatNumber(data.fights) }),
      },
      { label: t('runCard.turns'), value: formatNumber(data.turns) },
      // The seed is written as it is typed, with no thousands separators.
      { label: t('seed.label'), value: String(data.seed), ...(seedTag && { tag: seedTag }) },
    ],
    diceTitle: t('runCard.dice'),
    dice: data.dice.map(dieName),
    mastery: data.mastery.map(({ level }) => roman(level)),
  };
}

/** The pixel font's sizes (DESIGN.md §3), largest first. */
const TEXT_SIZES = [48, 32, 24, 20, 16] as const;

/** A text's width in px at a font size. */
export type Measure = (text: string, size: number) => number;

/**
 * The largest size (from `size` down) at which `text` fits `width` on one line. If none does, the
 * smallest: the canvas then squeezes the text into the width.
 */
export function fitText(text: string, width: number, size: number, measure: Measure): number {
  const sizes = TEXT_SIZES.filter((s) => s <= size);
  return sizes.find((s) => measure(text, s) <= width) ?? sizes.at(-1) ?? size;
}

// ---------- Layout ----------

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A sprite's box, with its whole-pixel scale. */
export interface SpriteBox extends Box {
  scale: number;
}

export interface RunCardLayout {
  logo: SpriteBox;
  hero: SpriteBox;
  pet: SpriteBox | null;
  /** The run's Brushes, one row between the logo and the hero. */
  brushes: SpriteBox[];
  /** The run's Mastery under them: each stat's drop, then its numeral. */
  mastery: { drop: SpriteBox; level: Box }[];
  /** The panel under the hero, and its two lines of text. */
  plate: Box;
  character: Box;
  petName: Box;
  /** The panel on the right, and what's in it. */
  panel: Box;
  badge: Box;
  facts: Box[];
  diceTitle: Box;
  /** Each die sits in its own tile, so two dice side by side don't read as one row of faces. */
  dice: { tile: Box; name: Box; drops: SpriteBox[] }[];
}

const MARGIN = 36;
const LEFT_WIDTH = 384;
const PANEL_PAD = 24;
const LOGO_SCALE = 8;
const HERO_SCALE = 12;
/** A little over half the hero's size, as in a fight. */
const PET_SCALE = 7;
const PLATE_HEIGHT = 104;
const BADGE_HEIGHT = 72;
const FACT_HEIGHT = 64;
const DICE_TITLE_HEIGHT = 36;
const DICE_COLUMNS = 2;
/** The dice a run can hold (`MAX_DICE_CAP`) fill three rows. */
const DICE_ROWS = 3;
const DIE_NAME_HEIGHT = 26;
/** A die's tile, and the row it sits in: the difference is the gap between tiles. */
const DIE_TILE_HEIGHT = 90;
const DIE_ROW_HEIGHT = 98;
const TILE_PAD_Y = 8;
const DROP_PIXELS = 12;
const DROP_SCALE = 4;
const DROP_GAP = 4;
const COLUMN_GAP = 20;
/** Brushes on the card: 3× while a row of them fits the left column, else 2× (all 12 fit at 2×). */
const BRUSH_SCALES = [3, 2] as const;
const BRUSH_GAP = 6;
/** Mastery on the card: up to 5 stats in one row of 3× drops, else rows of 7 at 2× (all 21 take three). */
const MASTERY_SIZES = [
  { perRow: 5, scale: 3, levelWidth: 36 },
  { perRow: 7, scale: 2, levelWidth: 26 },
] as const;
/** The logo's scale over a run with Mastery, which needs the room. */
const LOGO_SCALE_MASTERY = 6;

function spriteBox(sheet: SpriteSheet, frame: string, x: number, y: number, scale: number): SpriteBox {
  const rows = sheet.frames[frame]!;
  return { x, y, width: rows[0]!.length * scale, height: rows.length * scale, scale };
}

/** Where everything goes on the card: hero and pet on the left; badge, facts, and dice on the right. */
export function runCardLayout(data: RunCardData): RunCardLayout {
  const bottom = CARD_HEIGHT - MARGIN;
  const leftMiddle = MARGIN + LEFT_WIDTH / 2;

  const stats = data.mastery.length;
  const logo = spriteBox(TITLE_SPRITE, 'logo', 0, MARGIN + (stats > 0 ? 6 : 12), stats > 0 ? LOGO_SCALE_MASTERY : LOGO_SCALE);
  logo.x = leftMiddle - logo.width / 2;

  const plate: Box = { x: MARGIN, y: bottom - PLATE_HEIGHT, width: LEFT_WIDTH, height: PLATE_HEIGHT };
  const hero = spriteBox(heroSkinSprite(data.characterId, data.skins?.hero), 'idle', 0, 0, HERO_SCALE);
  hero.x = leftMiddle - hero.width / 2;
  hero.y = plate.y - 32 - hero.height;
  // Up and to the hero's left, over him where they overlap, like in a fight (a little nearer, clear of the frame). The hero stays centered with or without one.
  let pet: SpriteBox | null = null;
  if (data.pet) {
    pet = spriteBox(petSkinSprite(data.pet.id, data.skins?.pet), 'idle', 0, 0, PET_SCALE);
    pet.x = hero.x - Math.round(pet.width * 0.5);
    pet.y = hero.y - Math.round(pet.height * 0.15);
  }

  // The Brushes sit in one centered row with the Mastery under them, halfway between the logo and the top of the hero (or the pet over him).
  const { perRow, scale: dropScale, levelWidth } = MASTERY_SIZES.find((size) => stats <= size.perRow) ?? MASTERY_SIZES.at(-1)!;
  const statRows = Math.ceil(stats / perRow);
  // Three rows only fit packed close, under small Brushes.
  const packed = statRows > 2;
  const rowGap = packed ? 1 : 4;
  const n = data.brushes.length;
  const brushScale = BRUSH_SCALES.find((s) => !(packed && s > 2) && n * DROP_PIXELS * s + (n - 1) * BRUSH_GAP <= LEFT_WIDTH) ?? BRUSH_SCALES.at(-1)!;
  const brushSize = DROP_PIXELS * brushScale;
  const dropSize = DROP_PIXELS * dropScale;
  const statWidth = dropSize + 3 + levelWidth;
  const statsHeight = statRows * dropSize + Math.max(0, statRows - 1) * rowGap;
  const kitHeight = (n > 0 ? brushSize : 0) + (n > 0 && stats > 0 ? (packed ? 4 : 8) : 0) + statsHeight;
  const top = logo.y + logo.height;
  const kitY = Math.round(top + (Math.min(hero.y, pet ? pet.y : hero.y) - top - kitHeight) / 2);
  const brushX = Math.round(leftMiddle - (n * brushSize + (n - 1) * BRUSH_GAP) / 2);
  const brushes = data.brushes.map((_, i) => ({ x: brushX + i * (brushSize + BRUSH_GAP), y: kitY, width: brushSize, height: brushSize, scale: brushScale }));
  const mastery = data.mastery.map((_, i) => {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, stats - row * perRow);
    const x = Math.round(leftMiddle - (inRow * statWidth + (inRow - 1) * 2) / 2) + (i % perRow) * (statWidth + 2);
    const y = kitY + kitHeight - statsHeight + row * (dropSize + rowGap);
    return {
      drop: { x, y, width: dropSize, height: dropSize, scale: dropScale },
      level: { x: x + dropSize + 3, y, width: levelWidth, height: dropSize },
    };
  });

  const panelX = MARGIN + LEFT_WIDTH + 24;
  const panel: Box = { x: panelX, y: MARGIN, width: CARD_WIDTH - MARGIN - panelX, height: bottom - MARGIN };
  const innerX = panel.x + PANEL_PAD;
  const innerWidth = panel.width - 2 * PANEL_PAD;
  const columnWidth = (innerWidth - COLUMN_GAP) / DICE_COLUMNS;
  const columnX = (i: number) => innerX + (i % DICE_COLUMNS) * (columnWidth + COLUMN_GAP);

  // The sections share the space fewer dice leave, so the panel never has one big hole.
  const diceRows = Math.max(1, Math.min(DICE_ROWS, Math.ceil(data.dice.length / DICE_COLUMNS)));
  const factRows = 2;
  const used = BADGE_HEIGHT + factRows * FACT_HEIGHT + DICE_TITLE_HEIGHT + diceRows * DIE_ROW_HEIGHT;
  const gap = Math.floor((panel.height - used) / 4);

  const badge: Box = { x: innerX, y: panel.y + gap, width: innerWidth, height: BADGE_HEIGHT };
  const factsY = badge.y + badge.height + gap;
  const facts = [0, 1, 2, 3].map((i) => ({
    x: columnX(i),
    y: factsY + Math.floor(i / 2) * FACT_HEIGHT,
    width: columnWidth,
    height: FACT_HEIGHT,
  }));
  const diceTitle: Box = { x: innerX, y: factsY + factRows * FACT_HEIGHT + gap, width: innerWidth, height: DICE_TITLE_HEIGHT };
  const diceY = diceTitle.y + diceTitle.height;
  const drop = DROP_PIXELS * DROP_SCALE;
  // The faces are centered in the tile, and the name starts where they do.
  const facesWidth = 6 * drop + 5 * DROP_GAP;
  const dice = data.dice.map((die, i) => {
    const x = columnX(i);
    const y = diceY + Math.floor(i / DICE_COLUMNS) * DIE_ROW_HEIGHT;
    const inset = Math.floor((columnWidth - facesWidth) / 2);
    return {
      tile: { x, y, width: columnWidth, height: DIE_TILE_HEIGHT },
      name: { x: x + inset, y: y + TILE_PAD_Y, width: columnWidth - 2 * inset, height: DIE_NAME_HEIGHT },
      drops: die.faces.map((_, face) => ({
        x: x + inset + face * (drop + DROP_GAP),
        y: y + TILE_PAD_Y + DIE_NAME_HEIGHT,
        width: drop,
        height: drop,
        scale: DROP_SCALE,
      })),
    };
  });

  const line = (y: number, height: number): Box => ({ x: plate.x + 16, y, width: plate.width - 32, height });
  return {
    logo,
    hero,
    pet,
    brushes,
    mastery,
    plate,
    character: line(plate.y + 12, 46),
    petName: line(plate.y + 58, 34),
    panel,
    badge,
    facts,
    diceTitle,
    dice,
  };
}

/** The favorite color a pet is drawn in (Hum's belly); null for the sheet's own. */
export function petFavoriteHex(pet: RunPet): string | null {
  return pet.favoriteColor ? COLOR_HEX[pet.favoriteColor] : null;
}

// ---------- Colors ----------

export type CardToken =
  | '--bg-deep'
  | '--surface'
  | '--recess'
  | '--text'
  | '--muted'
  | '--accent'
  | '--ink'
  | '--frame'
  | '--frame-light'
  | '--frame-dark'
  | '--gem'
  | '--stone'
  | '--stone-dark'
  | '--coin'
  | '--danger';

/**
 * The tokens the card uses (DESIGN.md §2), per Arena. Written out because canvas can't read `var()`,
 * and the page may be in the other Arena's colors; `runCard.test.ts` checks them against the CSS.
 */
const ARENA_1: Readonly<Record<CardToken, string>> = {
  '--bg-deep': '#05060c',
  '--surface': '#0f1630',
  '--recess': '#070a14',
  '--text': '#eaf4ff',
  '--muted': '#8fa3bd',
  '--accent': '#6be6ff',
  '--ink': '#06202a',
  '--frame': '#9fb3c8',
  '--frame-light': '#e6f4ff',
  '--frame-dark': '#1a2638',
  '--gem': '#2ed3e6',
  '--stone': '#3e4a62',
  '--stone-dark': '#26304a',
  '--coin': '#f2c94c',
  '--danger': '#e8484a',
};

export const CARD_COLORS: Readonly<Record<ArenaId, Readonly<Record<CardToken, string>>>> = {
  1: ARENA_1,
  2: {
    ...ARENA_1,
    '--bg-deep': '#0a0506',
    '--surface': '#2a0f14',
    '--recess': '#12080a',
    '--text': '#fff1e8',
    '--muted': '#c9a08f',
    '--accent': '#ffb04a',
    '--ink': '#2a1006',
    '--frame': '#d8b48a',
    '--frame-light': '#fff0d8',
    '--frame-dark': '#3a1a14',
    '--gem': '#ff9a3c',
    '--stone': '#6a3a30',
    '--stone-dark': '#45241e',
  },
};
