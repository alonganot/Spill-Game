import { Capacitor } from '@capacitor/core';

/** Whether the game is running as the phone or tablet app, rather than in a browser or on Windows. */
export function isMobileApp(): boolean {
  return Capacitor.isNativePlatform();
}
