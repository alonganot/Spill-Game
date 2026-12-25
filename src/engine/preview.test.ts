import { describe, expect, it } from 'vitest';
import { STARTING_ATTACKS } from '../data/attacks';
import { STATUS_CONFIG } from '../data/balance';
import { BRUSH_NUMBERS } from '../data/brushes';
import { PET_NUMBERS } from '../data/pets';
import { applyAction, createBattle } from './battle';
import { previewSpellDamage, previewTicks, type DamagePreview } from './preview';
import { noopRng, patchEnemy, testConfig, testPet, withState } from './testUtils';
import type { AttackDefinition, BattleConfig, BattleState, Color, EnemyDefinition, EnemyState } from './types';
import { upgradeAttack } from './upgrades';

const foe = (id: string, maxHp = 200): EnemyDefinition => ({ id, maxHp, intents: [{ type: 'block', amount: 1 }] });

function cfg(extra: Partial<BattleConfig> = {}): BattleConfig {
  return testConfig({ enemies: [foe('a'), foe('b')], attacks: STARTING_ATTACKS, status: STATUS_CONFIG, playerMaxHp: 200, ...extra });
}

const start = (config: BattleConfig, patch: Partial<BattleState> = {}) => withState(createBattle(config, noopRng).state, patch);

const payment = (spell: AttackDefinition) =>
  (Object.entries(spell.cost) as [Color, number][]).flatMap(([color, n]) => Array<Color>(n).fill(color));

/** What each enemy really loses to a cast and then to the Poison and Burn of a real end of turn; null when the cast is refused. */
function played(state: BattleState, config: BattleConfig, spell: AttackDefinition, target: number) {
  const cast = applyAction({ ...state, pool: payment(spell) }, { type: 'trigger', attackId: spell.id, target }, config, noopRng);
  if (!cast.ok) return null;
  const ended = applyAction(cast.state, { type: 'endTurn' }, config, noopRng);
  return state.enemies.map((enemy, i) => {
    const direct = enemy.hp - cast.state.enemies[i]!.hp;
    const ticks = (source: 'poison' | 'burn') =>
      (ended.ok ? ended.events : []).reduce(
        (sum, e) => (e.type === 'damaged' && e.target === 'enemy' && e.enemy === i && e.source === source ? sum + e.amount : sum),
        0,
      );
    const [poison, burn] = [ticks('poison'), ticks('burn')];
    return { direct, poison, burn, total: direct + poison + burn };
  });
}

const parts = (p: DamagePreview) => [p.directDamage, p.poisonDamage, p.burnDamage, p.curseBonusDamage];

