import { describe, expect, it } from 'vitest';
import { defaultBattleConfig } from '../data/battles';
import { MIX_RECIPES } from '../data/colors';
import { STARTING_ATTACKS } from '../data/attacks';
import { createBattle, upgradeAttack, type AttackDefinition, type BattleConfig, type BattleState, type StatusConfig } from '../engine';
import { spellName } from './names';
import {
  armorTip,
  bleedTip,
  blockTip,
  boostNote,
  bountyTip,
  burnTip,
  cardBoost,
  chillTip,
  curseTip,
  describeIntent,
  dieTip,
  effectSentence,
  groupEffects,
  igniteTip,
  formatEvent,
  intentTip,
  interestTip,
  poisonTip,
  silenceImmuneTip,
  silenceTip,
  spellTip,
} from './format';

const status: StatusConfig = { burnDamage: 4, poisonDecay: 1, curseBonus: 3, bleedBonus: 1, chillMultiplier: 0.5, bountyGold: 3, confusedStainDamage: 1, scapegoatMinEnemies: 2, ampMultiplier: 2, thornsShare: 0.5, furyFromTurn: 30, furyDamagePerTurn: 1 };
const enemy = { kind: 'enemy', name: 'Ink Blob' } as const;
const player = { kind: 'player' } as const;

describe('status tooltips', () => {
  it('explains poison with its real numbers', () => {
    expect(poisonTip(3, enemy, status)).toBe(
      'Poison 3: Ink Blob takes 3 damage at the end of each turn, then it loses 1 stack. Ignores Block.',
    );
    expect(poisonTip(2, player, { ...status, poisonDecay: 2 })).toContain('You take 2 damage');
    expect(poisonTip(2, player, { ...status, poisonDecay: 2 })).toContain('loses 2 stacks');
  });

  it('explains burn with the configured damage', () => {
    expect(burnTip(1, enemy, { ...status, burnDamage: 6 })).toBe(
      'Burn 1: Ink Blob takes 6 damage at the end of the turn, then it goes out. Ignores Block. Burning again adds a stack.',
    );
    expect(burnTip(3, enemy, { ...status, burnDamage: 6 })).toContain('takes 18 damage (6 per stack)');
  });

  it("counts an Ignited enemy's extra Burn ticks, and Backdraft on them", () => {
    expect(burnTip(2, enemy, status, { ignite: 2 })).toContain('takes 24 damage at the end of the turn (3 ticks of 8, from Ignite)');
    expect(burnTip(2, enemy, status, { ignite: 2, backdraft: 1 })).toContain('takes 28 damage at the end of the turn (3 ticks, from Ignite: 8, then 10 each)');
    // A Curse adds its bonus to every tick.
    expect(burnTip(2, enemy, status, { ignite: 2, curse: 3 })).toContain('takes 33 damage at the end of the turn (3 ticks of 11, from Ignite)');
    expect(burnTip(2, enemy, status, { ignite: 2, backdraft: 1, curse: 3 })).toContain('takes 37 damage at the end of the turn (3 ticks, from Ignite: 11, then 13 each)');
    // Backdraft needs Ignite, and your own Burn never has it.
    expect(burnTip(1, enemy, status, { backdraft: 3 })).toBe(burnTip(1, enemy, status));
  });

  it('explains Bleed, Ignite, and Armor', () => {
    expect(bleedTip(3, 'Ink Blob', { ...status, bleedBonus: 2 })).toContain('Ink Blob takes 6 more damage from each hit of your spells');
    expect(igniteTip(1, 'Ink Blob')).toContain("Ink Blob's Burn ticks 1 more time at");
    expect(igniteTip(2, 'Ink Blob')).toContain('2 more times');
    expect(armorTip(4)).toContain('absorbs the next 4 attack damage');
  });

  it('says how long block lasts for each side', () => {
    expect(blockTip(4, player)).toContain('until your next turn starts');
    expect(blockTip(5, enemy)).toContain('until Ink Blob acts again');
  });

  it('describes the enemy intent', () => {
    expect(intentTip({ type: 'attack', amount: 6 }, 'Ink Blob', status)).toBe(
      'When you end your turn, Ink Blob attacks for 6. Your Block absorbs it first.',
    );
    expect(intentTip({ type: 'attack', amount: 3, hits: 2 }, 'Ink Blob', status)).toContain('attacks 2 times for 3 each (6 total)');
    expect(intentTip({ type: 'block', amount: 5 }, 'Ink Blob', status)).toContain('gains 5 Block');
    expect(intentTip({ type: 'poison', stacks: 3 }, 'Ink Blob', status)).toContain('poisons you for 3');
    expect(intentTip({ type: 'burn' }, 'Ink Blob', { ...status, burnDamage: 6 })).toContain('6 damage');
    expect(intentTip({ type: 'stain' }, 'Ink Blob', status)).toContain('stains one random face of your dice Dirty');
    expect(intentTip({ type: 'stain' }, 'Ink Blob', status)).toContain("Stain can't be Silenced");
    const stain2 = intentTip({ type: 'stain', faces: 2 }, 'Ink Blob', status);
    expect(stain2).toContain('stains 2 different random faces of your dice Dirty');
    expect(stain2).toContain("Stain can't be Silenced");
  });
});

