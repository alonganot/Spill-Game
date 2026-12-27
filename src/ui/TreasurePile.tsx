import { CHROMA_ICON, GEM_ICON } from '../data/sprites';
import { PixelSprite } from './PixelSprite';

/** A stone of the heap: 3 CSS px per sprite pixel. */
const STONE = 24;

/** The heap's rows from the top, for each tier: G a Gem, C a Chroma gem. The flat Gems carry it: a pointed Chroma gem never stands at the bottom. */
const BUNDLE_ROWS = [['G'], ['C', 'GG'], ['C', 'CG', 'GGG'], ['C', 'CG', 'GCG', 'GGGG']] as const;

/** A heap of what an offer gives, higher with each tier (1 to 4); decorative, so not a count. */
export function TreasurePile({ tier, bundle }: { tier: number; bundle: boolean }) {
  return (
    <div className="store-pile" aria-hidden="true">
      {BUNDLE_ROWS[tier - 1]!.map((row, i) => (
        <div key={i} className="store-pile-row">
          {[...row].map((stone, j) => (
            <PixelSprite key={j} sprite={bundle && stone === 'C' ? CHROMA_ICON : GEM_ICON} frame="gem" size={STONE} label="" />
          ))}
        </div>
      ))}
    </div>
  );
}
