import { forwardRef, Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { HERO_SPRITE, SLEEP_Z_SPRITE, type EnemySheet, type HeroFrame, type PetFrame, type SpriteSheet } from '../data/sprites';
import { useReducedMotion } from './anim';
import { ARMOR_BITS, breakBits, Particles, SHARD_BITS, SPLASH_BITS } from './Particles';
import { enemyFrame, enemyLook } from './enemyLook';
import { coinCount, isHurt, type FloatText, type StageFx } from './fx';
import { FIGHTER_GRID, spritePixel, type OverlayKind } from './overlayLayers';
import { COIN_FLIGHT_SIZE, CoinIcon, coinText } from './CoinIcon';
import { PixelSprite } from './PixelSprite';
import { StatusIcon } from './StatusIcon';
import { StatusOverlay } from './StatusOverlay';
import { HeroAura } from './Mythic';
import { SkinFx } from './SkinFx';
import type { SkinVfx } from '../data/cosmetics';
import type { Vitals } from './timeline';
import { t } from '../i18n';

const BLINK_EVERY_MS = 2800;
const BLINK_FOR_MS = 140;

/** Alternates a sprite between its idle and blink frames every few seconds. */
export function useBlink(): boolean {
  const [blinking, setBlinking] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (reduced) {
      setBlinking(false);
      return;
    }
    let closeTimer: ReturnType<typeof setTimeout> | undefined;
    // A little jitter so the blink doesn't feel mechanical; UI-only randomness.
    const openTimer = setInterval(() => {
      setBlinking(true);
      closeTimer = setTimeout(() => setBlinking(false), BLINK_FOR_MS);
    }, BLINK_EVERY_MS + Math.random() * 800);
    return () => {
      clearInterval(openTimer);
      clearTimeout(closeTimer);
    };
  }, [reduced]);
  return blinking;
}

/** Numbers that rise from a combatant on the current beat. */
function Floats({ floats, quick = false }: { floats: readonly FloatText[]; quick?: boolean }) {
  if (floats.length === 0) return null;
  return (
    <div className={`floats${quick ? ' floats-quick' : ''}`} aria-hidden="true">
      {floats.map((f, i) => (
        <span key={i} className={`float float-${f.kind}`} style={{ animationDelay: `${i * 110}ms`, ...(f.scale && { '--float-scale': f.scale }) } as CSSProperties}>
          {f.icon && <StatusIcon id={f.icon} />}
          {coinText(f.text)}
        </span>
      ))}
    </div>
  );
}

interface StageProps {
  fx: StageFx | null;
  floats: readonly FloatText[];
  /** Changes every beat, so an effect replays even if the previous beat had the same one. */
  beatKey: string;
  defeated: boolean;
  /** Sprite size in CSS px; the sprite scales by whole pixels to fit. */
  size: number;
  /** Block and statuses as this beat shows them, drawn on the sprite (DESIGN.md §5.1). */
  vitals: Vitals;
  /** Overlays this beat touches beyond `fx` (`touchedOverlays`). */
  touched?: readonly OverlayKind[];
  /** This beat's hit used up its Block, which breaks into shards. */
  blockBroke?: boolean;
}

/** How long each burst plays, in ms: inside its beat, with room for the longest hit-stop (`HIT_STOP_MS`). */
export const BURST_MS = { splash: 300, statusSplash: 190, shards: 360, defeat: 390 } as const;

/** Block breaking off a fighter as a hit uses it up. */
function BlockShards({ size, inset }: { size: number; inset?: number }) {
  return <Particles bits={SHARD_BITS} color="var(--block)" px={spritePixel(size)} ms={BURST_MS.shards} inset={inset} />;
}

interface EnemyStageProps extends StageProps {
  sprite: EnemySheet;
  name: string;
  index: number;
  maxHp: number;
  /** This beat defeats it: it breaks into pixels. */
  breaking?: boolean;
  /** The paint a spell splashes on it on this beat. */
  splash?: string | null;
  /** One of an Ignited enemy's shortened Burn ticks: its float starts already risen, so it reads in the time it has. */
  quick?: boolean;
}

