import { describe, expect, it } from 'vitest';
import { cleansedOverlays, spritePixel, OVERLAY_ORDER, overlayLayers, overlayPulse, overlaysFor, particleCount, touchedOverlays } from './overlayLayers';
import type { BattleEvent } from '../engine';
import type { Vitals } from './timeline';

function v(changes: Partial<Vitals> & { poison?: number; burn?: number } = {}): Vitals {
  const { poison = 0, burn = 0, ...rest } = changes;
  return { hp: 10, block: 0, statuses: { poison, burn }, ...rest };
}

describe('overlaysFor', () => {
  it('draws nothing on a clean fighter', () => {
    expect(overlaysFor(v())).toEqual([]);
    expect(overlaysFor(v({ cursed: false, silenced: false, silenceImmune: false, chilled: false, bounty: 0 }))).toEqual([]);
  });

  it.each([
    [{ block: 5 }, 'block'],
    [{ chilled: true }, 'chill'],
    [{ burn: 1 }, 'burn'],
    [{ poison: 3 }, 'poison'],
    [{ cursed: true }, 'curse'],
    [{ silenced: true }, 'silence'],
    [{ silenceImmune: true }, 'immune'],
    [{ bounty: 2 }, 'bounty'],
    [{ slowed: true }, 'slow'],
    [{ scared: 1 }, 'scare'],
    [{ confused: true }, 'confuse'],
    [{ scapegoat: true }, 'scapegoat'],
    [{ amped: true }, 'amped'],
    [{ spikes: true }, 'spikes'],
    [{ bleed: 1 }, 'bleed'],
    [{ ignite: 2 }, 'ignite'],
    [{ armor: 4 }, 'armor'],
  ] as const)('%o shows %s', (changes, kind) => {
    expect(overlaysFor(v(changes))).toEqual([kind]);
  });

  it('stacks every status in a fixed draw order', () => {
    const all = v({ block: 4, poison: 2, burn: 2, cursed: true, chilled: true, silenced: false, silenceImmune: true, bounty: 1 });
    expect(overlaysFor(all)).toEqual(['block', 'chill', 'burn', 'poison', 'curse', 'immune', 'bounty']);
    expect(overlaysFor({ ...all, silenced: true })).toEqual(['block', 'chill', 'burn', 'poison', 'curse', 'silence', 'bounty']);
    expect(OVERLAY_ORDER).toHaveLength(18);
  });

  it("draws an enemy's Thorns as spikes and your Dragged as a weight (Milestone 18.3)", () => {
    expect(overlaysFor(v({ thorns: true }))).toEqual(['spikes']);
    expect(overlaysFor(v({ dragged: 2 }))).toEqual(['drag']);
    expect(overlaysFor(v({ hidden: true }))).toEqual([]);
    expect(overlayPulse('thorns', 0)).toBe('spikes');
    expect(overlayPulse('dragged', 'player')).toBe('drag');
    expect(overlayPulse('hidden', 0)).toBeNull();
  });

  it('hides Silence Immunity while Silenced', () => {
    expect(overlaysFor(v({ silenced: true, silenceImmune: true }))).toEqual(['silence']);
  });
});

describe('overlayPulse', () => {
  it('flares the overlay a status beat touches', () => {
    expect(overlayPulse('guard', 'player')).toBe('block');
    expect(overlayPulse('poison', 0)).toBe('poison');
    expect(overlayPulse('burn', 'player')).toBe('burn');
    expect(overlayPulse('curse', 1)).toBe('curse');
    expect(overlayPulse('silence', 0)).toBe('silence');
    expect(overlayPulse('chill', 0)).toBe('chill');
    expect(overlayPulse('bounty', 2)).toBe('bounty');
  });

  it('treats gold off an enemy as its Bounty paying out, and off the player as nothing', () => {
    expect(overlayPulse('gold', 0)).toBe('bounty');
    expect(overlayPulse('gold', 'player')).toBeNull();
  });

  it('ignores beats with no overlay', () => {
    for (const fx of ['hit', 'lunge', 'cast', 'heal', 'cleanse', null] as const) expect(overlayPulse(fx, 0)).toBeNull();
  });
});

describe('overlayLayers', () => {
  it('flares a status that is still on', () => {
    expect(overlayLayers(v({ poison: 2, cursed: true }), 'poison', 0)).toEqual([
      { kind: 'poison', pulse: true, out: false },
      { kind: 'curse', pulse: false, out: false },
    ]);
  });

  it('keeps a Burn tick on screen for its beat, fading out', () => {
    // A Burn tick clears every stack, so the beat's state already has 0 Burn.
    expect(overlayLayers(v({ block: 2 }), 'burn', 'player')).toEqual([
      { kind: 'block', pulse: false, out: false },
      { kind: 'burn', pulse: true, out: true },
    ]);
  });

  it('fades out a paid Bounty and a spent Silence', () => {
    expect(overlayLayers(v({ bounty: 0 }), 'gold', 1)).toEqual([{ kind: 'bounty', pulse: true, out: true }]);
    expect(overlayLayers(v({ silenced: false, silenceImmune: true }), 'silence', 0)).toEqual([
      { kind: 'silence', pulse: true, out: true },
      { kind: 'immune', pulse: false, out: false },
    ]);
  });

  it('shows only what is on when nothing flares', () => {
    expect(overlayLayers(v({ chilled: true }), null, 0)).toEqual([{ kind: 'chill', pulse: false, out: false }]);
    expect(overlayLayers(v(), 'hit', 0)).toEqual([]);
    expect(overlayLayers(v(), 'gold', 'player')).toEqual([]);
  });
});

