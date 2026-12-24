import { describe, expect, it } from 'vitest';
import { STARTING_ATTACKS } from '../data/attacks';
import type { AttackDefinition, BattleEvent, Color } from '../engine/types';
import { busGains, playSfx, sliderGain } from './audioEngine';
import { creditLines } from './credits';
import { trackUrl } from './music';
import { musicFor } from './musicFor';
import { SPELL_SFX, runActionSfx, sfxFor, spellSfx } from './sfxFor';
import { SFX_IDS, SFX_PRESETS, sfxLength } from './sfxPresets';

const attacks: readonly AttackDefinition[] = STARTING_ATTACKS;
const hit = (target: 'player' | 'enemy', amount: number, blocked = 0, source: 'attack' | 'poison' | 'burn' = 'attack'): BattleEvent => ({
  type: 'damaged',
  target,
  ...(target === 'enemy' ? { enemy: 0 } : {}),
  amount,
  blocked,
  source,
});

describe('sfxFor', () => {
  it.each<[BattleEvent, string | null]>([
    [{ type: 'rolled', colors: ['red'], faces: [0], discarded: [] }, 'roll'],
    [{ type: 'mixed', inputs: ['red', 'blue'], output: 'purple' }, 'mix'],
    [{ type: 'triggered', attackId: 'ember', target: 0 }, 'spellFire'],
    [{ type: 'triggered', attackId: 'prism', target: 0 }, 'spellArcane'],
    [{ type: 'triggered', attackId: 'mint', target: 0 }, 'spellGold'],
    [hit('enemy', 4), 'hit'],
    [hit('enemy', 6), 'hit'],
    [hit('enemy', 7), 'hitBig'],
    [hit('player', 4), 'hurt'],
    [hit('player', 0, 5), 'blockedHit'],
    [hit('enemy', 2, 0, 'poison'), 'poisonTick'],
    [hit('enemy', 2, 0, 'burn'), 'burnTick'],
    [{ type: 'blockGained', target: 'player', amount: 4 }, 'block'],
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'poison', stacks: 2 }, 'status'],
    [{ type: 'goldGained', amount: 2, source: 'spell' }, 'gold'],
    [{ type: 'healed', target: 'player', amount: 3 }, 'heal'],
    [{ type: 'cleansed', target: 'player', poison: 1, burn: 0 }, 'cleanse'],
    [{ type: 'silenceResisted', enemy: 0 }, 'resisted'],
    [{ type: 'stained', enemy: 0, die: 1, face: 2, from: 'blue' }, 'stain'],
    [{ type: 'stainFizzled', enemy: 0 }, 'resisted'],
    [{ type: 'petActed', pet: 'smear', enemy: 0 }, 'pet'],
    [{ type: 'petActed', pet: 'tock', enemy: 0 }, 'tock'],
    [{ type: 'petActed', pet: 'snare', enemy: 1 }, 'snare'],
    [{ type: 'petActed', pet: 'snare' }, 'snare'],
    [{ type: 'brushActed', brush: 'palette_knife' }, 'brush'],
    [{ type: 'brushActed', brush: 'siphon_brush', enemy: 0 }, 'brush'],
    [{ type: 'brushDrops', die: 0, face: 2, added: ['red'], discarded: [] }, 'dieLand'],
    [{ type: 'dropsScrubbed', removed: 1 }, 'scrub'],
    [{ type: 'petGuarded', enemy: 0 }, 'parry'],
    [{ type: 'petGuardBack', enemy: 0 }, 'pet'],
    [{ type: 'petFed', amount: 1, meter: 2 }, 'feed'],
    [{ type: 'petArmed', enemy: 0, eaten: ['red', 'blue'] }, null],
    [{ type: 'petDrops', added: ['purple'], discarded: [] }, null],
    [{ type: 'damaged', target: 'player', amount: 2, blocked: 0, source: 'pet' }, 'hurt'],
    [{ type: 'enemyIntent', enemy: 0, intent: { type: 'attack', amount: 3 } }, 'enemyAct'],
    [{ type: 'enemySkipped', enemy: 0, intent: { type: 'attack', amount: 3 } }, 'resisted'],
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'slow', stacks: 1 }, 'slow'],
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'scapegoat', stacks: 1 }, 'scapegoat'],
    [{ type: 'statusApplied', target: 'player', status: 'amped', stacks: 1 }, 'amp'],
    [{ type: 'statusApplied', target: 'player', status: 'spikes', stacks: 1 }, 'spikes'],
    [{ type: 'statusResisted', enemy: 0, status: 'scare' }, 'resisted'],
    [{ type: 'burnForged', enemy: 0, stacks: 2 }, 'forge'],
    [{ type: 'confused', enemy: 0, target: 'player' }, 'confuse'],
    [{ type: 'redirected', enemy: 0, to: 1 }, 'redirect'],
    [{ type: 'echoed', attackId: 'ember', upgraded: false, target: 0 }, 'echo'],
    [{ type: 'recycled', added: ['blue'], discarded: [] }, 'recycle'],
    [{ type: 'rerolled', thrown: [], colors: ['blue'], faces: [0], discarded: [] }, 'roll'],
    [{ type: 'spiked', enemy: 0 }, 'parry'],
    // Milestone 18.3: the Arena 2 intents.
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'hidden', stacks: 1 }, 'hide'],
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'thorns', stacks: 1 }, 'thorns'],
    [{ type: 'statusApplied', target: 'player', status: 'dragged', stacks: 1 }, 'drag'],
    [{ type: 'thorned', enemy: 0 }, 'prick'],
    [{ type: 'scrambled', enemy: 0, drops: [{ index: 0, from: 'red', to: 'blue' }] }, 'scramble'],
    [{ type: 'scrambled', enemy: 0, drops: [] }, null],
    [{ type: 'fizzled', enemy: 0 }, 'fizzle'],
    [{ type: 'statusEnded', target: 'player', status: 'dragged' }, null],
    [{ type: 'cleaned', die: 0, face: 0, to: 'red' }, 'cleanse'],
    [{ type: 'statusEnded', target: 'player', status: 'amped' }, null],
    // Milestone 27.
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'bleed', stacks: 1 }, 'bleed'],
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'ignite', stacks: 1 }, 'ignite'],
    [{ type: 'damaged', target: 'player', amount: 0, blocked: 2, armored: 3, source: 'attack' }, 'armorHit'],
    [{ type: 'damaged', target: 'player', amount: 2, blocked: 0, armored: 3, source: 'attack' }, 'hurt'],
    [{ type: 'dodged', enemy: 0 }, 'dodge'],
    [{ type: 'statusIgnored', target: 'player', status: 'burn', stacks: 1 }, 'resisted'],
    [{ type: 'pricked', enemy: 0 }, 'prick'],
    [{ type: 'victory' }, 'victory'],
    [{ type: 'defeat' }, 'defeat'],
  ])('maps %o to %s', (event, sound) => {
    expect(sfxFor(event, attacks)).toBe(sound);
  });

  it('is silent between beats and for a hit that did nothing', () => {
    expect(sfxFor(null, attacks)).toBeNull();
    expect(sfxFor(hit('enemy', 0, 0), attacks)).toBeNull();
  });

  it('gives every spell a sound, and every color an element', () => {
    for (const attack of attacks) expect(SFX_IDS).toContain(spellSfx(attack));
    const colors: Color[] = ['red', 'blue', 'green', 'white', 'black', 'gold', 'purple', 'cyan', 'orange', 'pink', 'grey', 'crimson', 'blight', 'frost'];
    for (const color of colors) expect(SFX_IDS).toContain(SPELL_SFX[color]);
    expect(spellSfx(undefined)).toBe('spellArcane');
  });
});

