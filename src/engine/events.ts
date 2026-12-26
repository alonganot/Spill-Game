import { applyStain, cleanableFaces, isStainable } from './battle';
import { brushesLeft, drawBrush, gainBrush } from './brushes';
import { drawPaints, repaintDice } from './paint';
import { canUpgrade, drawDistinct, upgradableSpells } from './upgrades';
import type {
  DieDefinition,
  EventBlock,
  EventChoice,
  EventDefinition,
  EventResult,
  FaceTarget,
  Rng,
  RunConfig,
  RunError,
  RunEvent,
  RunState,
  StainRecord,
} from './types';

// Mystery Events (RULES.md §4, Mystery Events): drawing one at an Event node, and taking one of its choices.
// The events themselves are data (`src/data/events.ts`, reached through `RunConfig.map.events`).

/** The event with this id: in the run's pool, or its rare one. */
export function eventDefinition(config: RunConfig, id: string): EventDefinition {
  const rare = config.map?.rareEvent?.event;
  const event = rare?.id === id ? rare : config.map?.events.find((e) => e.id === id);
  if (!event) throw new Error(`Unknown event ${id}`);
  return event;
}

const paintEffects = (event: EventDefinition) =>
  event.choices.flatMap((c) => c.outcomes.flatMap((o) => o.effects.filter((e) => e.type === 'paint')));

/**
 * The event an Event node holds, drawn from the run RNG. Until the run has met its rare event (the Spillmaster), that one
 * gets a roll of its own first, unless no face could take its paint. Otherwise it's drawn evenly among those the run
 * hasn't met, or, once it has met them all, among all but the last one met. An event that paints draws its paint next: a
 * Secondary color some face lacks (never Rainbow), or null when the run paints no Secondary color.
 */
export function drawEvent(seen: readonly string[], dice: readonly DieDefinition[], config: RunConfig, rng: Rng): RunEvent {
  const rare = config.map?.rareEvent;
  if (rare && rare.chance > 0 && !seen.includes(rare.event.id)) {
    const paint = paintEffects(rare.event).find((e) => e.color)?.color ?? null;
    const usable = paint === null || dice.some((die) => die.faces.some((f) => f !== paint));
    if (usable && rng() < rare.chance) return { id: rare.event.id, paint, result: null };
  }
  const pool = config.map?.events ?? [];
  const unseen = pool.filter((e) => !seen.includes(e.id));
  const open = unseen.length > 0 ? unseen : pool.filter((e) => e.id !== seen[seen.length - 1]);
  const [event] = drawDistinct(open.length > 0 ? open : pool, 1, rng);
  if (!event) throw new Error('A map run needs at least one event');
  const secondary = { ...config, paintTiers: config.paintTiers.filter((t) => t.tier === 'secondary'), rainbowRepaintChance: 0 };
  const paint = paintEffects(event).length > 0 ? (drawPaints(dice, secondary, 1, rng)[0] ?? null) : null;
  return { id: event.id, paint, result: null };
}

/**
 * Why choice `index` of the run's event can't be taken now, or null when it can: its cost must be paid with
 * something left (gold up to all of it; HP and max HP only while at least 1 is left), and what it may do must be
 * possible (a spell left to upgrade, a paint to paint with, a Dirty face to clean, a Brush left to get).
 */
export function eventChoiceBlock(run: RunState, config: RunConfig, index: number): EventBlock | null {
  const event = run.route?.event;
  if (!event) return null;
  const choice = eventDefinition(config, event.id).choices[index];
  if (!choice) return null;
  const { gold = 0, hp = 0, maxHp = 0 } = choice.cost;
  if (run.gold < gold) return 'not_enough_gold';
  if (hp > 0 && run.hp <= hp) return 'not_enough_hp';
  if (maxHp > 0 && run.maxHp <= maxHp) return 'not_enough_max_hp';
  const effects = choice.outcomes.flatMap((o) => o.effects);
  if (effects.some((e) => e.type === 'upgrade') && upgradableSpells(run, config).length === 0) return 'no_upgradable_spell';
  if (effects.some((e) => e.type === 'paint') && !event.paint) return 'no_paint';
  if (effects.some((e) => e.type === 'cleanAll') && cleanableFaces(run.dice, run.stains).length === 0) return 'no_dirty_face';
  if (effects.some((e) => e.type === 'brush') && brushesLeft(run, config).length === 0) return 'no_brush_left';
  return null;
}

/** Whether a choice is plain walking away: free, sure, and doing nothing (it leaves the event at once). */
export function isLeaveChoice(choice: EventChoice): boolean {
  const { gold = 0, hp = 0, maxHp = 0 } = choice.cost;
  return gold === 0 && hp === 0 && maxHp === 0 && choice.outcomes.length === 1 && choice.outcomes[0]!.effects.length === 0;
}

export type EventChoiceResult = { ok: true; state: RunState } | { ok: false; error: RunError };

