import { App } from '@capacitor/app';

/** Calls `listener` when the app stops being in use (a call, the app switcher, the home screen) and when it's back. Returns an unsubscribe. */
export function onAppActive(listener: (active: boolean) => void): () => void {
  const handle = App.addListener('appStateChange', ({ isActive }) => listener(isActive));
  handle.catch((error: unknown) => console.error('Could not watch the app state', error));
  return () => void handle.then((h) => h.remove()).catch(() => undefined);
}

/**
 * Marks the game's audio as ambient, where the web view has the Audio Session API: the device's
 * silent switch mutes it, and it doesn't stop the player's own music or podcast.
 */
export function setAmbientSound(): void {
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = 'ambient';
}
