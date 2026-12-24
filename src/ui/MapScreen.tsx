import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { nextNodes, type MapNode, type MapNodeKind, type RunConfig, type RunState } from '../engine';
import type { CharacterId } from '../data/characters';
import { MAP_NODE_SPRITE } from '../data/sprites';
import { SkinnedHero } from './SkinFx';
import { formatNumber, t } from '../i18n';
import { FrameGems } from './components';
import { mapLayout, type NodeState } from './mapLayout';
import { mapNodeName } from './names';
import { PixelSprite } from './PixelSprite';
import { ignoreHeldKey, mapKeyStep } from './shortcuts';
import './map.css';

/** Where you stand on a map taller than its frame, as a share of the frame's height from its top. */
const HERE_IN_FRAME = 0.8;

/** Presses this soon after the map opens were meant for the screen before it (an event's goodbye ends by itself). */
const SETTLE_MS = 350;

/** The kinds in the map key, in the order a run meets them. */
const LEGEND: readonly MapNodeKind[] = ['fight', 'elite', 'event', 'rest', 'boss'];

interface MapScreenProps {
  run: RunState;
  config: RunConfig;
  characterId: CharacterId;
  /** The nodes taken on this Act's map (`visitedNodes`). */
  visited: ReadonlySet<string>;
  /** Another screen (Settings, the menu) is on top, so keys and focus are left alone. */
  paused: boolean;
  onChoose: (nodeId: string) => void;
}

/** What a stop holds, for the detail line: the kind's name over what it does. */
function about(kind: MapNodeKind, config: RunConfig, finalBoss: boolean): ReactNode {
  switch (kind) {
    case 'rest':
      return t('map.about.rest', {
        percent: formatNumber(Math.round(config.economy.rest.healShare * 100)),
      });
    case 'boss':
      return t(finalBoss ? 'map.about.bossFinal' : 'map.about.boss');
    default:
      return t(`map.about.${kind}`);
  }
}

/** Where the step's number is: an Act's rows follow the steps already behind it. */
function stepOf(node: MapNode, run: RunState): number {
  const route = run.route!;
  return (route.map.act - 1) * route.map.rows.length + node.row;
}

/**
 * The map between nodes (RULES.md §4, Map; DESIGN.md §7, Map): the whole Act, row 1 at the bottom and the Boss at
 * the top. You stand on the last node cleared; the stops you can go to glow; your trail is lit; what you passed by
 * fades. Mouse, touch, and keys (← → between the stops, Enter to go) all work.
 */
