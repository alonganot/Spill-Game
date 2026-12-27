import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { isAchievementId, ACHIEVEMENT_ORDER } from './data/achievements';
import { steamAchievements } from './desktop/achievements';
import { adoptDesktopSaves } from './desktop/saves';
import { langTag, setLocale } from './i18n';
import { installDevAds } from './mobile/devAds';
import { installDevShop } from './mobile/devShop';
import { installErrorLog } from './mobile/errorLog';
import { isMobileApp } from './mobile/platform';
import { setPurchaseLedger } from './mobile/purchases';
import { restoreSaves } from './mobile/saves';
import { App } from './ui/App';
import { grantAchievements, hasMoreProgress, META_KEY, parseMeta } from './ui/metaSave';
import { purchaseLedger } from './ui/purchaseLedger';
import { SAVE_KEY } from './ui/runSave';
import { getSettings, SETTINGS_KEY } from './ui/settings';
import { resolveLocale } from './ui/useLocale';
import { changeMeta, syncAchievements } from './ui/useMeta';
import { installIdleRest } from './ui/idle';
// The pixel font ships with the game (OFL), so it works offline and asks no outside server.
import '@fontsource-variable/pixelify-sans';
import './ui/global.css';
// The Arcane crystal skin (DESIGN.md), loaded last so it sits over the screens' own styles.
import './ui/theme.css';
// Touch screens: bigger places to press, no text selection (DESIGN.md §4.3). After the skin, so it wins.
import './ui/touch.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

async function start(root: HTMLElement): Promise<void> {
  installErrorLog();

  // Before anything reads a save. The mobile app: bring back what the system may have cleared.
  await restoreSaves({ meta: META_KEY, run: SAVE_KEY, settings: SETTINGS_KEY });
  // The Windows app: take in the save files (Steam Cloud's copy). On a PC's first sync, its own
  // progress wins if it's further along than the cloud's.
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
  await setLocale(resolveLocale(getSettings().language)).catch(() => undefined);
  document.documentElement.lang = langTag();
  installIdleRest();
  // What a purchase is paid into, before any shop is turned on.
  setPurchaseLedger(purchaseLedger);
  if (import.meta.env.DEV) {
    installDevAds();
    installDevShop();
  }
  // Loaded only in the app, so no other build runs any of it.
  if (isMobileApp()) {
    import('./mobile/admob').then(({ installAds }) => installAds()).catch((error: unknown) => console.error('Could not turn on ads', error));
    import('./mobile/storekit').then(({ installShop }) => installShop()).catch((error: unknown) => console.error('Could not turn on the shop', error));
  }
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start(root);
