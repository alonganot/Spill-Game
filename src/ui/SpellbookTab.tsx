import { MIX_RECIPES } from '../data/colors';
import { paintUnlockFloor, type CollectablePaint } from '../data/floors';
import { upgradeAttack, type AttackDefinition, type MixRecipe, type RunTally } from '../engine';
import { formatNumber, t } from '../i18n';
import { spellsByFloor, spellUnlockFloor } from './journalGroups';
import { groupRecipes, recipeText } from './format';
import { spellName } from './names';
import { PaintCollection } from './PaintCollection';
import { PaintDrop } from './PaintDrop';
import { CostDrops, EffectLine, SpellName } from './SpellUpgrade';

const SPELLS = spellsByFloor();
const RECIPE_GROUPS = groupRecipes(MIX_RECIPES);

interface SpellbookTabProps extends Pick<RunTally, 'casts' | 'mixes'> {
  highestFloorCleared: number;
}

/**
 * The Journal's Spellbook tab (RULES.md §4, Journal; DESIGN.md §7): the paint collection, then every mix
 * and spell with the Floor it needs and how often it was used. One whose Floor isn't cleared yet, and
 * never used (a character's own dice can bring one early), is a blank card with a lock.
 */
export function SpellbookTab({ casts, mixes, highestFloorCleared }: SpellbookTabProps) {
  return (
    <>
      <p className="muted journal-intro">{t('spells.since')}</p>
      <PaintCollection highestFloorCleared={highestFloorCleared} />

      <section className="journal-panel" aria-labelledby="journal-mixes-title">
        <h3 id="journal-mixes-title">{t('book.mixes')}</h3>
        {RECIPE_GROUPS.map((group) => (
          <ul key={group[0]!.output} className="journal-grid journal-recipes" aria-labelledby="journal-mixes-title">
            {group.map((recipe) => (
              <li key={recipe.output}>
                {hidden(paintUnlockFloor(recipe.output as CollectablePaint), mixes[recipe.output] ?? 0, highestFloorCleared) ? (
                  <LockedEntry floor={paintUnlockFloor(recipe.output as CollectablePaint)} />
                ) : (
                  <RecipeEntry recipe={recipe} mixed={mixes[recipe.output] ?? 0} highestFloorCleared={highestFloorCleared} />
                )}
              </li>
            ))}
          </ul>
        ))}
      </section>

      <section className="journal-panel" aria-labelledby="journal-spells-title">
        <h3 id="journal-spells-title">{t('spells.title')}</h3>
        <ul className="journal-grid">
          {SPELLS.map((attack) => (
            <li key={attack.id}>
              {hidden(spellUnlockFloor(attack), casts[attack.id] ?? 0, highestFloorCleared) ? (
                <LockedEntry floor={spellUnlockFloor(attack)} />
              ) : (
                <SpellEntry attack={attack} casts={casts[attack.id] ?? 0} highestFloorCleared={highestFloorCleared} />
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** Whether a spell or mix stays hidden: its Floor isn't cleared yet, and it was never cast or mixed. */
function hidden(floor: number, used: number, highestFloorCleared: number): boolean {
  return floor > highestFloorCleared && used === 0;
}

/** A spell or mix still locked: a blank card with a lock in the middle. Screen readers hear the Floor that opens it. */
function LockedEntry({ floor }: { floor: number }) {
  return (
    <article className="journal-card journal-locked" aria-label={t('spells.lockedCard', { floor })}>
      <span className="journal-lock" aria-hidden="true">
        🔒
      </span>
    </article>
  );
}

/** A spell to read, not to cast: the fight's `SpellCard` needs a workbench. */
function SpellEntry({ attack, casts, highestFloorCleared }: { attack: AttackDefinition; casts: number; highestFloorCleared: number }) {
  const plus = upgradeAttack(attack);
  return (
    <article className="journal-card" aria-label={spellName(attack)}>
      <div className="journal-card-head">
        <h4>
          <SpellName attack={attack} className="spell-entry-name" />
        </h4>
        <CostDrops cost={attack.cost} size={20} />
      </div>
      <EffectLine effects={attack.effects} className="spell-entry-fx" />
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
