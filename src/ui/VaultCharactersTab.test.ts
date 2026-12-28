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
  it('shows every character in three tiers, the Spillmaster alone in Tier 3', () => {
    const [, tier1, tier2, tier3] = render('apprentice').split('<section')[1]!.split('vault-tile-group"');
    const tiles = (html: string) => html.split('class="vault-tile ').length - 1 + (html.split('class="vault-tile"').length - 1);
    expect(tier3).toContain('Tier 3');
    expect(tier3).toContain('Spillmaster');
    expect([tier1, tier2, tier3].map((html) => tiles(html!))).toEqual([5, 4, 1]);
    expect(CHARACTER_ORDER).toHaveLength(10);
  });

  it('gates him behind Floor 10, then his price, and shows no Wardrobe or Equip for him', () => {
    expect(render('spillmaster')).toContain('Floor 10');
    const open = render('spillmaster', { highestFloorCleared: 10, essence: 20000 });
    expect(open).toMatch(/20[,.]?000/);
    expect(open).not.toContain('disabled');
    const owned = render('spillmaster', { highestFloorCleared: 10, unlocked: ['apprentice', 'spillmaster'] });
    for (const html of [open, owned]) expect(html).not.toMatch(/Wardrobe|Equip/);
    expect(owned).toContain('character-selected-tag');
    expect(render('apprentice')).toContain('Wardrobe');
  });
});
