import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  eventChoiceBlock,
  eventDefinition,
  isLeaveChoice,
  paintTier,
  upgradableSpells,
  type Color,
  type EventChoice,
  type EventEffect,
  type EventResult,
  type FaceTarget,
  type RunConfig,
  type RunError,
  type RunEvent,
  type RunState,
} from '../engine';
import { EVENT_CAST } from '../data/eventFigures';
import { t, tId } from '../i18n';
import { CoinIcon, coinText } from './CoinIcon';
import { FrameGems } from './components';
import { ConfirmDialog } from './ConfirmDialog';
import { EventFigure } from './EventFigure';
import { brushEffect, brushName, colorName, dieName, spellBaseName, spellName } from './names';
import { PaintDrop } from './PaintDrop';
import { BrushIcon } from './BrushRow';
import { RepaintDialog } from './RepaintDialog';
import { choiceKeyStep, ignoreHeldKey } from './shortcuts';
import { SpellPicker, UpgradePreview } from './SpellUpgrade';
import './map.css';

interface EventScreenProps {
  run: RunState;
  config: RunConfig;
  /** Settings or the menu is on top: the arrow keys are theirs. */
  paused: boolean;
  /** The run's last refused action, if any: a refused choice opens the cards again. */
  error: RunError | null;
  onChoose: (index: number, pick: { face?: FaceTarget; attackId?: string }) => void;
  onLeave: () => void;
}

/** A line of a card or a result: a small icon (null for none), then its text. */
interface Line {
  icon: ReactNode;
  text: ReactNode;
}

const heart = "❤";
const DROP = 16;
/** How long Leave's goodbye stays up before the map opens. */
const GOODBYE_MS = 1200;

/** What an effect does, in a card's words (before it's taken). */
function effectLine(effect: EventEffect, run: RunState, paint: Color | null): Line {
  switch (effect.type) {
    case 'gold':
      return effect.amount >= 0
        ? { icon: null, text: coinText(t('event.fx.gold', { amount: effect.amount })) }
        : { icon: null, text: coinText(t('event.fx.goldLoss', { amount: -effect.amount })) };
    case 'hp':
      return effect.amount >= 0
        ? { icon: heart, text: t(run.hp >= run.maxHp ? 'event.fx.healFull' : 'event.fx.heal', { amount: effect.amount }) }
        : { icon: heart, text: t('event.fx.hurt', { amount: -effect.amount }) };
    case 'healShare': {
      const amount = Math.ceil(run.maxHp * effect.share);
      return { icon: heart, text: t(run.hp >= run.maxHp ? 'event.fx.healFull' : 'event.fx.heal', { amount }) };
    }
    case 'maxHp':
      return { icon: heart, text: t('event.fx.maxHp', { amount: effect.amount }) };
    case 'upgrade':
      return { icon: '✨', text: t(effect.pick === 'choose' ? 'event.fx.upgradeChoose' : 'event.fx.upgradeRandom') };
    case 'paint':
      return paint
        ? { icon: <PaintDrop color={paint} size={DROP} />, text: t('event.fx.paint', { color: colorName(paint) }) }
        : { icon: '✨', text: t('event.fx.paintNone') };
    case 'dirty':
      return { icon: <PaintDrop color="dirty" size={DROP} />, text: t('event.fx.dirty', { count: effect.faces }) };
    case 'cleanAll':
      return { icon: '✨', text: t('event.fx.cleanAll') };
    case 'brush':
      return { icon: <BrushIcon brush="any" size={DROP} />, text: t('event.fx.brush') };
  }
}

/** A choice's cost, or "Free". */
function costLine(choice: EventChoice): Line {
  const { gold = 0, hp = 0, maxHp = 0 } = choice.cost;
  if (gold > 0) return { icon: null, text: coinText(t('event.cost.gold', { amount: gold })) };
  if (hp > 0) return { icon: heart, text: t('event.cost.hp', { amount: hp }) };
  if (maxHp > 0) return { icon: heart, text: t('event.cost.maxHp', { amount: maxHp }) };
  return { icon: null, text: t('event.cost.free') };
}

function hasCost({ cost }: EventChoice): boolean {
  return (cost.gold ?? 0) > 0 || (cost.hp ?? 0) > 0 || (cost.maxHp ?? 0) > 0;
}

