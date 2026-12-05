import { useEffect } from 'react';
import { playSfx } from '../audio/audioEngine';
import { t } from '../i18n';
import { AchievementIcon } from './AchievementIcon';
import { dismissAchievementToast, showAchievementToast, useAchievementToast } from './achievementToasts';
import { achievementName } from './names';

/** How long each unlock toast stays up (DESIGN.md §7, Achievement toast). */
export const ACHIEVEMENT_TOAST_MS = 4000;

/**
 * The unlock toast (DESIGN.md §7): one queued unlock at a time at the top of the screen,
 * over every screen, gone after 4 seconds. It takes no clicks, so it never blocks play,
 * and the next one waits while a fight's beats play (`achievementToasts.ts`).
 */
export function AchievementToast() {
  const id = useAchievementToast();

  useEffect(() => {
    if (id === null) return;
    // On screen now: a hold (a fight's beats starting) no longer hides it, so it plays once.
    showAchievementToast();
    playSfx('unlock');
    const timer = window.setTimeout(dismissAchievementToast, ACHIEVEMENT_TOAST_MS);
    return () => window.clearTimeout(timer);
  }, [id]);

  return (
    <div className="achievement-toast-region" role="status" aria-live="polite">
      {id !== null && (
        <div key={id} className="achievement-toast px-frame">
          <AchievementIcon id={id} unlocked size={48} />
          <div className="achievement-toast-text">
            <span className="achievement-toast-title">{t('achievements.toast')}</span>
            <span className="achievement-toast-name">{achievementName(id)}</span>
          </div>
        </div>
      )}
    </div>
  );
}
