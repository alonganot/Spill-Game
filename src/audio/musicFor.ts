import type { RunPhase, StageKind } from '../engine/types';
import type { MusicTrack } from './music';

/** What's on screen, as far as the music cares. `screen` is the top screen, `below` the one under an overlay. */
export interface MusicScene {
  screen: 'menu' | 'run' | 'settings' | 'characters' | 'vault' | 'store' | 'journal' | 'tutorial';
  below?: MusicScene['screen'];
  /** The run's phase and the current fight's kind, when there's a run. */
  phase?: RunPhase;
  stageKind?: StageKind;
}

/** The mood for what's on screen (DESIGN.md §11). Settings keeps the music of the screen under it. */
export function musicFor(scene: MusicScene): MusicTrack | null {
  const screen = scene.screen === 'settings' ? (scene.below ?? 'menu') : scene.screen;
  switch (screen) {
    case 'menu':
    case 'characters':
    case 'vault':
    case 'store':
    case 'journal':
    case 'settings':
      return 'menu';
    case 'tutorial':
      return 'fight';
    case 'run':
      switch (scene.phase) {
        case 'battle':
          return scene.stageKind === 'boss' ? 'boss' : scene.stageKind === 'elite' ? 'elite' : 'fight';
        case 'map':
        case 'reward':
        case 'shop':
        case 'rest':
        case 'event':
          return 'calm';
        case 'victory':
        case 'defeat':
          return 'end';
        case undefined:
          return 'menu';
      }
  }
}
