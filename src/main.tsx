import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { isAchievementId, ACHIEVEMENT_ORDER } from './data/achievements';
import { steamAchievements } from './desktop/achievements';
import { adoptDesktopSaves } from './desktop/saves';
import { langTag, setLocale } from './i18n';
import { App } from './ui/App';
import { grantAchievements, hasMoreProgress, META_KEY, parseMeta } from './ui/metaSave';
import { SAVE_KEY } from './ui/runSave';
import { getSettings } from './ui/settings';
import { resolveLocale } from './ui/useLocale';
import { changeMeta, syncAchievements } from './ui/useMeta';
// The pixel font ships with the game (OFL), so it works offline and asks no outside server.
import '@fontsource-variable/pixelify-sans';
import './ui/global.css';
// The Arcane crystal skin (DESIGN.md), loaded last so it sits over the screens' own styles.
import './ui/theme.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

// The Windows app: take in the save files (Steam Cloud's copy) before anything reads a save.
// On a PC's first sync, its own progress wins if it's further along than the cloud's.
adoptDesktopSaves({ meta: META_KEY, run: SAVE_KEY }, localStorage, (slot, local, file) =>
  slot === 'meta' && hasMoreProgress(parseMeta(local), parseMeta(file)),
);

// Achievements (RULES.md §4): grant the progress ones already earned, make sure Steam has every
// unlock, and take back quietly any Steam has that this save lost.
const held = syncAchievements();
void steamAchievements(ACHIEVEMENT_ORDER.filter((id) => !held.includes(id))).then((ids) => {
  const back = ids.filter(isAchievementId);
  if (back.length > 0) changeMeta((meta) => grantAchievements(meta, back, Date.now()), { quiet: true });
});

// Load the chosen language first, so the first frame is already in it. A failed load stays in English
// (Settings says so). `<html lang>` is set before the first frame too, so its font rules apply at once.
void setLocale(resolveLocale(getSettings().language))
  .catch(() => undefined)
  .finally(() => {
    document.documentElement.lang = langTag();
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
