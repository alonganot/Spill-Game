import { FLAME_PALETTE } from './medals';
import type { SpriteSheet } from './types';

/**
 * The gold coin icon shown wherever the game writes an amount of gold (DESIGN.md §8): a --paint-gold face, a
 * --medal-bronze rim and stamped bar, and a --paint-gold-shine glint at the top left. Drawn as pixels, not the
 * 🪙 emoji, which some Windows emoji fonts lack (it showed as a blank box there).
 */
export const COIN_ICON: SpriteSheet<'coin'> = {
  palette: { k: '#b07a45', y: '#d9a520', Y: '#fff1a8' },
  frames: {
    coin: ['..kkk..', '.kYYyk.', 'kYykyyk', 'kyykyyk', 'kyykyyk', '.kyyyk.', '..kkk..'],
  },
};

/**
 * The Chroma icon (Milestone 24, DESIGN.md §8): a cut prism gem, 7×6, for the cosmetic currency, so it never
 * reads as the gold coin or Essence's ✦. Its facets are the Chroma Aura hues (--chroma-cyan, --chroma-magenta,
 * --chroma-gold, --chroma-emerald) with a --frame-light glint, outlined in --frame-dark.
 */
export const CHROMA_ICON: SpriteSheet<'gem'> = {
  palette: { k: '#1a2638', W: '#e6f4ff', C: '#6be6ff', M: '#ff6ad5', G: '#f2c94c', E: '#5ff0a0' },
  frames: {
    gem: ['.kkkkk.', 'kWWCMMk', 'kCCMMGk', '.kCMGk.', '..kEk..', '...k...'],
  },
};

/** The Milestone 27 statuses, whose badges and floats have a pixel icon in place of an emoji. */
export type StatusIconId = 'bleed' | 'ignite' | 'armor';

/** Their icons (7×7, DESIGN.md §5.1): a split --bleed drop, a blackish lump of charcoal (grey where the light hits, so it reads on the dark badge) with an ember in its cracks, and an --armor breastplate. */
export const STATUS_ICONS: SpriteSheet<StatusIconId> = {
  palette: { b: '#ff5c8a', B: '#ffd0dc', g: '#625d6b', G: '#86808f', k: '#3b3742', n: '#24212a', e: '#ff7a2e', a: '#c08a62', A: '#f3d3b4', d: '#8a5a3a' },
  frames: {
    bleed: ['...b...', '..bb.b.', '.bb.bb.', 'bBb.bbb', 'bBb.bbb', 'bb.bbb.', '.b.bb..'],
    ignite: ['.gGGg..', 'gGGkkk.', 'gGkkkkk', 'gkkekkn', 'kkekknn', '.kkkknn', '..knnn.'],
    armor: ['aa...aa', 'aAa.aaa', 'aAAaaad', 'aAaaaad', 'aaaaadd', '.aaadd.', '..add..'],
  },
};

/**
 * Paint Mastery's icons (Milestone 27, DESIGN.md §6.4 and §7): a pool drop's `mark`, a --frame-light star in a
 * --frame-dark outline, and the levels' `palette`, --armor wood dabbed with red, yellow, green, and blue paint, with a thumb hole.
 */
export const MASTERY_ICONS: SpriteSheet<'mark'> = {
  palette: { k: '#05060c', w: '#e6f4ff' },
  frames: {
    mark: ['..kkk..', '.kkwkk.', 'kkwwwkk', 'kwwwwwk', 'kkwwwkk', 'kwwkwwk', 'kkk.kkk'],
  },
};

export const PALETTE_ICON: SpriteSheet<'palette'> = {
  palette: { a: '#c08a62', A: '#f3d3b4', d: '#8a5a3a', r: '#ef4b4b', y: '#ffe94d', g: '#45c95a', b: '#3f86ff' },
  frames: {
    palette: ['...AAAAA..', '.AAayyaaa.', 'Aarayyabba', 'Arrraaabba', 'Aaraaaaaad', 'aaaaaa..dd', '.agga.ddd.', '..ggaad...'],
  },
};

/** The flame beside the count of Daily Challenges won on the main menu (9×11): --red, --orange, and --yellow, like the Flame-forged aura. */
export const DAILY_ICON: SpriteSheet<'flame'> = {
  palette: FLAME_PALETTE,
  frames: {
    flame: [
      '....R....',
      '....RR...',
      '...ROR...',
      '..RROOR..',
      '.RROOOR.R',
      '.ROOYORRR',
      'RROYYOOOR',
      'ROOYYYOOR',
      'ROYYYYYOR',
      '.ROYYYOR.',
      '..RRRRR..',
    ],
  },
};

/**
 * The "without" mark on achievement icons (DESIGN.md §8, Achievement icons): a 9×9 ring with a
 * slash from top left to bottom right, in --danger.
 */
export const FORBID_SPRITE: SpriteSheet<'forbid'> = {
  palette: { r: '#e8484a' },
  frames: {
    forbid: [
      '..rrrrr..',
      '.rr....r.',
      'r.rr....r',
      'r..rr...r',
      'r...rr..r',
      'r....rr.r',
      'r.....rrr',
      '.r.....r.',
      '..rrrrr..',
    ],
  },
};

/**
 * A splat of Dirty paint (Issue #36, DESIGN.md §2.4): the Stain intent's icon and the splatter that
 * lands on the stained die face. 10×10, in Dirty's colors: a `--dirty-rim` outline so it reads on the
 * dark UI, `--dirty` paint, a dull highlight, and `--dirty-speck` tar specks, with two flung droplets.
 */
export const STAIN_SPRITE: SpriteSheet<'splat'> = {
  palette: { k: '#a89c6a', c: '#5e573a', h: '#86816b', x: '#26220f' },
  frames: {
    splat: [
      '.k...kk...',
      'kck.kcck..',
      '.kkkchcck.',
      '..kchccxck',
      '.kcccccck.',
      'kccxccccck',
      '.kcccccxk.',
      '..kccckkck',
      '.kckkk..k.',
      '..k.......',
    ],
  },
};
