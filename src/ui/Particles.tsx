import type { CSSProperties } from 'react';
import { TRANSPARENT, type SpriteSheet } from '../data/sprites';
import type { Color } from '../engine';
import { useReducedMotion } from './anim';
import { RAINBOW_BANDS } from './fx';

/*
 * Square pixels that burst out on a beat (Milestone 26, DESIGN.md §9). Every bit has a fixed place and path, so
 * nothing is random; CSS moves them with `transform` and `opacity` only. A burst is drawn only while its beat is on
 * screen, so a skip ends it.
 */

/** One square pixel of a burst. Lengths are in sprite pixels; `x` and `y` are its center, in % of the box it bursts in. */
export interface Bit {
  x: number;
  y: number;
  /** How far it flies, and how far it then falls. */
  dx: number;
  dy: number;
  fall: number;
  size: number;
  /** Its own color, in place of the burst's. */
  color?: string;
}

const bit = (x: number, y: number, dx: number, dy: number, fall: number, size = 1): Bit => ({ x, y, dx, dy, fall, size });

/** What a cauldron spits up out of its mouth as its drop is mixed. */
export const SPIT_BITS: readonly Bit[] = [bit(34, 22, -4, -5, 4), bit(46, 16, -1, -8, 5, 2), bit(58, 18, 2, -6, 4), bit(68, 24, 5, -4, 4)];

/** The new color bursting from the flask. */
export const FLASK_BITS: readonly Bit[] = [
  bit(42, 40, -7, -4, 3, 2),
  bit(46, 30, -3, -8, 4),
  bit(54, 30, 3, -8, 4, 2),
  bit(58, 40, 7, -4, 3),
  bit(38, 60, -6, 2, 2),
  bit(62, 60, 6, 2, 2, 2),
];

/** A spell's paint splashing on the enemy it hits. */
export const SPLASH_BITS: readonly Bit[] = [
  bit(46, 44, -7, -3, 3, 2),
  bit(48, 40, -3, -7, 4, 1),
  bit(52, 40, 3, -7, 4, 2),
  bit(54, 44, 7, -3, 3, 1),
  bit(44, 52, -8, 2, 2, 1),
  bit(56, 52, 8, 2, 2, 2),
  bit(48, 56, -3, 4, 3, 2),
  bit(52, 56, 3, 5, 3, 1),
];

/** A burst of a paint: its bits as they are (they take the burst's color), or, for Rainbow, each in one of its bands. */
export function paintBits(bits: readonly Bit[], color: Color): readonly Bit[] {
  return color === 'rainbow' ? bits.map((b, i) => ({ ...b, color: RAINBOW_BANDS[i % RAINBOW_BANDS.length] })) : bits;
}

/** A fighter's Block shell breaking off from around it. */
export const SHARD_BITS: readonly Bit[] = [
  bit(14, 30, -4, -4, 4, 2),
  bit(8, 52, -5, 0, 4, 1),
  bit(16, 74, -4, 2, 3, 2),
  bit(86, 30, 4, -4, 4, 2),
  bit(92, 52, 5, 0, 4, 1),
  bit(84, 74, 4, 2, 3, 2),
  bit(38, 12, -2, -5, 4, 1),
  bit(62, 12, 2, -5, 4, 1),
];

/** Your Armor's breastplate breaking off your chest, inside where Block's shell would be, so both can break at once. */
export const ARMOR_BITS: readonly Bit[] = [
  bit(40, 56, -6, -4, 5, 2),
  bit(60, 56, 6, -4, 5, 2),
  bit(36, 66, -7, 0, 4, 1),
  bit(64, 66, 7, 0, 4, 1),
  bit(42, 76, -5, 3, 3, 2),
  bit(58, 76, 5, 3, 3, 2),
  bit(47, 52, -2, -7, 5, 1),
  bit(53, 52, 2, -7, 5, 1),
];

/** A defeated sprite breaks into a grid of this many pieces a side (fewer where it's empty). */
const BREAK_GRID = 4;

/** Every sheet's outline: nearly as dark as the arena, so a piece takes it only when it has nothing else. */
const OUTLINE = 'k';

/** How light a #rrggbb color is, from 0 to 255. */
export function lightness(hex: string): number {
  const channel = (i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return 0.3 * channel(0) + 0.59 * channel(1) + 0.11 * channel(2);
}

/**
 * The pieces a sprite frame breaks into, flying out from the middle. They take turns between the most common and the
 * lightest color of their part of the sprite, so a dark enemy's pieces show too.
 */
export function breakBits<Frame extends string>(sheet: SpriteSheet<Frame>, frame: Frame): Bit[] {
  const rows = sheet.frames[frame];
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const bits: Bit[] = [];
  for (let row = 0; row < BREAK_GRID; row++) {
    for (let col = 0; col < BREAK_GRID; col++) {
      const counts = new Map<string, number>();
      const right = Math.floor(((col + 1) * width) / BREAK_GRID);
      const bottom = Math.floor(((row + 1) * height) / BREAK_GRID);
      for (let y = Math.floor((row * height) / BREAK_GRID); y < bottom; y++) {
        for (let x = Math.floor((col * width) / BREAK_GRID); x < right; x++) {
          const char = rows[y]![x]!;
          if (char !== TRANSPARENT && sheet.palette[char]) counts.set(char, (counts.get(char) ?? 0) + 1);
        }
      }
      if (counts.size > 1) counts.delete(OUTLINE);
      const big = (row + col) % 2 === 0;
      const by = ([char, count]: [string, number]) => (big ? count : lightness(sheet.palette[char]!));
      const pick = [...counts].sort((a, b) => by(b) - by(a))[0];
      if (!pick) continue;
      // The place in the grid, from -1 to 1, is also the way it flies.
      const outX = ((col + 0.5) / BREAK_GRID) * 2 - 1;
      const outY = ((row + 0.5) / BREAK_GRID) * 2 - 1;
      bits.push({
        x: 50 + outX * 50,
        y: 50 + outY * 50,
        dx: outX * 6,
        dy: outY * 4 - 2,
        fall: 5,
        size: big ? 3 : 2,
        color: sheet.palette[pick[0]],
      });
    }
  }
  return bits;
}

/**
 * A burst over its parent (which must be positioned), one sprite pixel being `px` CSS px. Key it by beat, so it
 * replays. Decorative, never takes input, and nothing at all under reduced motion.
 */
export function Particles({
  bits,
  color,
  px,
  ms,
  inset = 0,
}: {
  bits: readonly Bit[];
  color?: string;
  px: number;
  ms: number;
  /** How far inside its parent's edges the burst's box sits, in CSS px. */
  inset?: number;
}) {
  if (useReducedMotion()) return null;
  return (
    <span className="particles" style={{ inset, '--burst-ms': `${ms}ms` } as CSSProperties} aria-hidden="true">
      {bits.map((b, i) => (
        <span
          key={i}
          className="particle"
          style={
            {
              left: `${b.x}%`,
              top: `${b.y}%`,
              width: b.size * px,
              height: b.size * px,
              // Set by its center, without another transform.
              margin: `${(-b.size * px) / 2}px`,
              background: b.color ?? color,
              '--dx': `${b.dx * px}px`,
              '--dy': `${b.dy * px}px`,
              '--fall': `${b.fall * px}px`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  );
}
