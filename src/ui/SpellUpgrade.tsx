import type { AttackDefinition, Color, ColorCost, Effect } from '../engine';
import { upgradeAttack } from '../engine';
import { t } from '../i18n';
import { costText, shownEffects } from './format';
import { spellBaseName, spellName } from './names';
import { PaintDrop } from './PaintDrop';
import { coinText } from './CoinIcon';

/** A spell's name; a `+` spell shows its `+` as a shimmering badge (DESIGN.md §6.6). */
export function SpellName({ attack, className = 'attack-name' }: { attack: AttackDefinition; className?: string }) {
  if (!attack.upgraded) return <span className={className}>{spellBaseName(attack)}</span>;
  return (
    <span className={className}>
      {spellBaseName(attack)}
      <span className="plus-badge" aria-hidden="true">
        +
      </span>
      {/* The badge is decorative; screen readers get a plain "+" so they say "Inferno+". */}
      <span className="sr-only">+</span>
    </span>
  );
}

/** A spell's effects in short form. Effects that differ from `base` are marked in gold, and those a boost changed from `plain` in yellow. */
export function EffectLine({
  effects,
  base,
  plain,
  className = 'attack-fx',
}: {
  effects: readonly Effect[];
  base?: readonly Effect[];
  /** The effects before Amped or a charged Hum multiplied them, when `effects` are the multiplied ones. */
  plain?: readonly Effect[];
  className?: string;
}) {
  const shown = shownEffects(effects, base);
  const before = plain && shownEffects(plain);
  return (
    <span className={className}>
      {shown.map(({ text, changed }, i) => (
        <span key={i}>
          {i > 0 && ' · '}
          <span className={before && before[i]?.text !== text ? 'stat-boosted' : changed ? 'stat-up' : undefined}>{coinText(text)}</span>
        </span>
      ))}
    </span>
  );
}

/** The colors a spell costs, one paint drop per color. */
export function CostDrops({ cost, size = 14 }: { cost: ColorCost; size?: number }) {
  const colors = Object.entries(cost).flatMap(([color, n]) => Array.from({ length: n ?? 0 }, () => color as Color));
  return (
    <span className="upgrade-cost" role="img" aria-label={t('ui.costs', { cost: costText(cost) })}>
      {colors.map((color, i) => (
        <PaintDrop key={i} color={color} size={size} />
      ))}
    </span>
  );
}

/** What upgrading a spell gives: its `+` form, cost colors, and effects (the changed numbers in gold). */
export function UpgradePreview({ attack }: { attack: AttackDefinition }) {
  const plus = upgradeAttack(attack);
  return (
    <span className="upgrade-preview">
      <span className="upgrade-row upgrade-after chroma-aura">
        <SpellName attack={plus} className="upgrade-name" />
        <CostDrops cost={attack.cost} />
        <EffectLine effects={plus.effects} base={attack.effects} className="upgrade-fx" />
      </span>
    </span>
  );
}

/** A list of spells to upgrade, each shown as its `+` form; one can be picked. */
export function SpellPicker({
  spells,
  picked,
  onPick,
}: {
  spells: readonly AttackDefinition[];
  picked: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <ul className="dice-list swap-list upgrade-list" role="group" aria-label={t('shop.spellToUpgrade')}>
      {spells.map((attack) => (
        <li key={attack.id}>
          <button
            type="button"
            className={`die-row swap-pick upgrade-pick${picked === attack.id ? ' selected' : ''}`}
            aria-pressed={picked === attack.id}
            aria-label={t('shop.upgradeSpell', { name: spellName(attack) })}
            onClick={() => onPick(attack.id)}
          >
            <UpgradePreview attack={attack} />
          </button>
        </li>
      ))}
    </ul>
  );
}
