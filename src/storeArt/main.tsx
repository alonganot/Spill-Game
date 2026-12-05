// The dev-only store-art page (store-art.html, served by `npm run dev`, never built).
// `?capsule=<id>` draws one Steam image at its exact size, for `npm run store:art` to
// capture; with no capsule it shows them all, scaled down, as a gallery.
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/pixelify-sans';
import '../ui/global.css';
import './storeArt.css';
import { CAPSULES } from './capsules';
import { StoreArt } from './StoreArt';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

const id = new URLSearchParams(location.search).get('capsule');
const capsule = CAPSULES.find((c) => c.id === id);
const GALLERY_WIDTH = 460;

createRoot(root).render(
  capsule ? (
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
