import { audioGraph, isHeld, onAudioHold, onAudioResume } from './audioEngine';

/** The music moods (DESIGN.md §11). */
export type MusicTrack = 'menu' | 'fight' | 'elite' | 'boss' | 'calm' | 'end';

/** Crossfade between tracks, in seconds. */
export const CROSSFADE_S = 0.8;

/** A mood with no track of its own plays this one instead. */
const STAND_IN: Partial<Record<MusicTrack, MusicTrack>> = { elite: 'fight', boss: 'fight', end: 'menu' };

/** Licensed tracks bundled with the game (`src/assets/music/<track>.ogg`, credited in CREDITS.md). */
const FILES = import.meta.glob<string>('../assets/music/*.ogg', { eager: true, query: '?url', import: 'default' });

/** The file a mood plays, or undefined when neither it nor its stand-in is bundled. */
export function trackUrl(track: MusicTrack, files: Record<string, string> = FILES): string | undefined {
  const find = (t: MusicTrack) => Object.entries(files).find(([path]) => path.endsWith(`/${t}.ogg`))?.[1];
  const standIn = STAND_IN[track];
  return find(track) ?? (standIn ? find(standIn) : undefined);
}

interface Playing {
  url: string;
  element: HTMLAudioElement;
  gain: GainNode;
}

let wanted: MusicTrack | null = null;
let current: Playing | null = null;

function fadeOut(p: Playing): void {
  const g = audioGraph();
  if (!g) return;
  const now = g.ctx.currentTime;
  p.gain.gain.cancelScheduledValues(now);
  p.gain.gain.setValueAtTime(p.gain.gain.value, now);
  p.gain.gain.linearRampToValueAtTime(0, now + CROSSFADE_S);
  setTimeout(() => {
    p.element.pause();
    p.gain.disconnect();
  }, CROSSFADE_S * 1000 + 50);
}

function start(url: string): Playing | null {
  const g = audioGraph();
  if (!g) return null;
  const element = new Audio(url);
  element.loop = true;
  element.addEventListener('error', () => console.error(`Could not play ${url}`, element.error?.code, element.error?.message));
  const gain = g.ctx.createGain();
  gain.gain.value = 0;
  g.ctx.createMediaElementSource(element).connect(gain);
  gain.connect(g.music);
  const now = g.ctx.currentTime;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(1, now + CROSSFADE_S);
  if (!isHeld()) void element.play().catch(() => undefined);
  return { url, element, gain };
}

/** Crossfades to a mood's track (or to silence with null). Asking for what's already playing does nothing. */
export function playMusic(track: MusicTrack | null): void {
  wanted = track;
  const url = track ? trackUrl(track) : undefined;
  if (current?.url === url) return;
  if (current) fadeOut(current);
  current = url ? start(url) : null;
}

/** The mood asked for last. */
export function currentMusic(): MusicTrack | null {
  return wanted;
}

// The element pauses with the window and picks up where it was when audio resumes
// (after the first input, or the window coming back).
onAudioResume(() => {
  if (current && current.element.paused) void current.element.play().catch(() => undefined);
});

// Stop the track advancing while audio is held (the suspended context only silences it).
onAudioHold(() => current?.element.pause());
