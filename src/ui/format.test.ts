import { describe, expect, it } from 'vitest';
import { defaultBattleConfig } from '../data/battles';
import { ENEMIES } from '../data/enemies';
import type { BattleConfig, BattleEvent } from '../engine';
import { runPetConfig, type PetId } from '../data/pets';
import { formatDay, describeEffect, shownEffects, describeIntent, describeUpdate, enemyLabels, formatEvent, forgedSummary, medalSummary, castNote, effectSentence, groupRecipes, intentTip, thornsCheck } from './format';
import { createBattle } from '../engine';
import { createSeededRng } from '../engine/rng';
import { isTertiaryColor, MIX_RECIPES } from '../data/colors';
import { TERTIARY_ATTACKS } from '../data/attacks';
import { STATUS_CONFIG } from '../data/balance';
import { BRUSH_NUMBERS, BRUSH_ORDER } from '../data/brushes';
import { t } from '../i18n';
import { colorName, dieName } from './names';

const config = defaultBattleConfig();

describe('formatDay', () => {
  it("names the key's own day, whatever the PC's time zone", () => {
    expect(formatDay(20261217)).toBe('Thursday, December 17');
    expect(formatDay(20280229)).toBe('Tuesday, February 29');
  });
});

describe('formatEvent', () => {
  it.each([
    [{ type: 'rolled', colors: ['red', 'blue'], faces: [0, 2], discarded: [] }, 'Rolled Red, Blue'],
    [{ type: 'rolled', colors: ['red', 'blue'], faces: [0, 2], discarded: ['blue'] }, 'Rolled Red, Blue (pool full, 1 lost)'],
    [{ type: 'mixed', inputs: ['red', 'blue'], output: 'purple' }, 'Mixed Red + Blue → Purple'],
    [{ type: 'triggered', attackId: 'ember', target: 0 }, 'You used Ember'],
    [{ type: 'damaged', target: 'enemy', amount: 4, blocked: 2, source: 'attack' }, 'Ink Blob takes 4 damage (2 blocked)'],
    [{ type: 'damaged', target: 'player', amount: 6, blocked: 0, source: 'attack' }, 'You take 6 damage'],
    [{ type: 'damaged', target: 'enemy', amount: 3, blocked: 0, source: 'poison' }, 'Poison deals 3 to Ink Blob'],
    [{ type: 'damaged', target: 'player', amount: 4, blocked: 0, source: 'burn' }, 'Burn deals 4 to you'],
    [{ type: 'blockGained', target: 'player', amount: 4 }, 'You gain 4 Block'],
    [{ type: 'blockGained', target: 'enemy', amount: 5 }, 'Ink Blob gains 5 Block'],
    [{ type: 'statusApplied', target: 'enemy', status: 'poison', stacks: 2 }, 'Ink Blob poisoned (+2)'],
    [{ type: 'statusApplied', target: 'enemy', status: 'burn', stacks: 1 }, 'Ink Blob set on fire'],
    // Burns that land together (Pyroclasm's two, Pyroclasm+'s three) make one line with the stacks.
    [{ type: 'statusApplied', target: 'enemy', status: 'burn', stacks: 2 }, 'Ink Blob set on fire (2 Burn)'],
    [{ type: 'statusApplied', target: 'enemy', status: 'burn', stacks: 3 }, 'Ink Blob set on fire (3 Burn)'],
    [{ type: 'statusApplied', target: 'player', status: 'poison', stacks: 3 }, 'You are poisoned (+3)'],
    [{ type: 'statusApplied', target: 'player', status: 'burn', stacks: 1 }, 'You are set on fire'],
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'curse', stacks: 1 }, 'Ink Blob is cursed'],
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'silence', stacks: 1 }, 'Ink Blob is silenced'],
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'chill', stacks: 1 }, 'Ink Blob is chilled'],
    [{ type: 'healed', target: 'player', amount: 5 }, 'You heal 5'],
    [{ type: 'cleansed', target: 'player', poison: 3, burn: 1 }, 'You cleanse 3 Poison and 1 Burn'],
    [{ type: 'cleansed', target: 'player', poison: 0, burn: 2 }, 'You cleanse 2 Burn'],
    [{ type: 'silenceResisted', enemy: 0 }, 'Ink Blob resists Silence'],
    [{ type: 'enemySkipped', enemy: 0, intent: { type: 'attack', amount: 6 } }, 'Ink Blob is silenced and skips Attack 6'],
    [{ type: 'enemyIntent', enemy: 0, intent: { type: 'attack', amount: 6 } }, null],
    [{ type: 'enemyIntent', enemy: 0, intent: { type: 'burn' } }, 'Ink Blob: Burn'],
    [{ type: 'enemyIntent', enemy: 0, intent: { type: 'stain' } }, null],
    [{ type: 'stained', enemy: 0, die: 1, face: 2, from: 'blue' }, 'Ink Blob stains a Blue face Dirty'],
    [{ type: 'stainFizzled', enemy: 0 }, 'Ink Blob finds no clean face to stain'],
    [{ type: 'victory' }, 'Ink Blob is defeated!'],
    [{ type: 'defeat' }, 'You are defeated.'],
  ] as [BattleEvent, string | null][])('%o -> %s', (event, expected) => {
    expect(formatEvent(event, config)).toBe(expected);
  });

  it('names which enemy did what when there are several', () => {
    const many = defaultBattleConfig([ENEMIES.puddleSlime, ENEMIES.puddleSlime, ENEMIES.inkBlob]);
    expect(enemyLabels(many)).toEqual(['Puddle Slime A', 'Puddle Slime B', 'Ink Blob']);
    const lines = ([
      { type: 'triggered', attackId: 'ember', target: 1 },
      { type: 'damaged', target: 'enemy', enemy: 1, amount: 4, blocked: 0, source: 'attack' },
      { type: 'enemyIntent', enemy: 2, intent: { type: 'attack', amount: 3, hits: 2 } },
      { type: 'enemyIntent', enemy: 0, intent: { type: 'block', amount: 4 } },
      { type: 'victory' },
    ] as BattleEvent[]).map((e) => formatEvent(e, many));
    expect(lines).toEqual([
      'You used Ember on Puddle Slime B',
      'Puddle Slime B takes 4 damage',
      'Ink Blob: Attack 3×2',
      null,
      'Every enemy is defeated!',
    ]);
    expect(formatEvent({ type: 'triggered', attackId: 'splash', target: 0 }, {
      ...many,
      attacks: [{ id: 'splash', cost: { purple: 1 }, effects: [{ type: 'damage', amount: 3, area: true }] }],
    })).toBe('You used Splash on every enemy');
    // A spell that only touches you names no enemy.
    expect(formatEvent({ type: 'triggered', attackId: 'mend', target: 1 }, {
      ...many,
      attacks: [{ id: 'mend', cost: { pink: 1 }, effects: [{ type: 'heal', amount: 5 }] }],
    })).toBe('You used Mend');
  });
});

