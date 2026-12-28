import { useEffect, useId, useRef, type ReactNode } from 'react';
import { isBaseColor, multiplySpellEffects, type AttackDefinition, type Color, type MixRecipe } from '../engine';
import { PaintDrop } from './PaintDrop';
import { formatNumber, t } from '../i18n';
import { boostNote, castNote, groupRecipes, recipeText, spellTip } from './format';
import { colorName, spellName } from './names';
import { tRich } from './rich';
import { EffectLine, SpellName } from './SpellUpgrade';
import { KeyHint } from './components';
import { Book } from './Book';
import type { BookBlock } from './bookPages';
import { masteryBlocks, type MasteryView } from './MasteryPanel';
import { Tip } from './Tooltip';
import { fillSlots, rainbowCovers } from './staging';
import { SlotChip, useWorkbench } from './workbench';

/** Whether a spell can be cast now, after some mixes, or not with this pool. */
export type SpellStatus = 'ready' | 'craftable' | 'locked';

export interface Spell {
  attack: AttackDefinition;
  status: SpellStatus;
  /** For craftable spells: the mixes that would make it payable. */
  plan?: MixRecipe[];
}

interface SpellCardProps {
  spell: Spell;
  /**
   * The card's place in the list while the keyboard's cursor is on it (Enter casts it, or takes its
   * next mix step); null when it isn't.
   */
  cursorAt?: number | null;
  /**
   * The Spellbook's compact card (DESIGN.md §7, Spellbook), like the Journal's: the name with the cost
   * sockets at its right, then the effects with the ⚗ tag and Cast at their right.
   */
  compact?: boolean;
}

/**
 * A spell with one slot per color it costs. Drag colors onto it (or tap an
 * empty slot to fill it from the bowl or pool), then Cast once every slot is
 * full. With Auto-cast on there's no Cast button: it casts itself when full.
 */
