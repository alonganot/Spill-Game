import { adOpen, subscribeAds } from '../mobile/ads';
import { isMobileApp } from '../mobile/platform';
import { onAppActive, setAmbientSound } from '../mobile/sound';
import { MAX_VOICES_PER_SFX, SFX_PRESETS, sfxLength, type SfxId } from './sfxPresets';
import { playVoice } from './synth';

/** Volumes from Settings, each 0–1. */
export interface AudioVolumes {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
}

/** A volume slider's position as a gain: squared, so the slider feels even to the ear. */
export function sliderGain(value: number): number {
  const v = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  return v * v;
}

/** The gain each bus gets for these volumes. */
export function busGains(v: AudioVolumes): { master: number; music: number; sfx: number } {
  return { master: v.muted ? 0 : sliderGain(v.master), music: sliderGain(v.music), sfx: sliderGain(v.sfx) };
}

interface Graph {
  ctx: AudioContext;
  master: GainNode;
  music: GainNode;
  sfx: GainNode;
}

let graph: Graph | null = null;
let unavailable = false;
let volumes: AudioVolumes = { master: 0.8, music: 0.6, sfx: 0.8, muted: false };
/** Why audio is held: the game is `away` (hidden or out of focus), or an `ad` covers it. Either one is enough. */
type HoldReason = 'away' | 'ad';
const holds = new Set<HoldReason>();
let held = false;
/** Set while audio starts again after a hold: sounds asked for meanwhile play once it has. */
let waking: Promise<void> | null = null;
/** A sound that waited longer than this for audio is dropped, as its moment has passed. */
const LATE_SFX_MS = 600;
/** The last hold's suspend, which can finish after audio is released again. */
let suspending: Promise<void> = Promise.resolve();
const playing = new Map<SfxId, number>();
const resumeListeners = new Set<() => void>();
const holdListeners = new Set<() => void>();

/** The audio graph, made on first use; null where Web Audio is missing (tests, old browsers). */
export function audioGraph(): Graph | null {
  if (graph || unavailable) return graph;
  const Ctor = (globalThis as { AudioContext?: typeof AudioContext }).AudioContext;
  if (!Ctor) {
    unavailable = true;
    return null;
  }
  try {
    const ctx = new Ctor();
    const master = ctx.createGain();
    const music = ctx.createGain();
    const sfx = ctx.createGain();
    music.connect(master);
    sfx.connect(master);
    master.connect(ctx.destination);
    graph = { ctx, master, music, sfx };
    applyVolumes();
  } catch {
    unavailable = true;
  }
  return graph;
}

function applyVolumes(): void {
  if (!graph) return;
  const gains = busGains(volumes);
  const now = graph.ctx.currentTime;
  // A short ramp, so dragging a slider doesn't click.
  graph.master.gain.setTargetAtTime(gains.master, now, 0.02);
  graph.music.gain.setTargetAtTime(gains.music, now, 0.02);
  graph.sfx.gain.setTargetAtTime(gains.sfx, now, 0.02);
}

export function setVolumes(next: AudioVolumes): void {
  volumes = next;
  applyVolumes();
}

/** Recent sound ids, newest last; filled only in dev builds, to check which beats make sounds. */
export const sfxLog: SfxId[] = [];

/** Plays a sound effect now. Dropped while the window is away or when this sound is already ringing too many times. */
export function playSfx(id: SfxId | null): void {
  if (id === null) return;
  if (import.meta.env?.DEV) {
    sfxLog.push(id);
    if (sfxLog.length > 200) sfxLog.shift();
  }
  const g = audioGraph();
  if (!g || held || volumes.muted) return;
  if (g.ctx.state === 'running') {
    ring(g, id);
    return;
  }
  const askedAt = Date.now();
  void waking?.then(() => {
    if (!held && !volumes.muted && g.ctx.state === 'running' && Date.now() - askedAt <= LATE_SFX_MS) ring(g, id);
  });
}