export const EnemyStage = forwardRef<HTMLDivElement, EnemyStageProps>(
  function EnemyStage({ sprite, name, index, maxHp, fx, floats, beatKey, defeated, size, vitals, touched, blockBroke, breaking, splash, quick }, ref) {
    const blinking = useBlink();
    // The look follows the HP this beat shows, so a heal brings the healthier one back. A hit shuts
    // its eyes, and a defeat keeps them shut.
    const frame = enemyFrame(enemyLook(vitals.hp, maxHp), defeated || blinking || isHurt(fx));
    const px = spritePixel(size);
    // The sprite is centered in its box and may not fill it: the bursts start from the sprite.
    const inset = (size - FIGHTER_GRID * px) / 2;
    // A spell's hit gets the full splash; a status alone has a shorter beat (a fully blocked hit has no reaction).
    const splashMs = fx === null || fx === 'hit' || fx === 'hit-heavy' ? BURST_MS.splash : BURST_MS.statusSplash;
    return (
      <div className="sprite-stage" ref={ref} style={{ width: size, height: size }}>
        {/* The bob sits outside the per-beat key, so a new beat never restarts it. */}
        {/* A defeated enemy's sprite is gone, but what a beat just removed from it still shows (a paid Bounty's mark). */}
        <div className={`ov-host ${breaking ? 'breaking' : defeated ? 'broken' : 'bob'}`} style={fighterPx(size)}>
          <div key={fx ? `fx-${beatKey}` : 'still'} className={fighterClass(fx, vitals, defeated)}>
            <PixelSprite sprite={sprite as SpriteSheet} frame={frame} size={size} label={name} />
          </div>
          {(!defeated || fx) && (
            <StatusOverlay vitals={vitals} fx={fx} who={index} beatKey={beatKey} size={size} touched={touched} defeated={defeated} />
          )}
        </div>
        {/* Outside the sprite's wrapper, so a knockback or bob doesn't carry the bursts along. */}
        <Fragment key={`burst-${beatKey}`}>
          {breaking && <Particles bits={breakBits(sprite as SpriteSheet, frame)} px={px} ms={BURST_MS.defeat} inset={inset} />}
          {blockBroke && <BlockShards size={size} inset={inset} />}
          {splash && <Particles bits={SPLASH_BITS} color={splash} px={px} ms={splashMs} inset={inset} />}
        </Fragment>
        <Floats key={`floats-${beatKey}`} floats={floats} quick={quick} />
      </div>
    );
  },
);

/**
 * The sprite's wrapper: this beat's reaction, the frost rim while Chilled, the armor shell while it
 * has Block, and the faded veil while Scared or Hidden (Milestone 18).
 */
function fighterClass(fx: StageFx | null, vitals: Vitals, defeated: boolean): string {
  const on = !defeated;
  const chilled = on && vitals.chilled ? ' fighter-chilled' : '';
  const guarded = on && vitals.block > 0 ? ' fighter-guarded' : '';
  const scared = on && (vitals.scared ?? 0) > 0 ? ' fighter-scared' : '';
  const hidden = on && !scared && vitals.hidden ? ' fighter-hidden' : '';
  return `fighter${fx ? ` fx-${fx}` : ''}${chilled}${guarded}${scared}${hidden}`;
}

/** The fighter's pixel size as `--fpx`, for effects drawn in its own pixels (the Block shell, overlay particles). */
function fighterPx(size: number): CSSProperties {
  return { '--fpx': `${spritePixel(size)}px` } as CSSProperties;
}

function heroFrame(fx: StageFx | null): HeroFrame {
  if (fx === 'cast') return 'cast';
  if (isHurt(fx)) return 'hit';
  return 'idle';
}

export const HeroStage = forwardRef<
  HTMLDivElement,
  // `armorBroke`: this beat's hit used up your Armor, which breaks into shards like Block.
  StageProps & { sprite?: SpriteSheet<HeroFrame>; vfx?: SkinVfx; armorBroke?: boolean; aura?: boolean }
>(function HeroStage(
  { fx, floats, beatKey, defeated, size, vitals, touched, blockBroke, armorBroke, sprite = HERO_SPRITE, vfx = null, aura = false },
  ref,
) {
  return (
    <div className={`hero-stage${aura ? ' mythic-flow' : ''}`} ref={ref}>
      <div className={`ov-host ${defeated ? 'defeated' : 'bob bob-slow'}`} style={fighterPx(size)}>
        <div key={fx ? `fx-${beatKey}` : 'still'} className={fighterClass(fx, vitals, defeated)}>
          {aura && !defeated && <HeroAura sprite={sprite} frame={heroFrame(fx)} size={size} />}
          <PixelSprite sprite={sprite} frame={heroFrame(fx)} size={size} label={t('ui.you')} />
        </div>
        {!defeated && <SkinFx vfx={vfx} size={size} />}
        {(!defeated || fx) && (
          <StatusOverlay vitals={vitals} fx={fx} who="player" beatKey={beatKey} size={size} touched={touched} defeated={defeated} />
        )}
      </div>
      <Fragment key={`burst-${beatKey}`}>
        {blockBroke && <BlockShards size={size} />}
        {armorBroke && <Particles bits={ARMOR_BITS} color="var(--armor)" px={spritePixel(size)} ms={BURST_MS.shards} />}
      </Fragment>
      <Floats key={`floats-${beatKey}`} floats={floats} />
    </div>
  );
});

/** A pose that replaces a pet's idle and blink: Scrape `armed` (on guard) or `asleep` (used for the fight), Hum `furious` (charged). */
export type PetPose = 'armed' | 'asleep' | 'furious';

/**
 * The run's pet, flying at the hero's back (RULES.md §4, Pets; DESIGN.md §5): it can't be hurt, so
 * it has no HP or statuses, only its flight and blink, a hop on the beats it acts, and its own floats.
 * `charged` (Hum, full) makes it glow in `glow`, its favorite color. A `pose` its sheet has (Scrape's
 * `armed` and `asleep`, Hum's `furious`) holds that frame instead: armed it pulses in `--gem`, asleep it dims and dozes.
 */
