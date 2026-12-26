import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Color, DieDefinition } from '../engine';
import { OVERLAY_SPRITES, STAIN_SPRITE, type SpriteSheet } from '../data/sprites';
import { DIE_FLICKER_MS, DIE_FLICKER_SLOWDOWN, ROLL_RETURN_MS, dieLandMs, rollReturnMs } from './anim';
import { ColorDot } from './components';
import { joinList, t } from '../i18n';
import { colorName, dieName } from './names';
import { DIRTY_DROP_ROWS, DROP_ROWS, livePalette, paintClass, RAINBOW_DROP_ROWS } from './PaintDrop';
import { PixelSprite } from './PixelSprite';
import { rollSlots } from './rollSlots';
import { Tip } from './Tooltip';
import { useFinishStyle, useFinishStyles } from './dieFinish';

// A 16×16 die: the paint drop (DROP_ROWS, 12×12) on a dark face with a light
// steel edge (`e`) and a shaded bottom edge, with a row of face above and below
// the drop so it touches neither edge. The drop keeps its own dark outline (`k`).
// A dice finish (Milestone 24) adds texture, never touching the drop: a glint on
// the edge's top-left corner (`l`), notches cut into the edge (`n`), grain
// streaks along the face's top row and sides (`w`), studs in the face's corners
// (`r`), and cracks in two of its corners (`v`). With no finish they take the
// edge's and face's own colors, so they don't show.
const DIE_TEXTURE: Readonly<Record<'l' | 'n' | 'w' | 'r' | 'v', readonly (readonly [number, number])[]>> = {
  l: [[1, 0], [2, 0], [3, 0], [0, 1], [0, 2]],
  n: [[6, 0], [11, 0], [15, 5], [15, 10], [0, 9], [0, 13], [5, 15], [10, 15]],
  w: [[4, 1], [5, 1], [6, 1], [11, 1], [12, 1], [13, 1], [1, 3], [1, 7], [1, 10], [14, 4], [14, 8], [14, 11]],
  r: [[1, 1], [14, 1], [1, 13], [14, 13]],
  v: [[11, 2], [12, 3], [12, 4], [13, 5], [2, 12], [2, 13], [3, 13]],
};

function dieRows(drop: readonly string[]): string[] {
  const rows = [
    '.eeeeeeeeeeeeee.',
    'effffffffffffffe',
    ...drop.map((row) => `ef${row.replaceAll('.', 'f')}fe`),
    'esffffffffffffse',
    '.eeeeeeeeeeeeee.',
  ].map((row) => [...row]);
  for (const [mark, spots] of Object.entries(DIE_TEXTURE)) {
    for (const [x, y] of spots) {
      const was = rows[y]![x];
      // Texture only replaces plain edge and face pixels.
      if (was === 'e' || was === 'f') rows[y]![x] = mark;
    }
  }
  return rows.map((row) => row.join(''));
}
/** The die's rows; exported for `finishContrast.test.ts`. */
export const DIE_ROWS = dieRows(DROP_ROWS);
// A Dirty face (Issue #36) carries the drop's tar specks.
const DIRTY_DIE_ROWS = dieRows(DIRTY_DROP_ROWS);
// A Rainbow face (Milestone 30) carries the drop's bands.
const RAINBOW_DIE_ROWS = dieRows(RAINBOW_DROP_ROWS);

function dieSheet(color: Color): SpriteSheet<'face'> {
  return {
    // Dark dice (DESIGN.md §6.1): a navy face, a darker bottom, and a steel edge. The die tokens
    // (`--die-*`) let Arena 2 warm them (DESIGN.md §2.6); the fallbacks are Arena 1's values.
    palette: {
      ...livePalette(color),
      e: 'var(--die-edge, #6d84a8)',
      f: 'var(--die-face, #1c2440)',
      s: 'var(--die-shade, #111830)',
      l: 'var(--die-glint, var(--die-edge, #6d84a8))',
      n: 'var(--die-notch, var(--die-edge, #6d84a8))',
      w: 'var(--die-grain, var(--die-face, #1c2440))',
      r: 'var(--die-rivet, var(--die-face, #1c2440))',
      v: 'var(--die-crack, var(--die-face, #1c2440))',
    },
    frames: { face: color === 'dirty' ? DIRTY_DIE_ROWS : color === 'rainbow' ? RAINBOW_DIE_ROWS : DIE_ROWS },
  };
}

// Built once so the memoized sprite sees a stable sheet per color.
const DIE_SHEETS: Record<Color, SpriteSheet<'face'>> = {
  red: dieSheet('red'),
  blue: dieSheet('blue'),
  green: dieSheet('green'),
  purple: dieSheet('purple'),
  cyan: dieSheet('cyan'),
  orange: dieSheet('orange'),
  white: dieSheet('white'),
  black: dieSheet('black'),
  gold: dieSheet('gold'),
  pink: dieSheet('pink'),
  grey: dieSheet('grey'),
  crimson: dieSheet('crimson'),
  blight: dieSheet('blight'),
  frost: dieSheet('frost'),
  navy: dieSheet('navy'),
  jade: dieSheet('jade'),
  // Tertiary colors are never on a face (RULES.md §2); listed only so every color has a sheet.
  yellow: dieSheet('yellow'),
  teal: dieSheet('teal'),
  amber: dieSheet('amber'),
  violet: dieSheet('violet'),
  silver: dieSheet('silver'),
  dirty: dieSheet('dirty'),
  rainbow: dieSheet('rainbow'),
};

