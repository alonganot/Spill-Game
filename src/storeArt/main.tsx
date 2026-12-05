// The dev-only store-art page (store-art.html, served by `npm run dev`, never built).
// `?capsule=<id>` draws one Steam image at its exact size, for `npm run store:art` to
// capture; `?achievement=<id>` (and `&locked`) draws a Steam achievement icon, for
// `npm run achievement:art`; with neither it shows the capsules, scaled down, as a gallery.
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/pixelify-sans';
import '../ui/global.css';
import './storeArt.css';
import { isAchievementId } from '../data/achievements';
import { AchievementIcon } from '../ui/AchievementIcon';
import '../ui/achievements.css';
import { ACHIEVEMENT_ICON_SIZE, CAPSULES } from './capsules';
import { StoreArt } from './StoreArt';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

const params = new URLSearchParams(location.search);
const id = params.get('capsule');
const capsule = CAPSULES.find((c) => c.id === id);
const achievement = params.get('achievement');
const GALLERY_WIDTH = 460;

createRoot(root).render(
  isAchievementId(achievement) ? (
    <div className="art-achievement">
      <AchievementIcon id={achievement} unlocked={!params.has('locked')} size={ACHIEVEMENT_ICON_SIZE} />
    </div>
  ) : capsule ? (
    <StoreArt capsule={capsule} />
  ) : (
    <div className="art-gallery">
      {CAPSULES.map((c) => {
        const scale = Math.min(1, GALLERY_WIDTH / c.width);
        return (
          <figure key={c.id}>
            <div className="art-gallery-frame" style={{ width: c.width * scale, height: c.height * scale }}>
              <div style={{ transform: `scale(${scale})`, transformOrigin: '0 0' }}>
                <StoreArt capsule={c} />
              </div>
            </div>
            <figcaption>
              <a href={`?capsule=${c.id}`}>{c.steamName}</a> · {c.width}×{c.height}
            </figcaption>
          </figure>
        );
      })}
    </div>
  ),
);