export const PetStage = forwardRef<
  HTMLDivElement,
  {
    sprite: SpriteSheet<PetFrame> | SpriteSheet<PetFrame | PetPose>;
    name: string;
    fx: StageFx | null;
    floats: readonly FloatText[];
    beatKey: string;
    size: number;
    charged: boolean;
    glow?: string;
    pose?: PetPose | null;
    /** Its worn skin's effect. */
    vfx?: SkinVfx;
  }
>(function PetStage({ sprite, name, fx, floats, beatKey, size, charged, glow, pose, vfx = null }, ref) {
  const blinking = useBlink();
  const sheet = sprite as SpriteSheet<string>;
  const held = pose && sheet.frames[pose] ? pose : null;
  const frame = held ?? (blinking ? 'blink' : 'idle');
  return (
    <div
      className={`pet-stage${charged ? ' pet-charged' : ''}${held ? ` pet-${held}` : ''}`}
      ref={ref}
      style={glow ? ({ '--pet-glow': glow } as CSSProperties) : undefined}
    >
      <div className="pet-fly">
        <div key={fx ? `fx-${beatKey}` : 'still'} className={`fighter pet-sprite${fx ? ` fx-${fx}` : ''}`}>
          <PixelSprite sprite={sheet} frame={frame} size={size} label={name} />
        </div>
        {held !== 'asleep' && <SkinFx vfx={vfx} size={size} />}
      </div>
      {held === 'asleep' && (
        <span className="pet-zzz" aria-hidden="true">
          {[0, 1].map((i) => (
            <PixelSprite key={i} sprite={SLEEP_Z_SPRITE} frame="z" size={Math.max(5, Math.round(size / 6))} label="" className={`pet-z pet-z-${i}`} />
          ))}
        </span>
      )}
      <Floats key={`floats-${beatKey}`} floats={floats} />
    </div>
  );
});

/** A bolt of paint that flies from the hero to the enemy when a spell is cast. */
export function Projectile({
  from,
  to,
  color,
  prismatic = false,
}: {
  from: RefObject<HTMLElement | null>;
  to: RefObject<HTMLElement | null>;
  color: string;
  /** An upgraded (`+`) spell's bolt: the Chroma gradient instead of the flat paint. */
  prismatic?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const start = from.current?.getBoundingClientRect();
    const end = to.current?.getBoundingClientRect();
    const el = ref.current;
    if (!start || !end || !el) return;
    const sx = start.left + start.width * 0.75;
    const sy = start.top + start.height * 0.25;
    const tx = end.left + end.width / 2;
    const ty = end.top + end.height / 2;
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
    el.style.setProperty('--dx', `${tx - sx}px`);
    el.style.setProperty('--dy', `${ty - sy}px`);
    el.classList.add('flying');
  }, [from, to]);
  return <span ref={ref} className={`projectile${prismatic ? ' projectile-prismatic' : ''}`} style={{ '--fx-color': color } as CSSProperties} aria-hidden="true" />;
}

/** How long one coin flies, and how far apart they leave, in ms: the last of the most coins lands inside the `goldGained` beat. */
export const COIN_FLIGHT_MS = { flight: 270, stagger: 20 } as const;

/** Where each coin hops to before it flies off, in CSS px from where it starts. Fixed, so nothing is random. */
const COIN_HOPS = [
  [-8, -16],
  [9, -20],
  [-18, -8],
  [19, -10],
  [-3, -26],
  [4, -6],
] as const;

/**
 * Gold earned on a beat, flying as coins from who it was earned from to the gold counter (DESIGN.md §9). Like the
 * bolt, it's drawn only while its beat plays, so a skip ends it; nothing at all under reduced motion.
 */
export function FlyingCoins({ from, to, amount }: { from: RefObject<HTMLElement | null>; to: RefObject<HTMLElement | null>; amount: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const start = from.current?.getBoundingClientRect();
    const end = to.current?.getBoundingClientRect();
    const el = ref.current;
    if (!start || !end || !el) return;
    const sx = start.left + start.width / 2;
    const sy = start.top + start.height / 2;
    el.style.left = `${sx}px`;
    el.style.top = `${sy}px`;
    el.style.setProperty('--dx', `${end.left + end.width / 2 - sx}px`);
    el.style.setProperty('--dy', `${end.top + end.height / 2 - sy}px`);
    el.classList.add('flying');
  }, [from, to, reduced]);
  if (reduced) return null;
  return (
    <span ref={ref} className="flying-coins" style={{ '--coin-ms': `${COIN_FLIGHT_MS.flight}ms` } as CSSProperties} aria-hidden="true">
      {COIN_HOPS.slice(0, coinCount(amount)).map(([x, y], i) => (
        <span
          key={i}
          className="flying-coin"
          style={{ '--hop-x': `${x}px`, '--hop-y': `${y}px`, animationDelay: `${i * COIN_FLIGHT_MS.stagger}ms` } as CSSProperties}
        >
          <CoinIcon size={COIN_FLIGHT_SIZE} />
        </span>
      ))}
    </span>
  );
}
