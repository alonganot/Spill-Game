import { describe, expect, it } from 'vitest';
import type { BattleEvent } from '../engine';
import { SECONDARY_COLORS } from '../data/colors';
import { BLACK_RIM, breaksArmor, breaksBlock, coinCount, COLOR_HEX, floatsFor, glowHex, goldFrom, isHurt, isLowHp, spellSplashes, stageFxFor, textHex } from './fx';

const hit = (amount: number, blocked: number, source: 'attack' | 'poison' | 'burn' | 'pet' = 'attack', enemy = 0): BattleEvent => ({
  type: 'damaged',
  target: 'enemy',
  enemy,
  amount,
  blocked,
  source,
});

describe('floatsFor', () => {
  it('shows damage and the part block soaked up, only on the target', () => {
    expect(floatsFor(hit(3, 2), 0)).toEqual([
      { text: '-3', kind: 'damage' },
      { text: '🛡−2', kind: 'blocked' },
    ]);
    expect(floatsFor(hit(3, 2), 'player')).toEqual([]);
  });

  it('grows with the hit, ticks too', () => {
    const scales = [4, 5, 9, 10, 19, 20, 60].map((n) => floatsFor(hit(n, 0), 0)[0]!.scale ?? 1);
    expect(scales).toEqual([1, 1.2, 1.2, 1.45, 1.45, 1.8, 1.8]);
    expect(floatsFor(hit(10, 3, 'poison'), 0)).toEqual([{ text: '-10', kind: 'poison', scale: 1.45 }, { text: '🛡−3', kind: 'blocked' }]);
  });

  it('shows a fully blocked hit as just the blocked amount', () => {
    expect(floatsFor(hit(0, 5), 0)).toEqual([{ text: '🛡−5', kind: 'blocked' }]);
  });

  it('colors status ticks by their status', () => {
    expect(floatsFor(hit(4, 0, 'burn'), 0)).toEqual([{ text: '-4', kind: 'burn' }]);
    expect(floatsFor(hit(2, 0, 'poison'), 0)).toEqual([{ text: '-2', kind: 'poison' }]);
  });

  it('shows gained block', () => {
    expect(floatsFor({ type: 'blockGained', target: 'player', amount: 4 }, 'player')).toEqual([
      { text: '🛡+4', kind: 'block' },
    ]);
  });

  it('shows nothing for other events', () => {
    expect(floatsFor(null, 0)).toEqual([]);
    expect(floatsFor({ type: 'victory' }, 0)).toEqual([]);
  });
});

describe('isHurt', () => {
  it('counts every hit and tick that takes HP, but not a fully blocked hit, a heal, or a guard', () => {
    for (const event of [hit(3, 0), hit(12, 0), hit(3, 0, 'poison'), hit(3, 0, 'burn'), hit(3, 0, 'pet')]) expect(isHurt(stageFxFor(event, 0))).toBe(true);
    expect(isHurt(stageFxFor(hit(0, 5), 0))).toBe(false);
    expect(isHurt(stageFxFor(hit(3, 0), 1))).toBe(false);
    expect(isHurt('heal')).toBe(false);
    expect(isHurt('guard')).toBe(false);
  });
});

describe('gold coins', () => {
  it('fly from you for a spell, and from the enemy that paid for a Bounty or Gilt', () => {
    expect(goldFrom({ type: 'goldGained', amount: 3, source: 'spell' })).toBe('player');
    expect(goldFrom({ type: 'goldGained', amount: 3, source: 'bounty', enemy: 2 })).toBe(2);
    expect(goldFrom({ type: 'goldGained', amount: 3, source: 'pet', enemy: 1 })).toBe(1);
  });

  it('are one for each gold, up to six', () => {
    expect([0, 1, 5, 6, 7, 40].map(coinCount)).toEqual([0, 1, 5, 6, 6, 6]);
  });
});

