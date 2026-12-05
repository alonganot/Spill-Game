import { useState } from 'react';
import type { ReactNode } from 'react';
import { paintTier, type FaceTarget, type RewardOption, type RunConfig, type RunState } from '../engine';
import { t } from '../i18n';
import { colorName, spellBaseName } from './names';
import { PaintDrop } from './PaintDrop';
import { RarityBadge } from './RarityBadge';
import { canPaintSomewhere, RepaintDialog } from './RepaintDialog';
import { FrameGems } from './components';
import { UpgradePreview } from './SpellUpgrade';
import { CoinIcon } from './CoinIcon';

interface RewardScreenProps {
  run: RunState;
  config: RunConfig;
  onChoose: (index: number, repaint?: FaceTarget) => void;
}

function describe(option: RewardOption, run: RunState, config: RunConfig): { icon: ReactNode; title: string; detail: ReactNode } {
  switch (option.type) {
    case 'gold':
      return { icon: <CoinIcon size={35} />, title: t('reward.gold', { amount: option.amount }), detail: t('reward.goldDetail') };
    case 'heal': {
      const healed = Math.min(option.amount, run.maxHp - run.hp);
      return {
        icon: '❤',
        title: t('reward.heal', { amount: option.amount }),
        detail: healed === 0 ? t('reward.fullHp') : t('reward.healDetail', { hp: run.hp, after: run.hp + healed }),
      };
    }
    case 'repaint':
      return {
        icon: <PaintDrop color={option.color} size={36} />,
        title: t('reward.paintTube', { color: colorName(option.color) }),
        detail: (
          <>
            <RarityBadge tier={paintTier(option.color, config)} />{' '}
            {canPaintSomewhere(run.dice, option.color)
              ? t('reward.paintTubeDetail')
              : t('repaint.everyFace', { color: colorName(option.color) })}
          </>
        ),
      };
    case 'upgrade': {
      const attack = config.battle.attacks.find((a) => a.id === option.attackId);
      if (!attack) return { icon: '✨', title: t('reward.freeUpgrade'), detail: option.attackId };
      return {
        icon: '✨',
        title: t('reward.upgrade', { name: spellBaseName(attack), plus: t('spell.upgraded', { name: spellBaseName(attack) }) }),
        detail: <UpgradePreview attack={attack} />,
      };
    }
  }
}

export function RewardScreen({ run, config, onChoose }: RewardScreenProps) {
  const [repainting, setRepainting] = useState<number | null>(null);
  const tube = repainting === null ? undefined : run.rewardOffers[repainting];

  return (
    <section className="panel">
      <h2>{t('reward.title')}</h2>
      <div className="choices">
        {run.rewardOffers.map((option, index) => {
          const { icon, title, detail } = describe(option, run, config);
          const wasted =
            (option.type === 'heal' && run.hp >= run.maxHp) ||
            (option.type === 'repaint' && !canPaintSomewhere(run.dice, option.color));
          return (
            <button
              key={index}
              type="button"
              className={`choice ornate-frame${option.type === 'upgrade' ? ' choice-upgrade' : ''}`}
              // The tutorial frames the cards that can be picked (not a heal at full HP).
              data-tutorial={wasted ? undefined : `reward:${index}`}
              disabled={wasted}
              onClick={() => (option.type === 'repaint' ? setRepainting(index) : onChoose(index))}
            >
              <FrameGems />
              <span className="choice-icon" aria-hidden="true">
                {icon}
              </span>
              <span>
                <span className="choice-title">{title}</span>
                <span className="choice-detail">{detail}</span>
              </span>
            </button>
          );
        })}
      </div>
      {repainting !== null && tube?.type === 'repaint' && (
        <RepaintDialog
          title={t('reward.paintTube', { color: colorName(tube.color) })}
          dice={run.dice}
          paint={{ given: tube.color }}
          tierOf={(c) => paintTier(c, config)}
          confirmLabel={t('reward.repaintFree')}
          onConfirm={({ dieIndex, faceIndex }) => {
            setRepainting(null); // closes the dialog, so a fast second click can't send the reward twice
            onChoose(repainting, { dieIndex, faceIndex });
          }}
          onCancel={() => setRepainting(null)}
        />
      )}
    </section>
  );
}
