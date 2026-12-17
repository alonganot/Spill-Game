import { useState, type CSSProperties } from 'react';
import { dailyFor } from '../data/daily';
import { HERO_SPRITES, petSprite } from '../data/sprites';
import { dailyPays, type DailyProgress, type DayKey } from '../engine';
import { t } from '../i18n';
import { coinText } from './CoinIcon';
import { ConfirmDialog } from './ConfirmDialog';
import { formatDay } from './format';
import { characterName, floorName, modifierDescription, modifierName, petName } from './names';
import { PixelSprite } from './PixelSprite';

/** The daily's hero: 2px per sprite pixel. */
const HERO_SIZE = 44;
/** Half the hero's, as everywhere a pet flies beside him. */
const PET_SIZE = 22;

/** The run in progress a new one would end. */
export interface RunToEnd {
  /** It went on to Endless: it's ended and paid, rather than abandoned. */
  endless: boolean;
  /** The day of the Daily Challenge it is; null for any other run. */
  daily: DayKey | null;
}

/** Campaign, or the day of the challenge picked. */
type Choice = 'campaign' | DayKey;

interface NewRunDialogProps {
  today: DayKey;
  progress: DailyProgress;
  /** Asked about once, after the choice; null when no run is in progress. */
  run: RunToEnd | null;
  /** Goes on to the New run screen. */
  onCampaign: () => void;
  /** Starts `day`'s challenge right away. */
  onDaily: (day: DayKey) => void;
  onClose: () => void;
}

/** New run (DESIGN.md §7): Campaign or today's Daily Challenge, then whether to end the run in progress. */
export function NewRunDialog({ today, progress, run, onCampaign, onDaily, onClose }: NewRunDialogProps) {
  // The choice waiting for the abandon warning.
  const [picked, setPicked] = useState<Choice | null>(null);
  const go = (choice: Choice) => (choice === 'campaign' ? onCampaign() : onDaily(choice));
  const pick = (choice: Choice) => (run ? setPicked(choice) : go(choice));

  // At midnight a picked day is gone: back to the choice, which shows the new one.
  if (run && picked !== null && (picked === 'campaign' || picked === today)) {
    return <AbandonWarning run={run} choice={picked} onConfirm={() => go(picked)} onCancel={onClose} />;
  }

  return (
    <ConfirmDialog
      title={t('newRun.title')}
      focusContent
      onEscape={onClose}
      actions={
        <button type="button" className="btn btn-menu" onClick={onClose}>
          {t('dialog.cancel')}
        </button>
      }
    >
      <div className="new-run-options">
        <button type="button" className="new-run-option" onClick={() => pick('campaign')}>
          <span className="new-run-option-title">{t('newRunDialog.campaign')}</span>
          <span className="muted">{t('newRunDialog.campaignBody')}</span>
        </button>
        <DailyOption today={today} progress={progress} onPick={() => pick(today)} />
      </div>
    </ConfirmDialog>
  );
}

/** The warning about the run in progress; picking today's daily again while playing it is a restart. */
function AbandonWarning({
  run,
  choice,
  onConfirm,
  onCancel,
}: {
  run: RunToEnd;
  choice: Choice;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const restart = run.daily === choice;
  const title = restart ? t('settings.restartTitle') : run.endless ? t('settings.endRunTitle') : t('menu.abandonTitle');
  const body = choice === 'campaign' ? t('menu.abandonBody') : restart ? t('daily.restartBody') : t('daily.abandonBody');
  const confirm = choice === 'campaign' ? t('menu.newRun') : restart ? t('settings.restart') : t('settings.start');
  return <ConfirmDialog title={title} body={body} confirmLabel={confirm} danger onConfirm={onConfirm} onCancel={onCancel} />;
}

/** Today's challenge: its date, character, pet, Floor, and modifier, and whether it's cleared or already paid. */
function DailyOption({ today, progress, onPick }: { today: DayKey; progress: DailyProgress; onPick: () => void }) {
  const { characterId, floor, modifier, pet } = dailyFor(today);
  const cleared = progress.lastWon === today;
  return (
    <button type="button" className="new-run-option" onClick={onPick}>
      <span className="new-run-option-title">{t('daily.title')}</span>
      <span className="muted">{formatDay(today)}</span>
      <span className="daily-setup">
        <span className="picker-party" style={{ '--pet-size': `${PET_SIZE}px` } as CSSProperties} aria-hidden="true">
          <span className="picker-pet">
            <PixelSprite sprite={petSprite(pet)} frame="idle" size={PET_SIZE} label="" />
          </span>
          <PixelSprite sprite={HERO_SPRITES[characterId]} frame="idle" size={HERO_SIZE} label="" />
        </span>
        <span className="daily-names">
          <span>{t('daily.setup', { character: characterName(characterId), floor: floorName(floor) })}</span>
          <span className="daily-pet">{petName(pet)}</span>
        </span>
      </span>
      <span className="daily-modifier">
        <strong>{modifierName(modifier)}</strong>
        <span>{coinText(modifierDescription(modifier))}</span>
      </span>
      <span className={`daily-status${cleared ? ' cleared' : ''}`}>
        {cleared && <span aria-hidden="true">✓ </span>}
        {cleared ? t('daily.cleared') : t('daily.notCleared')}
      </span>
      <span className="muted small">{dailyPays(progress, today) ? t('daily.essenceOpen') : t('daily.essencePaid')}</span>
    </button>
  );
}
