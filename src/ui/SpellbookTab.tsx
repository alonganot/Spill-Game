import { MIX_RECIPES } from '../data/colors';
import { paintUnlockFloor, type CollectablePaint } from '../data/floors';
import { upgradeAttack, type AttackDefinition, type MixRecipe, type RunTally } from '../engine';
import { formatNumber, t } from '../i18n';
import { spellsByFloor, spellUnlockFloor } from './codexGroups';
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
 * The Codex's Spellbook tab (RULES.md §4, Codex; DESIGN.md §7): every spell and mix, readable from
 * the start, with the Floor it needs and how often it was used, then the paint collection.
 */
export function SpellbookTab({ casts, mixes, highestFloorCleared }: SpellbookTabProps) {
  return (
    <>
      <p className="muted codex-intro">{t('spells.since')}</p>
      <section className="codex-panel" aria-labelledby="codex-spells-title">
        <h3 id="codex-spells-title">{t('spells.title')}</h3>
        <ul className="codex-grid">
          {SPELLS.map((attack) => (
            <li key={attack.id}>
              <SpellEntry attack={attack} casts={casts[attack.id] ?? 0} highestFloorCleared={highestFloorCleared} />
            </li>
          ))}
        </ul>
      </section>

      <section className="codex-panel" aria-labelledby="codex-mixes-title">
        <h3 id="codex-mixes-title">{t('book.mixes')}</h3>
        {RECIPE_GROUPS.map((group) => (
          <ul key={group[0]!.output} className="codex-grid codex-recipes" aria-labelledby="codex-mixes-title">
            {group.map((recipe) => (
              <li key={recipe.output}>
                <RecipeEntry recipe={recipe} mixed={mixes[recipe.output] ?? 0} highestFloorCleared={highestFloorCleared} />
              </li>
            ))}
          </ul>
        ))}
      </section>

      <PaintCollection highestFloorCleared={highestFloorCleared} />
    </>
  );
}

/** A spell to read, not to cast: the fight's `SpellCard` needs a workbench. */
function SpellEntry({ attack, casts, highestFloorCleared }: { attack: AttackDefinition; casts: number; highestFloorCleared: number }) {
  const plus = upgradeAttack(attack);
  return (
    <article className="codex-card" aria-label={spellName(attack)}>
      <div className="codex-card-head">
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
      <p className="codex-card-foot">
        <UnlockFloor floor={spellUnlockFloor(attack)} highestFloorCleared={highestFloorCleared} />
        <span>{t('spells.casts', { amount: formatNumber(casts) })}</span>
      </p>
    </article>
  );
}

function RecipeEntry({ recipe, mixed, highestFloorCleared }: { recipe: MixRecipe; mixed: number; highestFloorCleared: number }) {
  const { inputs, output } = recipe;
  return (
    <div className="codex-card">
      <span className="recipe-drops" aria-hidden="true">
        <PaintDrop color={inputs[0]} size={20} /> + <PaintDrop color={inputs[1]} size={20} /> → <PaintDrop color={output} size={20} />
      </span>
      <span className="codex-recipe-text">{recipeText(recipe)}</span>
      <p className="codex-card-foot">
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
  return <span className="codex-open">{floor === 0 ? t('spells.start') : t('spells.unlocked', { floor })}</span>;
}