describe('spell tooltips', () => {
  const steam: AttackDefinition = {
    id: 'steamBurst',
    cost: { purple: 1 },
    effects: [
      { type: 'damage', amount: 7 },
      { type: 'block', amount: 3 },
    ],
  };

  it('lists effects and cost, and says what to do next', () => {
    expect(spellTip(steam, 'ready', status)).toBe(
      'Steam Burst: Deals 7 damage. Gives you 3 Block. Costs Purple. You have the colors: drag them onto its slots, then Cast.',
    );
    expect(spellTip(steam, 'craftable', status, [MIX_RECIPES[0]!])).toContain('Mix first: Red + Blue → Purple.');
    expect(spellTip(steam, 'locked', status)).toContain("You don't have these colors yet.");
    expect(spellTip(steam, 'ready', status, undefined, ['red', 'blue'])).toContain('with Rainbow standing in for Red and Blue');
  });

  it('repeats a color once per unit of cost', () => {
    const inferno: AttackDefinition = { id: 'inferno', cost: { red: 2 }, effects: [{ type: 'burn' }] };
    expect(spellTip(inferno, 'ready', status)).toContain('Costs Red + Red.');
  });

  it('covers every spell in the game', () => {
    for (const attack of defaultBattleConfig().attacks) {
      const text = spellTip(attack, 'ready', status);
      expect(text.startsWith(`${spellName(attack)}: `)).toBe(true);
      // Repeated Burns (Pyroclasm) read as one sentence with their stacks.
      for (const g of groupEffects(attack.effects)) expect(text).toContain(effectSentence(g.effect, status, g.stacks));
    }
  });
});