describe('isLowHp', () => {
  it('starts under 30% of your max HP, not at it', () => {
    expect(isLowHp(15, 50)).toBe(false);
    expect(isLowHp(14, 50)).toBe(true);
    expect(isLowHp(10, 33)).toBe(false);
    expect(isLowHp(9, 33)).toBe(true);
    expect(isLowHp(50, 50)).toBe(false);
  });
});

describe('stageFxFor', () => {
  it('reacts to hits and status ticks on the target only', () => {
    expect(stageFxFor(hit(3, 0), 0)).toBe('hit');
    expect(stageFxFor(hit(6, 0), 0)).toBe('hit');
    expect(stageFxFor(hit(7, 0), 0)).toBe('hit-heavy');
    expect(stageFxFor(hit(10, 0, 'poison'), 0)).toBe('poison');
    expect(stageFxFor(hit(3, 0, 'poison'), 0)).toBe('poison');
    expect(stageFxFor(hit(3, 0, 'burn'), 0)).toBe('burn');
    expect(stageFxFor(hit(0, 3), 0)).toBeNull();
    expect(stageFxFor(hit(3, 0), 'player')).toBeNull();
  });

  it('lunges the acting enemy for anything but block, and casts for the player', () => {
    expect(stageFxFor({ type: 'enemyIntent', enemy: 0, intent: { type: 'attack', amount: 4 } }, 0)).toBe('lunge');
    expect(stageFxFor({ type: 'enemyIntent', enemy: 1, intent: { type: 'poison', stacks: 2 } }, 1)).toBe('lunge');
    expect(stageFxFor({ type: 'enemyIntent', enemy: 1, intent: { type: 'attack', amount: 4 } }, 0)).toBeNull();
    expect(stageFxFor({ type: 'enemyIntent', enemy: 0, intent: { type: 'block', amount: 4 } }, 0)).toBeNull();
    expect(stageFxFor({ type: 'triggered', attackId: 'ember', target: 0 }, 'player')).toBe('cast');
    expect(stageFxFor({ type: 'triggered', attackId: 'ember', target: 0 }, 0)).toBeNull();
  });

  it('glows when block is gained', () => {
    expect(stageFxFor({ type: 'blockGained', target: 'enemy', enemy: 0, amount: 4 }, 0)).toBe('guard');
  });

  it('shows statuses landing on whoever they hit', () => {
    const poisoned: BattleEvent = { type: 'statusApplied', target: 'player', status: 'poison', stacks: 3 };
    const burning: BattleEvent = { type: 'statusApplied', target: 'enemy', enemy: 1, status: 'burn', stacks: 1 };
    expect(floatsFor(poisoned, 'player')).toEqual([{ text: '☠+3', kind: 'poison' }]);
    expect(stageFxFor(poisoned, 'player')).toBe('poison');
    expect(floatsFor(poisoned, 0)).toEqual([]);
    expect(floatsFor(burning, 1)).toEqual([{ text: '🔥+1', kind: 'burn' }]);
    // Pyroclasm's Burns land as one application: one float with every stack.
    expect(floatsFor({ ...burning, stacks: 2 }, 1)).toEqual([{ text: '🔥+2', kind: 'burn' }]);
    expect(stageFxFor(burning, 1)).toBe('burn');
    expect(stageFxFor(burning, 0)).toBeNull();
  });

  it('only reacts on the enemy the event names', () => {
    expect(stageFxFor(hit(3, 0), 1)).toBeNull();
    expect(floatsFor(hit(3, 0), 1)).toEqual([]);
    expect(floatsFor(hit(3, 0, 'attack', 1), 1)).toEqual([{ text: '-3', kind: 'damage' }]);
  });
});