export function SpellCard({ spell, cursorAt = null, compact = false }: SpellCardProps) {
  const wb = useWorkbench();
  const selected = cursorAt !== null;
  const cardRef = useRef<HTMLDivElement>(null);
  // Again when a mix moves the card in the list, so the selected one is always in sight.
  useEffect(() => {
    if (cursorAt !== null) cardRef.current?.scrollIntoView({ block: 'nearest' });
  }, [cursorAt]);
  const { attack, status, plan } = spell;
  const mixes = plan ? t('spell.mixes', { count: plan.length }) : '';
  const name = spellName(attack);
  const target = `spell:${attack.id}`;
  const staged = wb.staging.spells[attack.id] ?? [];
  const slots = fillSlots(wb.staging, attack.id, attack.cost, wb.pool);
  /** An empty slot the pool has nothing exact for, which a Rainbow drop could fill. */
  const takesRainbow = (color: Color) => isBaseColor(color) && !wb.pool.includes(color) && wb.pool.includes('rainbow');
  const ready = staged.length > 0 && slots.every((slot) => slot.chip !== undefined);
  const locked = status === 'locked';
  const hint = () => status === 'craftable' && wb.hint(attack.id);
  // Only on castable cards: a locked spell in the Spellbook needs no warning yet.
  const check = locked ? null : wb.castCheck(attack);

  // Amped or a charged Hum: a ×2 and the multiplied numbers on the cards that would use it up; the others say in the
  // tooltip that they keep it. (Echo Cast shows only the ×2: it has no numbers of its own.)
  const boost = wb.boost(attack);
  const boosted = boost?.kind === 'used' ? multiplySpellEffects(attack.effects, boost.multiplier) : null;
  const tip = spellTip(boosted ? { ...attack, effects: boosted } : attack, status, wb.status, plan, status === 'ready' ? rainbowCovers(wb.pool, attack.cost) : []);

  const nameTip = (
    <Tip text={boost ? [tip, boostNote(boost, attack)] : tip} className="attack-name-tip" focusable>
      <SpellName attack={attack} />
    </Tip>
  );
  const boostTag = boost?.kind === 'used' && (
    <span className="attack-boost" role="img" aria-label={boostNote(boost, attack)} title={boostNote(boost, attack)}>
      ×{formatNumber(boost.multiplier)}
    </span>
  );
  const mixTag = status === 'craftable' && plan && (
    <button
      type="button"
      className="attack-mix-tag"
      data-tutorial={`mix-tag:${attack.id}`}
      disabled={wb.locked}
      onClick={(e) => {
        e.stopPropagation();
        wb.prepareMix(plan, attack.id);
      }}
      onFocus={hint}
      onBlur={() => wb.hint(null)}
      aria-label={t('spell.needsMix', { name, mixes })}
    >
      ⚗ {mixes}
    </button>
  );
  const effects = (
    <div className="attack-fx">
      {boostTag}
      <EffectLine effects={boosted ?? attack.effects} base={attack.baseEffects} plain={boosted ? attack.effects : undefined} className="" />
    </div>
  );
  const note = check && (
    <p className={`attack-note attack-note-${check.kind}`} role="note">
      {castNote(check)}
    </p>
  );
  const sockets = (
    <span className="cost-slots" role="group" aria-label={t('spell.costGroup', { name })}>
      {slots.map((slot, i) =>
        slot.chip !== undefined ? (
          // A book card's 22px socket holds the drop at 18px, like its faded one; 26px would spill out.
          <SlotChip key={i} chip={slot.chip} where={name} size={compact ? 18 : undefined} />
        ) : (
          <button
            key={i}
            type="button"
            className={`slot slot-empty slot-${slot.color}`}
            data-tutorial={`slot:${attack.id}:${i}`}
            disabled={wb.locked || locked}
            onClick={(e) => {
              e.stopPropagation();
              wb.fillSlot(attack.id, slot.color);
            }}
            aria-label={
              wb.pool.includes(slot.color)
                ? t('spell.emptySlot', { color: colorName(slot.color) })
                : takesRainbow(slot.color)
                  ? t('spell.emptySlotRainbow', { color: colorName(slot.color) })
                  : t('spell.emptySlotMix', { color: colorName(slot.color) })
            }
            title={wb.pool.includes(slot.color) ? undefined : t(takesRainbow(slot.color) ? 'spell.rainbowFits' : 'spell.mixColorFirst', { color: colorName(slot.color) })}
          >
            {/* A faded drop of the color this slot wants. */}
            <span className="slot-ghost" aria-hidden="true">
              <PaintDrop color={slot.color} size={18} />
            </span>
          </button>
        ),
      )}
    </span>
  );
  const castButton = !wb.autoCast && (
    <button
      type="button"
      className="btn attack-cast"
      data-tutorial={`cast:${attack.id}`}
      disabled={wb.locked || !ready || check?.kind === 'blocked'}
      onClick={(e) => {
        e.stopPropagation();
        wb.cast(attack.id);
      }}
    >
      {t('spell.cast')}
    </button>
  );

  return (
    <div
      ref={cardRef}
      className={`attack attack-${status}${compact ? ' attack-compact' : ''}${selected ? ' attack-selected' : ''}${ready ? ' attack-charged' : ''}${attack.upgraded ? ' chroma-aura' : ''}${wb.dropClass(target)}`}
      data-drop={locked ? undefined : target}
      data-tutorial={`spell:${attack.id}`}
      data-preview={compact ? undefined : attack.id}
      onPointerEnter={hint}
      onPointerLeave={() => wb.hint(null)}
      onClick={() => {
        // Tapping the card with a lifted chip drops it here.
        if (wb.selectedChip !== null && !locked) wb.placeSelected({ kind: 'spell', attackId: attack.id });
      }}
    >
      {compact ? (
        <>
          {/* Two rows, so three cards fit a page row: the name and the sockets, then the effects and ⚗ / Cast. */}
          <div className="attack-compact-row">
            <div className="attack-head">{nameTip}</div>
            {sockets}
          </div>
          <div className="attack-compact-row">
            {effects}
            {(mixTag || castButton) && (
              <div className="attack-compact-actions">
                {mixTag}
                {castButton}
              </div>
            )}
          </div>
          {note}
        </>
      ) : (
        <>
          <div className="attack-head">
            {nameTip}
            {mixTag}
          </div>
          {effects}
          {note}
          <div className="attack-foot">
            {sockets}
            {selected && <KeyHint label={t('key.enter')} />}
            {castButton}
          </div>
        </>
      )}
    </div>
  );
}

interface SpellbookProps {
  spells: readonly Spell[];
  /** Every mix recipe, listed after the spells. */
  recipes: readonly MixRecipe[];
  /** The run's Paint Mastery, on pages of its own at the end; null for a run without any (the tutorial). */
  mastery: MasteryView | null;
  unavailableOnly: boolean;
  onToggleUnavailableOnly: () => void;
  onClose: () => void;
}

/**
 * A spell card's narrowest width on a page, and the most a page row holds: three at 1280×768, so every
 * spell, mix, and the legend fit one spread there. Fewer spells take fewer, wider columns (`fit`).
 */
const CARD_MIN_WIDTH = 165;
const MAX_COLUMNS = 3;
/** A mix recipe's narrowest width on a page: four a row on a wide page. */
const RECIPE_MIN_WIDTH = 125;

/**
 * Every spell, ready or not, as an open book over the fight (DESIGN.md §7, Spellbook): compact cards
 * that still take paint and cast, then every mix recipe and the legend, page after page, then what Paint Mastery's stats do. ← → and
 * PageUp PageDown turn the pages; Tab and Escape close it.
 */
