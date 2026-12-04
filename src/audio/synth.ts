import type { SfxVoice } from './sfxPresets';
import { voiceLength } from './sfxPresets';

// A tiny sfxr-style synth: each voice is one oscillator (or filtered noise) with an
// envelope, an optional pitch slide, vibrato, and arpeggio, through an optional low-pass.

const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

/** One second of white noise per context, made once and looped. */
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

/** Plays one voice into `out`, starting at context time `at`. Returns when it ends (context time). */
export function playVoice(ctx: BaseAudioContext, out: AudioNode, voice: SfxVoice, at: number): number {
  const start = at + (voice.delay ?? 0);
  const length = voiceLength(voice) - (voice.delay ?? 0);
  const end = start + length;

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(voice.volume, start + voice.attack);
  amp.gain.setValueAtTime(voice.volume, start + voice.attack + voice.sustain);
  amp.gain.exponentialRampToValueAtTime(0.0001, end);
  amp.connect(out);

  let source: AudioScheduledSourceNode;
  if (voice.wave === 'noise') {
    // Noise has no pitch: `freq` and `slideTo` move a low-pass over it instead.
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer(ctx);
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(voice.freq, start);
    if (voice.slideTo) filter.frequency.exponentialRampToValueAtTime(voice.slideTo, end);
    noise.connect(filter);
    filter.connect(amp);
    source = noise;
  } else {
    const osc = ctx.createOscillator();
    osc.type = voice.wave;
    if (voice.arp && voice.arp.length > 0) {
      const step = length / voice.arp.length;
      voice.arp.forEach((semitones, i) => osc.frequency.setValueAtTime(voice.freq * 2 ** (semitones / 12), start + i * step));
    } else {
      osc.frequency.setValueAtTime(voice.freq, start);
      if (voice.slideTo) osc.frequency.exponentialRampToValueAtTime(voice.slideTo, end);
    }
    if (voice.vibrato) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = voice.vibrato.rate;
      depth.gain.value = voice.freq * voice.vibrato.depth;
      lfo.connect(depth);
      depth.connect(osc.frequency);
      lfo.start(start);
      lfo.stop(end);
    }
    let tail: AudioNode = osc;
    if (voice.lowpass) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = voice.lowpass;
      osc.connect(filter);
      tail = filter;
    }
    tail.connect(amp);
    source = osc;
  }
  source.start(start);
  source.stop(end + 0.02);
  // Let the graph go once it's done.
  source.onended = () => amp.disconnect();
  return end;
}