describe('pet log lines', () => {
  const withPet = (id: PetId): BattleConfig => ({ ...config, pet: runPetConfig(id), petColor: id === 'hum' ? 'orange' : null });
  it.each([
    ['smear', { type: 'petActed', pet: 'smear', enemy: 0 }, 'Smear acts on Ink Blob'],
    ['smear', { type: 'petActed', pet: 'smear' }, 'Smear acts'],
    ['hum', { type: 'petActed', pet: 'hum' }, 'Hum is charged: this spell counts ×2'],
        ['hum', { type: 'petFed', amount: 1, meter: 1 }, 'Hum eats 1 Orange and is charged (1/1)'],
    ['hum', { type: 'damaged', target: 'player', amount: 2, blocked: 0, source: 'pet' }, 'Hum stings you for 2'],
    ['scrape', { type: 'petActed', pet: 'scrape', enemy: 0 }, null],
    ['scrape', { type: 'petArmed', enemy: 0, eaten: ['red', 'blue'] }, 'Scrape guards you from Ink Blob (ate Red, Blue)'],
    ['scrape', { type: 'petGuarded', enemy: 0 }, 'Scrape parries Ink Blob'],
    ['scrape', { type: 'petGuardBack', enemy: 0 }, "Ink Blob didn't act, so Scrape can guard again"],
    ['prism_beetle', { type: 'petDrops', added: ['purple'], discarded: [] }, 'Prism Beetle makes 1 more Purple'],
    ['prism_beetle', { type: 'petDrops', added: [], discarded: ['purple'] }, 'Prism Beetle makes more Purple, but the pool is full (1 lost)'],
    ['gilt', { type: 'goldGained', amount: 3, source: 'pet', enemy: 0 }, 'Gilt finds +3{coin} on Ink Blob'],
    ['quill', { type: 'petUpgraded', attackId: 'ember' }, null],
    ['tock', { type: 'petActed', pet: 'tock', enemy: 0 }, 'Tock acts on Ink Blob'],
    ['snare', { type: 'petActed', pet: 'snare' }, 'Snare acts'],
    ['snare', { type: 'petActed', pet: 'snare', enemy: 0 }, null],
    ['snare', { type: 'damaged', target: 'enemy', enemy: 0, amount: 5, blocked: 0, source: 'pet' }, 'Snare bites Ink Blob for 5'],
    ['suds', { type: 'petActed', pet: 'suds' }, null],
    ['suds', { type: 'petFee', amount: 2 }, null],
  ] as [PetId, BattleEvent, string | null][])('%s: %o -> %s', (id, event, expected) => {
    expect(formatEvent(event, withPet(id))).toBe(expected);
  });
});

