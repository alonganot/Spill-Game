import type { ReactNode } from 'react';
import { SKIN_TIERS, SKINS, skinId, type SkinId, type SkinOwner, type SkinTier, type SkinVfx } from '../data/cosmetics';
import type { SpriteSheet } from '../data/sprites';
import { t } from '../i18n';
import { ChromaAmount, formatChroma } from './ChromaIcon';
import { equippedSkin, isSkinOwned, type MetaSave } from './metaSave';
import { skinName } from './names';
import { tRich } from './rich';
import { PixelSprite } from './PixelSprite';
import { SkinFx } from './SkinFx';
import { VaultOption, VaultOptions, type VaultQuestion } from './VaultLayout';

/** A sprite in a skin, with its effect: the stage's star and the option cards' art. */
export function SkinSprite({ sprite, vfx, size }: { sprite: SpriteSheet<'idle'>; vfx: SkinVfx; size: number }) {
  return (
    <span className="skinned">
      <PixelSprite sprite={sprite} frame="idle" size={size} label="" />
      <SkinFx vfx={vfx} size={size} />
    </span>
  );
}

/** "Tier 2: Empowered". */
export function tierLabel(tier: SkinTier): string {
  return t('vault.tierLabel', { tier, kind: t(`skinTier.${tier}`) });
}

interface SkinOptionsProps {
  meta: MetaSave;
  owner: SkinOwner;
  /** The skin on the stage, or null for the default look. */
  preview: SkinId | null;
  onPreview: (id: SkinId | null) => void;
  /** The owner's small sprite in a skin (null: the default look). */
  art: (skin: SkinId | null) => ReactNode;
}

/** The Wardrobe: Default and the three skins; pressing one previews it on the stage. */
export function SkinOptions({ meta, owner, preview, onPreview, art }: SkinOptionsProps) {
  const worn = equippedSkin(meta, owner);
  const status = (id: SkinId | null): { node: ReactNode; text: string } => {
    if (id === worn) return { node: <span className="vault-worn">✓ {t('vault.equipped')}</span>, text: t('vault.equipped') };
    if (id === null || isSkinOwned(meta, id)) return { node: t('vault.owned'), text: t('vault.owned') };
    return { node: <ChromaAmount amount={SKINS[id].price} />, text: formatChroma(SKINS[id].price) };
  };
  const options: { id: SkinId | null; kicker: string; name: string }[] = [
    { id: null, kicker: t('vault.defaultKicker'), name: t('vault.default') },
    ...SKIN_TIERS.map((tier) => ({ id: skinId(owner, tier), kicker: tierLabel(tier), name: skinName(skinId(owner, tier)) })),
  ];
  return (
    <VaultOptions title={t('vault.wardrobe')} note={t('vault.wardrobeNote')}>
      {options.map(({ id, kicker, name }) => {
        const { node, text } = status(id);
        return (
          <VaultOption
            key={id ?? 'default'}
            selected={id === preview}
            worn={id === worn}
            locked={id !== null && !isSkinOwned(meta, id)}
            kicker={kicker}
            name={name}
            art={art(id)}
            status={node}
            label={t('vault.optionLabel', { name, status: text })}
            onSelect={() => onPreview(id)}
          />
        );
      })}
    </VaultOptions>
  );
}

interface SkinActionProps {
  meta: MetaSave;
  owner: SkinOwner;
  ownerName: string;
  ownerUnlocked: boolean;
  /** The owner's Essence unlock (button or reason), shown while it's locked. */
  ownerUnlock: ReactNode;
  preview: SkinId | null;
  onBuy: (id: SkinId) => void;
  onEquip: (id: SkinId | null) => void;
}

/**
 * The action bar for a character or pet: its Essence unlock while it's locked, then for the previewed look
 * **Equipped**, **Equip**, or **Unlock · price** in Chroma.
 */
export function SkinAction({ meta, owner, ownerName, ownerUnlocked, ownerUnlock, preview, onBuy, onEquip }: SkinActionProps) {
  if (!ownerUnlocked) {
    return (
      <>
        {ownerUnlock}
        {preview !== null && <p className="muted small vault-action-note">{t('vault.ownerFirst', { name: ownerName })}</p>}
      </>
    );
  }
  if (preview === equippedSkin(meta, owner)) {
    // A button that does nothing, not a tag: the Equip button turns into it, so keyboard focus stays put.
    return (
      <button type="button" className="btn vault-equipped" aria-disabled="true" data-sfx="none">
        ✓ {t('vault.equipped')}
      </button>
    );
  }
  if (preview === null || isSkinOwned(meta, preview)) {
    return (
      <button type="button" className="btn btn-primary vault-equip" onClick={() => onEquip(preview)}>
        {t('vault.equip')}
      </button>
    );
  }
  const { price } = SKINS[preview];
  const affordable = meta.chroma >= price;
  return (
    <button type="button" className="btn btn-buy" disabled={!affordable} onClick={() => onBuy(preview)}>
      <span>{tRich('vault.buyButton', { price: <ChromaAmount amount={price} /> })}</span>
      {!affordable && <span className="buy-reason">{t('vault.notEnoughChroma')}</span>}
    </button>
  );
}

/** Asks before spending Chroma on a skin. */
export function askSkin(meta: MetaSave, skin: SkinId, onAsk: (q: VaultQuestion) => void, buy: () => void): void {
  const { price } = SKINS[skin];
  onAsk({
    title: t('vault.buySkinTitle', { name: skinName(skin) }),
    body: t('vault.buySkinBody', { chroma: formatChroma(meta.chroma - price) }),
    confirmLabel: tRich('vault.buyButton', { price: <ChromaAmount amount={price} /> }),
    confirm: buy,
  });
}
