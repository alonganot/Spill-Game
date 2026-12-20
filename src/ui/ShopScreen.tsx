import { useState, type ReactNode } from 'react';
import {
  capUpgradePrice,
  draftRepaintPrice,
  paintTier,
  runShopPrice,
  targetedUpgradePrice,
  upgradableSpells,
  type AttackDefinition,
  type Color,
  type RunAction,
  type RunConfig,
  type RunState,
} from '../engine';
import { t } from '../i18n';
import { GoldPrice } from './CoinIcon';
import { ConfirmDialog } from './ConfirmDialog';
import { tRich } from './rich';
import { brushEffect, brushName, colorName, dieName } from './names';
import { BrushIcon } from './BrushRow';
import { DieFaces } from './DieFaces';
import { PaintDrop } from './PaintDrop';
import { RarityBadge } from './RarityBadge';
import { canPaintSomewhere, RepaintDialog } from './RepaintDialog';
import { SpellPicker, UpgradePreview } from './SpellUpgrade';

interface ShopScreenProps {
  run: RunState;
  config: RunConfig;
  onAction: (action: RunAction) => void;
}

export function ShopScreen({ run, config, onAction }: ShopScreenProps) {
  // Every price as the engine charges it: Haggler's Brush lowers them all (RULES.md §4, Brushes).
  const price = (base: number) => runShopPrice(run, config, base);
  const { healAmount, draftRepaintChoices } = config.economy.shop;
  const healPrice = price(config.economy.shop.healPrice);
  const draftRepaint = draftRepaintPrice(run, config);
  const spotlightRepaintPrice = price(config.economy.shop.spotlightRepaintPrice);
  const brushPrice = price(config.economy.shop.brushPrice);
  const {
    spotlight: spotlightColor,
    spotlightSold: spotlightRepaintSold,
    draftSold: draftRepaintSold,
    draftChoices: draftPaints,
  } = run.shopRepaint;
  const tierOf = (c: Color) => paintTier(c, config);
  // The Spotlight repaint dialog is open. (A Draft's opens by itself while its paints wait.)
  const [repainting, setRepainting] = useState(false);
  const cap = capUpgradePrice(run, config);
  const slotsFull = run.dice.length >= run.diceCap;
  const capMaxed = run.diceCap >= config.maxDiceCap;
  const fullHp = run.hp >= run.maxHp;
  // With every slot full, buying a die means picking one of yours to replace.
  const [swapping, setSwapping] = useState<number | null>(null);
  const [replaced, setReplaced] = useState<number | null>(null);
  const swapOffer = swapping === null ? undefined : run.shopStock[swapping];
  // Targeted Upgrade: the picker is open, and the spell picked in it.
  const [targeting, setTargeting] = useState(false);
  const [targeted, setTargeted] = useState<string | null>(null);
  const [drafted, setDrafted] = useState<string | null>(null);

  const spotlightPrice = price(config.economy.shop.spotlightPrice);
  const draftPrice = price(config.economy.shop.draftPrice);
  const targetedPrice = targetedUpgradePrice(run, config);
  const upgradable = upgradableSpells(run, config);
  const spell = (id: string | null) => (id === null ? undefined : config.battle.attacks.find((a) => a.id === id));
  const { spotlightSold, draftSold, targetedSold, draftChoices } = run.shopUpgrades;
  const spotlight = spell(run.shopUpgrades.spotlight);
  const spotlightLeft = spotlight !== undefined && upgradable.some((a) => a.id === spotlight.id);
  const priceReason = (sold: boolean, price: number) => (sold ? t('shop.sold') : run.gold < price ? t('shop.notEnoughGold') : null);

  function closeTargeted() {
    setTargeting(false);
    setTargeted(null);
  }

  function closeSwap() {
    setSwapping(null);
    setReplaced(null);
  }

  return (
    <>
      <section className="panel shop" data-tutorial="shop">
        <div className="section-head shop-head">
          <h2>{t('shop.title')}</h2>
          {/* On the map, the next stop is chosen there; the tutorial's fixed list says which fight is next. */}
          {!run.route && <span className="muted">{t('shop.next', { fight: run.stageIndex + 2 })}</span>}
        </div>

        {/* On desktop: what's for sale on the left, your dice on the right. On phones the columns vanish. */}
        <div className="shop-columns">
        <div className="shop-col">
        <h3 className="subhead">{t('shop.diceForSale')}</h3>
        <ul className="shop-list" data-tutorial="shop-dice">
          {run.shopStock.map((offer, i) => {
            const reason = priceReason(offer.sold, price(offer.price));
            return (
              <li key={i} className="shop-item">
                <span className="item-main">
                  <span className="item-title">{t('die.title', { name: dieName(offer.die) })}</span>
                  <DieFaces die={offer.die} />
                </span>
                <BuyButton
                  label={offer.sold ? t('shop.sold') : <GoldPrice amount={price(offer.price)} />}
                  reason={reason}
                  note={reason === null && slotsFull ? t('shop.swapDie') : undefined}
                  onClick={() => (slotsFull ? setSwapping(i) : onAction({ type: 'buyDie', offerIndex: i }))}
                />
              </li>
            );
          })}
        </ul>

        <h3 className="subhead">{t('shop.services')}</h3>
        <ul className="shop-list shop-services" data-tutorial="shop-services">
          <li className="shop-item">
            <span className="item-main">
              <span className="item-title">{t('shop.heal', { amount: healAmount })}</span>
              <span className="muted small">{t('shop.hp', { hp: run.hp, max: run.maxHp })}</span>
            </span>
            <BuyButton
              label={<GoldPrice amount={healPrice} />}
              reason={fullHp ? t('shop.fullHp') : priceReason(false, healPrice)}
              onClick={() => onAction({ type: 'buyHeal' })}
            />
          </li>
          <li className="shop-item">
            <span className="item-main">
              <span className="item-title">{t('shop.diceSlot')}</span>
              <span className="muted small">{t('shop.slots', { slots: run.diceCap, max: config.maxDiceCap })}</span>
            </span>
            <BuyButton
              label={capMaxed ? t('shop.max') : <GoldPrice amount={cap} />}
              reason={capMaxed ? t('shop.max') : priceReason(false, cap)}
              onClick={() => onAction({ type: 'buyCapUpgrade' })}
            />
          </li>
          {/* This visit's Brush (RULES.md §4, Brushes): none once the run has them all. */}
          {run.shopBrush && (
            <li className="shop-item shop-brush">
              <span className="item-main">
                <span className="item-title shop-brush-title">
                  <BrushIcon brush={run.shopBrush.brush} />
                  {t('reward.brush', { name: brushName(run.shopBrush.brush) })}
                </span>
                <span className="muted small">{brushEffect(run.shopBrush.brush)}</span>
              </span>
              <BuyButton
                label={run.shopBrush.sold ? t('shop.sold') : <GoldPrice amount={brushPrice} />}
                reason={priceReason(run.shopBrush.sold, brushPrice)}
                onClick={() => onAction({ type: 'buyBrush' })}
              />
            </li>
          )}
        </ul>

        </div>

        <div className="shop-col" data-tutorial="shop-repaint">
        <h3 className="subhead">{t('shop.repaint')}</h3>
        <ul className="shop-list">
          {spotlightColor && (
            <li className="shop-item">
              <span className="item-main">
                <span className="item-title">{t('shop.spotlightRepaint')}</span>
                <span className="repaint-paint muted small">
                  <PaintDrop color={spotlightColor} size={24} />
                  <span>{t('repaint.colorPaint', { color: colorName(spotlightColor) })}</span>
                  <RarityBadge tier={tierOf(spotlightColor)} />
                </span>
              </span>
              <BuyButton
                label={spotlightRepaintSold ? t('shop.sold') : <GoldPrice amount={spotlightRepaintPrice} />}
                reason={
                  !spotlightRepaintSold && !canPaintSomewhere(run.dice, spotlightColor)
                    ? t('repaint.everyFace', { color: colorName(spotlightColor) })
                    : priceReason(spotlightRepaintSold, spotlightRepaintPrice)
                }
                onClick={() => setRepainting(true)}
              />
            </li>
          )}
          <li className="shop-item">
            <span className="item-main">
              <span className="item-title">{t('shop.draftRepaint')}</span>
              <span className="muted small">{t('shop.draftRepaintNote', { count: draftRepaintChoices })}</span>
            </span>
            <BuyButton
              label={draftRepaintSold ? t('shop.sold') : <GoldPrice amount={draftRepaint} />}
              reason={priceReason(draftRepaintSold, draftRepaint)}
              onClick={() => onAction({ type: 'buyDraftRepaint' })}
            />
          </li>
        </ul>
        <h3 className="subhead">{t('shop.yourDice', { count: run.dice.length, cap: run.diceCap })}</h3>
        <ul className="dice-list shop-dice">
          {run.dice.map((die, i) => (
            <li key={i} className="die-row">
              <span className="die-name">{dieName(die)}</span>
              <DieFaces die={die} />
            </li>
          ))}
        </ul>
        </div>
        </div>

        {/* Spell upgrades: a full-width row under both columns. */}
        <div className="shop-upgrades" data-tutorial="shop-upgrades">
          <h3 className="subhead">{t('shop.spellUpgrades')}</h3>
          {upgradable.length === 0 && !draftChoices ? (
            <p className="muted small">{t('shop.allUpgraded')}</p>
          ) : (
            <ul className="shop-list shop-upgrade-row">
              {spotlight && (spotlightLeft || spotlightSold) && (
                <li className="shop-item shop-upgrade">
                  <span className="item-main">
                    <span className="item-title">{t('shop.spotlight')}</span>
                    <UpgradePreview attack={spotlight} />
                  </span>
                  <BuyButton
                    label={spotlightSold ? t('shop.sold') : <GoldPrice amount={spotlightPrice} />}
                    reason={priceReason(spotlightSold, spotlightPrice)}
                    onClick={() => onAction({ type: 'buySpotlightUpgrade' })}
                  />
                </li>
              )}
              <li className="shop-item">
                <span className="item-main">
                  <span className="item-title">{t('shop.draft')}</span>
                  <span className="muted small">{t('shop.draftNote', { count: config.economy.shop.draftChoices })}</span>
                </span>
                <BuyButton
                  label={draftSold ? t('shop.sold') : <GoldPrice amount={draftPrice} />}
                  reason={priceReason(draftSold, draftPrice)}
                  onClick={() => onAction({ type: 'buyDraftUpgrade' })}
                />
              </li>
              <li className="shop-item">
                <span className="item-main">
                  <span className="item-title">{t('shop.targeted')}</span>
                  <span className="muted small">{t('shop.targetedNote')}</span>
                </span>
                <BuyButton
                  label={targetedSold ? t('shop.sold') : <GoldPrice amount={targetedPrice} />}
                  reason={priceReason(targetedSold, targetedPrice)}
                  onClick={() => setTargeting(true)}
                />
              </li>
            </ul>
          )}
        </div>
      </section>

      {swapOffer && (
        <ConfirmDialog
          title={t('shop.swapTitle', { name: dieName(swapOffer.die) })}
          body={t('shop.swapBody')}
          confirmLabel={tRich('shop.replaceButton', { price: <GoldPrice amount={price(swapOffer.price)} /> })}
          confirmDisabled={replaced === null}
          onConfirm={() => {
            if (swapping === null || replaced === null) return;
            onAction({ type: 'buyDie', offerIndex: swapping, replaceIndex: replaced });
            closeSwap();
          }}
          onCancel={closeSwap}
        >
          <div className="swap-new">
            <span className="muted small">{t('shop.new')}</span>
            <DieFaces die={swapOffer.die} />
          </div>
          <ul className="dice-list swap-list" role="group" aria-label={t('shop.dieToReplace')}>
            {run.dice.map((die, i) => (
              <li key={i}>
                <button
                  type="button"
                  className={`die-row swap-pick${replaced === i ? ' selected' : ''}`}
                  aria-pressed={replaced === i}
                  aria-label={t('shop.replaceDie', { name: dieName(die), index: i + 1 })}
                  onClick={() => setReplaced(i)}
                >
                  <span className="die-name">{dieName(die)}</span>
                  <DieFaces die={die} />
                </button>
              </li>
            ))}
          </ul>
        </ConfirmDialog>
      )}

      {repainting && spotlightColor && (
        <RepaintDialog
          title={t('shop.spotlightRepaint')}
          dice={run.dice}
          paint={{ given: spotlightColor }}
          tierOf={tierOf}
          confirmLabel={tRich('shop.repaintButton', { price: <GoldPrice amount={spotlightRepaintPrice} /> })}
          onConfirm={({ dieIndex, faceIndex }) => {
            onAction({ type: 'buySpotlightRepaint', face: { dieIndex, faceIndex } });
            setRepainting(false);
          }}
          onCancel={() => setRepainting(false)}
        />
      )}

      {/* A bought Draft Repaint: pick a paint and a face, or discard them (no refund). It comes back after a reload. */}
      {draftPaints && (
        <RepaintDialog
          title={t('shop.draftRepaintTitle')}
          body={t('shop.draftRepaintBody')}
          dice={run.dice}
          paint={{ choices: draftPaints }}
          tierOf={tierOf}
          confirmLabel={t('shop.draftRepaintPick')}
          cancelLabel={t('shop.draftRepaintDiscard')}
          onConfirm={(target) => onAction({ type: 'pickDraftRepaint', target })}
          onCancel={() => onAction({ type: 'cancelDraftRepaint' })}
          lastingCancel
        />
      )}

      {/* A bought Draft must be picked: the dialog has no Cancel and comes back after a reload. */}
      {draftChoices && (
        <ConfirmDialog
          title={t('shop.draftTitle')}
          body={t('shop.draftBody')}
          confirmLabel={t('shop.upgrade')}
          confirmDisabled={drafted === null || !draftChoices.includes(drafted)}
          onConfirm={() => {
            if (drafted === null) return;
            onAction({ type: 'pickDraftUpgrade', attackId: drafted });
            setDrafted(null);
          }}
        >
          <SpellPicker spells={draftChoices.map(spell).filter(isSpell)} picked={drafted} onPick={setDrafted} />
        </ConfirmDialog>
      )}

      {targeting && (
        <ConfirmDialog
          title={t('shop.targeted')}
          body={t('shop.targetedBody')}
          confirmLabel={tRich('shop.upgradeButton', { price: <GoldPrice amount={targetedPrice} /> })}
          confirmDisabled={targeted === null}
          onConfirm={() => {
            if (targeted === null) return;
            onAction({ type: 'buyTargetedUpgrade', attackId: targeted });
            closeTargeted();
          }}
          onCancel={closeTargeted}
        >
          <SpellPicker spells={upgradable} picked={targeted} onPick={setTargeted} />
        </ConfirmDialog>
      )}

      <footer className="footer">
        <button
          type="button"
          className="btn btn-primary"
          data-tutorial="leave-shop"
          disabled={draftChoices !== null || draftPaints !== null}
          onClick={() => onAction({ type: 'leaveShop' })}
        >
          {t('shop.leave')}
        </button>
      </footer>
    </>
  );
}

function isSpell(attack: AttackDefinition | undefined): attack is AttackDefinition {
  return attack !== undefined;
}

/** Price button; when it can't be bought, the reason is shown inside the button (or else an optional note). */
function BuyButton({
  label,
  reason,
  note,
  onClick,
}: {
  /** The price (`GoldPrice`), or a word when there's none ("Sold", "Max"). */
  label: ReactNode;
  reason: string | null;
  note?: string;
  onClick: () => void;
}) {
  const shown = reason !== null && reason !== label ? reason : note;
  return (
    <button type="button" className="btn btn-buy" disabled={reason !== null} onClick={onClick}>
      <span>{label}</span>
      {shown && <span className="buy-reason">{shown}</span>}
    </button>
  );
}