/** 16px art at 2×. Six dice and End turn still share one row at 375px. */
const DIE_SIZE = 32;

/** A single static pixel die showing one face. */
export function PixelDie({ color, size = DIE_SIZE }: { color: Color; size?: number }) {
  return <PixelSprite sprite={DIE_SHEETS[color]} frame="face" size={size} label={colorName(color)} className={paintClass(color)} />;
}

type TumblePhase = 'tumbling' | 'landed';

/**
 * Flickers through a die's own faces, slowing down as it settles, then lands
 * on `result` after `landMs`. The flicker uses Math.random, never the game rng,
 * so it can't change what a seed plays out.
 */
function useTumble(die: DieDefinition, result: Color, landMs: number): { shown: Color; phase: TumblePhase } {
  const randomFace = () => die.faces[Math.floor(Math.random() * die.faces.length)] ?? result;
  // Starts on a random face, so the result never shows before it lands.
  const [shown, setShown] = useState<Color>(randomFace);
  const [phase, setPhase] = useState<TumblePhase>(landMs > 0 ? 'tumbling' : 'landed');

  useEffect(() => {
    if (landMs <= 0) {
      setShown(result);
      setPhase('landed');
      return;
    }
    const startedAt = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const elapsed = performance.now() - startedAt;
      if (elapsed >= landMs) {
        setShown(result);
        setPhase('landed');
        return;
      }
      setShown(randomFace());
      const progress = elapsed / landMs;
      const next = DIE_FLICKER_MS * (1 + (DIE_FLICKER_SLOWDOWN - 1) * progress * progress);
      timer = setTimeout(tick, Math.min(next, landMs - elapsed));
    };
    timer = setTimeout(tick, DIE_FLICKER_MS);
    return () => clearTimeout(timer);
    // Runs once per stage die; the stage remounts for every roll.
  }, []);

  return { shown, phase };
}

/**
 * A splat of Dirty paint landing on a die face on the Stain beat (DESIGN.md §6.1, §9). Decorative:
 * the face itself already shows Dirty. Mount it with the beat's key so it replays per Stain.
 */
export function StainSplat({ size }: { size: number }) {
  return (
    <span className="stain-splat" aria-hidden="true">
      <PixelSprite sprite={STAIN_SPRITE} frame="splat" size={size} label="" />
    </span>
  );
}

/**
 * A sparkle of clean paint on a die face on its `cleaned` beat (Cleanse Die, Sanctuary; DESIGN.md §6.1, §9),
 * the mirror of the Stain splat. Decorative: the face itself already shows its clean color.
 */
export function RinseSparkle({ size }: { size: number }) {
  return (
    <span className="rinse-sparkle" aria-hidden="true">
      <PixelSprite sprite={OVERLAY_SPRITES.sparkle} frame="a" size={size} label="" />
    </span>
  );
}

/** What lands on a die face this beat: a Stain's splat or a cleaning's sparkle; `key` restarts it per beat. */
export interface FaceMark {
  kind: 'stain' | 'rinse';
  key: string;
}

/** The beat's mark on a die face, sized for where the face is drawn (`stain` is the splat's size; the sparkle is a little smaller). */
export function FaceMarkFx({ mark, size }: { mark: FaceMark; size: number }) {
  return mark.kind === 'stain' ? (
    <StainSplat key={mark.key} size={size} />
  ) : (
    <RinseSparkle key={mark.key} size={Math.round((size * 3) / 4)} />
  );
}

interface TrayDieProps {
  die: DieDefinition;
  /** The face this die rolled last, if it has rolled this fight. */
  result: Color | undefined;
  /** The rolled color didn't fit in the pool. */
  discarded: boolean;
  /** A Drag held this die back from the last roll (Milestone 18.3). */
  dragged?: boolean;
  /** Hidden while this die is out on the roll stage. */
  away: boolean;
  /** Die size in CSS px. */
  size?: number;
  /** A Stain lands on one of this die's faces this beat, or one is cleaned: the splat or sparkle to show. */
  mark?: FaceMark | null;
}