describe('runActionSfx', () => {
  it('rings purchases, reward picks, and refusals', () => {
    expect(runActionSfx({ type: 'buyHeal' }, true)).toBe('buy');
    expect(runActionSfx({ type: 'buyDraftRepaint' }, true)).toBe('buy');
    expect(runActionSfx({ type: 'pickDraftRepaint', target: { dieIndex: 0, faceIndex: 0, color: 'purple' } }, true)).toBe('reward');
    expect(runActionSfx({ type: 'cancelDraftRepaint' }, true)).toBeNull();
    expect(runActionSfx({ type: 'buySpotlightRepaint', face: { dieIndex: 0, faceIndex: 0 } }, true)).toBe('buy');
    expect(runActionSfx({ type: 'chooseReward', index: 0 }, true)).toBe('reward');
    expect(runActionSfx({ type: 'buyHeal' }, false)).toBe('error');
  });

  it('rings an event choice, but not Leave, which goes straight to the map', () => {
    expect(runActionSfx({ type: 'chooseEvent', index: 0 }, true, 'event')).toBe('reward');
    expect(runActionSfx({ type: 'chooseEvent', index: 1 }, true, 'map')).toBeNull();
  });

  it('leaves battle actions to their beats', () => {
    expect(runActionSfx({ type: 'battle', action: { type: 'endTurn' } }, true)).toBeNull();
    expect(runActionSfx({ type: 'leaveShop' }, true)).toBeNull();
  });
});

