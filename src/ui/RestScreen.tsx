import { useState } from 'react';
import { paintTier, type FaceTarget, type RunConfig, type RunState } from '../engine';
import { MAP_NODE_SPRITE } from '../data/sprites';
import { t } from '../i18n';
import { FrameGems } from './components';
import { colorName } from './names';
import { PaintDrop } from './PaintDrop';
import { PixelSprite } from './PixelSprite';
import { RarityBadge } from './RarityBadge';
import { canPaintSomewhere, RepaintDialog } from './RepaintDialog';
import './map.css';

interface RestScreenProps {
  run: RunState;
  config: RunConfig;
  onHeal: () => void;
  onPolish: (face: FaceTarget) => void;
}

/**
 * A Rest node (RULES.md §4, Map): one choice, then back to the map. Heal restores a share of max HP; Polish paints
 * one face to the paint drawn on arrival, for free (a Dirty face included). Laid out like the Reward's cards.
 */
export function RestScreen({ run, config, onHeal, onPolish }: RestScreenProps) {
  const [polishing, setPolishing] = useState(false);
  const [done, setDone] = useState(false);
  const paint = run.route?.restPaint ?? null;
  const amount = Math.ceil(run.maxHp * config.economy.rest.healShare);
  const healed = Math.min(amount, run.maxHp - run.hp);
  const canPolish = paint !== null && canPaintSomewhere(run.dice, paint);
  // A choice that does nothing is greyed out, as on the Reward, unless it's the only one left: a Rest must be left somehow.
  const healWasted = healed === 0 && canPolish;

  return (
    <section className="panel rest-screen">
      <header className="rest-head">
        <PixelSprite sprite={MAP_NODE_SPRITE} frame="rest" size={44} label="" className="rest-fire" />
        <span>
          <h2>{t('rest.title')}</h2>
          <p className="muted">{t('rest.hint')}</p>
        </span>
      </header>
      <div className="choices rest-choices">
        <button
          type="button"
          className="choice ornate-frame"
          disabled={healWasted || done}
          onClick={() => {
            setDone(true);
            onHeal();
          }}
        >
          <FrameGems />
          <span className="choice-icon" aria-hidden="true">
            ❤
          </span>
          <span>
            <span className="choice-title">{t('rest.heal', { amount })}</span>
            <span className="choice-detail">
              {healed === 0 ? t('reward.fullHp') : t('reward.healDetail', { hp: run.hp, after: run.hp + healed })}
            </span>
          </span>
        </button>
        {paint && (
          <button type="button" className="choice ornate-frame" disabled={!canPolish || done} onClick={() => setPolishing(true)}>
            <FrameGems />
            <span className="choice-icon" aria-hidden="true">
              <PaintDrop color={paint} size={36} />
            </span>
            <span>
              <span className="choice-title">{t('rest.polish', { color: colorName(paint) })}</span>
              <span className="choice-detail">
                <RarityBadge tier={paintTier(paint, config)} />{' '}
                {canPolish ? t('rest.polishDetail') : t('repaint.everyFace', { color: colorName(paint) })}
              </span>
            </span>
          </button>
        )}
      </div>
      {polishing && paint && (
        <RepaintDialog
          title={t('rest.polish', { color: colorName(paint) })}
          dice={run.dice}
          paint={{ given: paint }}
          tierOf={(c) => paintTier(c, config)}
          confirmLabel={t('rest.polishConfirm')}
          onConfirm={({ dieIndex, faceIndex }) => {
            setPolishing(false); // closes the dialog, so a fast second click can't polish twice
            setDone(true);
            onPolish({ dieIndex, faceIndex });
          }}
          onCancel={() => setPolishing(false)}
        />
      )}
    </section>
  );
}
