import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './ui/App';
// The pixel font ships with the game (OFL), so it works offline and asks no outside server.
import '@fontsource-variable/pixelify-sans';
import './ui/global.css';
// The Arcane crystal skin (DESIGN.md), loaded last so it sits over the screens' own styles.
import './ui/theme.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
