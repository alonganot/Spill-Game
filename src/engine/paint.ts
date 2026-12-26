import type { Color, DieDefinition, PaintTier, RepaintTarget, Rng, RunConfig } from './types';

// Repaint's paint draws and painting a face (RULES.md §4, Repaint), shared by the run, its Rests, and its events.

/**
 * Up to `count` distinct paint colors, drawn from the run RNG (RULES.md §4): each draw first rolls for
 * Rainbow (until one is drawn), then a rarity tier by weight, then one of its colors evenly. Only colors
 * some face lacks are drawn, so each can be used; a tier left with none shares its weight out among the
 * others. If no color fits any face, every unlocked color is in play instead. A Rainbow chance of 0 rolls nothing.
 */
export function drawPaints(dice: readonly DieDefinition[], config: RunConfig, count: number, rng: Rng): Color[] {
  const fits = (c: Color) => dice.some((die) => die.faces.some((f) => f !== c));
  // A tier without a weight (Rainbow's Mythic) only names its colors for `paintTier`: it's never rolled here.
  const weighted = config.paintTiers.filter((t) => t.weight > 0);
  let tiers = weighted.map((t) => ({ ...t, colors: t.colors.filter(fits) }));
  if (tiers.every((t) => t.colors.length === 0)) tiers = weighted.map((t) => ({ ...t, colors: [...t.colors] }));
  const drawn: Color[] = [];
  while (drawn.length < count) {
    if (config.rainbowRepaintChance > 0 && fits('rainbow') && !drawn.includes('rainbow') && rng() < config.rainbowRepaintChance) {
      drawn.push('rainbow');
      continue;
    }
    const open = tiers.filter((t) => t.colors.length > 0);
    const total = open.reduce((sum, t) => sum + t.weight, 0);
    if (open.length === 0) break;
    let roll = rng() * total;
    const tier = open.find((t) => (roll -= t.weight) < 0) ?? open[open.length - 1]!;
    const color = tier.colors[Math.floor(rng() * tier.colors.length)]!;
    drawn.push(color);
    tiers = tiers.map((t) => ({ ...t, colors: t.colors.filter((c) => c !== color) }));
  }
  return drawn;
}

/** The rarity tier a repaint color belongs to (null if this run can't paint it). */
export function paintTier(color: Color, config: RunConfig): PaintTier | null {
  return config.paintTiers.find((t) => t.colors.includes(color))?.tier ?? null;
}

/**
 * Returns new dice with one face repainted, or null if the target is invalid, the color
 * can't be painted this run (in no `paintTiers` tier), or it wouldn't change anything.
 */
export function repaintDice(
  dice: readonly DieDefinition[],
  { dieIndex, faceIndex, color }: RepaintTarget,
  config: RunConfig,
): DieDefinition[] | null {
  const die = dice[dieIndex];
  if (paintTier(color, config) === null) return null;
  if (!die || faceIndex < 0 || faceIndex >= die.faces.length || die.faces[faceIndex] === color) return null;
  const faces = die.faces.map((f, i) => (i === faceIndex ? color : f));
  return dice.map((d, i) => (i === dieIndex ? { ...d, faces } : d));
}
