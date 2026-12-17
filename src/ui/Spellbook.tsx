import { useEffect, useId, useRef } from 'react';
import type { AttackDefinition, Color, MixRecipe } from '../engine';
import { PaintDrop } from './PaintDrop';
import { t } from '../i18n';
import { castNote, groupRecipes, recipeText, spellTip } from './format';
import { colorName, spellName } from './names';
import { tRich } from './rich';
import { EffectLine, SpellName } from './SpellUpgrade';
import { FrameGems, KeyHint } from './components';
import { Tip } from './Tooltip';
import { costSlots } from './staging';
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
}

/**
 * A spell with one slot per color it costs. Drag colors onto it (or tap an
 * empty slot to fill it from the bowl or pool), then Cast once every slot is
 * full. With Auto-cast on there's no Cast button: it casts itself when full.
 */
export function SpellCard({ spell, cursorAt = null }: SpellCardProps) {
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
  const slots = fillSlots(costSlots(attack.cost), staged, wb.pool);
  const ready = staged.length > 0 && slots.every((slot) => slot.chip !== undefined);
  const locked = status === 'locked';
  const hint = () => status === 'craftable' && wb.hint(attack.id);
  // Only on castable cards: a locked spell in the Spellbook needs no warning yet.
  const check = locked ? null : wb.castCheck(attack);

  return (
    <div
      ref={cardRef}
      className={`attack attack-${status}${selected ? ' attack-selected' : ''}${ready ? ' attack-charged' : ''}${attack.upgraded ? ' chroma-aura' : ''}${wb.dropClass(target)}`}
      data-drop={locked ? undefined : target}
      data-tutorial={`spell:${attack.id}`}
      onPointerEnter={hint}
      onPointerLeave={() => wb.hint(null)}
      onClick={() => {
        // Tapping the card with a lifted chip drops it here.
        if (wb.selectedChip !== null && !locked) wb.placeSelected({ kind: 'spell', attackId: attack.id });
      }}
    >
      <div className="attack-head">
        <Tip text={spellTip(attack, status, wb.status, plan)} className="attack-name-tip" focusable>
          <SpellName attack={attack} />
        </Tip>
        {status === 'craftable' && plan && (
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
        )}
      </div>
      <EffectLine effects={attack.effects} base={attack.baseEffects} />
      {check && (
        <p className={`attack-note attack-note-${check.kind}`} role="note">
          {castNote(check)}
        </p>
      )}
      <div className="attack-foot">
        <span className="cost-slots" role="group" aria-label={t('spell.costGroup', { name })}>
          {slots.map((slot, i) =>
            slot.chip !== undefined ? (
              <SlotChip key={i} chip={slot.chip} where={name} />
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
                    : t('spell.emptySlotMix', { color: colorName(slot.color) })
                }
                title={wb.pool.includes(slot.color) ? undefined : t('spell.mixColorFirst', { color: colorName(slot.color) })}
              >
                {/* A faded drop of the color this slot wants. */}
                <span className="slot-ghost" aria-hidden="true">
                  <PaintDrop color={slot.color} size={18} />
                </span>
              </button>
            ),
          )}
        </span>
        {selected && <KeyHint label={t('key.enter')} />}
        {!wb.autoCast && (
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
        )}
      </div>
    </div>
  );
}

/** Matches staged chips to a spell's slots by color, in slot order. */
function fillSlots(colors: readonly Color[], staged: readonly number[], pool: readonly Color[]) {
  const slots: { color: Color; chip?: number }[] = colors.map((color) => ({ color }));
  for (const chip of staged) {
    const slot = slots.find((s) => s.chip === undefined && s.color === pool[chip]);
    if (slot) slot.chip = chip;
  }
  return slots;
}


interface SpellbookProps {
  spells: readonly Spell[];
  /** Every mix recipe, listed under the spells. */
  recipes: readonly MixRecipe[];
  unavailableOnly: boolean;
  onToggleUnavailableOnly: () => void;
  onClose: () => void;
}

/** How far an arrow key scrolls the Spellbook, in px. */
const SCROLL_STEP = 80;

/** Every spell, ready or not, in a sheet that slides up over the spell area. */
export function Spellbook({
  spells,
  recipes,
  unavailableOnly,
  onToggleUnavailableOnly,
  onClose,
}: SpellbookProps) {
  const titleId = useId();
  const sheetRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const shown = unavailableOnly ? spells.filter((s) => s.status !== 'ready') : spells;
  const { autoCast } = useWorkbench();

  // Move focus into the sheet, keep Shift+Tab inside it, and hand focus back on close.
  // Tab closes the book, as it opens it in a fight, and the arrows scroll it (DESIGN.md §6.7).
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
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey) {
        e.preventDefault();
        bodyRef.current?.scrollBy({ top: e.key === 'ArrowDown' ? SCROLL_STEP : -SCROLL_STEP });
        return;
      }
      if (e.key !== 'Tab' || !sheetRef.current) return;
      if (!e.shiftKey) {
        e.preventDefault();
        // The Tab that opened the book, still held, doesn't close it again.
        if (!e.repeat) onClose();
        return;
      }
      const focusable = [...sheetRef.current.querySelectorAll<HTMLElement>('button:not(:disabled)')];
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

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <section
        className="spellbook ornate-frame"
        ref={sheetRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <FrameGems />
        <div className="spellbook-head">
          <h3 id={titleId}>
            <span aria-hidden="true">📖</span> {t('book.title')}
          </h3>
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
        {/* Only the spells, mixes, and legend scroll; the title and buttons above stay put. */}
        <div className="spellbook-body" ref={bodyRef}>
        {shown.length === 0 ? (
          <p className="muted spellbook-empty">{t('book.allReady')}</p>
        ) : (
          <div className="attacks spellbook-grid">
            {shown.map((spell) => (
              <SpellCard key={spell.attack.id} spell={spell} />
            ))}
          </div>
        )}
        <h4 className="recipe-head">{t('book.mixes')}</h4>
        {/* Primary mixes, then White/Black/Gold mixes, then the Tertiary ones, each its own list. */}
        {groupRecipes(recipes).map((group) => (
          <ul key={group[0]!.output} className="recipe-list">
            {group.map(({ inputs: [a, b], output }) => (
              <li key={`${a}+${b}`} className="recipe">
                <span className="recipe-drops" aria-hidden="true">
                  <PaintDrop color={a} size={20} /> + <PaintDrop color={b} size={20} /> → <PaintDrop color={output} size={20} />
                </span>
                <span className="recipe-text">{recipeText({ inputs: [a, b], output })}</span>
              </li>
            ))}
          </ul>
        ))}
        <p className="spellbook-legend muted">
          {autoCast ? t('book.legendAuto') : t('book.legendManual')}{' '}
          {tRich('book.legendMix', { tag: <span className="legend-craftable">⚗ {t('book.mixFirstTag')}</span> })}
        </p>
        </div>
      </section>
    </>
  );
}
