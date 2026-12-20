import { useState } from 'react';
import type { ReactNode } from 'react';
import { paintTier, type AttackDefinition, type FaceTarget, type RewardOption, type RunConfig, type RunState } from '../engine';
import { t } from '../i18n';
import { brushEffect, brushName, colorName, dieName, spellBaseName } from './names';
import { PaintDrop } from './PaintDrop';
import { BrushIcon } from './BrushRow';
import { RarityBadge } from './RarityBadge';
import { canPaintSomewhere, RepaintDialog } from './RepaintDialog';
import { FloorClearBanner } from './FloorClearBanner';
import { FrameGems } from './components';
import type { FloorClear } from './metaSave';
import { UpgradePreview } from './SpellUpgrade';
import { CoinIcon, coinText } from './CoinIcon';
import type { PetCleaning } from './runSave';
import type { PetId } from '../data/pets';
import { petSprite } from '../data/sprites';
import { petName } from './names';
import { PixelSprite } from './PixelSprite';

interface RewardScreenProps {
  run: RunState;
  config: RunConfig;
  /** The run's pet, and the spells it just upgraded for free (Quill, after an elite win). */
  pet?: PetId | null;
  petUpgrades?: readonly string[];
  /** The faces it just cleaned (Suds, after a won fight). */
  petCleans?: readonly PetCleaning[];
  /** What the win just opened, the first time its Floor was cleared, on the way to Endless. */
  floorClear?: FloorClear | null;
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
    case 'brush':
      return {
        icon: <BrushIcon brush={option.brush} size={36} />,
        title: t('reward.brush', { name: brushName(option.brush) }),
        detail: brushEffect(option.brush),
      };
  }
}

export function RewardScreen({ run, config, pet = null, petUpgrades = [], petCleans = [], floorClear = null, onChoose }: RewardScreenProps) {
  const [repainting, setRepainting] = useState<number | null>(null);
  const tube = repainting === null ? undefined : run.rewardOffers[repainting];
  const upgraded = petUpgrades.flatMap((id) => config.battle.attacks.find((a) => a.id === id) ?? []);

  return (
    <section className="panel">
      <h2>{t('reward.title')}</h2>
      {floorClear && <FloorClearBanner clear={floorClear} />}
      {pet && upgraded.length > 0 && <PetUpgradeNotice pet={pet} attacks={upgraded} />}
      {pet && petCleans.length > 0 && <PetCleanNotice pet={pet} cleans={petCleans} run={run} />}
      <div className={`choices${run.rewardOffers.length >= 4 ? ' reward-choices-4' : ''}`}>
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

/** Quill's free upgrade after an elite win (RULES.md §4, Pets): the pet, then each spell it upgraded. */
function PetUpgradeNotice({ pet, attacks }: { pet: PetId; attacks: readonly AttackDefinition[] }) {
  return (
    <div className="pet-upgrade ornate-frame" role="status">
      <FrameGems />
      <span className="pet-upgrade-sprite" aria-hidden="true">
        <PixelSprite sprite={petSprite(pet)} frame="idle" size={44} label="" />
      </span>
      <span className="pet-upgrade-body">
        <span className="pet-upgrade-title">{t('reward.petUpgraded', { pet: petName(pet) })}</span>
        {attacks.map((attack) => (
          <UpgradePreview key={attack.id} attack={attack} />
        ))}
      </span>
    </div>
  );
}

/** Suds's cleaning after a won fight (RULES.md §4, Pets): the pet, then each face it cleaned, its new color, and its fee. */
function PetCleanNotice({ pet, cleans, run }: { pet: PetId; cleans: readonly PetCleaning[]; run: RunState }) {
  return (
    <div className="pet-upgrade ornate-frame" role="status">
      <FrameGems />
      <span className="pet-upgrade-sprite" aria-hidden="true">
        <PixelSprite sprite={petSprite(pet)} frame="idle" size={44} label="" />
      </span>
      <span className="pet-upgrade-body">
        <span className="pet-upgrade-title">{t('reward.petCleaned', { pet: petName(pet), count: cleans.length })}</span>
        {cleans.map(({ die, face, to, fee }) => {
          const owner = run.dice[die];
          return (
            <span key={`${die}-${face}`} className="pet-clean">
              <span className="pet-clean-drops" aria-hidden="true">
                <PaintDrop color="dirty" size={20} />
                <span>→</span>
                <PaintDrop color={to} size={20} />
              </span>
              <span>
                {coinText(t('reward.petCleanedFace', { die: owner ? dieName(owner) : '', color: colorName(to), amount: fee }))}
              </span>
            </span>
          );
        })}
      </span>
    </div>
  );
}