describe('the boost on a spell card (Amped, a charged Hum)', () => {
  const config = { ...defaultBattleConfig(), pet: { id: 'hum' as const, kind: 'fed' as const, numbers: { meterSize: 1, spellMultiplier: 2, stingHp: 1 } } };
  const fight = (patch: Partial<BattleState>): BattleState => ({ ...createBattle(config, () => 0).state, ...patch });
  const boostOf = (id: string, patch: Partial<BattleState>, cfg: BattleConfig = config) =>
    cardBoost(fight(patch), cfg, cfg.attacks.find((a) => a.id === id)!);
  const attacks = [...config.attacks.filter((a) => a.id !== 'echoCast' && a.id !== 'hex'), ...STARTING_ATTACKS.filter((a) => a.id === 'echoCast' || a.id === 'hex')];
  const all = { ...config, attacks };

  it('shows the multiplier on a spell that would use it: ×2, ×4 with both, more with Amp Power', () => {
    expect(boostOf('ember', { amped: true })).toEqual({ kind: 'used', multiplier: 2 });
    expect(boostOf('ember', { petMeter: 1 })).toEqual({ kind: 'used', multiplier: 2 });
    expect(boostOf('ember', { amped: true, petMeter: 1 })).toEqual({ kind: 'used', multiplier: 4 });
    const power = { ...config, status: { ...config.status, ampMultiplier: 3 } };
    expect(boostOf('ember', { amped: true }, power)).toEqual({ kind: 'used', multiplier: 3 });
    expect(boostNote({ kind: 'used', multiplier: 4 }, all.attacks.find((a) => a.id === 'ember')!)).toBe('Boosted: the numbers shown are already ×4');
  });

  it('says what a spell with no number keeps, and nothing with no boost waiting', () => {
    expect(boostOf('hex', {}, all)).toBeNull();
    const note = (patch: Partial<BattleState>) => boostNote(boostOf('hex', patch, all)!, all.attacks.find((a) => a.id === 'hex')!);
    expect(note({ amped: true })).toBe('No number to multiply: you stay Amped');
    expect(note({ petMeter: 1 })).toBe('No number to multiply: Hum stays charged');
    expect(note({ amped: true, petMeter: 1 })).toBe('No number to multiply: you stay Amped and Hum stays charged');
  });

  it('judges Echo Cast as the spell it copies', () => {
    expect(boostOf('echoCast', { amped: true }, all)).toBeNull();
    expect(boostOf('echoCast', { amped: true, lastCast: 'ember' }, all)).toEqual({ kind: 'used', multiplier: 2 });
    expect(boostNote({ kind: 'used', multiplier: 2 }, all.attacks.find((a) => a.id === 'echoCast')!)).toBe("Boosted: the copied spell's numbers will be ×2");
    expect(boostOf('echoCast', { amped: true, lastCast: 'hex' }, all)).toEqual({ kind: 'kept', hum: false, amped: true });
  });
});

describe('die tooltip', () => {
  it('names the die and its faces', () => {
    expect(dieTip('Standard', ['red', 'red', 'blue', 'blue', 'green', 'green'])).toBe(
      'Standard die: Red, Red, Blue, Blue, Green, Green.',
    );
  });
});

describe('White, Pink, and Black tooltips', () => {
  it('enemy condition badges explain themselves with real numbers', () => {
    expect(curseTip('Ink Blob', status)).toContain('takes 3 more from every hit');
    expect(silenceTip('Ink Blob')).toContain('skips its next action');
    expect(silenceImmuneTip('Ink Blob')).toContain('Silence has no effect');
    expect(chillTip('Ink Blob', status)).toContain('50% damage per hit');
  });

  it('marks a skipped or chilled intent', () => {
    expect(intentTip({ type: 'attack', amount: 6 }, 'Ink Blob', status, 'skipped')).toBe(
      'Ink Blob is Silenced: it skips Attack 6 when you end your turn.',
    );
    expect(intentTip({ type: 'attack', amount: 3 }, 'Ink Blob', status, 'chilled')).toContain('attacks for 3');
    expect(intentTip({ type: 'attack', amount: 3 }, 'Ink Blob', status, 'chilled')).toContain('Chilled: 50% damage per hit');
  });

  it('describes the new spell effects', () => {
    expect(effectSentence({ type: 'heal', amount: 5 }, status)).toBe('Heals you for 5 (up to your max HP)');
    expect(effectSentence({ type: 'cleanse' }, status)).toBe('Removes all your Poison and Burn');
    expect(effectSentence({ type: 'block', amount: 12, cleanAmount: 16 }, status)).toContain('or 16 if you have no Poison or Burn');
    expect(effectSentence({ type: 'curse' }, status)).toContain('+3 damage');
    expect(effectSentence({ type: 'multiplyPoison', factor: 2 }, status)).toContain('Poison by 2');
  });
});

