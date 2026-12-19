import { describe, expect, it } from 'vitest';
import { applyRunAction, createRun, createSeededRng, generateActMap, nextNodes, reachableFrom, type RunAction } from '../engine';
import { MAP_RULES } from '../data/map';
import { defaultRunConfig } from '../data/run';
import { mapLayout, visitedNodes } from './mapLayout';
import { stageLabel } from './RunScreen';

const map = generateActMap(MAP_RULES, 7, 1);
const ids = (nodes: readonly { id: string }[]) => new Set(nodes.map((n) => n.id));

describe('mapLayout', () => {
  it('puts row 1 at the bottom, the Boss at the top, and the start under row 1', () => {
    const { nodes, start } = mapLayout(map, null, new Set(), ids(map.rows[0]!));
    const y = (row: number) => nodes.find((n) => n.node.row === row)!.y;
    for (let row = 1; row < map.rows.length; row++) expect(y(row)).toBeGreaterThan(y(row + 1));
    expect(start.y).toBeGreaterThan(y(1));
    expect(nodes.find((n) => n.node.kind === 'boss')!.x).toBe(50);
  });

  it('keeps every node inside the board, in index order across its row', () => {
    const { nodes } = mapLayout(map, null, new Set(), new Set());
    for (const { x, y } of nodes) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(100);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(100);
    }
    for (const row of map.rows) {
      const xs = row.map((n) => nodes.find((p) => p.node.id === n.id)!.x);
      expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    }
  });

  it('at an Act start, row 1 is the choice, every way from the start is open, and the rest is ahead', () => {
    const { nodes, edges } = mapLayout(map, null, new Set(), ids(map.rows[0]!));
    for (const n of nodes) expect(n.state).toBe(n.node.row === 1 ? 'choice' : 'ahead');
    expect(edges.filter((e) => e.key.startsWith('start-')).every((e) => e.state === 'open')).toBe(true);
  });

  it('after a step, marks where you are, your trail, the choices, and what was passed by', () => {
    const first = map.rows[0]![0]!;
    const choices = ids(first.next.map((id) => ({ id })));
    const { nodes, edges } = mapLayout(map, first.id, new Set([first.id]), choices);
    const open = reachableFrom(map, first.id);
    for (const n of nodes) {
      if (n.node.id === first.id) expect(n.state).toBe('current');
      else if (choices.has(n.node.id)) expect(n.state).toBe('choice');
      else if (open.has(n.node.id)) expect(n.state).toBe('ahead');
      else expect(n.state).toBe('missed');
    }
    expect(edges.find((e) => e.key === `start-${first.id}`)!.state).toBe('trail');
    for (const id of first.next) expect(edges.find((e) => e.key === `${first.id}-${id}`)!.state).toBe('open');
    // The trail and the open ways are drawn last, on top.
    const order = edges.map((e) => ['faded', 'quiet', 'trail', 'open'].indexOf(e.state));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
});

describe('visitedNodes', () => {
  it("takes only the chosen nodes of the Act asked for", () => {
    const actions: RunAction[] = [
      { type: 'chooseNode', nodeId: 'a1r1n0' },
      { type: 'restHeal' },
      { type: 'chooseNode', nodeId: 'a1r2n1' },
      { type: 'chooseNode', nodeId: 'a2r1n2' },
      { type: 'chooseNode', nodeId: 'a12r1n0' },
    ];
    expect([...visitedNodes(actions, 1)]).toEqual(['a1r1n0', 'a1r2n1']);
    expect([...visitedNodes(actions, 2)]).toEqual(['a2r1n2']);
  });
});

describe('stageLabel', () => {
  it('counts steps of the run, with where you are', () => {
    const config = defaultRunConfig();
    const rng = createSeededRng(3);
    const run = createRun(config, rng, 3).state;
    expect(stageLabel(run, 1)).toBe('Floor 1 · Step 1/27 · Act 1 · Map');
    const node = nextNodes(run)[0]!;
    const fight = applyRunAction(run, { type: 'chooseNode', nodeId: node.id }, config, rng);
    expect(fight.ok).toBe(true);
    expect(stageLabel(fight.state, 1)).toBe('Floor 1 · Step 1/27 · Act 1');
  });
});