function ring(g: Graph, id: SfxId): void {
  const count = playing.get(id) ?? 0;
  if (count >= MAX_VOICES_PER_SFX) return;
  playing.set(id, count + 1);
  const at = g.ctx.currentTime;
  for (const voice of SFX_PRESETS[id]) playVoice(g.ctx, g.sfx, voice, at);
  setTimeout(() => playing.set(id, Math.max(0, (playing.get(id) ?? 1) - 1)), sfxLength(id) * 1000);
}

/** Called when audio starts again (after the first input, or the window coming back). */
export function onAudioResume(listener: () => void): () => void {
  resumeListeners.add(listener);
  return () => resumeListeners.delete(listener);
}

/** Called when audio is held (the window hidden or out of focus). */
export function onAudioHold(listener: () => void): () => void {
  holdListeners.add(listener);
  return () => holdListeners.delete(listener);
}

function resume(): void {
  const g = audioGraph();
  if (!g || held) return;
  if (g.ctx.state === 'running') {
    for (const listener of resumeListeners) listener();
    return;
  }
  waking = g.ctx
    .resume()
    .then(() => {
      for (const listener of resumeListeners) listener();
    })
    .catch(() => {
      // Still blocked (no user gesture yet): the next input tries again.
    });
}

/** Holds audio for a reason, or takes that reason back: it's released when none is left. */
export function setHeld(on: boolean, reason: HoldReason = 'away'): void {
  if (on) holds.add(reason);
  else holds.delete(reason);
  const next = holds.size > 0;
  if (held === next) return;
  held = next;
  const g = audioGraph();
  if (!g) return;
  if (held) {
    for (const listener of holdListeners) listener();
    suspending = g.ctx.suspend().catch(() => undefined);
  } else {
    resume();
    // After a very short hold the context may still say it's running, then suspend.
    void suspending.then(() => {
      if (g.ctx.state !== 'running') resume();
    });
  }
}

export function isHeld(): boolean {
  return held;
}

/** Holds audio while the tab is hidden or the window is out of focus. Returns a cleanup. */
function followWindow(): () => void {
  const update = () => setHeld(document.visibilityState === 'hidden' || !document.hasFocus());
  document.addEventListener('visibilitychange', update);
  window.addEventListener('blur', update);
  window.addEventListener('focus', update);
  return () => {
    document.removeEventListener('visibilitychange', update);
    window.removeEventListener('blur', update);
    window.removeEventListener('focus', update);
  };
}

/** Holds audio while the mobile app isn't in use: its web view may never have the focus. Returns a cleanup. */
function followApp(): () => void {
  setAmbientSound();
  return onAppActive((active) => setHeld(!active));
}

/** Holds audio while an ad covers the game, which stays the app in use behind it. Returns a cleanup. */
function followAds(): () => void {
  const update = () => {
    // The ad may have changed how the app's audio behaves, silent switch included.
    if (!adOpen() && holds.has('ad') && isMobileApp()) setAmbientSound();
    setHeld(adOpen(), 'ad');
  };
  const stop = subscribeAds(update);
  return () => {
    stop();
    setHeld(false, 'ad');
  };
}

/**
 * Starts audio on the first key or pointer press (browsers block it until then) and holds it
 * while the game is away. Returns a cleanup.
 */
export function installAudioLifecycle(): () => void {
  const onInput = () => resume();
  window.addEventListener('pointerdown', onInput, true);
  window.addEventListener('keydown', onInput, true);
  const stopFollowing = isMobileApp() ? followApp() : followWindow();
  const stopAds = followAds();
  // Electron allows audio without a gesture; elsewhere this just fails quietly until the first input.
  resume();
  return () => {
    window.removeEventListener('pointerdown', onInput, true);
    window.removeEventListener('keydown', onInput, true);
    stopFollowing();
    stopAds();
  };
}
