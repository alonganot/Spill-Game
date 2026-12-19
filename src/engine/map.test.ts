import { describe, expect, it } from 'vitest';
import { MAP_RULES } from '../data/map';
import { allPaths, generateActMap, mapNode, reachableFrom } from './map';
import type { ActMap, MapRules } from './types';

const SEEDS = 1000;
const ACTS = [1, 2, 3, 4, 5];

const MAPS: { map: ActMap; label: string }[] = [];
for (let seed = 0; seed < SEEDS; seed++) {
  for (const act of ACTS) MAPS.push({ map: generateActMap(MAP_RULES, seed * 7919 + 1, act), label: `seed ${seed}, act ${act}` });
}

/** Runs `check` on every map and expects no problem: `problem(text)` records one (far faster than an `expect` per node). */
function everyMap(check: (map: ActMap, problem: (text: string) => void) => void): void {
  const problems: string[] = [];
  for (const { map, label } of MAPS) check(map, (text) => problems.push(`${label}: ${text}`));
  expect(problems.slice(0, 10)).toEqual([]);
}

const kindsOf = (map: ActMap) => map.rows.map((row) => row.map((n) => n.kind));

describe('generateActMap', () => {
  it('gives the same map for the same seed and Act', () => {
    for (const seed of [0, 1, 20261219, 0xffffffff]) {
      for (const act of ACTS) expect(generateActMap(MAP_RULES, seed, act)).toEqual(generateActMap(MAP_RULES, seed, act));
    }
  });

  it('gives each Act of a seed, and each seed, its own map', () => {
    let sameActs = 0;
    let sameSeeds = 0;
    for (let seed = 0; seed < 200; seed++) {
      const a1 = JSON.stringify(kindsOf(generateActMap(MAP_RULES, seed, 1)));
      if (a1 === JSON.stringify(kindsOf(generateActMap(MAP_RULES, seed, 2)))) sameActs++;
      if (a1 === JSON.stringify(kindsOf(generateActMap(MAP_RULES, seed + 1, 1)))) sameSeeds++;
    }
    expect(sameActs).toBeLessThan(5);
    expect(sameSeeds).toBeLessThan(5);
  });

  it('has the rules’ rows and widths, a Fight row first, Rests and Shops before a single Boss', () => {
    const { rows, firstRowWidth, rowWidth } = MAP_RULES;
    everyMap((map, problem) => {
      if (map.rows.length !== rows) problem(`${map.rows.length} rows`);
      const first = map.rows[0]!;
      if (first.length !== firstRowWidth || first.some((n) => n.kind !== 'fight')) problem('row 1 is not all Fights');
      for (const row of map.rows.slice(1, -1)) if (row.length < rowWidth.min || row.length > rowWidth.max) problem(`a row of ${row.length}`);
      const preBoss = map.rows[rows - 2]!.map((n) => n.kind);
      if (preBoss.some((k) => k !== 'rest' && k !== 'shop')) problem(`row ${rows - 1} holds ${preBoss}`);
      if (!preBoss.includes('rest') || !preBoss.includes('shop')) problem(`row ${rows - 1} lacks a Rest or a Shop`);
      const bossRow = map.rows[rows - 1]!;
      if (bossRow.length !== 1 || bossRow[0]!.kind !== 'boss' || bossRow[0]!.next.length) problem('the last row is not a single Boss');
      if (map.rows.slice(0, -1).flat().some((n) => n.kind === 'boss')) problem('a Boss before the last row');
    });
  });

  it('names and places every node uniquely', () => {
    everyMap((map, problem) => {
      const ids = map.rows.flat().map((n) => n.id);
      if (new Set(ids).size !== ids.length) problem('duplicate ids');
      map.rows.forEach((row, r) =>
        row.forEach((n, i) => {
          if (n.row !== r + 1 || n.index !== i || n.id !== `a${map.act}r${r + 1}n${i}`) problem(`${n.id} misplaced`);
        }),
      );
    });
  });

  it('reaches every node from row 1, leads every node to the Boss, and keeps every path the length of the Act', () => {
    everyMap((map, problem) => {
      const boss = map.rows[map.rows.length - 1]![0]!.id;
      const reached = new Set(map.rows[0]!.flatMap((n) => [...reachableFrom(map, n.id)]));
      for (const node of map.rows.flat()) {
        if (!reached.has(node.id)) problem(`${node.id} unreachable`);
        if (!reachableFrom(map, node.id).has(boss)) problem(`${node.id} misses the Boss`);
        for (const id of node.next) if (mapNode(map, id)?.row !== node.row + 1) problem(`${node.id} -> ${id} skips a row`);
      }
      for (const path of allPaths(map)) if (path.length !== map.rows.length) problem(`a path of ${path.length}`);
    });
  });

  it('never crosses two paths between rows', () => {
    everyMap((map, problem) => {
      for (const row of map.rows.slice(0, -1)) {
        const edges = row.flatMap((n) => n.next.map((id) => [n.index, mapNode(map, id)!.index] as const));
        for (const [a, b] of edges) for (const [c, d] of edges) if (a < c && b > d) problem(`row ${row[0]!.row}: ${a}->${b} crosses ${c}->${d}`);
      }
    });
  });

  it('offers a path with a Shop and a path that avoids every Elite', () => {
    everyMap((map, problem) => {
      const paths = allPaths(map);
      if (!paths.some((p) => p.some((n) => n.kind === 'shop'))) problem('no path with a Shop');
      if (!paths.some((p) => p.every((n) => n.kind !== 'elite'))) problem('every path meets an Elite');
    });
  });

  it('keeps Elites, Shops, and Rests to their rows and limits', () => {
    const { eliteFirstRow, maxElites, restShopRows, noRepeat, rows } = MAP_RULES;
    let elitesSeen = 0;
    let eventsSeen = 0;
    everyMap((map, problem) => {
      const nodes = map.rows.flat();
      const elites = nodes.filter((n) => n.kind === 'elite');
      elitesSeen += elites.length;
      eventsSeen += nodes.filter((n) => n.kind === 'event').length;
      if (elites.length > maxElites) problem(`${elites.length} Elites`);
      for (const e of elites) if (e.row < eliteFirstRow) problem(`an Elite on row ${e.row}`);
      for (const n of nodes) {
        if ((n.kind === 'shop' || n.kind === 'rest') && n.row !== rows - 1 && (n.row < restShopRows.first || n.row > restShopRows.last)) {
          problem(`a ${n.kind} on row ${n.row}`);
        }
        if (!noRepeat.includes(n.kind)) continue;
        for (const id of n.next) if (mapNode(map, id)!.kind === n.kind) problem(`${n.id} -> ${id}: ${n.kind} twice`);
      }
    });
    // The draw really uses its weights: Elites and Events both show up often.
    expect(elitesSeen).toBeGreaterThan(SEEDS);
    expect(eventsSeen).toBeGreaterThan(SEEDS * 5);
  });

  it('turns Elites into Fights when every path would meet one', () => {
    const allElites: MapRules = { ...MAP_RULES, weights: { fight: 0, event: 0, elite: 1, shop: 0, rest: 0 }, maxElites: 99, noRepeat: [] };
    for (let seed = 0; seed < 200; seed++) {
      const map = generateActMap(allElites, seed, 1);
      expect(allPaths(map).some((p) => p.every((n) => n.kind !== 'elite')), `seed ${seed}`).toBe(true);
    }
  });
});
