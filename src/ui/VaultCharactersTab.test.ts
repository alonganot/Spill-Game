import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CHARACTER_ORDER, type CharacterId } from '../data/characters';
import { DEFAULT_META, type MetaSave } from './metaSave';
import { VaultCharactersTab } from './VaultCharactersTab';

const noop = () => {};
const render = (selected: CharacterId, patch: Partial<MetaSave> = {}) =>
  renderToStaticMarkup(
    createElement(VaultCharactersTab, { meta: { ...DEFAULT_META, ...patch }, selected, onSelect: noop, onAsk: noop, onUnlock: noop, onBuySkin: noop, onEquipSkin: noop }),
  );

describe('VaultCharactersTab', () => {
  it('shows two tiers, then the Spillmaster alone in the Mythic row', () => {
    const [, tier1, rest] = render('apprentice').split('<section')[1]!.split('vault-tile-group"');
    const [tier2, tier3] = rest!.split('vault-mythic-row');
    const tiles = (html: string) => html.split('class="vault-tile ').length - 1 + (html.split('class="vault-tile"').length - 1);
    expect(tier3).toContain('aria-label="Spillmaster, locked. Tier III • Mythic"');
    expect(tier3).toContain('Spillmaster');
    expect([tier1, tier2, tier3].map((html) => tiles(html!))).toEqual([5, 4, 1]);
    expect(CHARACTER_ORDER).toHaveLength(10);
  });

  it('his row and panel are dull until he can be bought, then lit', () => {
    const states: [Partial<MetaSave>, string, boolean][] = [
      [{ highestFloorCleared: 9, essence: 20000 }, 'Floor 10 · 20,000', false],
      [{ highestFloorCleared: 10, essence: 19999 }, '🔒 20,000', false],
      [{ highestFloorCleared: 10, essence: 20000 }, 'Ready to unlock · 20,000', true],
      [{ highestFloorCleared: 10, unlocked: ['apprentice', 'spillmaster'] }, 'Unlocked', true],
    ];
    for (const [patch, status, lit] of states) {
      const html = render('spillmaster', patch).split('vault-mythic-row')[1]!;
      expect(html).toContain(status);
      expect(html.split(lit ? 'mythic-flow' : 'mythic-dull').length - 1, status).toBe(2);
      expect(html, status).not.toContain(lit ? 'mythic-dull' : 'mythic-flow');
    }
  });

  it('only he gets the Mythic panel', () => {
    expect(render('apprentice').split('<section')[2]).not.toContain('mythic');
    expect(render('spillmaster').split('<section')[2]).toContain('mythic-inspector');
  });

  it('gates him behind Floor 10, then his price, then sells his skins in his Wardrobe', () => {
    expect(render('spillmaster')).toContain('Floor 10');
    const open = render('spillmaster', { highestFloorCleared: 10, essence: 20000 });
    expect(open).toMatch(/20[,.]?000/);
    expect(open).not.toContain('disabled');
    const owned = render('spillmaster', { highestFloorCleared: 10, unlocked: ['apprentice', 'spillmaster'] });
    for (const html of [open, owned]) for (const text of ['Wardrobe', 'Neon Alchemist', 'Gilded Magus', 'Emerald Trickster']) expect(html).toContain(text);
    expect(owned).toContain('Equipped');
    const worn = render('spillmaster', { highestFloorCleared: 10, unlocked: ['apprentice', 'spillmaster'], ownedSkins: ['spillmaster.3'], equippedSkins: { spillmaster: 'spillmaster.3' } });
    expect(worn).toContain('skin-fx-stars');
  });
});