describe('formatEvent with Brushes', () => {
  const withBrushes: BattleConfig = { ...config, brushes: { owned: BRUSH_ORDER, numbers: BRUSH_NUMBERS } };
  const die = config.dice[0]!;
  it.each([
    [{ type: 'brushActed', brush: 'palette_knife' }, 'Palette Knife: each hit of this spell deals +2'],
    [{ type: 'brushActed', brush: 'gesso_brush' }, 'Gesso Brush: this spell gives +2 Block'],
    [{ type: 'brushActed', brush: 'stippling_brush' }, 'Stippling Brush: this spell adds +1 Poison'],
    [{ type: 'brushActed', brush: 'charcoal_brush', enemy: 0 }, "Charcoal Brush stokes Ink Blob's Burn: +2 a stack"],
    [{ type: 'brushActed', brush: 'siphon_brush', enemy: 0 }, "Siphon Brush drinks from Ink Blob's defeat"],
    [{ type: 'brushActed', brush: 'fresh_bristles' }, 'Fresh Bristles acts'],
    [{ type: 'brushActed', brush: 'loaded_brush' }, null],
    [{ type: 'brushActed', brush: 'turpentine_sponge' }, null],
    [{ type: 'brushDrops', die: 0, face: 0, added: [die.faces[0]!], discarded: [] }, `Loaded Brush rolls your ${t('die.title', { name: dieName(die) })} again: +1 ${colorName(die.faces[0]!)}`],
    [{ type: 'brushDrops', die: 0, face: 0, added: [], discarded: ['red'] }, `Loaded Brush rolls your ${t('die.title', { name: dieName(die) })} again: Red, but the pool is full`],
    [{ type: 'dropsScrubbed', removed: 1 }, 'Turpentine Sponge scrubs away 1 Dirty drop'],
    [{ type: 'dropsScrubbed', removed: 2 }, 'Turpentine Sponge scrubs away 2 Dirty drops'],
    [{ type: 'fury', bonus: 2 }, 'The fight drags on: enemy attacks deal +2 damage per hit'],
  ] as [BattleEvent, string | null][])('%o -> %s', (event, expected) => {
    expect(formatEvent(event, withBrushes)).toBe(expected);
  });
});

