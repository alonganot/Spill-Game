import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { GemReviveButton, isDeliberate } from './GemReviveButton';

describe('the Gem revive button', () => {
  it("ignores a tap that was meant to skip the enemies' turn", () => {
    expect(isDeliberate(null, 1000)).toBe(false);
    expect(isDeliberate(1000, 1000)).toBe(false);
    expect(isDeliberate(1000, 1499)).toBe(false);
    expect(isDeliberate(1000, 1500)).toBe(true);
  });

  it('shows the HP as a heart and the balance as the gem, with words for screen readers', () => {
    const html = renderToStaticMarkup(createElement(GemReviveButton, { hp: 6, gems: 240, paid: false, onRevive: () => undefined }));
    expect(html).toContain('❤ 6</span>');
    expect(html).toContain('Spend 10 Gems: revive with 6 HP');
    expect(html).toMatch(/You have <span class="gem-amount">.*240 Gems/);
  });
});