describe('upgraded spell tooltips', () => {
  it('names the + form, its new numbers, and what it was', () => {
    const inferno = defaultBattleConfig().attacks.find((a) => a.id === 'inferno')!;
    const tip = spellTip(upgradeAttack(inferno), 'ready', status);
    expect(tip).toMatch(/^Inferno\+: Deals 8 damage/);
    expect(tip).toContain('+2 Burn');
    expect(tip).not.toContain('+1 Burn');
    expect(tip).toContain('Upgraded from 6 dmg · burn.');
    expect(spellTip(inferno, 'ready', status)).not.toContain('Upgraded');
  });

  it('explains that Hush+ leaves no immunity', () => {
    expect(effectSentence({ type: 'silence', noImmunity: true }, status)).toContain('can be Silenced again right away');
  });
});

describe('interestTip', () => {
  const rule = { step: 5, max: 5 };

  it('says how to start earning interest below one step', () => {
    expect(interestTip(4, rule)).toBe('No interest yet: hold 5{coin} to earn +1{coin} after your next win (+1{coin} per 5{coin} held, max +5{coin}).');
  });

  it('gives the interest now and the next tier', () => {
    expect(interestTip(18, rule)).toBe(
      'Earning +3{coin} interest after your next win (+1{coin} per 5{coin} held, max +5{coin}). Hold 20{coin} for +4{coin}.',
    );
  });

  it('says when interest is at the cap', () => {
    expect(interestTip(25, rule)).toBe('Earning the max +5{coin} interest after your next win (+1{coin} per 5{coin} held, max +5{coin}).');
    expect(interestTip(80, rule)).toBe(interestTip(25, rule));
  });
});

describe('enemy heal texts', () => {
  it('names each kind of heal', () => {
    expect(describeIntent({ type: 'heal', amount: 6 })).toBe('Heal 6');
    expect(describeIntent({ type: 'heal', amount: 6, target: 'self' })).toBe('Heal 6');
    expect(describeIntent({ type: 'heal', amount: 4, target: 'all' })).toBe('Heal all 4');
    expect(describeIntent({ type: 'heal', amount: 9, target: 'lowest' })).toBe('Heal weakest 9');
    expect(intentTip({ type: 'heal', amount: 6 }, 'Leech', status)).toBe(
      'When you end your turn, Leech heals itself for 6, up to its max HP.',
    );
    expect(intentTip({ type: 'heal', amount: 4, target: 'all' }, 'Leech', status)).toBe(
      'When you end your turn, Leech heals every hurt enemy (itself included) for 4, up to their max HP.',
    );
    expect(intentTip({ type: 'heal', amount: 9, target: 'lowest' }, 'Leech', status)).toBe(
      'When you end your turn, Leech heals the hurt enemy with the lowest HP (maybe itself) for 9, up to its max HP.',
    );
  });

  it('logs who healed', () => {
    const config = defaultBattleConfig([{ id: 'leechDrip', maxHp: 20, intents: [{ type: 'heal', amount: 6 }] }]);
    expect(formatEvent({ type: 'healed', target: 'enemy', enemy: 0, amount: 6 }, config)).toBe('Leech Drip heals 6');
    expect(formatEvent({ type: 'healed', target: 'player', amount: 3 }, config)).toBe('You heal 3');
    expect(formatEvent({ type: 'enemyIntent', enemy: 0, intent: { type: 'heal', amount: 6 } }, config)).toBeNull();
  });
});

describe('Bounty and Gold texts', () => {
  it('explains the gold a Bounty pays on defeat', () => {
    expect(bountyTip(2, 'Ink Blob', status)).toBe(
      'Bounty (2): defeating Ink Blob awards +6{coin} (3{coin} per stack). Stacks add up and never fade.',
    );
  });

  it('describes the Gold effects', () => {
    expect(effectSentence({ type: 'gold', amount: 2 }, status)).toBe('Adds 2 gold to your purse right away');
    expect(effectSentence({ type: 'bounty', stacks: 1 }, status)).toBe(
      'Puts 1 Bounty on the enemy (+3{coin} per stack when it is defeated)',
    );
  });
});
