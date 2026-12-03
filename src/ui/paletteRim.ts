// Where each color sits around the pool's painter's palette on PC (DESIGN.md §6.4):
// a ring from the top, down the left, along the bottom, and up the right to just
// below the thumb notch, like paint dabbed around a real palette.

/** The ring as a share of the palette box: center and radii (in %), and its start and end angles. */
const RING = { cx: 48, cy: 50, rx: 40, ry: 28, from: 240, to: 18 } as const;
/** The palette box's width over its height (theme.css `.pool` aspect-ratio 280 / 98). */
const ASPECT = 280 / 98;
const SAMPLES = 240;

export interface RimSpot {
  /** Left and top of the place's center, in % of the palette box. */
  x: number;
  y: number;
}

function pointAt(degrees: number): RimSpot {
  const a = (degrees * Math.PI) / 180;
  return { x: RING.cx + Math.cos(a) * RING.rx, y: RING.cy + Math.sin(a) * RING.ry };
}

/**
 * `count` places spread evenly by distance along the ring (not by angle, which
 * would bunch them at the narrow ends of a wide oval). One place sits at the start.
 */
export function rimSpots(count: number): RimSpot[] {
  if (count <= 0) return [];
  if (count === 1) return [pointAt(RING.from)];
  // Sample the arc, measuring true lengths: x is stretched by the box's aspect.
  const points = Array.from({ length: SAMPLES + 1 }, (_, i) => pointAt(RING.from + ((RING.to - RING.from) * i) / SAMPLES));
  const lengths = [0];
  for (let i = 1; i <= SAMPLES; i++) {
    const dx = (points[i]!.x - points[i - 1]!.x) * ASPECT;
    const dy = points[i]!.y - points[i - 1]!.y;
    lengths.push(lengths[i - 1]! + Math.hypot(dx, dy));
  }
  const total = lengths[SAMPLES]!;
  const spots: RimSpot[] = [];
  let j = 0;
  for (let k = 0; k < count; k++) {
    const target = (total * k) / (count - 1);
    while (j < SAMPLES && lengths[j + 1]! < target) j++;
    const span = (lengths[j + 1] ?? total) - lengths[j]!;
    const t = span > 0 ? Math.min(1, (target - lengths[j]!) / span) : 0;
    const a = points[j]!;
    const b = points[Math.min(j + 1, SAMPLES)]!;
    spots.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return spots;
}
