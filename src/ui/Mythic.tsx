import { useEffect, useState, type CSSProperties } from 'react';
import { CHARACTERS, type CharacterId } from '../data/characters';
import { AURA_PAD, auraSheets, MYTHIC_CORNER_SPRITE, SPILLMASTER_SPRITE, type SpriteSheet } from '../data/sprites';
import { t } from '../i18n';
import { prefersReducedMotion } from './anim';
import { ConfirmDialog } from './ConfirmDialog';
import { characterName } from './names';
import { FIGHTER_GRID, spritePixel } from './overlayLayers';
import { PaintDrop } from './PaintDrop';
import { PixelSprite } from './PixelSprite';
import './mythic.css';

/** Tier 3 is Mythic (DESIGN.md §7, Mythic): only the Spillmaster. */
export function isMythic(id: CharacterId): boolean {
  return CHARACTERS[id].tier === 3;
}

/** "Tier III • Mythic", framed in Rainbow's bands. */
export function MythicBadge() {
  return <span className="mythic-badge">{t('mythic.badge')}</span>;
}

/** Gold corner fittings for a `.mythic-frame`, in place of its crystal gems. */
export function MythicCorners() {
  return (
    <>
      {(['tl', 'tr', 'bl', 'br'] as const).map((at) => (
        <span key={at} className={`mythic-corner mythic-corner-${at}`} aria-hidden="true">
          <PixelSprite sprite={MYTHIC_CORNER_SPRITE} frame="corner" size={18} label="" />
        </span>
      ))}
    </>
  );
}

/** The aura's 9s and 12s loops (mythic.css) both start over every 36s. */
const AURA_LOOP_MS = 36000;

/**
 * The aura behind a Mythic hero, in his own pixels: a soft glow in Rainbow's hues, a faint gold rim, and a
 * few pixels that slowly fade in and out. Sits first inside a positioned box the sprite's size. A `.mythic-flow` around it moves the hues. Under
 * reduced motion it holds its first phase.
 */
export function HeroAura<Frame extends string>({ sprite, frame, size }: { sprite: SpriteSheet<Frame>; frame: Frame; size: number }) {
  const px = spritePixel(size);
  // A fight remounts the hero on every beat, so the slow loops pick up where the page's clock says, not at their start.
  const [at] = useState(() => `${-Math.round(performance.now() % AURA_LOOP_MS)}ms`);
  const { halo, rim, phases } = auraSheets(sprite);
  const box = (FIGHTER_GRID + 2 * AURA_PAD) * px;
  return (
    <span className="mythic-aura" style={{ left: -AURA_PAD * px, top: -AURA_PAD * px, '--aura-px': `${px}px`, '--aura-at': at } as CSSProperties} aria-hidden="true">
      <PixelSprite sprite={halo} frame={frame} size={box} label="" className="aura-halo" />
      <PixelSprite sprite={rim} frame={frame} size={box} label="" className="aura-rim" />
      {phases.map((phase, i) => (
        <PixelSprite key={i} sprite={phase} frame={frame} size={box} label="" className={`aura-phase aura-phase-${i}`} />
      ))}
    </span>
  );
}

const REVEAL_MS = 2600;
const REVEAL_PAINTS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'] as const;

/**
 * A Mythic character's unlock: his dark outline takes in six drops of paint and bursts into color. The button (or
 * Escape) skips to the end first, then closes. Under reduced motion it opens on the end.
 */
export function MythicUnlock({ id, onClose }: { id: CharacterId; onClose: () => void }) {
  const [done, setDone] = useState(prefersReducedMotion);
  useEffect(() => {
    const timer = setTimeout(() => setDone(true), REVEAL_MS);
    return () => clearTimeout(timer);
  }, []);
  const next = done ? onClose : () => setDone(true);
  return (
    <ConfirmDialog
      className={`mythic-frame mythic-flow mythic-reveal${done ? ' done' : ''}`}
      title={t('mythic.joins', { name: characterName(id) })}
      body={t('mythic.line')}
      confirmLabel={t('mythic.done')}
      onConfirm={next}
      onEscape={next}
      focusConfirm
    >
      <MythicCorners />
      <div className="mythic-scene" aria-hidden="true">
        <span className="mythic-rays" />
        <span className="mythic-scene-plinth" />
        <span className="mythic-scene-hero">
          <span className="mythic-shade">
            <PixelSprite sprite={SPILLMASTER_SPRITE} frame="idle" size={176} label="" />
          </span>
          <span className="mythic-shown">
            <HeroAura sprite={SPILLMASTER_SPRITE} frame="glad" size={176} />
            <PixelSprite sprite={SPILLMASTER_SPRITE} frame="glad" size={176} label="" />
          </span>
        </span>
        {REVEAL_PAINTS.map((color, i) => (
          <span key={color} className={`mythic-drop mythic-drop-${i}`}>
            <PaintDrop color={color} size={36} />
          </span>
        ))}
        {Array.from({ length: 18 }, (_, i) => (
          <span key={i} className={`mythic-bit mythic-bit-${i % 6}`} style={{ '--turn': `${i * 20}deg`, '--far': `${110 + (i % 3) * 34}px` } as CSSProperties} />
        ))}
      </div>
      <MythicBadge />
    </ConfirmDialog>
  );
}
