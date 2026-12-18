import type { ReactNode } from 'react';
import { MIX_RECIPES } from '../data/colors';
import { paintUnlockFloor, type CollectablePaint } from '../data/floors';
import { upgradeAttack, type AttackDefinition, type MixRecipe, type RunTally } from '../engine';
import { formatNumber, t } from '../i18n';
import type { BookBlock } from './bookPages';
import { spellsByFloor, spellUnlockFloor } from './journalGroups';
import { groupRecipes, recipeText } from './format';
import { spellName } from './names';
import { paintCollectionBlocks } from './PaintCollection';
import { PaintDrop } from './PaintDrop';
import { CostDrops, EffectLine, SpellName } from './SpellUpgrade';

const SPELLS = spellsByFloor();
const RECIPE_GROUPS = groupRecipes(MIX_RECIPES);

/** A spell or mix card's narrowest width on a page, and the most a page row holds: two from 960px wide. */
const CARD_MIN_WIDTH = 180;
const MAX_COLUMNS = 2;

interface SpellbookTabProps extends Pick<RunTally, 'casts' | 'mixes'> {
  highestFloorCleared: number;
}

/**
 * The Journal's Spellbook tab (RULES.md §4, Journal; DESIGN.md §7): the paint collection, then every mix
 * and spell with the Floor it needs and how often it was used. One whose Floor isn't cleared yet, and
 * never used (a character's own dice can bring one early), is a blank card with a lock. Book blocks:
 * the note, the paints, then a heading and its cards for the mixes (one grid per group) and the spells.
 */
export function spellbookBlocks({ casts, mixes, highestFloorCleared }: SpellbookTabProps): BookBlock<ReactNode>[] {
  const heading = (key: string, text: string): BookBlock<ReactNode> => ({
    kind: 'item',
    key,
    keepWithNext: true,
    node: <h3 className="book-heading">{text}</h3>,
  });
  return [
    { kind: 'item', key: 'intro', node: <p className="muted journal-intro">{t('spells.since')}</p> },
    ...paintCollectionBlocks(highestFloorCleared),
    heading('mixes', t('book.mixes')),
    ...RECIPE_GROUPS.map(
      (group, i): BookBlock<ReactNode> => ({
        kind: 'grid',
        key: `mixes-${i}`,
        className: 'journal-recipes',
        label: t('book.mixes'),
        minWidth: CARD_MIN_WIDTH,
        maxColumns: MAX_COLUMNS,
        items: group.map((recipe) => {
          const floor = paintUnlockFloor(recipe.output as CollectablePaint);
          const mixed = mixes[recipe.output] ?? 0;
          return {
            key: recipe.output,
            node: hidden(floor, mixed, highestFloorCleared) ? (
              <LockedEntry floor={floor} />
            ) : (
              <RecipeEntry recipe={recipe} mixed={mixed} highestFloorCleared={highestFloorCleared} />
            ),
          };
        }),
      }),
    ),
    heading('spells', t('spells.title')),
    {
      kind: 'grid',
      key: 'spells',
      className: 'journal-spells',
      label: t('spells.title'),
      minWidth: CARD_MIN_WIDTH,
      maxColumns: MAX_COLUMNS,
      items: SPELLS.map((attack) => {
        const used = casts[attack.id] ?? 0;
        return {
          key: attack.id,
          node: hidden(spellUnlockFloor(attack), used, highestFloorCleared) ? (
            <LockedEntry floor={spellUnlockFloor(attack)} />
          ) : (
            <SpellEntry attack={attack} casts={used} highestFloorCleared={highestFloorCleared} />
          ),
        };
      }),
    },
  ];
}

/** Whether a spell or mix stays hidden: its Floor isn't cleared yet, and it was never cast or mixed. */
function hidden(floor: number, used: number, highestFloorCleared: number): boolean {
  return floor > highestFloorCleared && used === 0;
}

/** A spell or mix still locked: a blank card with a lock in the middle. Screen readers hear only the Floor that opens it. */
function LockedEntry({ floor }: { floor: number }) {
  return (
    <article className="journal-card journal-locked" aria-label={t('spells.lockedCard', { floor })}>
      <span className="journal-lock" aria-hidden="true">
        🔒
      </span>
    </article>
  );
}

/**
 * A spell to read, not to cast (the fight's `SpellCard` needs a workbench), in the mockup's compact
 * layout: name and effects on the left, cost drops on the right, the `+` form and the foot under them.
 */
function SpellEntry({ attack, casts, highestFloorCleared }: { attack: AttackDefinition; casts: number; highestFloorCleared: number }) {
  const plus = upgradeAttack(attack);
  return (
    <article className="journal-card spell-entry" aria-label={spellName(attack)}>
      <div className="spell-entry-top">
        <div className="spell-entry-main">
          <h4>
            <SpellName attack={attack} className="spell-entry-name" />
          </h4>
          <EffectLine effects={attack.effects} className="spell-entry-fx" />
        </div>
        <CostDrops cost={attack.cost} size={24} />
      </div>
      <span className="spell-entry-plus">
        <span className="plus-badge" aria-hidden="true">
          +
        </span>
        <span className="sr-only">{spellName(plus)}</span>
        <EffectLine effects={plus.effects} base={attack.effects} className="spell-entry-fx" />
      </span>
      <p className="journal-card-foot">
        <UnlockFloor floor={spellUnlockFloor(attack)} highestFloorCleared={highestFloorCleared} />
        <span>{t('spells.casts', { amount: formatNumber(casts) })}</span>
      </p>
    </article>
  );
}

function RecipeEntry({ recipe, mixed, highestFloorCleared }: { recipe: MixRecipe; mixed: number; highestFloorCleared: number }) {
  const { inputs, output } = recipe;
  return (
    <div className="journal-card">
      <span className="recipe-drops" aria-hidden="true">
        <PaintDrop color={inputs[0]} size={20} /> + <PaintDrop color={inputs[1]} size={20} /> → <PaintDrop color={output} size={20} />
      </span>
      <span className="journal-recipe-text">{recipeText(recipe)}</span>
      <p className="journal-card-foot">
        <UnlockFloor floor={paintUnlockFloor(output as CollectablePaint)} highestFloorCleared={highestFloorCleared} />
        <span>{t('spells.mixed', { amount: formatNumber(mixed) })}</span>
      </p>
    </div>
  );
}

/** When a spell or mix opens: from the start, with a Floor already cleared, or still to clear. */
function UnlockFloor({ floor, highestFloorCleared }: { floor: number; highestFloorCleared: number }) {
  if (floor > highestFloorCleared) {
    return (
      <span>
        <span aria-hidden="true">🔒 </span>
        {t('spells.locked', { floor })}
      </span>
    );
  }
  return <span className="journal-open">{floor === 0 ? t('spells.start') : t('spells.unlocked', { floor })}</span>;
}