describe('White, Pink, and Black effects', () => {
  it('heal and cleanse float over the player only', () => {
    const healed: BattleEvent = { type: 'healed', target: 'player', amount: 5 };
    const cleansed: BattleEvent = { type: 'cleansed', target: 'player', poison: 2, burn: 1 };
    expect(floatsFor(healed, 'player')).toEqual([{ text: '+5', kind: 'heal' }]);
    expect(floatsFor(healed, 0)).toEqual([]);
    expect(stageFxFor(healed, 'player')).toBe('heal');
    expect(floatsFor(cleansed, 'player')).toEqual([{ text: '✨−3', kind: 'cleanse' }]);
    expect(stageFxFor(cleansed, 'player')).toBe('cleanse');
  });

  it('Curse, Silence, and Chill float and glow on the enemy they hit', () => {
    for (const [status, text] of [
      ['curse', '🌑 Cursed'],
      ['silence', '🤐 Silenced'],
      ['chill', '❄ Chilled'],
    ] as const) {
      const event: BattleEvent = { type: 'statusApplied', target: 'enemy', enemy: 1, status, stacks: 1 };
      expect(floatsFor(event, 1)).toEqual([{ text, kind: status }]);
      expect(floatsFor(event, 0)).toEqual([]);
      expect(stageFxFor(event, 1)).toBe(status);
    }
  });

  it('a resisted Silence and a skipped turn show on that enemy', () => {
    expect(floatsFor({ type: 'silenceResisted', enemy: 0 }, 0)).toEqual([{ text: 'Resists', kind: 'resist' }]);
    const skipped: BattleEvent = { type: 'enemySkipped', enemy: 0, intent: { type: 'attack', amount: 6 } };
    expect(floatsFor(skipped, 0)).toEqual([{ text: '🤐 Skips', kind: 'silence' }]);
    expect(stageFxFor(skipped, 0)).toBe('silence');
    expect(stageFxFor(skipped, 'player')).toBeNull();
  });
});

describe('the Milestone 18 statuses', () => {
  it('each floats and glows in its own color on whoever it lands on', () => {
    for (const [status, text, target] of [
      ['slow', '⏳ Slowed', 'enemy'],
      ['scare', '😱 Scared', 'enemy'],
      ['confuse', '💫 Confused', 'enemy'],
      ['scapegoat', '🐐 Scapegoat', 'enemy'],
      ['amped', '⚡ Amped!', 'player'],
      ['spikes', '⚔ Spikes', 'player'],
    ] as const) {
      const event: BattleEvent =
        target === 'enemy' ? { type: 'statusApplied', target, enemy: 0, status, stacks: 1 } : { type: 'statusApplied', target, status, stacks: 1 };
      const who = target === 'enemy' ? 0 : 'player';
      expect(floatsFor(event, who)).toEqual([{ text, kind: status }]);
      expect(stageFxFor(event, who)).toBe(status);
    }
  });

  it('a Slowed or Scared enemy skips with its own float, and a resisted Slow says so', () => {
    const slowed: BattleEvent = { type: 'enemySkipped', enemy: 0, intent: { type: 'attack', amount: 6 }, by: 'slow' };
    expect(floatsFor(slowed, 0)).toEqual([{ text: '⏳ Delays', kind: 'slow' }]);
    expect(stageFxFor(slowed, 0)).toBe('slow');
    const scared: BattleEvent = { type: 'enemySkipped', enemy: 0, intent: { type: 'attack', amount: 6 }, by: 'scare' };
    expect(floatsFor(scared, 0)).toEqual([{ text: '😱 Skips', kind: 'scare' }]);
    expect(floatsFor({ type: 'statusResisted', enemy: 1, status: 'slow' }, 1)).toEqual([{ text: 'Resists', kind: 'resist' }]);
  });

  it("Echo Cast's copy and Sanctuary's cleaning rise off you", () => {
    expect(floatsFor({ type: 'echoed', attackId: 'ember', upgraded: false, target: 0 }, 'player')).toEqual([{ text: '🔁 Echo!', kind: 'echo' }]);
    expect(floatsFor({ type: 'cleaned', die: 0, face: 0, to: 'red' }, 'player')).toEqual([{ text: '✨ Clean', kind: 'cleanse' }]);
    expect(stageFxFor({ type: 'spiked', enemy: 0 }, 'player')).toBe('spikes');
  });

  it('marks the Arena 2 intents: Hidden, Thorns, Dragged, a Scramble, a fizzle (Milestone 18.3)', () => {
    expect(floatsFor({ type: 'statusApplied', target: 'enemy', enemy: 1, status: 'hidden', stacks: 1 }, 1)).toEqual([{ text: '👻 Hidden', kind: 'hidden' }]);
    expect(floatsFor({ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'thorns', stacks: 1 }, 0)).toEqual([{ text: '🌵 Thorns', kind: 'thorns' }]);
    expect(floatsFor({ type: 'statusApplied', target: 'player', status: 'dragged', stacks: 1 }, 'player')).toEqual([{ text: '⛓ Dragged', kind: 'dragged' }]);
    expect(stageFxFor({ type: 'statusApplied', target: 'player', status: 'dragged', stacks: 1 }, 'player')).toBe('dragged');
    expect(stageFxFor({ type: 'thorned', enemy: 0 }, 0)).toBe('thorns');
    expect(floatsFor({ type: 'thorned', enemy: 0 }, 'player')).toEqual([]);
    const scrambled: BattleEvent = { type: 'scrambled', enemy: 0, drops: [{ index: 0, from: 'red', to: 'blue' }] };
    expect(floatsFor(scrambled, 'player')).toEqual([{ text: '🔀 Scrambled', kind: 'scramble' }]);
    expect(floatsFor({ type: 'scrambled', enemy: 0, drops: [] }, 'player')).toEqual([]);
    expect(floatsFor({ type: 'fizzled', enemy: 2 }, 2)).toEqual([{ text: '💫 Fizzles', kind: 'confuse' }]);
    // Hide and Thorns are the enemy's own: it doesn't lunge at you for them.
    expect(stageFxFor({ type: 'enemyIntent', enemy: 0, intent: { type: 'hide' } }, 0)).toBeNull();
    expect(stageFxFor({ type: 'enemyIntent', enemy: 0, intent: { type: 'drag' } }, 0)).toBe('lunge');
  });
});

