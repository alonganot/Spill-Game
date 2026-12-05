/**
 * Steam's store and library images (docs/steam/), each drawn at exactly Steam's size by
 * the dev-only store-art page (`store-art.html`) and saved by `npm run store:art`.
 * Never part of the game: nothing in the build imports this folder.
 */
export type CapsuleLayout = 'wide' | 'small' | 'tall' | 'libraryHero' | 'logo' | 'background';

export interface Capsule {
  id: string;
  /** What Steamworks calls it. */
  steamName: string;
  width: number;
  height: number;
  layout: CapsuleLayout;
  /** Drawn on a transparent background (the library logo). */
  transparent?: boolean;
}

export const CAPSULES: readonly Capsule[] = [
  { id: 'header', steamName: 'Header Capsule', width: 920, height: 430, layout: 'wide' },
  { id: 'small', steamName: 'Small Capsule', width: 462, height: 174, layout: 'small' },
  { id: 'main', steamName: 'Main Capsule', width: 1232, height: 706, layout: 'wide' },
  { id: 'vertical', steamName: 'Vertical Capsule', width: 748, height: 896, layout: 'tall' },
  { id: 'page-background', steamName: 'Page Background', width: 1438, height: 810, layout: 'background' },
  { id: 'library-capsule', steamName: 'Library Capsule', width: 600, height: 900, layout: 'tall' },
  { id: 'library-hero', steamName: 'Library Hero', width: 3840, height: 1240, layout: 'libraryHero' },
  { id: 'library-logo', steamName: 'Library Logo', width: 1280, height: 720, layout: 'logo', transparent: true },
];

/** Where `npm run store:art` saves the images. */
export const ART_DIR = 'docs/steam/art';

/** Steam's screenshot size (at least 1920×1080, 16:9), checked by scripts/steam-assets.test.ts. */
export const SCREENSHOT_SIZE = { width: 1920, height: 1080 } as const;
export const SCREENSHOT_DIR = 'docs/steam/screenshots';

/** Steam's achievement icon size (square), drawn by `?achievement=<id>` and saved by `npm run achievement:art`. */
export const ACHIEVEMENT_ICON_SIZE = 256;
/** Where `npm run achievement:art` saves each achievement's `<id>.png` and `<id>_locked.png`. */
export const ACHIEVEMENT_ART_DIR = 'docs/steam/achievements';
