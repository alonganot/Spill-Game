import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { t } from '../i18n';
import { paintCollectionBlocks } from './PaintCollection';

const html = (key: string, cleared: number) => {
  const block = paintCollectionBlocks(cleared).find((b) => b.kind === 'item' && b.key === key);
  return renderToStaticMarkup(block?.kind === 'item' ? block.node : null);
};

describe('the Journal’s paint collection', () => {
  it('lists Rainbow last of 7 base paints, opened by Floor 10', () => {
    const rainbow = (cleared: number) => {
      const items = html('paints-base', cleared).split('<li').slice(1);
      expect(items).toHaveLength(7);
      return items[6]!;
    };
    expect(rainbow(9)).toContain('paint-item locked');
    expect(rainbow(9)).toContain(t('achievements.paintLocked', { color: t('color.rainbow'), floor: 10 }));
    expect(rainbow(10)).toContain('paint-item unlocked');
    expect(rainbow(10)).toContain(t('achievements.paintUnlockedFloor', { color: t('color.rainbow'), floor: 10 }));
  });

  it('counts Rainbow: 22 paints, all open once every Floor is cleared', () => {
    expect(html('paints', 9)).toContain(t('achievements.count', { done: 21, total: 22 }));
    expect(html('paints', 10)).toContain(t('achievements.count', { done: 22, total: 22 }));
  });
});