/** The big icon on a choice's card: what it's mostly for. */
function choiceIcon(choice: EventChoice, paint: Color | null): ReactNode {
  if (choice.outcomes.length > 1) return '🎲';
  const effects = choice.outcomes[0]!.effects;
  const first = effects.find((e) => e.type !== 'dirty') ?? effects[0];
  if (!first) return '🚪';
  switch (first.type) {
    case 'gold':
      return <CoinIcon size={35} />;
    case 'hp':
    case 'healShare':
    case 'maxHp':
      return '❤';
    case 'paint':
      return paint ? <PaintDrop color={paint} size={36} /> : '✨';
    case 'dirty':
      return <PaintDrop color="dirty" size={36} />;
    case 'brush':
      return <BrushIcon brush="any" size={36} />;
    default:
      return '✨';
  }
}

function LineList({ lines, className }: { lines: readonly Line[]; className: string }) {
  return (
    <span className={className}>
      {lines.map((line, i) => (
        <span key={i} className="event-line">
          {/* Always there, blank for a line whose text draws its own coin, so the texts line up. */}
          <span className="event-line-icon" aria-hidden="true">
            {line.icon}
          </span>
          <span>{line.text}</span>
        </span>
      ))}
    </span>
  );
}

/** What a choice costs and gives: one line each, or a gamble's outcomes with their odds. */
function ChoiceDetail({ choice, run, paint }: { choice: EventChoice; run: RunState; paint: Color | null }) {
  const total = choice.outcomes.reduce((sum, o) => sum + o.weight, 0);
  const free = choice.outcomes.length === 1 && choice.outcomes[0]!.effects.length === 0;
  // Leave: its name says it all.
  if (free) return null;
  return (
    <span className="choice-detail event-detail">
      <LineList lines={[costLine(choice)]} className={hasCost(choice) ? 'event-cost' : 'event-cost event-free'} />
      {choice.outcomes.length === 1 ? (
        <LineList lines={choice.outcomes[0]!.effects.map((e) => effectLine(e, run, paint))} className="event-gives" />
      ) : (
        <span className="event-odds">
          {choice.outcomes.map((outcome) => (
            <span key={outcome.id} className="event-odd">
              <span className="event-chance">{t('event.chance', { percent: Math.round((outcome.weight / total) * 100) })}</span>
              {outcome.effects.length === 0 ? (
                <span className="event-line">{t('event.fx.nothing')}</span>
              ) : (
                <LineList lines={outcome.effects.map((e) => effectLine(e, run, paint))} className="event-gives" />
              )}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

/** What a taken choice did, line by line (it's already applied to `run`). */
function resultLines(result: EventResult, run: RunState, config: RunConfig, paint: Color | null): Line[] {
  const lines: Line[] = [];
  if (result.gold > 0) lines.push({ icon: null, text: coinText(t('event.got.gold', { amount: result.gold })) });
  if (result.gold < 0) lines.push({ icon: null, text: coinText(t('event.got.goldLoss', { amount: -result.gold })) });
  if (result.maxHp !== 0) {
    lines.push({ icon: heart, text: t('event.got.maxHp', { from: run.maxHp - result.maxHp, to: run.maxHp }) });
  }
  if (result.hp !== 0) lines.push({ icon: heart, text: t('reward.healDetail', { hp: run.hp - result.hp, after: run.hp }) });
  const attack = result.upgraded ? config.battle.attacks.find((a) => a.id === result.upgraded) : undefined;
  if (attack) {
    lines.push({
      icon: '✨',
      text: (
        <>
          {t('event.got.upgrade', { name: spellBaseName(attack), plus: spellName({ ...attack, upgraded: true }) })}
          <UpgradePreview attack={attack} />
        </>
      ),
    });
  }
  const die = (face: FaceTarget) => {
    const owner = run.dice[face.dieIndex];
    return owner ? dieName(owner) : '';
  };
  if (result.painted && paint) {
    lines.push({
      icon: <PaintDrop color={paint} size={DROP} />,
      text: t('event.got.painted', { die: die(result.painted), color: colorName(paint) }),
    });
  }
  for (const face of result.dirtied) {
    const from = run.stains.find((s) => s.dieIndex === face.dieIndex && s.faceIndex === face.faceIndex)?.from;
    lines.push({
      icon: <PaintDrop color="dirty" size={DROP} />,
      text: from ? t('event.got.dirtied', { die: die(face), color: colorName(from) }) : t('event.got.dirtiedFace', { die: die(face) }),
    });
  }
  for (const face of result.cleaned) {
    const color = run.dice[face.dieIndex]?.faces[face.faceIndex];
    lines.push({
      icon: color ? <PaintDrop color={color} size={DROP} /> : '✨',
      text: t('event.got.cleaned', { die: die(face), color: color ? colorName(color) : '' }),
    });
  }
  if (result.brush) lines.push({ icon: <BrushIcon brush={result.brush} size={DROP} />, text: t('event.got.brush', { name: brushName(result.brush), effect: brushEffect(result.brush) }) });
  if (lines.length === 0) lines.push({ icon: null, text: t('event.got.nothing') });
  return lines;
}

/**
 * A Mystery Event (RULES.md §4, Mystery Events; DESIGN.md §7, Mystery Event): the event's title, its figure saying the
 * scene in a speech bubble, and one Reward-style card per choice, as your reply, with its cost, what it gives, and a gamble's odds; a blocked card is greyed out
 * with its reason. A paint choice opens the repaint dialog, a chosen upgrade the spell picker. Once a choice is
 * taken the figure reacts and the result shows, with Continue, until the event is left; a reload shows the same screen.
 * Leave gets a short goodbye first, and is only sent (and saved) once that ends.
 */
export function EventScreen({ run, config, paused, error, onChoose, onLeave }: EventScreenProps) {
  const event = run.route?.event as RunEvent;
  const definition = eventDefinition(config, event.id);
  const result = event.result;
  // Which choice's dialog is open (a paint choice's repaint, a chosen upgrade's spell picker), and the spell picked.
  const [dialog, setDialog] = useState<{ index: number; kind: 'paint' | 'upgrade' } | null>(null);
  const [spell, setSpell] = useState<string | null>(null);
  // A choice was sent: every card disables until the result comes, so a double tap can't choose twice.
  const [sent, setSent] = useState(false);
  const [left, setLeft] = useState(false);
  // Leave was picked: its choice's index while the figure says goodbye.
  const [leaving, setLeaving] = useState<number | null>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const continueRef = useRef<HTMLButtonElement>(null);

  // A refused choice (the toast says why) leaves nothing taken, so the cards open again: at once while the error
  // shows, and for good once it changes or clears (a repeat of the same error included).
  useEffect(() => {
    setSent(false);
  }, [error]);
  const busy = sent && error === null;

  const blocks = definition.choices.map((_, i) => eventChoiceBlock(run, config, i));

  // Arriving, the first open card takes focus so Enter goes on; after a choice, Continue does.
  // Not while another screen is on top (or the run screen is still hidden): it runs again once it's gone.
  useEffect(() => {
    if (paused) return;
    if (result || leaving !== null) continueRef.current?.focus({ preventScroll: true });
    else cards.current.find((b) => b && !b.disabled)?.focus({ preventScroll: true });
  }, [result, leaving, paused]);

  // The goodbye ends by itself, or on Continue, whichever comes first. It waits (and starts over) while paused.
  const goodbyeDone = useRef(false);
  const endGoodbye = () => {
    if (leaving === null || goodbyeDone.current) return;
    goodbyeDone.current = true;
    onChoose(leaving, {});
  };
  const endGoodbyeRef = useRef(endGoodbye);
  useEffect(() => {
    endGoodbyeRef.current = endGoodbye;
  });
  useEffect(() => {
    if (leaving === null || paused) return;
    const timer = setTimeout(() => endGoodbyeRef.current(), GOODBYE_MS);
    return () => clearTimeout(timer);
  }, [leaving, paused]);

  // ← → (and ↑ ↓) move between the open cards, as on the map.
  const dialogOpen = dialog !== null;
  useEffect(() => {
    if (paused || result || leaving !== null || dialogOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const step = choiceKeyStep(e);
      if (step === null) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, select, textarea, [role="dialog"], [role="alertdialog"]')) return;
      const open = cards.current.filter((b): b is HTMLButtonElement => b !== null && !b.disabled);
      if (open.length === 0) return;
      e.preventDefault();
      const at = open.findIndex((b) => b === document.activeElement);
      const next = at < 0 ? 0 : (at + step + open.length) % open.length;
      open[next]!.focus();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [paused, result, leaving, dialogOpen]);

  const send = (index: number, pick: { face?: FaceTarget; attackId?: string } = {}) => {
    setDialog(null); // closes a dialog first, so a fast second click can't choose twice
    setSpell(null);
    setSent(true);
    onChoose(index, pick);
  };

  const pick = (index: number) => {
    if (isLeaveChoice(definition.choices[index]!)) {
      setLeaving(index);
      return;
    }
    const effects = definition.choices[index]!.outcomes.flatMap((o) => o.effects);
    if (effects.some((e) => e.type === 'paint')) setDialog({ index, kind: 'paint' });
    else if (effects.some((e) => e.type === 'upgrade' && e.pick === 'choose')) setDialog({ index, kind: 'upgrade' });
    else send(index);
  };

  const choiceLabel = (choice: EventChoice) => (isLeaveChoice(choice) ? t('event.leave') : tId(`event.${event.id}.choice.${choice.id}`));
  const taken = result ? definition.choices[result.choice] : undefined;
  const outcome = taken?.outcomes[result!.outcome];
  const cast = EVENT_CAST[event.id]!;
  const line = outcome ? `result.${outcome.id}` : leaving !== null ? 'bye' : 'scene';
  const dialogChoice = dialog ? definition.choices[dialog.index] : undefined;

  return (
    <section className="panel rest-screen event-screen">
      <h2>{tId(`event.${event.id}.title`)}</h2>
      <EventFigure figure={cast.figure} mood={outcome ? (cast.moods[outcome.id] ?? null) : null} line={tId(`event.${event.id}.${line}`)} />

      {result && taken && outcome ? (
        <div className="event-result ornate-frame" role="status">
          <FrameGems />
          <span className="event-result-choice">{choiceLabel(taken)}</span>
          <LineList lines={resultLines(result, run, config, event.paint)} className="event-result-lines" />
          <button
            ref={continueRef}
            type="button"
            className="btn btn-primary event-continue"
            disabled={left}
            onKeyDown={ignoreHeldKey}
            onClick={() => {
              setLeft(true);
              onLeave();
            }}
          >
            {t('battle.continue')}
          </button>
        </div>
      ) : leaving !== null ? (
        <div className="event-goodbye">
          <button ref={continueRef} type="button" className="btn btn-primary event-continue" onKeyDown={ignoreHeldKey} onClick={endGoodbye}>
            {t('battle.continue')}
          </button>
        </div>
      ) : (
        <div className={`choices event-choices event-choices-${definition.choices.length}`}>
          {definition.choices.map((choice, index) => {
            const block = blocks[index];
            const leave = isLeaveChoice(choice);
            return (
              <button
                key={choice.id}
                ref={(el) => {
                  cards.current[index] = el;
                }}
                type="button"
                className={`choice ornate-frame event-choice${leave ? ' event-leave' : ''}`}
                disabled={block !== null || busy}
                // Its action waits for the goodbye, so the press itself clicks.
                data-sfx={leave ? 'click' : undefined}
                onClick={() => pick(index)}
              >
                <FrameGems />
                <span className="choice-icon" aria-hidden="true">
                  {choiceIcon(choice, event.paint)}
                </span>
                <span className="event-choice-body">
                  <span className="choice-title">{choiceLabel(choice)}</span>
                  <ChoiceDetail choice={choice} run={run} paint={event.paint} />
                  {block && <span className="event-block">{tId(`error.${block}`)}</span>}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {dialog?.kind === 'paint' && dialogChoice && event.paint && (
        <RepaintDialog
          title={choiceLabel(dialogChoice)}
          dice={run.dice}
          paint={{ given: event.paint }}
          tierOf={(c) => paintTier(c, config)}
          confirmLabel={t('event.paintConfirm')}
          onConfirm={(face) => send(dialog.index, { face: { dieIndex: face.dieIndex, faceIndex: face.faceIndex } })}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'upgrade' && dialogChoice && (
        <ConfirmDialog
          title={choiceLabel(dialogChoice)}
          body={t('shop.targetedBody')}
          confirmLabel={t('shop.upgrade')}
          confirmDisabled={spell === null}
          onConfirm={() => spell !== null && send(dialog.index, { attackId: spell })}
          onCancel={() => {
            setDialog(null);
            setSpell(null);
          }}
        >
          <SpellPicker spells={upgradableSpells(run, config)} picked={spell} onPick={setSpell} />
        </ConfirmDialog>
      )}
    </section>
  );
}