describe('describe helpers', () => {
  it('summarizes effects and intents', () => {
    expect([
      describeEffect({ type: 'damage', amount: 6 }),
      describeEffect({ type: 'block', amount: 4 }),
      describeEffect({ type: 'poison', stacks: 2 }),
      describeEffect({ type: 'burn' }),
    ]).toEqual(['6 dmg', '4 block', '2 poison', 'burn']);
    expect(describeEffect({ type: 'damage', amount: 5, area: true })).toBe('5 dmg all');
    expect(describeIntent({ type: 'attack', amount: 6 })).toBe('Attack 6');
    expect(describeIntent({ type: 'attack', amount: 2, hits: 3 })).toBe('Attack 2×3');
    expect(describeIntent({ type: 'block', amount: 5 })).toBe('Block 5');
    expect(describeIntent({ type: 'poison', stacks: 3 })).toBe('Poison 3');
    expect(describeIntent({ type: 'burn' })).toBe('Burn');
    expect(describeIntent({ type: 'stain' })).toBe('Stain');
    // Stain N (Issue #47): the count shows only when it stains more than one face.
    expect(describeIntent({ type: 'stain', faces: 1 })).toBe('Stain');
    expect(describeIntent({ type: 'stain', faces: 2 })).toBe('Stain 2');
    expect(describeIntent({ type: 'stain', faces: 3 })).toBe('Stain 3');
  });

  it('names Hush+ silence and marks the effects an upgrade changed', () => {
    expect(describeEffect({ type: 'silence', noImmunity: true })).toBe('silence, no immunity');
    expect(
      shownEffects(
        [{ type: 'damage', amount: 10 }, { type: 'block', amount: 3 }],
        [{ type: 'damage', amount: 7 }, { type: 'block', amount: 3 }],
      ),
    ).toEqual([
      { text: '10 dmg', changed: true },
      { text: '3 block', changed: false },
    ]);
    // Without a base, nothing is marked.
    expect(shownEffects([{ type: 'burn' }])).toEqual([{ text: 'burn', changed: false }]);
  });

  it('merges repeated Burn effects into one "N burn"', () => {
    // Wildfire+ against Wildfire.
    expect(
      shownEffects(
        [{ type: 'burn' }, { type: 'burn' }, { type: 'poison', stacks: 4 }],
        [{ type: 'burn' }, { type: 'poison', stacks: 3 }],
      ),
    ).toEqual([
      { text: '2 burn', changed: true },
      { text: '4 poison', changed: true },
    ]);
    expect(shownEffects([{ type: 'damage', amount: 8 }, { type: 'burn' }, { type: 'burn' }]).map((e) => e.text)).toEqual([
      '8 dmg',
      '2 burn',
    ]);
  });
});

describe('describeUpdate', () => {
  it.each([
    [{ state: 'none' }, null],
    [{ state: 'available', version: '1.0.2' }, { text: 'Update available: v1.0.2', action: 'Update' }],
    [{ state: 'downloading', version: '1.0.2', percent: 41.6 }, { text: 'Downloading v1.0.2… 42%' }],
    [{ state: 'downloading', version: '1.0.2', percent: 140 }, { text: 'Downloading v1.0.2… 100%' }],
    [{ state: 'installing', version: '1.0.2' }, { text: 'Installing v1.0.2. Spill will restart…' }],
    [{ state: 'error', version: '1.0.2', message: 'net::ERR' }, { text: "Couldn't download v1.0.2.", action: 'Retry' }],
  ] as const)('%o', (status, expected) => {
    expect(describeUpdate(status)).toEqual(expected);
  });
});

describe('medalSummary', () => {
  it('names the Floors won with a character in one sentence', () => {
    expect(medalSummary([], 'Tank')).toBe('Tank medals: no Floors cleared yet');
    expect(medalSummary([2], 'Tank')).toBe('Tank medals: Floor 2 cleared, 4 to go');
    expect(medalSummary([3, 1], 'Warrior')).toBe('Warrior medals: Floors 1, 3 cleared, 3 to go');
    expect(medalSummary([1, 2, 3, 4, 5], 'Apprentice')).toBe('Apprentice medals: all 5 Floors cleared');
  });

  it('counts only Floors 1-5 as medals; Floors 6-10 get a Flame-forged sentence of their own', () => {
    expect(medalSummary([1, 6], 'Tank')).toBe('Tank medals: Floor 1 cleared, 4 to go');
    expect(forgedSummary([1, 2])).toBeNull();
    expect(forgedSummary([1, 8])).toBe('Flame-forged: Floor 8 cleared');
    expect(forgedSummary([6, 7, 10])).toBe('Flame-forged: Floors 6, 7, 10 cleared');
  });
});

