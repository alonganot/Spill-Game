import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HERO_SKIN_SPRITES, HERO_SPRITES, PET_SKIN_SPRITES, PET_SPRITES, SKIN_FX_SPRITES } from '../data/sprites';
import { SKIN_ORDER, SKINS, type SkinId, type SkinVfx } from '../data/cosmetics';
import { LOCALES, setLocale } from '../i18n';
import { skinName } from './names';
import { DEFAULT_META, equipSkin, type MetaSave } from './metaSave';
import { SkinFx } from './SkinFx';
import { runCardData } from './runCard';
import { defaultRunConfig } from '../data/run';
import { createRun, createSeededRng } from '../engine';
import { heroSkin, petSkin } from './useSkins';

const wearing = (...ids: SkinId[]): MetaSave =>
  ids.reduce((meta, id) => equipSkin({ ...meta, ownedSkins: [...meta.ownedSkins, id] }, SKINS[id].owner, id), DEFAULT_META);

describe('skins in a run', () => {
  it('draws an equipped skin with its effect, and the default look without one', () => {
    const meta = wearing('warrior.2', 'hum.3', 'gilt.1');
    expect(heroSkin(meta, 'warrior')).toEqual({ sprite: HERO_SKIN_SPRITES.warrior[2], vfx: { kind: 'sparkle', strong: false } });
    expect(heroSkin(meta, 'tank')).toEqual({ sprite: HERO_SPRITES.tank, vfx: null });
    expect(petSkin(meta, 'gilt')).toEqual({ sprite: PET_SKIN_SPRITES.gilt[1], vfx: null });
    expect(petSkin(meta, 'quill')).toEqual({ sprite: PET_SPRITES.quill, vfx: null });
    const hum = petSkin(meta, 'hum', '#ff9229');
    expect(hum.vfx).toEqual({ kind: 'thunder', strong: true });
    expect(hum.sprite.frames).toBe(PET_SKIN_SPRITES.hum[3].frames);
    expect(hum.sprite.palette.F).toBe('#ff9229');
  });

  it('the run card carries the worn skins', () => {
    const { state: run } = createRun(defaultRunConfig(), createSeededRng(7));
    const data = { ...runCardData(run, { seed: 1, seeded: false, daily: null, characterId: 'warrior', floor: 1, skins: { hero: 'warrior.3', pet: null } }) };
    expect(data.skins).toEqual({ hero: 'warrior.3', pet: null });
    expect(runCardData(run, { seed: 1, seeded: false, daily: null, characterId: 'warrior', floor: 1 })).not.toHaveProperty('skins');
  });

  it('SkinFx draws its kind\'s particles: a few for Empowered, more for a Full Transformation, fewer on small sprites', () => {
    const render = (vfx: SkinVfx, size: number) => renderToStaticMarkup(createElement(SkinFx, { vfx, size }));
    expect(render(null, 176)).toBe('');
    const sparks = (html: string) => html.split('class="ov-p"').length - 1;
    const hearts = render({ kind: 'hearts', strong: false }, 176);
    expect(hearts).toContain('skin-fx skin-fx-hearts');
    expect(hearts).toContain('aria-hidden="true"');
    expect(sparks(hearts)).toBe(3);
    expect(render({ kind: 'thunder', strong: true }, 176)).toContain('skin-fx-thunder skin-fx-strong');
    expect(sparks(render({ kind: 'thunder', strong: true }, 176))).toBe(5);
    expect(sparks(render({ kind: 'lasers', strong: true }, 176))).toBe(3);
    expect(sparks(render({ kind: 'thunder', strong: true }, 44))).toBe(2);
  });

  it('skins wear at least 7 different effects, each with its particle sprite and motion', () => {
    const kinds = new Set(SKIN_ORDER.flatMap((s) => (s.vfx ? [s.vfx.kind] : [])));
    expect(kinds.size).toBeGreaterThanOrEqual(7);
    const css = readFileSync(new URL('./fx.css', import.meta.url), 'utf8');
    for (const kind of Object.keys(SKIN_FX_SPRITES)) expect(css, kind).toContain(`.skin-fx-${kind} {`);
    for (const s of SKIN_ORDER) if (s.vfx) expect(SKIN_FX_SPRITES[s.vfx.kind], s.id).toBeDefined();
  });

  it('the Journal and the tutorial keep the default look', () => {
    // They draw the plain sheets, never a worn skin.
    for (const file of ['CareerTab.tsx', 'EndlessBests.tsx', 'AchievementsTab.tsx', 'AchievementIcon.tsx', 'TutorialScreen.tsx']) {
      const source = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
      expect(source, file).not.toMatch(/SkinFx|useSkins|SkinSprite|equippedSkin/);
    }
  });
});

describe('skinName', () => {
  it('names every skin in every language', async () => {
    for (const { id: locale } of LOCALES) {
      await setLocale(locale);
      const names = SKIN_ORDER.map((s) => skinName(s.id));
      for (const [i, name] of names.entries()) expect(name, `${locale} ${SKIN_ORDER[i]!.id}`).not.toMatch(/^skin\./);
      expect(new Set(names).size, locale).toBe(SKIN_ORDER.length);
    }
    await setLocale('en');
    expect(skinName('warrior.3')).toBe('Blood Knight');
  });
});