describe('parity with a real cast and end of turn', () => {
  const brushes = { owned: ['palette_knife', 'stippling_brush', 'charcoal_brush'] as const, numbers: BRUSH_NUMBERS };
  const hum = { pet: testPet('hum', PET_NUMBERS.hum), petColor: 'purple' as const };
  const charged = { petMeter: PET_NUMBERS.hum.meterSize };
  const afflicted: Partial<EnemyState> = { statuses: { poison: 4, burn: 2 }, ignite: 2, bleed: 3 };

  const setups: { name: string; config?: Partial<BattleConfig>; state?: Partial<BattleState>; enemy?: Partial<EnemyState> }[] = [
    { name: 'plain' },
    { name: 'Curse', enemy: { cursed: true } },
    { name: 'Block', enemy: { block: 6 } },
    { name: 'Poison, Burn, Ignite, and Bleed', enemy: afflicted },
    { name: 'all of them with Curse and Block', enemy: { ...afflicted, cursed: true, block: 5 } },
    { name: 'Amped', state: { amped: true } },
    { name: 'a charged Hum', config: hum, state: charged },
    { name: 'Amped and a charged Hum', config: hum, state: { ...charged, amped: true }, enemy: { cursed: true } },
    { name: 'Palette Knife, Stippling, and Charcoal', config: { brushes }, enemy: afflicted },
    { name: 'Cinder', config: { pet: testPet('cinder', PET_NUMBERS.cinder) }, enemy: afflicted },
    { name: 'Power, Venom, Inferno, and Backdraft', config: { mastery: { power: 2, venom: 1, inferno: 1, backdraft: 2 } }, enemy: afflicted },
    { name: 'a nearly dead enemy', config: { brushes }, enemy: { ...afflicted, cursed: true, hp: 13 } },
    { name: 'Thorns that take you down', state: { player: { ...start(cfg()).player, hp: 2 } }, enemy: { ...afflicted, cursed: true, thorns: true } },
  ];

  const forms = STARTING_ATTACKS.flatMap((a) => [a, upgradeAttack(a)]);

  it.each(setups)('$name: every spell and + form', ({ config: extra, state: patch, enemy = {} }) => {
    for (const spell of forms) {
      const label = `${spell.id}${spell.upgraded ? '+' : ''}`;
      const config = cfg({ ...extra, attacks: STARTING_ATTACKS.map((a) => (a.id === spell.id ? spell : a)) });
      // An earlier Inferno, for Echo Cast to copy.
      const state = patchEnemy(start(config, { lastCast: 'inferno', ...patch }), enemy, 0);
      for (const target of [0, 1]) {
        const real = played(state, config, spell, target);
        const preview = previewSpellDamage(state, config, spell.id, target);
        expect(preview?.map((p) => p.totalPreviewDamage), label).toEqual(real?.map((r) => r.total));
        preview?.forEach((p, i) => {
          const { hp } = state.enemies[i]!;
          expect(parts(p).every((n) => n >= 0), label).toBe(true);
          // Each source shows at most what it really dealt; exactly that when Curse adds nothing.
          const { direct, poison, burn } = real![i]!;
          [p.directDamage, p.poisonDamage, p.burnDamage].forEach((n, k) => {
            const dealt = [direct, poison, burn][k]!;
            if (p.curseBonusDamage === 0) expect(n, label).toBe(dealt);
            else expect(n, label).toBeLessThanOrEqual(dealt);
          });
          expect(parts(p).reduce((a, b) => a + b), label).toBe(p.totalPreviewDamage);
          expect(p.remainingHp, label).toBe(hp - real![i]!.total);
          expect(p.isLethal, label).toBe(p.remainingHp === 0);
          expect(p.defeatedBySpell, label).toBe(real![i]!.direct === hp);
        });
      }
    }
  });
});

describe('previewTicks', () => {
  const config = testConfig();
  const enemy = (patch: Partial<EnemyState>) => patchEnemy(start(config), patch).enemies[0]!;

  it('shows nothing for an enemy with no Poison or Burn, Cursed or not', () => {
    expect(previewTicks(enemy({ cursed: true }), config)).toMatchObject({ totalPreviewDamage: 0, remainingHp: 30, isLethal: false });
  });

  it('gives each tick its amount, and Curse its bonus on every one of them', () => {
    // Poison 3, then two Burn ticks of 8, each +3 from Curse; Block stops none of it.
    const preview = previewTicks(enemy({ statuses: { poison: 3, burn: 2 }, ignite: 1, cursed: true, block: 9 }), config);
    expect(parts(preview)).toEqual([0, 3, 16, 9]);
    expect(preview).toMatchObject({ remainingHp: 2, isLethal: false });
  });

  it('stops at the enemy\'s HP when it falls partway through its Burn ticks', () => {
    const preview = previewTicks(enemy({ hp: 10, statuses: { poison: 0, burn: 2 }, ignite: 4 }), config);
    expect(parts(preview)).toEqual([0, 0, 10, 0]);
    expect(preview).toMatchObject({ remainingHp: 0, isLethal: true, defeatedBySpell: false });
  });

  it('shows nothing on a defeated enemy', () => {
    const preview = previewTicks(enemy({ hp: 0, statuses: { poison: 5, burn: 1 } }), config);
    expect(preview).toMatchObject({ totalPreviewDamage: 0, isLethal: false });
  });
});

