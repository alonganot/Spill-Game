import type { BattleEvent } from '../engine';
import type { HapticStrength } from '../mobile/haptics';
import { isHeavyHit } from './hitStop';

/** The tap a beat gives the player's hand in the app (DESIGN.md §9), or null for none. */
export function hapticFor(event: BattleEvent): HapticStrength | null {
  if (event.type === 'triggered') return 'light';
  return isHeavyHit(event) ? 'heavy' : null;
}