export function Spellbook({
  spells,
  recipes,
  mastery,
  unavailableOnly,
  onToggleUnavailableOnly,
  onClose,
}: SpellbookProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLElement>(null);
  const shown = unavailableOnly ? spells.filter((s) => s.status !== 'ready') : spells;
  const { autoCast, pool } = useWorkbench();

  // Move focus into the book, keep Shift+Tab inside it, and hand focus back on close.
  // Tab closes the book, as it opens it in a fight (DESIGN.md §6.7); the book turns its own pages.
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    sheetRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Handled here, so the global back action doesn't also leave the battle.
        e.preventDefault();
        onClose();
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key !== 'Tab' || !sheetRef.current) return;
      if (!e.shiftKey) {
        e.preventDefault();
        // The Tab that opened the book, still held, doesn't close it again.
        if (!e.repeat) onClose();
        return;
      }
      // Only the open pages: a turning leaf and the measuring layer are inert.
      const focusable = [...sheetRef.current.querySelectorAll<HTMLElement>('button:not(:disabled)')].filter(
        (el) => !el.closest('[inert]'),
      );
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) return;
      const inside = sheetRef.current.contains(document.activeElement);
      if (document.activeElement === first || document.activeElement === sheetRef.current || !inside) {
        e.preventDefault();
        last.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener?.isConnected) opener.focus();
    };
  }, [onClose]);

  const blocks: BookBlock<ReactNode>[] = [];
  if (shown.length === 0) {
    blocks.push({ kind: 'item', key: 'all-ready', node: <p className="muted spellbook-empty">{t('book.allReady')}</p> });
  } else {
    blocks.push({
      kind: 'grid',
      key: 'spells',
      className: 'spellbook-grid',
      label: t('book.title'),
      minWidth: CARD_MIN_WIDTH,
      maxColumns: MAX_COLUMNS,
      // The fewest columns that keep it all on one spread, so a short book fills both pages.
      fit: true,
      items: shown.map((spell) => ({ key: spell.attack.id, node: <SpellCard spell={spell} compact /> })),
    });
  }
  blocks.push({ kind: 'item', key: 'mixes', keepWithNext: true, node: <h4 className="book-heading">{t('book.mixes')}</h4> });
  // Primary mixes, then White/Black/Gold mixes, then the Tertiary ones, a hairline between groups.
  groupRecipes(recipes).forEach((group, i) => {
    if (i > 0) blocks.push({ kind: 'item', key: `rule-${i}`, keepWithNext: true, node: <hr className="recipe-rule" /> });
    blocks.push({
      kind: 'grid',
      key: `mixes-${i}`,
      className: 'recipe-list',
      label: t('book.mixes'),
      minWidth: RECIPE_MIN_WIDTH,
      items: group.map(({ inputs: [a, b], output }) => {
        const text = recipeText({ inputs: [a, b], output });
        return {
          key: `${a}+${b}`,
          // The two paints as drops, then what they make by name; the whole recipe in words for screen
          // readers and on hover. Short, so four fit a page row.
          node: (
            <span className="recipe" title={text}>
              <span className="recipe-drops" aria-hidden="true">
                <PaintDrop color={a} size={16} /> + <PaintDrop color={b} size={16} /> → <PaintDrop color={output} size={16} />
              </span>
              <span className="recipe-text" aria-hidden="true">
                {colorName(output)}
              </span>
              <span className="sr-only">{text}</span>
            </span>
          ),
        };
      }),
    });
  });
  blocks.push({
    kind: 'item',
    key: 'legend',
    node: (
      <p className="spellbook-legend muted">
        {autoCast ? t('book.legendAuto') : t('book.legendManual')}{' '}
        {tRich('book.legendMix', { tag: <span className="legend-craftable">⚗ {t('book.mixFirstTag')}</span> })}
        {pool.includes('rainbow') && ` ${t('book.legendRainbow')}`}
      </p>
    ),
  });
  if (mastery) blocks.push(...masteryBlocks(mastery));

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <section className="spellbook" ref={sheetRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <Book
          blocks={blocks}
          resetKey={unavailableOnly ? 'unavailable' : 'all'}
          documentKeys
          leftHead={
            <h3 id={titleId} className="spellbook-title">
              <span aria-hidden="true">📖</span> {t('book.title')}
            </h3>
          }
          rightHead={
            <div className="spellbook-tools">
              <button
                type="button"
                className={`toggle${unavailableOnly ? ' on' : ''}`}
                aria-pressed={unavailableOnly}
                onClick={onToggleUnavailableOnly}
              >
                {t('book.unavailableOnly')}
              </button>
              <button type="button" className="icon-btn" aria-label={t('book.close')} onClick={onClose}>
                ✕
              </button>
            </div>
          }
        />
      </section>
    </>
  );
}
