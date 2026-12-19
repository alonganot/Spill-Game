import { createSeededRng } from './rng';
import type { ActMap, DrawnNodeKind, MapNode, MapNodeKind, MapRules, Rng } from './types';

/** Keeps the map's RNG stream apart from the run's, which the same seed starts. */
const MAP_STREAM = 0x3a9c0de;
/** Spreads Acts apart in the stream, so each Act of a seed gets its own map. */
const ACT_SPREAD = 0x9e3779b1;

/** The map's RNG for one Act of a seed: it never depends on the run's draws or the player's actions. */
export function mapRng(seed: number, act: number): Rng {
  return createSeededRng((seed ^ MAP_STREAM ^ Math.imul(act, ACT_SPREAD)) >>> 0);
}

const nodeId = (act: number, row: number, index: number) => `a${act}r${row}n${index}`;

const randomInt = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));

function pickWeighted<K extends string>(weights: readonly (readonly [K, number])[], rng: Rng): K {
  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  let roll = rng() * total;
  for (const [kind, w] of weights) {
    roll -= w;
    if (roll < 0) return kind;
  }
  return weights[weights.length - 1]![0];
}

/**
 * Edges between two rows of `from` and `to` nodes, as [fromIndex, toIndex] pairs: a staircase from the
 * leftmost pair to the rightmost, each step moving one row on, the other, or both. So every node has an
 * edge each way and no two edges cross.
 */
function staircase(from: number, to: number, rng: Rng): [number, number][] {
  let i = 0;
  let j = 0;
  const edges: [number, number][] = [[0, 0]];
  while (i < from - 1 || j < to - 1) {
    if (i === from - 1) j++;
    else if (j === to - 1) i++;
    else {
      const step = Math.floor(rng() * 3);
      if (step !== 1) i++;
      if (step !== 0) j++;
    }
    edges.push([i, j]);
  }
  return edges;
}

/**
 * One Act's map (RULES.md §4, Map). The same rules, seed, and Act always give the same map. Row 1 is
 * all Fights, the last row a single Boss, and the row before it only Rests and Shops (one of each at
 * least); the rows between are drawn by weight within the rules' limits. Every node can be reached
 * from row 1 and leads to the Boss, and some path avoids every Elite.
 */
export function generateActMap(rules: MapRules, seed: number, act: number): ActMap {
  const rng = mapRng(seed, act);
  const last = rules.rows;
  const widths = Array.from({ length: last }, (_, r) => {
    const row = r + 1;
    if (row === 1) return rules.firstRowWidth;
    if (row === last) return 1;
    return randomInt(rng, rules.rowWidth.min, rules.rowWidth.max);
  });

  const next: number[][][] = widths.map((w) => Array.from({ length: w }, () => []));
  const parents: number[][][] = widths.map((w) => Array.from({ length: w }, () => []));
  for (let r = 0; r < last - 1; r++) {
    for (const [i, j] of staircase(widths[r]!, widths[r + 1]!, rng)) {
      next[r]![i]!.push(j);
      parents[r + 1]![j]!.push(i);
    }
  }

  const kinds: MapNodeKind[][] = widths.map((w) => Array.from({ length: w }, (): MapNodeKind => 'fight'));
  kinds[last - 1]![0] = 'boss';
  let elites = 0;
  for (let r = 1; r < last - 2; r++) {
    const row = r + 1;
    for (let i = 0; i < widths[r]!; i++) {
      const parentKinds = new Set(parents[r]![i]!.map((p) => kinds[r - 1]![p]!));
      const allowed = (Object.entries(rules.weights) as [DrawnNodeKind, number][]).filter(([kind, w]) => {
        if (w <= 0) return false;
        if (rules.noRepeat.includes(kind) && parentKinds.has(kind)) return false;
        if (kind === 'elite') return row >= rules.eliteFirstRow && elites < rules.maxElites;
        if (kind === 'shop' || kind === 'rest') return row >= rules.restShopRows.first && row <= rules.restShopRows.last;
        return true;
      });
      const kind = allowed.length ? pickWeighted(allowed, rng) : 'fight';
      if (kind === 'elite') elites++;
      kinds[r]![i] = kind;
    }
  }

  const preBoss = kinds[last - 2]!;
  for (let i = 0; i < preBoss.length; i++) preBoss[i] = rng() < 0.5 ? 'rest' : 'shop';
  for (const kind of ['rest', 'shop'] as const) {
    if (!preBoss.includes(kind)) preBoss[Math.floor(rng() * preBoss.length)] = kind;
  }

  clearAnEliteFreePath(kinds, next);

  return {
    act,
    rows: kinds.map((row, r) =>
      row.map((kind, i): MapNode => ({
        id: nodeId(act, r + 1, i),
        row: r + 1,
        index: i,
        kind,
        next: next[r]![i]!.map((j) => nodeId(act, r + 2, j)),
      })),
    ),
  };
}

/** If every path meets an Elite, turns the Elites on the path with the fewest into Fights. */
function clearAnEliteFreePath(kinds: MapNodeKind[][], next: number[][][]): void {
  const last = kinds.length - 1;
  // fewest[r][i]: the fewest Elites on a path from node (r, i) to the Boss, and the next node on it.
  const fewest: { elites: number; via: number }[][] = kinds.map((row) => row.map(() => ({ elites: 0, via: -1 })));
  for (let r = last - 1; r >= 0; r--) {
    kinds[r]!.forEach((kind, i) => {
      let best = { elites: Infinity, via: -1 };
      for (const j of next[r]![i]!) if (fewest[r + 1]![j]!.elites < best.elites) best = { elites: fewest[r + 1]![j]!.elites, via: j };
      fewest[r]![i] = { elites: best.elites + (kind === 'elite' ? 1 : 0), via: best.via };
    });
  }
  let start = 0;
  fewest[0]!.forEach((f, i) => {
    if (f.elites < fewest[0]![start]!.elites) start = i;
  });
  for (let r = 0, i = start; r < last && fewest[r]![i]!.elites > 0; i = fewest[r]![i]!.via, r++) {
    if (kinds[r]![i] === 'elite') kinds[r]![i] = 'fight';
  }
}

/** A node of the map by its id. */
export function mapNode(map: ActMap, id: string): MapNode | undefined {
  for (const row of map.rows) for (const node of row) if (node.id === id) return node;
  return undefined;
}

/** The ids of every node reachable from `id` (itself included). */
export function reachableFrom(map: ActMap, id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const current = stack.pop()!;
    if (seen.has(current)) continue;
    seen.add(current);
    stack.push(...(mapNode(map, current)?.next ?? []));
  }
  return seen;
}

/** Every path through the map, from a row 1 node to the Boss. */
export function allPaths(map: ActMap): MapNode[][] {
  const paths: MapNode[][] = [];
  const walk = (node: MapNode, path: MapNode[]) => {
    const here = [...path, node];
    if (!node.next.length) paths.push(here);
    for (const id of node.next) walk(mapNode(map, id)!, here);
  };
  for (const start of map.rows[0] ?? []) walk(start, []);
  return paths;
}