export function MapScreen({ run, config, characterId, visited, paused, onChoose }: MapScreenProps) {
  const route = run.route!;
  const { map } = route;
  const endlessNumber = map.act - route.acts;
  const choices = useMemo(() => nextNodes(run), [run]);
  const choiceIds = useMemo(() => new Set(choices.map((n) => n.id)), [choices]);
  const layout = useMemo(() => mapLayout(map, route.node, visited, choiceIds), [map, route.node, visited, choiceIds]);
  // The kind the detail box tells about: the stop or map key entry last hovered, focused, or tapped.
  const [shown, setShown] = useState<MapNodeKind | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const scroller = useRef<HTMLDivElement>(null);
  // Once a stop is chosen, the map stays up until the run moves on: a fast second tap can't choose again.
  // RunScreen remounts the map for each node (its `key`), which clears this, so focus never lands on a disabled stop.
  const [chosen, setChosen] = useState(false);
  const openedAt = useRef(0);
  useEffect(() => {
    openedAt.current = performance.now();
  }, []);

  const sorted = useMemo(() => [...choices].sort((a, b) => a.index - b.index), [choices]);

  // Arriving on the map, the first stop takes focus, so Enter goes on at once (as the result popup's button does).
  useEffect(() => {
    if (paused) return;
    const first = sorted[0];
    const button = first && buttons.current.get(first.id);
    if (!button) return;
    button.focus({ preventScroll: true });
  }, [sorted, paused]);

  // Where you stand on the board, in % of its height: the last node cleared, or the start band under row 1.
  const hereY = layout.nodes.find((n) => n.state === 'current')?.y ?? layout.start.y;

  // On a map taller than its frame (only the map scrolls), open it where you stand: low in the frame, so the stops
  // you can go to and more of the way ahead show over you. Set before the first paint, and again as the frame
  // changes size (a resize, the fonts loading), until you scroll the map yourself.
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box) return;
    let byHand = false;
    let ours = false;
    const place = () => {
      const max = box.scrollHeight - box.clientHeight;
      if (byHand || max <= 0) return;
      const target = Math.round(Math.min(max, Math.max(0, (hereY / 100) * box.scrollHeight - box.clientHeight * HERE_IN_FRAME)));
      // Only a real move fires a scroll event, so only then is the next one ours.
      if (Math.abs(box.scrollTop - target) < 1) return;
      ours = true;
      box.scrollTop = target;
    };
    const onScroll = () => {
      if (ours) ours = false;
      else byHand = true;
    };
    place();
    box.addEventListener('scroll', onScroll, { passive: true });
    const observer = new ResizeObserver(place);
    observer.observe(box);
    return () => {
      box.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, [hereY]);

  useEffect(() => {
    if (paused) return;
    const onKey = (e: KeyboardEvent) => {
      const step = mapKeyStep(e);
      if (step === null || sorted.length === 0) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, select, textarea, [role="dialog"]')) return;
      e.preventDefault();
      const at = sorted.findIndex((n) => buttons.current.get(n.id) === document.activeElement);
      const next = at < 0 ? 0 : (at + step + sorted.length) % sorted.length;
      buttons.current.get(sorted[next]!.id)?.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [sorted, paused]);

  const finalAct = map.act === route.acts;
  const label = (node: MapNode, state: NodeState) => {
    const params = { kind: mapNodeName(node.kind), step: stepOf(node, run) };
    if (state === 'current' || state === 'cleared') return t('map.nodeCleared', params);
    if (state === 'missed') return t('map.nodeMissed', params);
    return t('map.node', params);
  };
  const hero = (
    <SkinnedHero id={characterId} size={44} label={t('map.you')} className="map-hero" />
  );

  // Every text the detail box can show sits in the same cell, only the shown one visible, so the box is always as
  // tall as its longest text and nothing under it moves as it changes.
  const details: { key: string; kind: MapNodeKind | null }[] = [
    { key: 'pick', kind: null },
    ...LEGEND.map((kind) => ({ key: kind, kind })),
  ];

  return (
    <section className="panel map-screen">
      <div className="map-body">
        <header className="map-head">
          <h2>
            {endlessNumber > 0 ? t('map.titleEndless', { number: endlessNumber }) : t('map.title', { act: map.act })}
          </h2>
        </header>
        <div
          className="map-board ornate-frame"
          role="group"
          aria-label={
            endlessNumber > 0 ? t('map.labelEndless', { number: endlessNumber }) : t('map.label', { act: map.act })
          }
        >
          <FrameGems />
          {/* The map scrolls inside its frame only when the window is too short for all 9 rows; the page never does. */}
          <div className="map-scroll" ref={scroller}>
            <div className="map-canvas">
              <svg className="map-paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                {layout.edges.map((edge) => (
                  <line
                    key={edge.key}
                    className={`map-path map-path-${edge.state}`}
                    x1={edge.from.x}
                    y1={edge.from.y}
                    x2={edge.to.x}
                    y2={edge.to.y}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
              {route.node === null && (
                <span
                  className="map-start"
                  style={{
                    left: `${layout.start.x}%`,
                    top: `${layout.start.y}%`,
                  }}
                >
                  {hero}
                </span>
              )}
              {layout.nodes.map(({ node, x, y, state }) => {
                const className = `map-node map-node-${node.kind} map-node-${state}`;
                const style = { left: `${x}%`, top: `${y}%` };
                const icon = (
                  <PixelSprite
                    sprite={MAP_NODE_SPRITE}
                    frame={node.kind}
                    size={node.kind === 'boss' ? 44 : 33}
                    label=""
                    className="map-icon"
                  />
                );
                if (state === 'choice') {
                  return (
                    <button
                      key={node.id}
                      ref={(el) => {
                        if (el) buttons.current.set(node.id, el);
                        else buttons.current.delete(node.id);
                      }}
                      type="button"
                      className={className}
                      style={style}
                      aria-label={label(node, state)}
                      // The step plays its own sound (`mapStep`), not the button's click.
                      data-sfx="none"
                      disabled={chosen}
                      onPointerEnter={() => setShown(node.kind)}
                      onFocus={() => setShown(node.kind)}
                      onKeyDown={ignoreHeldKey}
                      onClick={() => {
                        if (chosen || performance.now() - openedAt.current < SETTLE_MS) return;
                        setChosen(true);
                        onChoose(node.id);
                      }}
                    >
                      {icon}
                    </button>
                  );
                }
                return (
                  // A tap or hover on any other stop shows what it holds, so the map can be read on a touch screen too.
                  <span
                    key={node.id}
                    className={className}
                    style={style}
                    role="img"
                    aria-label={label(node, state)}
                    onPointerEnter={() => setShown(node.kind)}
                    onClick={() => setShown(node.kind)}
                  >
                    {state === 'current' ? hero : icon}
                    {state === 'cleared' && (
                      <span className="map-check" aria-hidden="true">
                        ✓
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
        <aside className="map-side">
          <div className="map-detail px-frame">
            {details.map(({ key, kind }) => (
              <div
                key={key}
                className={`map-detail-item${kind === shown ? ' shown' : ''}`}
                aria-hidden={kind !== shown}
              >
                {kind ? (
                  <>
                    <PixelSprite sprite={MAP_NODE_SPRITE} frame={kind} size={33} label="" className="map-detail-icon" />
                    <span>
                      <span className="map-detail-name">{mapNodeName(kind)}</span>
                      <span className="map-detail-about">{about(kind, config, finalAct && kind === 'boss')}</span>
                    </span>
                  </>
                ) : (
                  <span className="map-detail-about">{t('map.pick')}</span>
                )}
              </div>
            ))}
          </div>
          <ul className="map-legend" aria-label={t('map.legend')}>
            {LEGEND.map((kind) => (
              // Hovering or tapping a key entry tells about its kind in the detail box, as a stop does.
              <li key={kind} onPointerEnter={() => setShown(kind)} onClick={() => setShown(kind)}>
                <PixelSprite sprite={MAP_NODE_SPRITE} frame={kind} size={22} label="" />
                <span>{mapNodeName(kind)}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}
