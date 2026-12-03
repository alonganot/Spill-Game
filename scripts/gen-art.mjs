// Writes the generated UI art (DESIGN.md §8.1) to src/assets/ui/. Run with
// `npm run art` after changing scripts/art.mjs; the PNGs are committed.
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ART, encodePng } from './art.mjs';

const dir = fileURLToPath(new URL('../src/assets/ui/', import.meta.url));
mkdirSync(dir, { recursive: true });
for (const [name, draw] of Object.entries(ART)) {
  const img = draw();
  writeFileSync(dir + name, encodePng(img));
  console.log(`Wrote src/assets/ui/${name} (${img.width}×${img.height})`);
}