describe('castNote', () => {
  it('names why the target resists Silence: immune, or about to Stain (Issue #47)', () => {
    expect(castNote({ kind: 'blocked', error: 'silence_immune' })).toBe('🤐 Target is immune to Silence');
    expect(castNote({ kind: 'resisted', status: 'silence', reason: 'immune' })).toBe('Target is immune: no Silence');
    expect(castNote({ kind: 'blocked', error: 'silence_stain' })).toBe("🤐 Stain can't be Silenced");
    expect(castNote({ kind: 'resisted', status: 'silence', reason: 'stain' })).toBe('Target will Stain: no Silence');
  });

  it("says why a Milestone 18 spell can't be cast, and when Slow+'s Slow is wasted", () => {
    expect(castNote({ kind: 'blocked', error: 'slow_immune' })).toBe('⏳ Target is immune to Slow');
    expect(castNote({ kind: 'blocked', error: 'scare_stain' })).toBe("😱 Stain can't be Scared");
    expect(castNote({ kind: 'blocked', error: 'untouchable' })).toBe("🚫 Target can't be touched until it acts");
    expect(castNote({ kind: 'blocked', error: 'scapegoat_alone' })).toBe('🚫 Needs another enemy standing');
    expect(castNote({ kind: 'blocked', error: 'echo_nothing' })).toBe('🔁 Cast another spell first this turn');
    expect(castNote({ kind: 'blocked', error: 'invalid_target' })).toBe("🚫 Can't be cast at this target");
    expect(castNote({ kind: 'resisted', status: 'slow', reason: 'stain' })).toBe('Target will Stain: no Slow');
  });
});

describe('the Milestone 18 spells', () => {
  it('describe every new effect, short and as a sentence, with no raw key showing', () => {
    for (const attack of Object.values(TERTIARY_ATTACKS)) {
      for (const effect of [...attack.effects, ...attack.upgrade.effects]) {
        expect(describeEffect(effect)).not.toMatch(/^effect/);
        expect(effectSentence(effect, STATUS_CONFIG)).not.toMatch(/^effectText/);
      }
    }
    expect(describeEffect({ type: 'scare', actions: 2 })).toBe('scare 2');
    expect(effectSentence({ type: 'amp' }, STATUS_CONFIG)).toBe("Amps you: your next spell's numbers are ×2");
    expect(effectSentence(TERTIARY_ATTACKS.tidalRecycle.effects[1], STATUS_CONFIG)).toBe(
      'Adds 2 drops to your pool, each a random one of Green, Black, Blue',
    );
  });

  it.each([
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'scare', stacks: 2 }, 'Ink Blob is scared for 2 actions'],
    [{ type: 'statusApplied', target: 'player', status: 'amped', stacks: 1 }, 'You are amped'],
    [{ type: 'statusEnded', target: 'player', status: 'spikes' }, 'Your Spikes fall away'],
    [{ type: 'statusResisted', enemy: 0, status: 'slow' }, 'Ink Blob resists Slow'],
    [{ type: 'burnForged', enemy: 0, stacks: 1 }, '1 Burn stack on Ink Blob becomes your Block'],
    [{ type: 'confused', enemy: 0, target: 'enemy', at: 0 }, 'Ink Blob is confused and turns on itself'],
    [{ type: 'confused', enemy: 0, target: 'player' }, 'Ink Blob is confused and helps you instead'],
    [{ type: 'enemySkipped', enemy: 0, intent: { type: 'attack', amount: 6 }, by: 'slow' }, 'Ink Blob is slowed and puts off Attack 6 until next turn'],
    [{ type: 'enemySkipped', enemy: 0, intent: { type: 'attack', amount: 6 }, by: 'scare' }, 'Ink Blob is scared and skips Attack 6'],
    [{ type: 'recycled', added: ['green', 'blue'], discarded: [] }, 'You recycle Green, Blue into your pool'],
    [{ type: 'recycled', added: [], discarded: ['green'] }, 'Your pool is full, so the recycled paint is lost (1)'],
    [{ type: 'rerolled', thrown: ['red', 'red'], colors: ['blue'], faces: [0], discarded: [] }, 'Threw away 2 drops and rerolled Blue'],
    [{ type: 'rerolled', thrown: [], colors: ['blue'], faces: [0], discarded: ['blue'] }, 'Rerolled Blue (pool full, 1 lost)'],
    [{ type: 'spiked', enemy: 0 }, 'Your Spikes strike Ink Blob back'],
    [{ type: 'pricked', enemy: 0 }, 'Your Thorns strike Ink Blob back'],
    [{ type: 'dodged', enemy: 0 }, "You dodge Ink Blob's hit"],
    [{ type: 'damaged', target: 'player', amount: 0, blocked: 0, armored: 4, source: 'attack' }, 'You take 0 damage (4 soaked by Armor)'],
    [{ type: 'damaged', target: 'player', amount: 1, blocked: 2, armored: 4, source: 'attack' }, 'You take 1 damage (2 blocked, 4 soaked by Armor)'],
    [{ type: 'cleaned', die: 0, face: 1, to: 'red' }, 'A Dirty face of your Standard die is clean again: Red'],
  ] as [BattleEvent, string][])('%o -> %s', (event, expected) => {
    expect(formatEvent(event, config)).toBe(expected);
  });

  it("words Echo Cast's copy by where it goes: every enemy, the named target, or no one", () => {
    const tertiary = { ...config, attacks: [...config.attacks, ...Object.values(TERTIARY_ATTACKS)] };
    const two = { ...defaultBattleConfig([ENEMIES.puddleSlime, ENEMIES.inkBlob]), attacks: tertiary.attacks };
    expect(formatEvent({ type: 'triggered', attackId: 'echoCast', target: 1 }, two)).toBe('You used Echo Cast');
    expect(formatEvent({ type: 'echoed', attackId: 'splash', upgraded: false, target: 1 }, two)).toBe('The echo casts Splash on every enemy');
    expect(formatEvent({ type: 'echoed', attackId: 'ember', upgraded: true, target: 1 }, two)).toBe('The echo casts Ember+ on Ink Blob');
    expect(formatEvent({ type: 'echoed', attackId: 'ember', upgraded: false, target: 0 }, tertiary)).toBe('The echo casts Ember');
    expect(formatEvent({ type: 'echoed', attackId: 'mend', upgraded: false, target: 1 }, two)).toBe('The echo casts Mend');
  });

  it('marks a Slowed, Scared, or Confused intent in its tooltip', () => {
    const attack = { type: 'attack', amount: 6 } as const;
    expect(intentTip(attack, 'Ink Blob', STATUS_CONFIG, 'slowed')).toBe('Ink Blob is Slowed: it puts off Attack 6 until next turn.');
    expect(intentTip(attack, 'Ink Blob', STATUS_CONFIG, 'scared')).toBe('Ink Blob is Scared: it skips Attack 6 when you end your turn.');
    expect(intentTip(attack, 'Ink Blob', STATUS_CONFIG, 'confused')).toMatch(/\(Confused: it turns on someone else\.\)$/);
  });
});