describe('previewSpellDamage', () => {
  const spells: AttackDefinition[] = [
    ...testConfig().attacks,
    { id: 'hex', cost: { black: 1 }, effects: [{ type: 'curse' }, { type: 'damage', amount: 2 }] },
    { id: 'wave', cost: { blue: 1 }, effects: [{ type: 'damage', amount: 4, area: true }] },
    { id: 'echo', cost: { violet: 1 }, effects: [{ type: 'echo' }] },
    { id: 'echoPlus', cost: { violet: 1 }, effects: [{ type: 'echo', upgraded: true }] },
    { id: 'jab', cost: { red: 1 }, effects: [{ type: 'damage', amount: 3 }], upgrade: { effects: [{ type: 'damage', amount: 6 }] } },
  ];
  const config = testConfig({ enemies: [foe('a', 30), foe('b', 30), foe('c', 30)], attacks: spells });

  it('takes the Block off the spell, and needs no paint in the pool', () => {
    const state = patchEnemy(start(config, { pool: [] }), { block: 2 });
    expect(parts(previewSpellDamage(state, config, 'hit', 0)![0]!)).toEqual([3, 0, 0, 0]);
  });

  it('counts the statuses the spell itself puts on', () => {
    const state = patchEnemy(start(config), { statuses: { poison: 1, burn: 1 } });
    expect(parts(previewSpellDamage(state, config, 'venom', 0)![0]!)).toEqual([0, 4, 4, 0]);
    expect(parts(previewSpellDamage(state, config, 'scorch', 0)![0]!)).toEqual([0, 1, 8, 0]);
    // Its Curse adds 3 to its own hit and to both ticks.
    expect(parts(previewSpellDamage(state, config, 'hex', 0)![0]!)).toEqual([2, 1, 4, 9]);
  });

  it('skips Scared and Hidden enemies in an area spell, but still counts their ticks', () => {
    const scared = patchEnemy(start(config), { scared: 1, statuses: { poison: 2, burn: 0 } }, 1);
    const preview = previewSpellDamage(patchEnemy(scared, { hidden: true }, 2), config, 'wave', 0)!;
    expect(preview.map(parts)).toEqual([[4, 0, 0, 0], [0, 2, 0, 0], [0, 0, 0, 0]]);
  });

  it('is null when the spell can\'t be cast there', () => {
    const state = patchEnemy(start(config), { scared: 1 });
    expect(previewSpellDamage(state, config, 'hit', 0)).toBeNull();
    expect(previewSpellDamage(state, config, 'echo', 1)).toBeNull();
    expect(previewSpellDamage(state, config, 'missing', 1)).toBeNull();
  });

  it('previews what Echo Cast copies, in its + form for Echo Cast+', () => {
    const state = start(config, { lastCast: 'jab' });
    expect(previewSpellDamage(state, config, 'echo', 1)![1]!.directDamage).toBe(3);
    expect(previewSpellDamage(state, config, 'echoPlus', 1)![1]!.directDamage).toBe(6);
  });

  it('says when the spell alone defeats the enemy, with no ticks after it', () => {
    const state = patchEnemy(start(config), { hp: 4, statuses: { poison: 5, burn: 1 } });
    const preview = previewSpellDamage(state, config, 'hit', 0)![0]!;
    expect(parts(preview)).toEqual([4, 0, 0, 0]);
    expect(preview).toMatchObject({ isLethal: true, defeatedBySpell: true });
  });

  it('credits Curse, not a later tick, when its bonus makes the kill', () => {
    const state = patchEnemy(start(config), { hp: 8, cursed: true, statuses: { poison: 5, burn: 1 } });
    // The hit is 5 + 3: no Poison or Burn ever ticks.
    const bySpell = previewSpellDamage(state, config, 'hit', 0)![0]!;
    expect(parts(bySpell)).toEqual([5, 0, 0, 3]);
    expect(bySpell.defeatedBySpell).toBe(true);
    // The Poison tick is 5 + 3: no Burn.
    expect(parts(previewTicks(state.enemies[0]!, config))).toEqual([0, 5, 0, 3]);
  });

  it('changes nothing', () => {
    const state = patchEnemy(start(config, { pool: ['red'], amped: true }), { cursed: true, statuses: { poison: 2, burn: 1 } });
    const copy = structuredClone(state);
    previewSpellDamage(state, config, 'hit', 0);
    expect(state).toEqual(copy);
  });
});