describe('enemy heals', () => {
  const healed: BattleEvent = { type: 'healed', target: 'enemy', enemy: 1, amount: 6 };

  it('rises off the healed enemy, not the player', () => {
    expect(floatsFor(healed, 1)).toEqual([{ text: '+6', kind: 'heal' }]);
    expect(floatsFor(healed, 0)).toEqual([]);
    expect(floatsFor(healed, 'player')).toEqual([]);
    expect(stageFxFor(healed, 1)).toBe('heal');
    expect(stageFxFor(healed, 'player')).toBeNull();
  });

  it('a player heal still rises off the player', () => {
    expect(floatsFor({ type: 'healed', target: 'player', amount: 4 }, 'player')).toEqual([{ text: '+4', kind: 'heal' }]);
  });

  it('a healer stays put instead of lunging', () => {
    expect(stageFxFor({ type: 'enemyIntent', enemy: 0, intent: { type: 'heal', amount: 5 } }, 0)).toBeNull();
  });
});

describe('glowHex', () => {
  it('shows Black paint as its light rim, so a Black bolt stays visible', () => {
    expect(glowHex('black')).toBe(BLACK_RIM);
    expect(glowHex('red')).toBe(COLOR_HEX.red);
  });
});

describe('textHex', () => {
  const luminance = (hex: string) =>
    [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => {
      const v = parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255;
      return sum + weight * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    }, 0);

  it('keeps every favorite color readable (4.5:1) on a tooltip, in both Arenas', () => {
    // --surface-2 of Arena 1 (global.css) and Arena 2 (theme.css).
    for (const surface of ['#141c34', '#301419']) {
      for (const color of ['red', 'blue', 'green', 'white', 'black', 'gold', ...SECONDARY_COLORS] as const) {
        expect((luminance(textHex(color)) + 0.05) / (luminance(surface) + 0.05), color).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('Gold and Bounty effects', () => {
  it('floats spell gold on the player and a Bounty payout on the enemy that paid it', () => {
    const minted: BattleEvent = { type: 'goldGained', amount: 2, source: 'spell' };
    expect(floatsFor(minted, 'player')).toEqual([{ text: '+2{coin}', kind: 'gold' }]);
    expect(floatsFor(minted, 0)).toEqual([]);
    const paid: BattleEvent = { type: 'goldGained', amount: 6, source: 'bounty', enemy: 1 };
    expect(floatsFor(paid, 1)).toEqual([{ text: '+6{coin}', kind: 'gold' }]);
    expect(floatsFor(paid, 'player')).toEqual([]);
    expect(stageFxFor(paid, 1)).toBe('gold');
    expect(stageFxFor(minted, 'player')).toBe('gold');
  });

  it('marks a new Bounty on its enemy', () => {
    const marked: BattleEvent = { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'bounty', stacks: 2 };
    expect(floatsFor(marked, 0)).toEqual([{ text: '🎯 Bounty +2', kind: 'bounty' }]);
    expect(stageFxFor(marked, 0)).toBe('bounty');
  });

  it('gives Gold paint its own color, apart from Orange', () => {
    expect(COLOR_HEX.gold).toMatch(/^#[0-9a-f]{6}$/);
    expect(COLOR_HEX.gold).not.toBe(COLOR_HEX.orange);
  });
});

describe('Pet effects', () => {
  it("floats Gilt's gold off the defeated enemy, not the player", () => {
    const found: BattleEvent = { type: 'goldGained', amount: 2, source: 'pet', enemy: 1 };
    expect(floatsFor(found, 1)).toEqual([{ text: '+2{coin}', kind: 'gold' }]);
    expect(floatsFor(found, 'player')).toEqual([]);
    expect(stageFxFor(found, 1)).toBe('gold');
  });

  it("makes the pet hop as it acts, rises its own beats off it, and Scrape's parry off you", () => {
    expect(stageFxFor({ type: 'petActed', pet: 'smear', enemy: 0 }, 'pet')).toBe('petAct');
    expect(stageFxFor({ type: 'petActed', pet: 'smear', enemy: 0 }, 0)).toBeNull();
    expect(floatsFor({ type: 'petFed', amount: 2, meter: 3 }, 'pet')).toEqual([{ text: '+2', kind: 'pet' }]);
    expect(floatsFor({ type: 'petDrops', added: ['purple'], discarded: [] }, 'pet')).toEqual([{ text: '+1', kind: 'pet' }]);
    expect(floatsFor({ type: 'petDrops', added: [], discarded: ['purple'] }, 'pet')).toEqual([]);
    expect(floatsFor({ type: 'petGuarded', enemy: 0 }, 'player')).toHaveLength(1);
    expect(floatsFor({ type: 'petGuarded', enemy: 0 }, 'pet')).toEqual([]);
    expect(floatsFor({ type: 'petActed', pet: 'hum' }, 'pet')).toHaveLength(1);
    expect(floatsFor({ type: 'petActed', pet: 'smear', enemy: 0 }, 'pet')).toEqual([]);
  });
});

describe('the Milestone 27 statuses', () => {
  const onYou = (amount: number, blocked: number, armored?: number): BattleEvent => ({ type: 'damaged', target: 'player', amount, blocked, ...(armored && { armored }), source: 'attack' });

  it('Bleed and Ignite land with their pixel icon', () => {
    expect(floatsFor({ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'bleed', stacks: 2 }, 0)).toEqual([{ text: 'Bleed +2', kind: 'bleed', icon: 'bleed' }]);
    expect(floatsFor({ type: 'statusApplied', target: 'enemy', enemy: 0, status: 'ignite', stacks: 1 }, 0)).toEqual([{ text: 'Ignite +1', kind: 'ignite', icon: 'ignite' }]);
  });

  it('a hit on you floats what each layer took, and Armor breaks on its last', () => {
    expect(floatsFor(onYou(1, 2, 3), 'player').map((f) => [f.kind, f.text])).toEqual([['damage', '-1'], ['blocked', '🛡−2'], ['armored', '−3']]);
    expect(floatsFor(onYou(0, 0, 4), 'player')).toEqual([{ text: '−4', kind: 'armored', icon: 'armor' }]);
    expect([breaksArmor(onYou(0, 0, 4), 0), breaksArmor(onYou(0, 0, 4), 2), breaksArmor(onYou(3, 0), 0)]).toEqual([true, false, false]);
  });

  it('a dodge, an ignored stack, and your Thorns rise off you alone', () => {
    const cases: [BattleEvent, string, string][] = [
      [{ type: 'dodged', enemy: 0 }, 'Dodged', 'dodge'],
      [{ type: 'statusIgnored', target: 'player', status: 'poison', stacks: 1 }, 'Ignored', 'ignored'],
      [{ type: 'pricked', enemy: 0 }, '🌵 Thorns', 'thorns'],
    ];
    for (const [event, text, kind] of cases) {
      expect(floatsFor(event, 'player')).toEqual([{ text, kind }]);
      expect(stageFxFor(event, 'player')).toBe(kind);
      expect([floatsFor(event, 0), stageFxFor(event, 0)]).toEqual([[], null]);
    }
  });
});

describe('spellSplashes', () => {
  const cast: BattleEvent = { type: 'triggered', attackId: 'ember', target: 0 };
  const poison = (enemy: number): BattleEvent => ({ type: 'statusApplied', target: 'enemy', enemy, status: 'poison', stacks: 2 });
  /** The beats that splash each enemy. */
  const splashes = (events: BattleEvent[], who: number) => events.flatMap((_, i) => (spellSplashes(events, i, who) ? [i] : []));

  it('splashes each enemy an area spell hits on its own beat', () => {
    const events = [cast, hit(3, 0, 'attack', 0), hit(0, 4, 'attack', 1), hit(3, 0, 'attack', 2)];
    expect([0, 1, 2].map((who) => splashes(events, who))).toEqual([[1], [2], [3]]);
  });

  it('splashes every hit, and not again for the statuses after it', () => {
    expect(splashes([cast, hit(3, 0), hit(3, 0), poison(0)], 0)).toEqual([1, 2]);
  });

  it('splashes once for a spell that only puts statuses on an enemy', () => {
    expect(splashes([cast, poison(0), poison(0), poison(1)], 0)).toEqual([1]);
  });

  it('leaves out what the spell did not do: pets, your own statuses, and other actions', () => {
    const bounty: BattleEvent = { type: 'statusApplied', target: 'enemy', enemy: 0, status: 'bounty', stacks: 1 };
    expect(splashes([cast, { type: 'petActed', pet: 'cinder', enemy: 0 }, bounty], 0)).toEqual([]);
    // Hum acts before the spell, on no enemy.
    expect(splashes([cast, { type: 'petActed', pet: 'hum' }, poison(0)], 0)).toEqual([2]);
    expect(splashes([cast, { type: 'statusApplied', target: 'player', status: 'amped', stacks: 1 }], 0)).toEqual([]);
    expect(splashes([hit(3, 0), hit(2, 0, 'poison')], 0)).toEqual([]);
  });
});

describe('breaksBlock', () => {
  it('breaks when a hit takes the last of it, and only on whoever was hit', () => {
    expect(breaksBlock(hit(2, 5), 0, 0)).toBe(true);
    expect(breaksBlock(hit(0, 5), 0, 0)).toBe(true);
    expect(breaksBlock(hit(0, 5), 0, 3)).toBe(false);
    expect(breaksBlock(hit(5, 0), 0, 0)).toBe(false);
    expect(breaksBlock(hit(2, 5), 1, 0)).toBe(false);
    expect(breaksBlock({ type: 'damaged', target: 'player', amount: 0, blocked: 4, source: 'attack' }, 'player', 0)).toBe(true);
    expect(breaksBlock(null, 0, 0)).toBe(false);
  });
});
