import { useState } from 'react';
import type { ReactNode } from 'react';
import type { RepaintTarget, RewardOption, RunConfig, RunState } from '../engine';
import { t } from '../i18n';
import { DiceEditor } from './DiceEditor';
import { spellBaseName } from './names';
import { FrameGems } from './components';
import { UpgradePreview } from './SpellUpgrade';

interface RewardScreenProps {
  run: RunState;
  config: RunConfig;
  onChoose: (index: number, repaint?: RepaintTarget) => void;
}

function describe(option: RewardOption, run: RunState, config: RunConfig): { icon: string; title: string; detail: ReactNode } {
  switch (option.type) {
    case 'gold':
      return { icon: '🪙', title: t('reward.gold', { amount: option.amount }), detail: t('reward.goldDetail') };
    case 'heal': {
      const healed = Math.min(option.amount, run.maxHp - run.hp);
      return {
        icon: '❤',
        title: t('reward.heal', { amount: option.amount }),
        detail: healed === 0 ? t('reward.fullHp') : t('reward.healDetail', { hp: run.hp, after: run.hp + healed }),
      };
    }
    case 'repaint':
      return { icon: '🎨', title: t('reward.repaint'), detail: t('reward.repaintDetail') };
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

  if (repainting !== null) {
    return (
      <section className="panel">
        <div className="section-head">
          <h2>{t('reward.repaint')}</h2>
          <button type="button" className="link" onClick={() => setRepainting(null)}>
            {t('reward.back')}
          </button>
        </div>
        <DiceEditor dice={run.dice} colors={config.repaintColors} confirmLabel={t('reward.repaintFree')} onRepaint={(target) => onChoose(repainting, target)} />
      </section>
    );
  }

  return (
    <section className="panel">
      <h2>{t('reward.title')}</h2>
      <div className="choices">
        {run.rewardOffers.map((option, index) => {
          const { icon, title, detail } = describe(option, run, config);
          const wasted = option.type === 'heal' && run.hp >= run.maxHp;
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
    </section>
  );
}