/**
 * Takes choice `index` of the run's event (RULES.md §4, Mystery Events): pays its cost, draws its outcome by weight
 * (from the run RNG, only when it has more than one), then applies the outcome's effects in order, drawing a random
 * upgrade's spell, Dirty faces, and a Brush from the run RNG as they come. `face` is the face a `paint` effect paints (a face
 * just painted is never turned Dirty by the same choice); `attackId` the spell a chosen upgrade upgrades. The result
 * stays on the event until it's left.
 */
export function takeEventChoice(
  run: RunState,
  config: RunConfig,
  index: number,
  pick: { face?: FaceTarget; attackId?: string },
  rng: Rng,
): EventChoiceResult {
  const event = run.route?.event;
  if (!event || event.result) return { ok: false, error: 'wrong_phase' };
  const choice = eventDefinition(config, event.id).choices[index];
  if (!choice) return { ok: false, error: 'invalid_target' };
  const block = eventChoiceBlock(run, config, index);
  if (block) return { ok: false, error: block };

  const { gold: goldCost = 0, hp: hpCost = 0, maxHp: maxHpCost = 0 } = choice.cost;
  let maxHp = run.maxHp - maxHpCost;
  let hp = Math.min(maxHp, run.hp - hpCost);
  let gold = run.gold - goldCost;
  let dice = run.dice;
  let stains: StainRecord[] = run.stains;
  let upgradedSpells = run.upgradedSpells;
  let brushes = run.brushes;
  const result: EventResult = { choice: index, outcome: 0, gold: 0, hp: 0, maxHp: 0, upgraded: null, painted: null, dirtied: [], cleaned: [], brush: null };

  if (choice.outcomes.length > 1) {
    const total = choice.outcomes.reduce((sum, o) => sum + o.weight, 0);
    let roll = rng() * total;
    const drawn = choice.outcomes.findIndex((o) => (roll -= o.weight) < 0);
    result.outcome = drawn < 0 ? choice.outcomes.length - 1 : drawn;
  }

  for (const effect of choice.outcomes[result.outcome]!.effects) {
    switch (effect.type) {
      case 'gold':
        gold = Math.max(0, gold + effect.amount);
        break;
      case 'hp':
        hp = Math.max(1, Math.min(maxHp, hp + effect.amount));
        break;
      case 'healShare':
        hp = Math.min(maxHp, hp + Math.ceil(maxHp * effect.share));
        break;
      case 'maxHp':
        maxHp = Math.max(1, maxHp + effect.amount);
        hp = Math.max(1, Math.min(maxHp, hp + Math.max(0, effect.amount)));
        break;
      case 'upgrade': {
        let spell: string | undefined;
        if (effect.pick === 'choose') {
          if (!pick.attackId || !canUpgrade({ upgradedSpells }, config, pick.attackId)) return { ok: false, error: 'not_upgradable' };
          spell = pick.attackId;
        } else {
          spell = drawDistinct(upgradableSpells({ upgradedSpells }, config), 1, rng)[0]?.id;
        }
        if (spell) {
          upgradedSpells = [...upgradedSpells, spell];
          result.upgraded = spell;
        }
        break;
      }
      case 'paint': {
        if (!pick.face || !event.paint) return { ok: false, error: 'invalid_target' };
        const painted = repaintDice(dice, { ...pick.face, color: event.paint }, config);
        if (!painted) return { ok: false, error: 'invalid_target' };
        dice = painted;
        result.painted = { dieIndex: pick.face.dieIndex, faceIndex: pick.face.faceIndex };
        break;
      }
      case 'dirty': {
        const clean = dice.flatMap((die, dieIndex) =>
          die.faces.flatMap((color, faceIndex) => {
            const justPainted = result.painted?.dieIndex === dieIndex && result.painted.faceIndex === faceIndex;
            return isStainable(color) && !justPainted ? [{ dieIndex, faceIndex, from: color }] : [];
          }),
        );
        for (const face of drawDistinct(clean, effect.faces, rng)) {
          dice = applyStain(dice, face.dieIndex, face.faceIndex);
          stains = [...stains.filter((r) => r.dieIndex !== face.dieIndex || r.faceIndex !== face.faceIndex), face];
          result.dirtied.push({ dieIndex: face.dieIndex, faceIndex: face.faceIndex });
        }
        break;
      }
      case 'cleanAll': {
        for (const face of cleanableFaces(dice, stains)) {
          dice = dice.map((d, i) => (i === face.dieIndex ? { ...d, faces: d.faces.map((c, f) => (f === face.faceIndex ? face.from : c)) } : d));
          result.cleaned.push({ dieIndex: face.dieIndex, faceIndex: face.faceIndex });
        }
        break;
      }
      case 'brush': {
        // Hake Brush raises max HP and HP as it comes, so the result counts it.
        const brush = drawBrush({ brushes }, config, rng);
        if (brush) {
          const gained = gainBrush({ ...run, brushes, hp, maxHp }, config, brush);
          ({ brushes, hp, maxHp } = gained);
          result.brush = brush;
        }
        break;
      }
    }
  }

  result.gold = gold - run.gold;
  result.hp = hp - run.hp;
  result.maxHp = maxHp - run.maxHp;
  const route = { ...run.route!, event: { ...event, result } };
  return { ok: true, state: { ...run, gold, hp, maxHp, dice, stains, upgradedSpells, brushes, route } };
}
