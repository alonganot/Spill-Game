import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { adoptDesktopSaves } from './desktop/saves';
import { langTag, setLocale } from './i18n';
import { App } from './ui/App';
import { META_KEY } from './ui/metaSave';
import { SAVE_KEY } from './ui/runSave';
import { getSettings } from './ui/settings';
import { resolveLocale } from './ui/useLocale';
// The pixel font ships with the game (OFL), so it works offline and asks no outside server.
import '@fontsource-variable/pixelify-sans';
import './ui/global.css';
// The Arcane crystal skin (DESIGN.md), loaded last so it sits over the screens' own styles.
import './ui/theme.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

// The Windows app: take in the save files (Steam Cloud's copy) before anything reads a save.
adoptDesktopSaves({ meta: META_KEY, run: SAVE_KEY });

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
