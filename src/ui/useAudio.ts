import { useEffect } from 'react';
import { installAudioLifecycle, playSfx, setVolumes } from '../audio/audioEngine';
import { playMusic } from '../audio/music';
import type { MusicTrack } from '../audio/music';
import { SFX_IDS, type SfxId } from '../audio/sfxPresets';
import { useSettings } from './settings';

/** The minimal view of a clicked button that decides its sound. */
export interface ClickedButton {
  disabled: boolean;
  /** Its `data-sfx`: a sound id, or "none". */
  sfx?: string;
  ariaLabel?: string | null;
  text?: string | null;
  className?: string;
}

/**
 * The sound a button click makes (DESIGN.md §11): its `data-sfx` if set, Back for back buttons,
 * otherwise a click. Buy and reward buttons stay quiet here; their action plays buy or reward.
 */
export function clickSfx(button: ClickedButton): SfxId | null {
  if (button.disabled) return null;
  if (button.sfx === 'none') return null;
  if (button.sfx && (SFX_IDS as readonly string[]).includes(button.sfx)) return button.sfx as SfxId;
  const classes = (button.className ?? '').split(/\s+/);
  if (classes.includes('btn-buy') || classes.includes('choice')) return null;
  if (button.ariaLabel === 'Back' || button.text?.trim().startsWith('←')) return 'back';
  return 'click';
}

/**
 * Wires the game's audio to the page: starts it on the first input, holds it while the window
 * is away, follows the volume settings, plays button clicks, and plays `track` (crossfading).
 */
export function useAudio(track: MusicTrack | null): void {
  const { masterVolume, musicVolume, sfxVolume, muted } = useSettings();

  useEffect(() => {
    const cleanup = installAudioLifecycle();
    const onClick = (e: MouseEvent) => {
      const button = (e.target as Element | null)?.closest?.('button');
      if (!button) return;
      playSfx(
        clickSfx({
          disabled: button.disabled,
          sfx: button.dataset.sfx,
          ariaLabel: button.getAttribute('aria-label'),
          text: button.textContent,
          className: button.className,
        }),
      );
    };
    document.addEventListener('click', onClick, true);
    return () => {
      cleanup();
      document.removeEventListener('click', onClick, true);
    };
  }, []);

  useEffect(() => {
    setVolumes({ master: masterVolume, music: musicVolume, sfx: sfxVolume, muted });
  }, [masterVolume, musicVolume, sfxVolume, muted]);

  useEffect(() => {
    playMusic(track);
  }, [track]);
}
