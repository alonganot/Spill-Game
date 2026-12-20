import { reachableFrom, type ActMap, type MapNode, type RunAction } from '../engine';

/**
 * How a node reads on the map (DESIGN.md §7, Map): `current` is where you are (the last node cleared),
 * `cleared` the rest of your path, `choice` where you can go now, `ahead` what can still be reached later,
 * and `missed` what the path you took has left behind.
 */
export type NodeState = 'current' | 'cleared' | 'choice' | 'ahead' | 'missed';

/** How a path between two nodes reads: your trail, a way open now, a way still possible, or one left behind. */
export type EdgeState = 'trail' | 'open' | 'quiet' | 'faded';

export interface PlacedNode {
  node: MapNode;
  /** The node's center, in % of the board's width and height. */
  x: number;
  y: number;
  state: NodeState;
}

export interface PlacedEdge {
  key: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  state: EdgeState;
}

export interface MapLayout {
  nodes: PlacedNode[];
  edges: PlacedEdge[];
  /** Where you stand at an Act's start, before row 1 (under it), in %. */
  start: { x: number; y: number };
}

/** A sliver of a row's band above the Boss, so its larger plate stays on the board. */
const TOP_PAD = 0.2;

/**
 * Places an Act's map on a board, row 1 at the bottom and the Boss at the top, with a band under row 1
 * for where you start (and a sliver over the Boss). A node sits at its index's share of its row, so the generator's paths never cross.
 * `current` is the last node cleared (null at the Act's start), `visited` every node taken this Act.
 */
export function mapLayout(map: ActMap, current: string | null, visited: ReadonlySet<string>, choices: ReadonlySet<string>): MapLayout {
  const rows = map.rows.length;
  const bands = rows + 1 + TOP_PAD;
  const yOf = (row: number) => ((rows - row + 0.5 + TOP_PAD) / bands) * 100;
  const start = { x: 50, y: ((rows + 0.5 + TOP_PAD) / bands) * 100 };
  const stillOpen = current === null ? null : reachableFrom(map, current);

  const placed = new Map<string, PlacedNode>();
  for (const row of map.rows) {
    for (const node of row) {
      let state: NodeState;
      if (node.id === current) state = 'current';
      else if (visited.has(node.id)) state = 'cleared';
      else if (choices.has(node.id)) state = 'choice';
      else if (stillOpen === null || stillOpen.has(node.id)) state = 'ahead';
      else state = 'missed';
      placed.set(node.id, { node, x: ((node.index + 0.5) / row.length) * 100, y: yOf(node.row), state });
    }
  }

  const alive = (state: NodeState) => state === 'current' || state === 'choice' || state === 'ahead';
  const edges: PlacedEdge[] = [];
  for (const first of map.rows[0] ?? []) {
    const to = placed.get(first.id)!;
    const state: EdgeState = to.state === 'current' || to.state === 'cleared' ? 'trail' : to.state === 'choice' ? 'open' : 'faded';
    edges.push({ key: `start-${first.id}`, from: start, to, state });
  }
  for (const from of placed.values()) {
    for (const id of from.node.next) {
      const to = placed.get(id);
      if (!to) continue;
      let state: EdgeState;
      if ((from.state === 'current' || from.state === 'cleared') && (to.state === 'current' || to.state === 'cleared')) state = 'trail';
      else if (from.state === 'current' && to.state === 'choice') state = 'open';
      else if (alive(from.state) && alive(to.state)) state = 'quiet';
      else state = 'faded';
      edges.push({ key: `${from.node.id}-${id}`, from, to, state });
    }
  }
  // Drawn in this order, so your trail and the open ways sit on top.
  const order: Record<EdgeState, number> = { faded: 0, quiet: 1, trail: 2, open: 3 };
  edges.sort((a, b) => order[a.state] - order[b.state]);
  return { nodes: [...placed.values()], edges, start };
}

/**
 * The nodes taken on an Act's map, from the run's actions (the run save keeps no path, only the actions):
 * every chosen node whose id belongs to that Act (`a{act}r…`, so an Endless map's ids never mix with an Act's).
 */
export function visitedNodes(actions: readonly RunAction[], act: number): Set<string> {
  const prefix = `a${act}r`;
  const visited = new Set<string>();
  for (const action of actions) if (action.type === 'chooseNode' && action.nodeId.startsWith(prefix)) visited.add(action.nodeId);
  return visited;
}