/** A die resting in the battle tray, showing its last roll. Hover or tap for its faces. */
export function TrayDie({ die, result, discarded, dragged = false, away, size = DIE_SIZE, mark = null }: TrayDieProps) {
  const label = dragged
    ? t('die.resultDragged', { name: dieName(die) })
    : result
      ? t(discarded ? 'die.resultLost' : 'die.result', { name: dieName(die), color: colorName(result) })
      : dieName(die);
  // The die's finish (Milestone 24) goes on the die itself, not on the button and its tip.
  const finish = useFinishStyle(die.id);
  return (
    // Hover, focus, or tap to see every face of the die.
    <Tip
      text={[t('die.title', { name: dieName(die) }), joinList(die.faces.map(colorName))]}
      picture={
        <span className="tray-tip">
          <span className="tray-tip-name">{t('die.title', { name: dieName(die) })}</span>
          <span className="tray-tip-faces">
            {die.faces.map((face, i) => (
              <ColorDot key={i} color={face} small />
            ))}
          </span>
        </span>
      }
    >
      {(tipId) => (
        <button type="button" className="tray-die-btn" aria-label={label} aria-describedby={tipId}>
          <span
            className={`tray-die${discarded ? ' tray-die-overflow' : ''}${dragged ? ' tray-die-dragged' : ''}${away ? ' tray-die-away' : ''}`}
            style={finish}
            aria-hidden="true"
          >
            {result ? <PixelDie color={result} size={size} /> : <span className="tray-die-blank" />}
            {mark !== null && <FaceMarkFx key={mark.key} mark={mark} size={30} />}
          </span>
        </button>
      )}
    </Tip>
  );
}

function StageDie({
  die,
  result,
  landMs,
  discarded,
  size,
}: {
  die: DieDefinition;
  result: Color;
  landMs: number;
  discarded: boolean;
  size: number;
}) {
  const { shown, phase } = useTumble(die, result, landMs);
  const overflowed = discarded && phase === 'landed';
  return (
    <span className={`stage-die stage-die-${phase}${overflowed ? ' tray-die-overflow' : ''}`}>
      <PixelDie color={shown} size={size} />
    </span>
  );
}

/**
 * One die rolled for show (the Vault's stage): it tumbles through its own faces and lands on a random one, or
 * just shows it under reduced motion. Mount it with a new `key` to roll again. Cosmetic: Math.random, never the
 * game rng.
 */
export function ShowcaseDie({ die, size }: { die: DieDefinition; size: number }) {
  const [result] = useState<Color>(() => die.faces[Math.floor(Math.random() * die.faces.length)] ?? die.faces[0]!);
  return <StageDie die={die} result={result} landMs={dieLandMs(0)} discarded={false} size={size} />;
}

interface RollStageProps {
  dice: readonly DieDefinition[];
  colors: readonly Color[];
  /** How many of `colors` made it into the pool; the rest overflowed. */
  kept: number;
  /** The dice a Drag held back (Milestone 18.3): they stay in the tray, and `colors` are the others'. */
  dragged?: readonly number[];
  /** The dice tray, whose dice the stage dice fly back to. */
  trayRef: RefObject<HTMLElement | null>;
  /** Bigger dice for desktop screens. */
  big?: boolean;
}

/**
 * The roll, played big in the middle of the screen: the dice tumble and land
 * one by one, hold for a moment, then fly back to their places in the tray.
 * Mount it fresh (with a new key) for every roll.
 */
export function RollStage({ dice, colors, kept, dragged, trayRef, big = false }: RollStageProps) {
  // The dice that rolled, by index: `colors[i]` is die `rolled[i]`'s.
  const rolled = useMemo(
    () => rollSlots({ dragged }, dice.length).flatMap((slot, die) => (slot === null ? [] : [die])),
    [dragged, dice.length],
  );
  const [returning, setReturning] = useState(false);
  const finishOf = useFinishStyles();
  const dieRefs = useRef<(HTMLSpanElement | null)[]>([]);
  // Big dice, but six still fit across a 375px screen; desktop goes bigger still.
  const size = big ? 96 : colors.length > 4 ? 48 : 64;

  useEffect(() => {
    const timer = setTimeout(() => setReturning(true), rollReturnMs(colors.length));
    return () => clearTimeout(timer);
  }, [colors.length]);

  // Send each die to its own tray slot.
  useLayoutEffect(() => {
    if (!returning) return;
    const slots = trayRef.current?.querySelectorAll('.tray-die');
    dieRefs.current.forEach((el, i) => {
      const slot = slots?.[rolled[i] ?? i]?.getBoundingClientRect();
      if (!el || !slot) return;
      const from = el.getBoundingClientRect();
      const dx = slot.left + slot.width / 2 - (from.left + from.width / 2);
      const dy = slot.top + slot.height / 2 - (from.top + from.height / 2);
      el.style.transition = `transform ${ROLL_RETURN_MS}ms cubic-bezier(0.5, 0, 0.3, 1) ${i * 30}ms`;
      el.style.transform = `translate(${dx}px, ${dy}px) scale(${slot.width / from.width})`;
    });
  }, [returning, trayRef, rolled]);

  return (
    <div className={`roll-stage${returning ? ' roll-stage-returning' : ''}`} aria-hidden="true">
      <div className="roll-stage-dice">
        {colors.map((color, i) => {
          const die = dice[rolled[i] ?? i];
          if (!die) return null;
          return (
            <span
              key={i}
              className="roll-stage-slot"
              style={finishOf(die.id)}
              ref={(el) => {
                dieRefs.current[i] = el;
              }}
            >
              <StageDie die={die} result={color} landMs={dieLandMs(i)} discarded={i >= kept} size={size} />
            </span>
          );
        })}
      </div>
    </div>
  );
}
