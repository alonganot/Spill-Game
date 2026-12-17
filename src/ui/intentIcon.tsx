import type { ReactNode } from 'react';
import { STAIN_SPRITE } from '../data/sprites';
import type { EnemyIntent } from '../engine';
import { PixelSprite } from './PixelSprite';

/** The icon before an intent's text, in a fight and in the Bestiary. */
export const INTENT_ICON: Record<EnemyIntent['type'], ReactNode> = {
  attack: '⚔',
  block: '🛡',
  poison: '☠',
  burn: '🔥',
  heal: '✚',
  // Stain (Issue #36) is a pixel splat of Dirty paint: no emoji reads as grime.
  stain: (
    <span className="intent-icon" aria-hidden="true">
      <PixelSprite sprite={STAIN_SPRITE} frame="splat" size={20} label="" />
    </span>
  ),
  // Milestone 18 (Arena 2): a chain on your dice, a ghostly vanish, a shuffle of your paint, thorns.
  drag: '⛓',
  hide: '👻',
  scramble: '🔀',
  thorns: '🌵',
};
