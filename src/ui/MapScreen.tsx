import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { nextNodes, type MapNode, type MapNodeKind, type RunConfig, type RunState } from '../engine';
import type { CharacterId } from '../data/characters';
import { HERO_SPRITES, MAP_NODE_SPRITE } from '../data/sprites';
import { formatNumber, t } from '../i18n';
import { coinText } from './CoinIcon';
import { FrameGems } from './components';
import { mapLayout, type NodeState } from './mapLayout';
import { mapNodeName } from './names';
import { PixelSprite } from './PixelSprite';
import { mapKeyStep } from './shortcuts';
import './map.css';

/** The kinds in the map key, in the order a run meets them. */
const LEGEND: readonly MapNodeKind[] = ['fight', 'elite', 'event', 'shop', 'rest', 'boss'];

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
    case 'event':
      return coinText(t('map.about.event', { amount: config.economy.eventGold }));
    case 'rest':
      return t('map.about.rest', { percent: formatNumber(Math.round(config.economy.rest.healShare * 100)) });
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
  const [shown, setShown] = useState<MapNode | null>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  // Once a stop is chosen, the map stays up until the run moves on: a fast second tap can't choose again.
  // RunScreen remounts the map for each node (its `key`), which clears this, so focus never lands on a disabled stop.
  const [chosen, setChosen] = useState(false);

  const sorted = useMemo(() => [...choices].sort((a, b) => a.index - b.index), [choices]);

  // Arriving on the map, the first stop takes focus, so Enter goes on at once (as the result popup's button does).
  useEffect(() => {
    if (paused) return;
    const first = sorted[0];
    if (first) buttons.current.get(first.id)?.focus({ preventScroll: true });
  }, [sorted, paused]);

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
    <PixelSprite sprite={HERO_SPRITES[characterId]} frame="idle" size={44} label={t('map.you')} className="map-hero" />
  );

  return (
    <section className="panel map-screen">
      <header className="map-head">
        <h2>{endlessNumber > 0 ? t('map.titleEndless', { number: endlessNumber }) : t('map.title', { act: map.act })}</h2>
        <p className="muted">{t('map.hint')}</p>
      </header>
      <div className="map-body">
        <div
          className="map-board ornate-frame"
          role="group"
          aria-label={endlessNumber > 0 ? t('map.labelEndless', { number: endlessNumber }) : t('map.label', { act: map.act })}
        >
          <FrameGems />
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
            <span className="map-start" style={{ left: `${layout.start.x}%`, top: `${layout.start.y}%` }}>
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
                  onPointerEnter={() => setShown(node)}
                  onFocus={() => setShown(node)}
                  onClick={() => {
                    if (chosen) return;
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
                onPointerEnter={() => setShown(node)}
                onClick={() => setShown(node)}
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
        <aside className="map-side">
          <div className="map-detail px-frame">
            {shown ? (
              <>
                <PixelSprite sprite={MAP_NODE_SPRITE} frame={shown.kind} size={33} label="" className="map-detail-icon" />
                <span>
                  <span className="map-detail-name">{mapNodeName(shown.kind)}</span>
                  <span className="map-detail-about">{about(shown.kind, config, finalAct && shown.kind === 'boss')}</span>
                </span>
              </>
            ) : (
              <span className="map-detail-about">{t('map.pick')}</span>
            )}
          </div>
          <ul className="map-legend" aria-label={t('map.legend')}>
            {LEGEND.map((kind) => (
              <li key={kind}>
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