describe('Cleanse', () => {
  it('names the overlays a Cleanse beat strips', () => {
    expect(cleansedOverlays({ type: 'cleansed', target: 'player', poison: 2, burn: 1 })).toEqual(['poison', 'burn']);
    expect(cleansedOverlays({ type: 'cleansed', target: 'player', poison: 0, burn: 1 })).toEqual(['burn']);
    expect(cleansedOverlays({ type: 'cleansed', target: 'player', poison: 0, burn: 0 })).toEqual([]);
    expect(cleansedOverlays({ type: 'healed', target: 'player', amount: 3 })).toEqual([]);
    expect(cleansedOverlays(null)).toEqual([]);
  });

  it('fades out what a full Cleanse removed, and flares what a partial one left', () => {
    // Full: both gone from the beat's state.
    expect(overlayLayers(v({ block: 3 }), 'cleanse', 'player', { touched: ['poison', 'burn'] })).toEqual([
      { kind: 'block', pulse: false, out: false },
      { kind: 'burn', pulse: true, out: true },
      { kind: 'poison', pulse: true, out: true },
    ]);
    // Partial: 1 Poison stack of 3 removed, Burn fully.
    expect(overlayLayers(v({ poison: 2 }), 'cleanse', 'player', { touched: ['poison', 'burn'] })).toEqual([
      { kind: 'burn', pulse: true, out: true },
      { kind: 'poison', pulse: true, out: false },
    ]);
  });
});

describe('a defeated fighter', () => {
  it('keeps only what the beat just removed', () => {
    const down = v({ hp: 0, poison: 2, cursed: true, bounty: 0 });
    // The killing hit: no leftover statuses show, like the badges.
    expect(overlayLayers(down, 'hit', 0, { defeated: true })).toEqual([]);
    // Its Bounty paying out still fades the coin.
    expect(overlayLayers(down, 'gold', 0, { defeated: true })).toEqual([{ kind: 'bounty', pulse: true, out: true }]);
  });
});

describe('touchedOverlays', () => {
  const hit = (changes: object = {}): BattleEvent => ({ type: 'damaged', target: 'enemy', enemy: 0, amount: 3, blocked: 0, source: 'attack', ...changes });
  const enemies = [v({ bleed: 2 }), v()];

  it("flares Bleed on a spell's hit on a bleeding enemy, a blocked one too, and on nothing else", () => {
    expect(touchedOverlays({ event: hit(), enemies }, 0, true)).toEqual(['bleed']);
    expect(touchedOverlays({ event: hit({ amount: 0, blocked: 3 }), enemies }, 0, true)).toEqual(['bleed']);
    expect(touchedOverlays({ event: hit(), enemies }, 0, false)).toEqual([]);
    expect(touchedOverlays({ event: hit({ enemy: 1 }), enemies }, 1, true)).toEqual([]);
    expect(touchedOverlays({ event: hit({ source: 'pet' }), enemies }, 0, true)).toEqual([]);
  });

  it('flares Ignite on each Burn tick after the first', () => {
    const event = hit({ source: 'burn' });
    expect(touchedOverlays({ event, enemies, burnTick: { index: 0, count: 2 } }, 0, false)).toEqual([]);
    expect(touchedOverlays({ event, enemies, burnTick: { index: 1, count: 2 } }, 0, false)).toEqual(['ignite']);
    expect(touchedOverlays({ event, enemies, burnTick: { index: 1, count: 2 } }, 1, false)).toEqual([]);
  });

  it('flares your Armor on a hit it soaks, and what a Cleanse strips', () => {
    expect(touchedOverlays({ event: hit({ target: 'player', enemy: undefined, armored: 2 }), enemies }, 'player', false)).toEqual(['armor']);
    expect(touchedOverlays({ event: hit({ target: 'player', enemy: undefined }), enemies }, 'player', false)).toEqual([]);
    expect(touchedOverlays({ event: { type: 'cleansed', target: 'player', poison: 1, burn: 0 }, enemies }, 'player', true)).toEqual(['poison']);
  });
});

describe('spritePixel', () => {
  it('is the whole-pixel scale of a 22-pixel fighter', () => {
    expect(spritePixel(176)).toBe(8);
    expect(spritePixel(66)).toBe(3);
    expect(spritePixel(56)).toBe(2);
    expect(spritePixel(10)).toBe(1);
  });
});

describe('particleCount', () => {
  it('adds a flame per Burn stack, up to 3', () => {
    expect(particleCount('burn', v({ burn: 1 }), 6)).toBe(2);
    expect(particleCount('burn', v({ burn: 5 }), 6)).toBe(3);
    expect(particleCount('burn', v(), 6)).toBe(2);
    expect([1, 2, 5].map((bleed) => particleCount('bleed', v({ bleed }), 6))).toEqual([1, 2, 3]);
    expect([particleCount('ignite', v({ ignite: 5 }), 6), particleCount('armor', v({ armor: 9 }), 6)]).toEqual([1, 1]);
  });

  it('draws at most 2 particles with small pixels, and one Block shield', () => {
    expect(particleCount('poison', v({ poison: 1 }), 6)).toBe(3);
    expect(particleCount('poison', v({ poison: 1 }), 3)).toBe(2);
    expect(particleCount('burn', v({ burn: 4 }), 2)).toBe(2);
    expect(particleCount('block', v({ block: 1 }), 2)).toBe(1);
    expect(particleCount('block', v({ block: 9 }), 8)).toBe(1);
    expect(particleCount('bounty', v({ bounty: 1 }), 2)).toBe(1);
  });
});
