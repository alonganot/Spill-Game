import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { isMobileApp } from './platform';

export type HapticStrength = 'light' | 'heavy';

const STYLE: Record<HapticStrength, ImpactStyle> = { light: ImpactStyle.Light, heavy: ImpactStyle.Heavy };

/** Taps the player's hand once. Does nothing outside the app, or on a device that can't. */
export function playHaptic(strength: HapticStrength | null): void {
  if (strength === null || !isMobileApp()) return;
  Haptics.impact({ style: STYLE[strength] }).catch(() => undefined);
}