describe('sfx presets', () => {
  it('has a short, audible recipe for every sound', () => {
    for (const id of SFX_IDS) {
      const voices = SFX_PRESETS[id];
      expect(voices.length).toBeGreaterThan(0);
      for (const v of voices) {
        expect(v.volume).toBeGreaterThan(0);
        expect(v.volume).toBeLessThanOrEqual(0.5);
        expect(v.freq).toBeGreaterThan(20);
      }
      expect(sfxLength(id)).toBeLessThanOrEqual(1.5);
    }
  });
});

describe('volumes', () => {
  it('squares slider positions and clamps them', () => {
    expect(sliderGain(0.5)).toBeCloseTo(0.25);
    expect(sliderGain(2)).toBe(1);
    expect(sliderGain(-1)).toBe(0);
    expect(sliderGain(Number.NaN)).toBe(0);
  });

  it('mutes through the master bus', () => {
    expect(busGains({ master: 1, music: 0.5, sfx: 1, muted: true })).toEqual({ master: 0, music: 0.25, sfx: 1 });
    expect(busGains({ master: 1, music: 0.5, sfx: 1, muted: false }).master).toBe(1);
  });

  it('plays nothing, without errors, where Web Audio is missing', () => {
    expect(() => playSfx('hit')).not.toThrow();
  });
});

describe('musicFor', () => {
  it.each([
    [{ screen: 'menu' as const }, 'menu'],
    [{ screen: 'characters' as const }, 'menu'],
    [{ screen: 'vault' as const }, 'menu'],
    [{ screen: 'journal' as const }, 'menu'],
    [{ screen: 'tutorial' as const }, 'fight'],
    [{ screen: 'run' as const, phase: 'battle' as const, stageKind: 'normal' as const }, 'fight'],
    [{ screen: 'run' as const, phase: 'battle' as const, stageKind: 'elite' as const }, 'elite'],
    [{ screen: 'run' as const, phase: 'battle' as const, stageKind: 'boss' as const }, 'boss'],
    [{ screen: 'run' as const, phase: 'reward' as const }, 'calm'],
    [{ screen: 'run' as const, phase: 'shop' as const }, 'calm'],
    [{ screen: 'run' as const, phase: 'victory' as const }, 'end'],
    [{ screen: 'run' as const, phase: 'defeat' as const }, 'end'],
    [{ screen: 'settings' as const, below: 'menu' as const }, 'menu'],
    [{ screen: 'settings' as const, below: 'run' as const, phase: 'battle' as const, stageKind: 'boss' as const }, 'boss'],
  ])('plays %o as %s', (scene, track) => {
    expect(musicFor(scene)).toBe(track);
  });
});

describe('trackUrl', () => {
  const files = { '../assets/music/menu.ogg': 'menu.url', '../assets/music/fight.ogg': 'fight.url' };

  it('finds a bundled track, or its stand-in', () => {
    expect(trackUrl('menu', files)).toBe('menu.url');
    expect(trackUrl('boss', files)).toBe('fight.url');
    expect(trackUrl('end', files)).toBe('menu.url');
  });

  it('plays silence for a mood with no track yet', () => {
    expect(trackUrl('calm', files)).toBeUndefined();
    expect(trackUrl('menu', {})).toBeUndefined();
  });
});

describe('creditLines', () => {
  it('credits each author once, with their tracks', () => {
    const c = (title: string, author: string) => ({ title, author, license: 'L', url: 'u' });
    expect(creditLines([c('A', 'X'), c('B', 'Y'), c('C', 'X')])).toEqual(['Music by X: A, C.', 'Music by Y: B.']);
    expect(creditLines([])).toEqual([]);
  });
});