describe('the Arena 2 intents (Milestone 18.3)', () => {
  it.each([
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'hidden', stacks: 1 }, 'Ink Blob hides'],
    [{ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'thorns', stacks: 1 }, 'Ink Blob grows thorns'],
    [{ type: 'statusApplied', target: 'player', status: 'dragged', stacks: 1 }, 'Your next roll will have one die fewer'],
    [{ type: 'rolled', colors: ['red', 'blue'], faces: [0, 1], discarded: [], dragged: [2] }, 'Rolled Red, Blue (1 die held back by a Drag)'],
    [{ type: 'rolled', colors: ['red'], faces: [0], discarded: ['red'], dragged: [0, 2] }, 'Rolled Red (2 dice held back by a Drag; pool full, 1 lost)'],
    [{ type: 'thorned', enemy: 0 }, "Ink Blob's Thorns strike you back"],
    [{ type: 'scrambled', enemy: 0, drops: [{ index: 0, from: 'red', to: 'blue' }, { index: 2, from: 'purple', to: 'green' }] }, 'Ink Blob scrambles your paint: Red → Blue, Purple → Green'],
    [{ type: 'scrambled', enemy: 0, drops: [] }, 'Ink Blob finds no clean drop to scramble'],
    [{ type: 'fizzled', enemy: 0 }, 'Ink Blob is confused, and its action fizzles'],
  ] as [BattleEvent, string][])('%o -> %s', (event, expected) => {
    expect(formatEvent(event, config)).toBe(expected);
  });

  it('logs no line of its own for Dragged ending, a Hide, or Thorns (their own lines name them)', () => {
    expect(formatEvent({ type: 'statusEnded', target: 'player', status: 'dragged' }, config)).toBeNull();
    expect(formatEvent({ type: 'enemyIntent', enemy: 0, intent: { type: 'hide' } }, config)).toBeNull();
    expect(formatEvent({ type: 'enemyIntent', enemy: 0, intent: { type: 'drag' } }, config)).toBe('Ink Blob: Drag');
  });

  it('names the four intents and explains them', () => {
    expect(describeIntent({ type: 'scramble', drops: 2 })).toBe('Scramble 2');
    expect(describeIntent({ type: 'thorns' })).toBe('Thorns');
    expect(intentTip({ type: 'thorns' }, 'Magma Crab', STATUS_CONFIG)).toBe(
      'When you end your turn, Magma Crab grows Thorns: until its next action, 50% of your spell damage on it comes back to you.',
    );
    expect(intentTip({ type: 'scramble', drops: 1 }, 'Sand Wisp', STATUS_CONFIG)).toMatch(/turns 1 clean drop in your pool into another base paint/);
    for (const type of ['drag', 'hide'] as const) expect(intentTip({ type }, 'X', STATUS_CONFIG)).toMatch(/^When you end your turn, X /);
  });

  it('warns a damage spell about Thorns on the target, or on any enemy it hits for an area spell', () => {
    const two = defaultBattleConfig([ENEMIES.puddleSlime, ENEMIES.inkBlob]);
    const { state } = createBattle(two, createSeededRng(1));
    const enemies = state.enemies.map((e, i) => (i === 1 ? { ...e, thorns: true } : e));
    const damage = { id: 'hit', cost: { red: 1 }, effects: [{ type: 'damage', amount: 4 }] } as const;
    const area = { id: 'wave', cost: { red: 1 }, effects: [{ type: 'damage', amount: 4, area: true }] } as const;
    const block = { id: 'wall', cost: { blue: 1 }, effects: [{ type: 'block', amount: 4 }] } as const;
    expect(thornsCheck(damage, enemies, 1, STATUS_CONFIG)).toEqual({ kind: 'thorns', percent: 50 });
    expect(thornsCheck(damage, enemies, 0, STATUS_CONFIG)).toBeNull();
    expect(thornsCheck(area, enemies, 0, STATUS_CONFIG)).toEqual({ kind: 'thorns', percent: 50 });
    expect(thornsCheck(block, enemies, 1, STATUS_CONFIG)).toBeNull();
    // A Hidden Thorned enemy can't be hit, so nothing comes back.
    expect(thornsCheck(area, enemies.map((e) => ({ ...e, hidden: true })), 0, STATUS_CONFIG)).toBeNull();
    // A hit too small for any of it to come back (rounded down) gets no warning, unless a Curse tops it up.
    const tap = { id: 'tap', cost: { red: 1 }, effects: [{ type: 'damage', amount: 1 }] } as const;
    expect(thornsCheck(tap, enemies, 1, STATUS_CONFIG)).toBeNull();
    expect(thornsCheck(tap, enemies.map((e) => ({ ...e, cursed: true })), 1, STATUS_CONFIG)).toEqual({ kind: 'thorns', percent: 50 });
    expect(thornsCheck(tap, enemies.map((e) => ({ ...e, bleed: 1 })), 1, STATUS_CONFIG)).toEqual({ kind: 'thorns', percent: 50 });
    expect(castNote({ kind: 'thorns', percent: 50 })).toBe('🌵 Thorns deal 50% of its damage back to you');
  });
});

describe('groupRecipes (the Spellbook\'s mixes)', () => {
  const outputs = (groups: ReturnType<typeof groupRecipes>) => groups.map((g) => g.map((r) => r.output));

  it('lists primary mixes, then White/Black/Gold mixes, then the Tertiary ones', () => {
    expect(outputs(groupRecipes(MIX_RECIPES))).toEqual([
      ['purple', 'cyan', 'orange'],
      ['pink', 'grey', 'crimson', 'blight', 'frost', 'navy', 'jade'],
      ['yellow', 'teal', 'amber', 'violet', 'silver'],
    ]);
  });

  it('leaves out a group with nothing in it (no Tertiary mix opened yet)', () => {
    expect(outputs(groupRecipes(MIX_RECIPES.filter((r) => !isTertiaryColor(r.output))))).toHaveLength(2);
  });
});
