import { createRef, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  canAfford,
  firstTargetableEnemy,
  isTouchable,
  isAreaSpell,
  mixColors,
  findMixPlan,
  payment,
  spendColors,
  getEnemyIntent,
  nextIntents,
  previewPlayerDamage,
  previewSpellDamage,
  previewTicks,
  attackHitDamage,
  castError,
  countedDrops,
  echoCopy,
  masteryAmount,
  skipResistance,
  type AttackDefinition,
  enemyTickStatus,
  type BattleAction,
  type BattleConfig,
  type BattleEvent,
  type BattleState,
  type Color,
  type EnemyIntent,
  type InterestRule,
  type EnemyState,
  type Effect,
  type MixRecipe,
  type RunPetConfig,
  type VictoryGold,
  bossIndex,
} from '../engine';
import { playSfx } from '../audio/audioEngine';
import { sfxFor } from '../audio/sfxFor';
import { playHaptic } from '../mobile/haptics';
import { MIX_HINT_MAX_MIXES } from '../data/balance';
import { enemySprite, petSkinSprite, skinVfx, type HeroFrame, type SpriteSheet } from '../data/sprites';
import type { SkinId, SkinVfx } from '../data/cosmetics';
import { Badges, FrameGems, HpBar, KeyHint } from './components';
import { BattleLog } from './BattleLog';
import { SpellCard, Spellbook, type Spell } from './Spellbook';
import { chipPopMs, dieLandMs, isQuickTick, useReducedMotion } from './anim';
import { RollStage, TrayDie } from './PixelDie';
import { EnemyStage, FlyingCoins, HeroStage, PetStage, Projectile, type PetPose } from './Fighters';
import { touchedOverlays } from './overlayLayers';
import { breaksArmor, breaksBlock, COLOR_HEX, floatsFor, glowHex, goldFrom, isLowHp, spellSplashes, stageFxFor } from './fx';
import { hapticFor } from './hapticFor';
import { defeats, hitStopMs, shakesArena } from './hitStop';
import { formatNumber, joinList, t, type MessageKey } from '../i18n';
import { brushName, colorName, petCost, petDescription, petKindName, petName, spellName } from './names';
import { useLocale } from './useLocale';
import { INTENT_ICON } from './intentIcon';
import { describeIntent, enemyLabels, formatEvent, intentTip, interestTip, thornsCheck, type IntentMark } from './format';
import { Tip, type TipLine } from './Tooltip';
import { BrushIcon, BrushRow } from './BrushRow';
import { FortuneLabel, FreeRerollButton, lostPlaces, MasteryChip, MasteryCounter, MasteryGainList, MasteryRing, type MasteryView } from './MasteryPanel';
import { beforeOpeningRoll, buildTimeline, diceAtBeat, type PetVitals } from './timeline';
import { chipsForPlan } from './mixHint';
import { usePlayback } from './usePlayback';
import { useDesktop, useKeyHints, useWindowSize } from './useMediaQuery';
import { getSettings, useSettings } from './settings';
import { DiceRack } from './DiceRack';
import { useChipDrag } from './useDrag';
import { resolveCursor, stepCursor, stepTarget, type Shortcut, type ShortcutMove, type SpellCursor } from './shortcuts';
import { useShortcuts } from './useShortcuts';
import { previewedSpell, stillToTick, usePreviewSources } from './spellPreview';
import { bowlResultAt, MixingBowl, WorkbenchProvider, type CastCheck, type Workbench } from './workbench';
import { PaintDrop } from './PaintDrop';
import { MedalAward, type MedalAwardProps } from './FloorMedals';
import type { ArenaId } from '../data/floors';
import type { PetId } from '../data/pets';
import type { BrushId } from '../data/brushes';
import {
  bowlResult,
  carryStaging,
  EMPTY_STAGING,
  keepSpells,
  place,
  remove,
  samePlaces,
  slotSource,
  spellReady,
  stagedIndices,
  type StageTarget,
  type Staging,
} from './staging';
import { findRoll, type RolledEvent } from './runSave';
import { rollSlots } from './rollSlots';
import { rimSpots } from './paletteRim';
import './battle.css';
import './fx.css';
import { CoinIcon, coinText } from './CoinIcon';
import { holdAchievementToasts } from './achievementToasts';


interface BattleScreenProps {
  battle: BattleState;
  /** The battle before the latest action, or null when this fight just started. */
  prevBattle: BattleState | null;
  config: BattleConfig;
  events: BattleEvent[];
  /** The fight's latest roll, which may be older than `events` (after a reload, for example). */
  lastRoll: RolledEvent | null;
  actionCount: number;
  isFinalFight: boolean;
  /** A Boss fight: its Boss's defeat shakes the arena (DESIGN.md §9). */
  isBossFight?: boolean;
  /** The run's gold, shown beside the player's HP. */
  gold: number;
  /** The run's gold interest rule, explained in the gold counter's tooltip. */
  interest: InterestRule;
  /** Settings or the menu is on top: Auto-cast waits until the player is back. */
  paused: boolean;
  /** An ad covers the game: a revive it paid for waits to play until it closes. */
  held?: boolean;
  /** The offer to revive, on the Defeated popup under See results (RULES.md §4, Reviving). */
  reviveOffer?: ReactNode;
  /** Asked before a keyboard shortcut does anything (DESIGN.md §6.7); false drops the press. The tutorial's script. */
  allowShortcut?: (move: ShortcutMove) => boolean;
  /** What the won fight pays, shown on the Victory popup; null until it's won. */
  reward: VictoryGold | null;
  /** The run's character, drawn as the hero (in its worn skin, from a run; the tutorial's is the default look). */
  heroSprite: SpriteSheet<HeroFrame>;
  /** The hero's skin effect (DESIGN.md §8–9); none by default. */
  heroVfx?: SkinVfx;
  /** The skin the run's pet wears; none (the default look) by default. */
  petSkin?: SkinId | null;
  /** The run's Arena (RULES.md §4, Floors): Arena 2 fights take the Molten Crucible's art. Default 1. */
  arena?: ArenaId;
  /** The Floor medal a won final fight earns (not on seeded runs), shown on the Victory popup. */
  medal?: MedalAwardProps | null;
  /** The Victory popup's button label, in place of Continue / Finish run (the tutorial's). */
  continueLabel?: string;
  /** Called when the workbench changes (pool, staged chips, lifted chip), for the tutorial's spotlight. */
  onWorkbench?: (bench: WorkbenchSnapshot) => void;
  /** The run's Brushes, beside your gold; each pulses on the beat it acts (DESIGN.md §7, Battle). */
  brushes?: readonly BrushId[];
  /** The run's Paint Mastery (RULES.md §4); null for a run without any (the tutorial). */
  mastery?: MasteryView | null;
  onAction: (action: BattleAction) => void;
  onContinue: () => void;
  /** Goes on to Endless from the won final fight; left out when the run can only finish there. */
  onEndless?: () => void;
}

/** What the player has on the workbench right now. */
export interface WorkbenchSnapshot {
  pool: readonly Color[];
  staging: Staging;
  selectedChip: number | null;
  autoCast: boolean;
  /** An action's beats are still playing (input locked until they finish or are skipped). */
  playing: boolean;
  /** The Spellbook is open. */
  bookOpen: boolean;
  /** The enemy single-target spells are aimed at. */
  target: number;
}

/** The bolt a pet sends to the enemy it acts on (Smear's Poison, Cinder's Bounty, Tock's Slow, Snare's bite); the rest send none. */
const PET_BOLT_COLORS: Partial<Record<PetId, string>> = {
  smear: COLOR_HEX.green,
  cinder: COLOR_HEX.gold,
  tock: COLOR_HEX.yellow,
  snare: COLOR_HEX.red,
};

export function BattleScreen({
  battle: state,
  prevBattle,
  config,
  events,
  lastRoll,
  actionCount,
  isFinalFight,
  isBossFight = false,
  gold,
  interest,
  paused,
  held = false,
  reviveOffer,
  allowShortcut,
  reward,
  heroSprite,
  heroVfx = null,
  petSkin = null,
  arena = 1,
  medal = null,
  continueLabel,
  onWorkbench,
  brushes = [],
  mastery = null,
  onAction,
  onContinue,
  onEndless,
}: BattleScreenProps) {
  const before = useMemo(() => prevBattle ?? beforeOpeningRoll(state, events), [prevBattle, state, events]);
  const steps = useMemo(() => buildTimeline(before, events, state, config.status), [before, events, state, config.status]);
  const { step, index, playing, skip } = usePlayback(steps, actionCount, held);
  // Achievement toasts wait for the beats, so they never give away a hit before it lands.
  useEffect(() => {
    holdAchievementToasts(playing);
    return () => holdAchievementToasts(false);
  }, [playing]);

  // The tray shows the last roll through mixes and attacks, and keeps the
  // previous roll on screen until this action's roll beat comes up.
  // A Reroll (Milestone 18) plays as a roll too; `findRoll` makes a new object, so it's kept per action.
  const rollIndex = events.findIndex((e) => e.type === 'rolled' || e.type === 'rerolled');
  const rollEvent = useMemo(() => findRoll(events) ?? undefined, [events]);
  const [rolls, setRolls] = useState<{ current?: RolledEvent; previous?: RolledEvent }>({ current: rollEvent ?? lastRoll ?? undefined });
  if (rollEvent && rollEvent !== rolls.current) setRolls({ current: rollEvent, previous: rolls.current });
  const beforeRollBeat = playing && rollEvent !== undefined && index < rollIndex;
  const shownRoll = beforeRollBeat ? rolls.previous : (rollEvent ?? rolls.current);
  const rolling = playing && (step.event?.type === 'rolled' || step.event?.type === 'rerolled');
  // The roll plays big in the middle of the screen, unless motion is reduced.
  const reducedMotion = useReducedMotion();
  const onStage = rolling && !reducedMotion && rollEvent !== undefined;
  const trayRef = useRef<HTMLDivElement>(null);
  const desktop = useDesktop();
  const { width: windowWidth, height: windowHeight } = useWindowSize();
  const enemyCount = config.enemies.length;
  const pet = config.pet ?? null;
  const pixel = fighterPixel(windowWidth, windowHeight, config.dice.length, pet !== null);
  const crowd = enemyCount >= 3 ? CROWD_SCALE[3] : enemyCount === 2 ? CROWD_SCALE[2] : 1;
  const enemySize = desktop ? 22 * Math.max(3, Math.floor(pixel * crowd)) : enemyCount >= 3 ? 56 : enemyCount === 2 ? 68 : 88;
  const heroSize = desktop ? 22 * pixel : 66;
  // The pet is a small creature: about half the hero's pixel scale, in whole pixels.
  const petSize = desktop ? 22 * Math.max(2, Math.floor(pixel / 2)) : 44;
  const keptCount = shownRoll ? shownRoll.colors.length - shownRoll.discarded.length : 0;
  const shownSlots = rollSlots(shownRoll, config.dice.length);

  // While the beats play, show the numbers of the current beat, not the final ones.
  const player = { ...state.player, ...step.player };
  const enemies = state.enemies.map((e, i) => ({ ...e, ...step.enemies[i] }));
  const pool = step.pool;
  // Gold earned mid-fight is already in the run's gold; count it up beat by beat during playback.
  const shownGold = gold - ((steps.at(-1)?.goldGained ?? 0) - step.goldGained);
  const locale = useLocale();
  const labels = useMemo(() => enemyLabels(config), [config, locale]);

  // The enemy single-target spells hit. It moves on to the next enemy spells can touch when it falls or is Scared.
  const [picked, setPicked] = useState(0);
  const pickedEnemy = state.enemies[picked];
  const target = pickedEnemy && isTouchable(pickedEnemy) ? picked : Math.max(0, firstTargetableEnemy(state));
  const choosing = enemyCount > 1 && state.phase === 'player';

  // Effects only play while the beats run; once settled, the sprites rest.
  const beatEvent = playing ? step.event : null;
  const beatKey = `${actionCount}-${index}`;
  // The run's dice already carry this action's Stains; each face keeps its old color until its
  // `stained` beat plays, where a splat of Dirty paint lands on it (DESIGN.md §6.1). A cleaned face
  // (Cleanse Die, Sanctuary, Cleansing) stays Dirty until its `cleaned` beat, where a sparkle marks it.
  const dice = useMemo(() => (playing ? diceAtBeat(config.dice, events, index) : config.dice), [playing, config.dice, events, index]);
  const faceMark =
    beatEvent?.type === 'stained' || beatEvent?.type === 'cleaned'
      ? { kind: beatEvent.type === 'stained' ? ('stain' as const) : ('rinse' as const), die: beatEvent.die, face: beatEvent.face, key: beatKey }
      : null;

  // Each beat makes its sound (and, in the mobile app, its vibration) as it starts (DESIGN.md §11); a roll also ticks as each die lands.
  // Nothing plays while the fight is behind Settings or the menu.
  useEffect(() => {
    if (paused || held || beatEvent === null) return;
    playSfx(sfxFor(beatEvent, config.attacks));
    if (getSettings().haptics) playHaptic(hapticFor(beatEvent));
    if ((beatEvent.type !== 'rolled' && beatEvent.type !== 'rerolled') || reducedMotion) return;
    const timers = beatEvent.colors.map((_, i) => setTimeout(() => playSfx('dieLand'), dieLandMs(i)));
    return () => timers.forEach(clearTimeout);
    // The beat key changes exactly when a new beat starts; a held one starts once the ad has closed.
  }, [beatKey, held]);

  // A hard hit holds the arena on its first frame (DESIGN.md §9). Set on the element, not in state, so nothing
  // re-renders; a skip or the next beat clears it early.
  const arenaRef = useRef<HTMLDivElement>(null);
  const shownHp = step.enemies.map((e) => e.hp);
  useLayoutEffect(() => {
    const arenaEl = arenaRef.current;
    const freeze = playing ? hitStopMs(events, index, shownHp, reducedMotion) : 0;
    if (!arenaEl || freeze === 0) return;
    const release = () => delete arenaEl.dataset.hitStop;
    arenaEl.dataset.hitStop = '';
    const timer = setTimeout(release, freeze);
    return () => {
      clearTimeout(timer);
      release();
    };
    // The beat key changes exactly when a new beat starts.
  }, [beatKey]);
  // Two shakes in a row take turns between twin animations, so the second one restarts it.
  const shake = shakesArena(beatEvent, shownHp, isBossFight ? bossIndex(state.enemies) : null) ? ` arena-shake arena-shake-${index % 2}` : '';
  // The Brush acting on this beat pulses beside your gold, only on its own beat (DESIGN.md §7, Battle).
  const brushPulse = beatEvent?.type === 'brushActed' ? { brush: beatEvent.brush, key: beatKey } : null;
  const enemyStageRefs = useMemo(() => config.enemies.map(() => createRef<HTMLDivElement>()), [config.enemies]);
  const heroStageRef = useRef<HTMLDivElement>(null);
  const petStageRef = useRef<HTMLDivElement>(null);
  // Smear's Poison, Cinder's Bounty, Tock's Slow, and Snare's bite fly from the pet to their enemy as it acts.
  const petBoltColor = beatEvent?.type === 'petActed' ? PET_BOLT_COLORS[beatEvent.pet] : undefined;
  const petBolt =
    beatEvent?.type === 'petActed' && beatEvent.enemy !== undefined && petBoltColor ? { enemy: beatEvent.enemy, color: petBoltColor } : null;
  // Gold earned on this beat flies to your gold counter, from you or from the enemy that paid it.
  const goldRef = useRef<HTMLSpanElement>(null);
  const goldBeat = beatEvent?.type === 'goldGained' ? { from: goldFrom(beatEvent), amount: beatEvent.amount } : null;
  // The arena's edge glows red while you're low, by the HP this beat shows.
  const lowHp = isLowHp(player.hp, player.maxHp);
  // A spell that reaches enemies sends a bolt of its first cost color: to its target, or to every living enemy.
  // Spells that only touch the player (Block, Heal, Cleanse, Gold) send none.
  const castAttack =
    beatEvent?.type === 'triggered' ? config.attacks.find((x) => x.id === beatEvent.attackId) : undefined;
  const castColor = castAttack && (Object.keys(castAttack.cost)[0] as Color | undefined);
  const boltColor =
    castAttack && castColor && castAttack.effects.some((e) => !PLAYER_EFFECTS.has(e.type)) ? glowHex(castColor) : null;
  const boltTargets =
    beatEvent?.type !== 'triggered' || !castAttack
      ? []
      : isAreaSpell(castAttack)
        ? before.enemies.flatMap((e, i) => (e.hp > 0 ? [i] : []))
        : [beatEvent.target];
  // A `+` spell's bolt and the floats of its action use the Chroma gradient.
  const upgradedCast =
    playing && events.some((e) => e.type === 'triggered' && config.attacks.find((a) => a.id === e.attackId)?.upgraded);
  // The paint the action's spell splashes on each enemy it hits: its bolt's color, for as long as its beats play.
  const spellCast = playing ? events.find((e) => e.type === 'triggered') : undefined;
  const spellCost = spellCast && config.attacks.find((x) => x.id === spellCast.attackId)?.cost;
  /** The overlays this beat touches on a fighter beyond its reaction; none once the beats are done. */
  const touched = (who: 'player' | number) => (playing ? touchedOverlays(step, who, spellCast !== undefined) : undefined);
  const spellColor = spellCost && (Object.keys(spellCost)[0] as Color | undefined);
  // A mix splatters the bowl, and appends its output to the pool, so the splash goes on the last chip.
  const mixBurst = beatEvent?.type === 'mixed' ? { inputs: beatEvent.inputs, output: beatEvent.output, key: beatKey } : null;
  const splashColor = mixBurst ? glowHex(mixBurst.output) : null;
  const isOver = state.phase !== 'player';
  const locked = isOver || playing;
  // The fight's log: every earlier action, plus this action up to the current beat.
  const toLines = (evs: readonly BattleEvent[]) =>
    evs.map((e) => formatEvent(e, config, labels)).filter((line): line is string => line !== null);
  // The log keeps events, not text, so a language change mid-fight rewrites it too.
  const [history, setHistory] = useState({ count: actionCount, past: [] as BattleEvent[], latest: events });
  if (history.count !== actionCount) {
    setHistory({ count: actionCount, past: [...history.past, ...history.latest].slice(-400), latest: events });
  }
  // Earlier actions are formatted once per action (or language change), not on every beat or re-render.
  const pastLines = useMemo(() => toLines(history.past).slice(-200), [history.past, config, labels]);
  const logLines = [...pastLines, ...toLines(playing ? events.slice(0, index + 1) : events)];

  // Every spell with whether it can be cast now, after some mixes, or not at all.
  const spells = useMemo<Spell[]>(
    () =>
      config.attacks.map((attack) => {
        if (canAfford(pool, attack.cost)) return { attack, status: 'ready' };
        const plan = findMixPlan(pool, attack.cost, config.recipes, MIX_HINT_MAX_MIXES);
        return plan && plan.length > 0 ? { attack, status: 'craftable', plan } : { attack, status: 'locked' };
      }),
    [pool, config],
  );

  const [bookOpen, setBookOpen] = useState(false);
  const [unavailableOnly, setUnavailableOnly] = useState(false);
  const [hintedAttack, setHintedAttack] = useState<string | null>(null);

  // Craftable now or after mixing; spells out of reach stay in the Spellbook.
  const craftable = [...spells.filter((s) => s.status === 'ready'), ...spells.filter((s) => s.status === 'craftable')];
  const lockedCount = spells.length - craftable.length;
  // The card the keyboard is on (DESIGN.md §6.7), once an arrow key is used; a click or tap hides it.
  // It's saved back only between actions, since the list jumps around while beats play.
  const craftableIds = craftable.map((s) => s.attack.id);
  const [savedCursor, setCursor] = useState<SpellCursor | null>(null);
  const cursor = resolveCursor(savedCursor, craftableIds);
  if (!playing && cursor && (cursor.id !== savedCursor?.id || cursor.index !== savedCursor.index)) setCursor(cursor);
  const hintedId = hintedAttack ?? cursor?.id;
  const hintedPlan = !locked && hintedId ? spells.find((s) => s.attack.id === hintedId)?.plan : undefined;

  const closeBook = useCallback(() => {
    setBookOpen(false);
    setHintedAttack(null);
  }, []);

  // Colors dragged (or tapped) into the bowl or onto spells. UI-only. A Cast
  // or Mix carries the rest over to the pool it leaves (`carryOver`); any other
  // change (a new turn, a rejected action) starts fresh. Staging made for one
  // action and pool never applies to another.
  const [stage, setStage] = useState<{ key: number; pool: readonly Color[]; staging: Staging; selected: number | null }>({
    key: actionCount,
    pool,
    staging: EMPTY_STAGING,
    selected: null,
  });
  const fresh = stage.key === actionCount && samePlaces(stage.pool, pool);
  // A spell that drops out of reach (e.g. a mix took a color it needed) gives its staged colors back to the pool.
  const reachable = useMemo(() => new Set(spells.filter((s) => s.status !== 'locked').map((s) => s.attack.id)), [spells]);
  const staging = keepSpells(fresh ? stage.staging : EMPTY_STAGING, reachable);
  const selectedChip = fresh ? stage.selected : null;

  // What each enemy's HP bar shows it's about to lose (DESIGN.md §5): to the spell you're looking at, if any, then to
  // the end of the turn. While beats play, only the latter, by the statuses the beat shows. (Paused: a run left
  // behind the tutorial hears its spell cards too.)
  const { sources: previewSources, release: releasePreview } = usePreviewSources(selectedChip !== null);
  const previewedId = locked || paused ? null : previewedSpell(previewSources, cursor?.id ?? null, craftableIds);
  const spellPreview = useMemo(
    () => (previewedId === null ? null : previewSpellDamage(state, config, previewedId, target)),
    [state, config, previewedId, target],
  );
  const previewFor = (i: number) => {
    if (isOver && !playing) return null;
    if (spellPreview) return spellPreview[i]!;
    if (!playing) return previewTicks(enemies[i]!, config);
    const { enemy, burned } = stillToTick(enemies[i]!, i, events, index);
    return previewTicks(enemy, config, burned);
  };
  // Yours is what's left by your next turn, by the enemies' intents. It waits out an end of turn, whose hits are landing,
  // and holds still through any other action's beats, so it never gives away a hit before it lands.
  const ending = playing && events.some((e) => e.type === 'rolled');
  const settled = playing ? before : state;
  const playerPreview = useMemo(
    () => (isOver || ending ? null : previewPlayerDamage(settled, config, previewedId === null ? null : { id: previewedId, target })),
    [isOver, ending, settled, config, previewedId, target],
  );
  const setStaging = (next: Staging, selected: number | null = null) =>
    setStage({ key: actionCount, pool, staging: next, selected });
  /** Stages `next` for the action about to happen, which leaves the pool as `after`. */
  const carryOver = (next: Staging, after: readonly Color[]) =>
    setStage({ key: actionCount + 1, pool: after, staging: next, selected: null });
  const staged = stagedIndices(staging);
  // Chips already on a spell's slots; a mix takes other chips of that color first.
  const onSpells = new Set(Object.values(staging.spells).flat());
  const hintedChips = hintedPlan ? chipsForPlan(pool, hintedPlan, onSpells) : [];
  const costs =useMemo(() => Object.fromEntries(config.attacks.map((a) => [a.id, a.cost])), [config.attacks]);

  // A rejected drop shakes its target briefly.
  const [reject, setReject] = useState<{ target: string; n: number } | null>(null);
  useEffect(() => {
    if (!reject) return;
    const timer = setTimeout(() => setReject(null), 400);
    return () => clearTimeout(timer);
  }, [reject]);

  const keyOf = (target: StageTarget) => (target.kind === 'bowl' ? 'bowl' : `spell:${target.attackId}`);

  function stageTo(chip: number, target: StageTarget) {
    const result = place(staging, chip, target, pool, costs);
    if (result.ok) setStaging(result.staging);
    else {
      setStaging(staging);
      setReject((r) => ({ target: keyOf(target), n: (r?.n ?? 0) + 1 }));
    }
  }

  function parseTarget(key: string | null): StageTarget | 'pool' | null {
    if (key === 'pool') return 'pool';
    if (key === 'bowl') return { kind: 'bowl' };
    if (key?.startsWith('spell:')) return { kind: 'spell', attackId: key.slice('spell:'.length) };
    return null;
  }

  // What the bowl makes, and the pool right after that mix (the engine's own
  // mixColors, so the new color's index matches: it's appended last).
  const bowl = bowlResult(staging, pool, config.recipes);
  /** The pool and what stays staged once the bowl is mixed into `output`, one of the colors it can make. */
  function mixedAs(output: Color): { pool: Color[]; staging: Staging } | null {
    if (bowl.kind !== 'mix') return null;
    const mixed = mixColors(pool, config.recipes, bowl.inputs[0], bowl.inputs[1], output);
    return mixed.ok ? { pool: mixed.pool, staging: carryStaging(staging, pool, bowl.inputs, mixed.pool, { kind: 'bowl' }) } : null;
  }

  /** Where the bowl's new color could go on a spell, after the mix. */
  function placeMixed(target: StageTarget, output: Color) {
    const after = mixedAs(output);
    if (!after || target.kind !== 'spell') return null;
    const result = place(after.staging, after.pool.length - 1, target, after.pool, costs);
    return result.ok ? result.staging : null;
  }

  /** Mixes the bowl into `output`. The new color joins the pool, or goes straight onto a spell's slot. */
  function mixInto(target: StageTarget | 'pool', output: Color) {
    const after = mixedAs(output);
    if (bowl.kind !== 'mix' || !after) return;
    const mixAction: BattleAction = { type: 'mix', colors: bowl.inputs, output };
    if (target === 'pool' || target.kind === 'bowl') {
      act(mixAction);
      carryOver(after.staging, after.pool);
      return;
    }
    const onSpell = placeMixed(target, output);
    if (!onSpell) {
      setReject((r) => ({ target: keyOf(target), n: (r?.n ?? 0) + 1 }));
      return;
    }
    act(mixAction);
    // The new color goes straight onto the spell; the rest of the staging stays.
    carryOver(onSpell, after.pool);
  }

  const { drag, start: chipPointerDown, click: chipClick } = useChipDrag((chip, key) => {
    const target = parseTarget(key);
    const output = bowlResultAt(chip, bowl);
    if (output) {
      if (target) mixInto(target, output);
      return;
    }
    if (target === 'pool') setStaging(remove(staging, chip));
    else if (target) stageTo(chip, target);
  }, !locked);

  function dropClass(target: string): string {
    if (reject?.target === target) return ` drop-reject drop-reject-${reject.n % 2}`;
    if (!drag || drag.over !== target) return '';
    const parsed = parseTarget(target);
    const output = bowlResultAt(drag.chip, bowl);
    if (output) {
      if (parsed === 'pool') return ' drop-ok';
      if (!parsed || parsed.kind === 'bowl') return '';
      return placeMixed(parsed, output) ? ' drop-ok' : ' drop-bad';
    }
    if (parsed === 'pool') return staged.has(drag.chip) ? ' drop-ok' : '';
    if (!parsed) return '';
    return place(staging, drag.chip, parsed, pool, costs).ok ? ' drop-ok' : ' drop-bad';
  }

  /** Whether the bowl holds the drops of a plan's mix, and can make its color. */
  const bowlHolds = (mix: MixRecipe) =>
    bowl.kind === 'mix' && bowl.outputs.includes(mix.output) && sameColors(bowl.inputs, mix.inputs);

  /**
   * Puts the chips a craftable spell's next mix needs into the bowl. When the bowl already holds that
   * mix, mixes it instead: the last mix of the plan goes straight onto the spell (or the pool, if it
   * can't take it), an earlier one to the pool, so the next tap sets up the next mix.
   */
  function prepareMix(plan: MixRecipe[], attackId: string) {
    const next = plan[0];
    if (next && bowlHolds(next)) {
      const target: StageTarget = { kind: 'spell', attackId };
      mixInto(plan.length === 1 && placeMixed(target, next.output) ? target : 'pool', next.output);
      closeBook();
      return;
    }
    const chips = chipsForPlan(pool, plan, onSpells).slice(0, 2);
    let staged = staging;
    for (const chip of [...staging.bowl, ...chips]) staged = remove(staged, chip);
    setStaging({ ...staged, bowl: chips });
    closeBook();
  }

  function act(action: BattleAction) {
    releasePreview();
    onAction(action);
  }

  const { autoCast } = useSettings();
  useEffect(() => {
    onWorkbench?.({ pool, staging, selectedChip, autoCast, playing, bookOpen, target });
  }, [onWorkbench, pool, staging, selectedChip, autoCast, playing, bookOpen, target]);
  // Immunities, Scare, and the intents live on the settled battle state, not the playback beat.
  const intents = nextIntents(state, config);
  const castCheck = (attack: AttackDefinition): CastCheck => {
    const error = castError(state, config, attack, target, intents);
    // No living target (the fight is won): nothing to say on the cards.
    if (error === 'invalid_target') return null;
    if (error) return { kind: 'blocked', error };
    // Echo Cast casts its copy, so the copy's Silence or Slow is the one that could be wasted.
    const cast = echoCopy(state, config, attack) ?? attack;
    // Its damage on a Thorned enemy comes partly back to you (Thorns, RULES.md §2): that warning comes
    // before a wasted Silence or Slow, since it costs you HP.
    const thorns = thornsCheck(cast, state.enemies, target, config.status);
    if (thorns) return thorns;
    for (const status of ['silence', 'slow'] as const) {
      const reason = skipResistance(status, cast, state.enemies, target, intents);
      if (reason) return { kind: 'resisted', status, reason };
    }
    return null;
  };
  /** Casts a spell the pool can pay for, at the target; the rest of the workbench stays as it was. */
  function castSpell(attackId: string) {
    const attack = config.attacks.find((a) => a.id === attackId);
    const paid = attack && payment(pool, attack.cost);
    const after = attack && spendColors(pool, attack.cost);
    if (!paid || !after) return;
    // A spell the engine would refuse (Hush on an immune target, anything aimed at a Scared one); the card says why.
    if (castCheck(attack)?.kind === 'blocked') {
      setReject((r) => ({ target: `spell:${attackId}`, n: (r?.n ?? 0) + 1 }));
      return;
    }
    closeBook();
    act({ type: 'trigger', attackId, target });
    carryOver(carryStaging(staging, pool, paid, after, { kind: 'spell', attackId }), after);
  }

  const workbench: Workbench = {
    pool,
    staging,
    selectedChip,
    locked,
    autoCast,
    recipes: config.recipes,
    // Spells' statuses land on enemies, so their text uses the enemies' tick rules (Cinder's weaker Burn, Inferno's stronger one).
    status: enemyTickStatus(config),
    dropClass,
    chipPointerDown,
    chipClick,
    placeSelected: (target) => {
      if (selectedChip !== null) stageTo(selectedChip, target);
    },
    fillSlot: (attackId, color) => {
      const target: StageTarget = { kind: 'spell', attackId };
      if (selectedChip !== null) return stageTo(selectedChip, target);
      // The bowl first (a drop in it, or its mix), then the pool; a ready mix keeps its drop if the pool has a spare.
      const source = slotSource(staging, pool, color, config.recipes);
      if (source?.kind === 'chip') return stageTo(source.chip, target);
      if (source?.kind === 'mixed') return mixInto(target, color);
      // The color isn't in the pool: offer the mix that makes it.
      const plan = spells.find((s) => s.attack.id === attackId)?.plan;
      if (plan) prepareMix(plan, attackId);
      else setReject((r) => ({ target: keyOf(target), n: (r?.n ?? 0) + 1 }));
    },
    returnChip: (chip) => setStaging(remove(staging, chip)),
    mix: (output) => mixInto('pool', output),
    plannedOutput: hintedPlan?.[0] && bowlHolds(hintedPlan[0]) ? hintedPlan[0].output : null,
    cast: (attackId) => {
      const cost = costs[attackId];
      if (cost && spellReady(staging, attackId, cost, pool)) castSpell(attackId);
    },
    castCheck,
    prepareMix,
    hint: setHintedAttack,
  };

  // Auto-cast: once a spell's slots are all full, cast it on the target. Never
  // while beats play (`locked`) or the game is paused (Settings on top), and at
  // most once per action: the ref holds the action it cast at, so a re-render
  // before the new state arrives can't cast twice. A slot filled by a bowl mix
  // casts once that mix's beats finish.
  const autoCastAt = useRef<number | null>(null);
  const autoReady =
    autoCast && !locked && !paused && fresh
      ? config.attacks.find((a) => spellReady(staging, a.id, a.cost, pool) && castCheck(a)?.kind !== 'blocked')?.id
      : undefined;
  useEffect(() => {
    if (autoReady === undefined || autoCastAt.current === actionCount) return;
    autoCastAt.current = actionCount;
    workbench.cast(autoReady);
  });

  // What the keyboard just moved to, for screen readers.
  const [announced, setAnnounced] = useState('');
  function moveCursor(step: 1 | -1) {
    // The preview follows the cursor from here, not a card tapped or focused before.
    releasePreview();
    const next = stepCursor(cursor, craftableIds, step);
    const spell = next && craftable[next.index];
    setCursor(next);
    if (!spell) return;
    const name = spellName(spell.attack);
    setAnnounced(
      spell.plan ? t('battle.cursorMix', { name, mixes: t('spell.mixes', { count: spell.plan.length }) }) : t('battle.cursorReady', { name }),
    );
  }
  function moveTarget(step: 1 | -1) {
    const next = stepTarget(target, state.enemies.map(isTouchable), step);
    if (next === target) return;
    setPicked(next);
    setAnnounced(t('battle.target', { name: labels[next] ?? '' }));
  }
  const cursorSpell = () => (cursor ? craftable[cursor.index] : undefined);
  /** Enter: casts the spell under the cursor, or takes its next mix step. With no cursor yet, shows it. */
  function playCursor() {
    const spell = cursorSpell();
    if (!spell) moveCursor(1);
    else if (spell.plan) prepareMix(spell.plan, spell.attack.id);
    else castSpell(spell.attack.id);
  }
  const runShortcut: Record<Shortcut, () => void> = {
    spellPrev: () => moveCursor(-1),
    spellNext: () => moveCursor(1),
    targetPrev: () => moveTarget(-1),
    targetNext: () => moveTarget(1),
    spell: playCursor,
    endTurn: () => act({ type: 'endTurn' }),
    book: () => setBookOpen(true),
    armPet: () => {
      if (pet?.id === 'scrape') act({ type: 'armPet', target });
    },
    freeReroll: () => {
      if (state.freeRerolls > 0) act({ type: 'freeReroll' });
    },
  };
  /** What a shortcut is about to do, for `allowShortcut`. */
  function shortcutMove(shortcut: Shortcut): ShortcutMove {
    const spell = shortcut === 'spell' ? cursorSpell() : undefined;
    const mix = spell?.plan?.[0];
    const action: BattleAction | null = spell
      ? mix
        ? { type: 'mix', colors: mix.inputs, output: mix.output }
        : { type: 'trigger', attackId: spell.attack.id, target }
      : shortcut === 'endTurn'
        ? { type: 'endTurn' }
        : shortcut === 'armPet'
          ? { type: 'armPet', target }
          : shortcut === 'freeReroll'
            ? { type: 'freeReroll' }
            : null;
    return { shortcut, spell: spell?.attack.id ?? null, action };
  }
  const resultOpen = isOver && !playing;
  const offerEndless = state.phase === 'victory' && isFinalFight && onEndless !== undefined;
  useShortcuts({
    paused,
    dialogOpen: bookOpen || resultOpen,
    locked,
    run: (shortcut) => {
      if (allowShortcut?.(shortcutMove(shortcut)) ?? true) runShortcut[shortcut]();
    },
    onPointer: () => setCursor(null),
  });
  const keyHints = useKeyHints();

  // The result popup takes focus, so Enter goes on from there (not while Settings is over it).
  const resultButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (resultOpen && !paused) resultButton.current?.focus();
  }, [resultOpen, paused]);

  const draggedColor =
    drag === null ? undefined : (bowlResultAt(drag.chip, bowl) ?? pool[drag.chip]);

  // The color pool: on phones it sits above the spells, so it never scrolls
  // out of reach; on PC it's the bottom of the workbench.
  // On PC each place, filled or free, sits around the palette's rim (DESIGN.md §6.4).
  const spots = rimSpots(Math.max(config.maxPoolSize, pool.length));
  const rimSpot = (index: number) => ({ '--x': `${spots[index]?.x ?? 50}%`, '--y': `${spots[index]?.y ?? 50}%` }) as CSSProperties;
  // The drops a win right now would count for Mastery have a neon ring. Once the limit falls, Mastery drops and free places past it get a red circle.
  const counted = new Set(mastery ? countedDrops(pool, state.turn, mastery.rules) : []);
  const lost = lostPlaces(pool, state.turn, config.maxPoolSize, mastery);
  const masteryClass = (index: number) => (counted.has(index) ? ' chip-counted' : lost.has(index) ? ' chip-lost' : '');
  const poolSection = (
      <section className={`pool-section${dropClass('pool')}`} data-drop="pool" data-tutorial="pool">
        <FrameGems />
        <div className="section-head">
          <h3>{t('battle.colorPool')}</h3>
          <span className="pool-counts">
            {mastery && <MasteryCounter counted={counted.size} turn={state.turn} rules={mastery.rules} />}
            <span className="muted">
              {pool.length} / {config.maxPoolSize}
            </span>
          </span>
        </div>
        <div className="pool">
          {pool.length === 0 && !desktop && <span className="muted">{t('battle.poolEmpty')}</span>}
          {pool.map((color, i) => {
            // A staged chip leaves a dashed gap where it was.
            if (staged.has(i))
              return (
                <span key={i} className={`chip chip-drop chip-ghost${masteryClass(i)}`} style={{ ...chipColor(color), ...rimSpot(i) }} aria-hidden="true">
                  <PaintDrop color={color} />
                  {counted.has(i) && <MasteryRing />}
                </span>
              );
            // While dice land, each new chip pops in as its die lands (after the chips already there: a
            // turn's carried-over paint, or the Dirty drops a Reroll keeps).
            const fromDie = i - (pool.length - keptCount);
            const landing = rolling && fromDie >= 0;
            const splash = splashColor !== null && i === pool.length - 1;
            // Dirty paint can't be mixed or spent (RULES.md §1): it sits in its slot, not draggable or tappable.
            if (color === 'dirty')
              return (
                <button
                  key={i}
                  type="button"
                  className={`chip chip-drop chip-dirty-stuck${landing ? ' chip-landing' : ''}`}
                  data-tutorial={`chip:${i}`}
                  style={{
                    ...chipColor(color),
                    ...rimSpot(i),
                    ...(landing ? { animationDelay: `${chipPopMs(rollEvent?.colors.length ?? 0, fromDie)}ms` } : undefined),
                  }}
                  aria-disabled="true"
                  aria-label={t('battle.chipDirty')}
                >
                  {/* Why it won't move: on hover, or a tap. */}
                  <Tip text={t('battle.chipDirty')}>
                    <PaintDrop color={color} />
                  </Tip>
                </button>
              );
            const classes = ['chip', 'chip-drop', 'chip-draggable'];
            if (selectedChip === i) classes.push('selected');
            if (landing) classes.push('chip-landing');
            if (color === 'rainbow') classes.push('chip-rainbow');
            if (hintedChips.includes(i)) classes.push('chip-hint');
            if (splash) classes.push('chip-splash');
            if (drag?.chip === i) classes.push('chip-dragging');
            const style: CSSProperties = {
              ...chipColor(color),
              ...rimSpot(i),
              ...(landing
                ? { animationDelay: `${chipPopMs(rollEvent?.colors.length ?? 0, fromDie)}ms` }
                : splash
                  ? ({ '--splash': splashColor } as CSSProperties)
                  : undefined),
            };
            return (
              <button
                key={i}
                type="button"
                className={`${classes.join(' ')}${masteryClass(i)}`}
                title={color === 'rainbow' ? t('achievements.rainbowUse') : undefined}
                data-tutorial={`chip:${i}`}
                style={style}
                onPointerDown={(e) => chipPointerDown(e, i)}
                onClick={chipClick(() => setStaging(staging, selectedChip === i ? null : i))}
                disabled={locked}
                aria-pressed={selectedChip === i}
                aria-label={t(color === 'rainbow' ? 'battle.chipRainbow' : counted.has(i) ? 'battle.chipCounted' : lost.has(i) ? 'battle.chipLost' : 'battle.chip', { color: colorName(color) })}
              >
                <PaintDrop color={color} />
                {counted.has(i) && <MasteryRing />}
              </button>
            );
          })}
          {/* On desktop every place shows, filled or free, around the palette's rim. */}
          {desktop &&
            Array.from({ length: Math.max(0, config.maxPoolSize - pool.length) }, (_, i) => (
              <span key={`free-${i}`} className={`chip chip-free${masteryClass(pool.length + i)}`} style={rimSpot(pool.length + i)} aria-hidden="true" />
            ))}
        </div>
      </section>
  );

  // Luck's free rerolls, by your dice, in runs that have any.
  const freeReroll = masteryAmount(config.mastery, 'luck') > 0 && (
    <FreeRerollButton uses={state.freeRerolls} locked={locked} keyHints={keyHints} onUse={runShortcut.freeReroll} />
  );

  return (
    <WorkbenchProvider value={workbench}>
      {/* On phones these wrappers are display: contents, so it's one column; on desktop, an arena and a side panel. */}
      <div className="battle-layout">
      <div ref={arenaRef} className={`arena${arena === 2 ? ' arena-2' : ''}${enemyCount > 1 ? ' arena-crowd' : ''}${upgradedCast ? ' cast-upgraded' : ''}${shake}`}>
      {desktop ? <ArenaBackdrop arena={arena} lowHp={lowHp} /> : lowHp && <LowHpEdge />}
      {desktop && (
        <DiceRack dice={dice} roll={shownRoll} kept={keptCount} away={onStage} trayRef={trayRef} mark={faceMark} action={freeReroll} />
      )}
      <div className={`enemy-row enemies-${enemyCount}`}>
        {config.enemies.map((def, i) => {
          const enemy = enemies[i]!;
          const label = labels[i]!;
          const art = enemySprite(def.id);
          const down = enemy.hp === 0;
          const breaking = beatEvent?.type === 'damaged' && beatEvent.enemy === i && defeats(beatEvent, shownHp);
          const shown = playing ? before : state;
          const intent = down ? undefined : getEnemyIntent(shown, config, i);
          const plan = intent && intentPlan(intent, shown.enemies[i]!, config);
          const targeted = choosing && i === target && !down;
          const stage = art ? (
            <EnemyStage
              ref={enemyStageRefs[i]}
              sprite={art}
              name={label}
              index={i}
              maxHp={enemy.maxHp}
              vitals={enemy}
              fx={beatEvent ? stageFxFor(beatEvent, i) : null}
              touched={touched(i)}
              floats={floatsFor(beatEvent, i)}
              quick={isQuickTick(step.burnTick)}
              beatKey={beatKey}
              defeated={down}
              breaking={breaking}
              splash={spellColor && spellSplashes(events, index, i) ? glowHex(spellColor) : null}
              blockBroke={breaksBlock(beatEvent, i, enemy.block)}
              size={enemySize}
            />
          ) : (
            // No art yet: keep a sprite-sized box so the target button still has something to press.
            <div className="sprite-stage sprite-missing" ref={enemyStageRefs[i]} style={{ width: enemySize, height: enemySize }} aria-hidden="true">
              ?
            </div>
          );
          // Only the sprite is the target button, so tapping a tooltip (intent, badges) never retargets.
          return (
            <section
              key={i}
              className={`card enemy with-sprite${targeted ? ' targeted' : ''}${down && !breaking ? ' down' : ''}`}
              data-tutorial={`enemy:${i}`}
            >
              {choosing ? (
                <button
                  type="button"
                  className="target-btn"
                  data-tutorial={`target:${i}`}
                  onClick={() => setPicked(i)}
                  disabled={down}
                  aria-pressed={targeted}
                  aria-label={t('battle.target', { name: label })}
                >
                  {stage}
                </button>
              ) : (
                stage
              )}
              <div className="card-body">
                <div className="card-title">
                  <h2>{label}</h2>
                  {/* A defeated enemy's leftover statuses never tick, so they aren't shown. */}
                  {!down && <Badges combatant={enemy} owner={{ kind: 'enemy', name: label }} status={enemyTickStatus(config)} backdraft={masteryAmount(config.mastery, 'backdraft')} />}
                </div>
                {intent && plan && !isOver && (
                  <Tip text={intentTip(plan.intent, label, config.status, plan.mark)} focusable>
                    <span
                      className={`intent intent-${intent.type}${plan.mark ? ` intent-${plan.mark}` : ''}`}
                      data-tutorial={`intent:${i}`}
                      aria-label={t(plan.mark ? INTENT_MARK_LABEL[plan.mark] : 'battle.intent', { name: label })}
                    >
                      {plan.mark ? `${INTENT_MARK_ICON[plan.mark]} ` : ''}
                      {INTENT_ICON[intent.type]} {describeIntent(plan.intent)}
                    </span>
                  </Tip>
                )}
                <HpBar combatant={enemy} playing={playing} preview={previewFor(i)} />
              </div>
              {targeted && <span className="target-tag">{t('battle.targetTag')}</span>}
            </section>
          );
        })}
      </div>

      <BattleLog lines={logLines} />

      <section className="card player with-sprite" data-tutorial="player">
        {/* The pet flies at the hero's back: drawn first and placed behind him (DESIGN.md §5). */}
        <div
          className={`hero-party${pet ? ' has-pet' : ''}`}
          style={pet ? ({ '--pet-size': `${petSize}px` } as CSSProperties) : undefined}
        >
          {pet && (() => {
            const petStage = (
              <PetStage
                ref={petStageRef}
                sprite={petSkinSprite(pet.id, petSkin, config.petColor ? COLOR_HEX[config.petColor] : null)}
                vfx={skinVfx(pet.id, petSkin)}
                name={t('battle.pet', { pet: petName(pet.id) })}
                fx={beatEvent ? stageFxFor(beatEvent, 'pet') : null}
                floats={floatsFor(beatEvent, 'pet')}
                beatKey={beatKey}
                size={petSize}
                charged={pet.id === 'hum' && step.pet.meter >= pet.numbers.meterSize}
                glow={config.petColor ? glowHex(config.petColor) : undefined}
                pose={petPose(pet, step.pet)}
              />
            );
            const tip = petTip(pet, config, step.pet, labels, keyHints);
            if (pet.id !== 'scrape') {
              return (
                <Tip text={tip} focusable className="pet-tip">
                  {petStage}
                </Tip>
              );
            }
            // Scrape is armed by pressing it, aimed at the target. One that can't be armed now still
            // answers a press (marked unavailable) with the game's reason.
            const ready = petPose(pet, step.pet) === null;
            return (
              <Tip text={tip} className="pet-tip">
                {(describedBy) => (
                  <button
                    type="button"
                    className={`pet-arm${ready && !locked ? ' pet-arm-ready' : ''}`}
                    onClick={() => !locked && act({ type: 'armPet', target })}
                    aria-disabled={!ready || locked || undefined}
                    aria-describedby={describedBy}
                    aria-label={
                      ready
                        ? t('battle.petArmLabel', { pet: petName(pet.id), name: labels[target] ?? '' })
                        : t('battle.pet', { pet: petName(pet.id) })
                    }
                  >
                    {petStage}
                  </button>
                )}
              </Tip>
            );
          })()}
          <HeroStage
            ref={heroStageRef}
            sprite={heroSprite}
            vfx={heroVfx}
            vitals={player}
            touched={touched('player')}
            fx={beatEvent ? stageFxFor(beatEvent, 'player') : null}
            floats={floatsFor(beatEvent, 'player')}
            beatKey={beatKey}
            defeated={player.hp === 0}
            blockBroke={breaksBlock(beatEvent, 'player', player.block)}
            armorBroke={breaksArmor(beatEvent, player.armor)}
            size={heroSize}
          />
        </div>
        <div className="card-body">
          <div className="card-row">
            <div className="card-title">
              <h2>{t('ui.you')}</h2>
              <Badges combatant={player} owner={{ kind: 'player' }} status={config.status} />
            </div>
            <span className="card-meta">
              <Tip text={interestTip(shownGold, interest)} className="gold" focusable>
                <span aria-label={t('battle.runGold', { gold: shownGold })}>
                  <span ref={goldRef} className="gold-counter-coin">
                    <span key={goldBeat ? beatKey : 'still'} className={goldBeat ? 'gold-pop' : undefined}>
                      <CoinIcon />
                    </span>
                  </span>{' '}
                  {formatNumber(shownGold)}
                </span>
              </Tip>
              {mastery && <MasteryChip mastery={mastery} />}
              <BrushRow brushes={brushes} pulse={brushPulse} />
            </span>
          </div>
          <HpBar combatant={player} playing={playing} low={lowHp} preview={playerPreview} />
        </div>
      </section>
      </div>

      <div className="side-panel">
      <MixingBowl mixed={mixBurst} />

      {!desktop && poolSection}

      <section className="spells-section">
        <FrameGems />
        <div className="section-head">
          <h3>{t('battle.craftable')}</h3>
          <button
            type="button"
            className="book-btn"
            data-tutorial="spellbook"
            aria-haspopup="dialog"
            aria-expanded={bookOpen}
            onClick={() => setBookOpen(true)}
            aria-label={lockedCount ? t('battle.openBookMore', { count: lockedCount }) : t('battle.openBook')}
          >
            <span aria-hidden="true">📖</span> {t('battle.spellbook')}
            {keyHints && <KeyHint label={t('key.tab')} />}
          </button>
        </div>
        {craftable.length === 0 ? (
          <p className="muted no-spells">{t('battle.nothingToCraft')}</p>
        ) : (
          <div className="attacks">
            {craftable.map((spell) => (
              <SpellCard key={spell.attack.id} spell={spell} cursorAt={spell.attack.id === cursor?.id ? cursor.index : null} />
            ))}
          </div>
        )}
      </section>

      {desktop && poolSection}

      {desktop && (
        <button
          type="button"
          className="btn btn-primary end-turn-panel"
          data-tutorial="end-turn"
          onClick={() => act({ type: 'endTurn' })}
          disabled={locked}
        >
          {t('battle.endTurn')}
          {keyHints && <KeyHint label={t('key.space')} />}
        </button>
      )}
      </div>
      </div>

      {bookOpen && (
        <Spellbook
          spells={spells}
          recipes={config.recipes}
          mastery={mastery}
          unavailableOnly={unavailableOnly}
          onToggleUnavailableOnly={() => setUnavailableOnly((v) => !v)}
          onClose={closeBook}
        />
      )}

      {!desktop && (
      <footer className="footer footer-battle">
        <div className="dice-tray" role="group" aria-label={t('ui.yourDice')} ref={trayRef} data-tutorial="dice">
          {dice.map((die, i) => {
            // A Drag (Milestone 18.3) holds dice back: the roll's colors are the other dice's, in order.
            const slot = shownSlots[i] ?? null;
            return (
              <TrayDie
                key={i}
                die={die}
                result={slot === null ? undefined : shownRoll?.colors[slot]}
                discarded={slot !== null && slot >= keptCount}
                dragged={shownRoll !== undefined && slot === null}
                away={onStage}
                mark={faceMark?.die === i ? faceMark : null}
              />
            );
          })}
        </div>
        <div className="footer-actions">
          {freeReroll}
          <button
            type="button"
            className="btn btn-primary"
            data-tutorial="end-turn"
            onClick={() => act({ type: 'endTurn' })}
            disabled={locked}
          >
            {t('battle.endTurn')}
          </button>
        </div>
      </footer>
      )}

      {onStage && rollEvent && (
        <RollStage
          key={beatKey}
          dice={dice}
          colors={rollEvent.colors}
          kept={rollEvent.colors.length - rollEvent.discarded.length}
          dragged={rollEvent.dragged}
          trayRef={trayRef}
          big={desktop}
        />
      )}

      {boltColor &&
        boltTargets.map((i) => (
          <Projectile
            key={`${beatKey}-${i}`}
            from={heroStageRef}
            to={enemyStageRefs[i]!}
            color={boltColor}
            prismatic={castAttack?.upgraded === true}
          />
        ))}

      {petBolt && (
        <Projectile key={`${beatKey}-pet`} from={petStageRef} to={enemyStageRefs[petBolt.enemy]!} color={petBolt.color} />
      )}

      {goldBeat && (
        <FlyingCoins
          key={`${beatKey}-gold`}
          from={goldBeat.from === 'player' ? heroStageRef : enemyStageRefs[goldBeat.from]!}
          to={goldRef}
          amount={goldBeat.amount}
        />
      )}

      {playing && <button type="button" className="skip-layer" aria-label={t('battle.skip')} onClick={skip} />}

      <div className="sr-only" aria-live="polite">
        {announced}
      </div>

      {resultOpen && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="result-title">
          <div className={`result ornate-frame${arena === 2 && state.phase === 'victory' ? ' result-arena-2' : ''}`}>
            <FrameGems />
            <h2 id="result-title" className={state.phase}>
              {state.phase === 'victory' ? t('battle.victory') : t('battle.defeated')}
            </h2>
            <p className="muted">
              {state.phase === 'victory'
                ? t('battle.won', { turn: state.turn, hp: state.player.hp })
                : defeatLine(state, labels)}
            </p>
            {state.phase === 'victory' && medal && <MedalAward {...medal} />}
            {state.phase === 'victory' && reward && <GoldBreakdown reward={reward} mastery={mastery} />}
            {state.phase === 'victory' && mastery && <MasteryGainList mastery={mastery} pool={state.pool} />}
            {offerEndless && <p className="muted">{t('battle.winIsSafe')}</p>}
            <button type="button" className="btn btn-primary" ref={resultButton} onClick={onContinue}>
              {continueLabel ??
                (state.phase === 'defeat'
                  ? t('battle.seeResults')
                  : offerEndless
                    ? t('battle.claimFinish')
                    : isFinalFight
                      ? t('battle.finishRun')
                      : t('battle.continue'))}
            </button>
            {offerEndless && (
              <button type="button" className="btn btn-menu" onClick={onEndless}>
                {t('battle.continueEndless')}
              </button>
            )}
            {state.phase === 'defeat' && reviveOffer}
          </div>
        </div>
      )}

      {drag && draggedColor && (
        <span className="chip chip-drop drag-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          <PaintDrop color={draggedColor} size={52} />
        </span>
      )}
    </WorkbenchProvider>
  );
}

/** The pool chip's paint color, for its crystal pedestal (Black shows its light rim). */
function chipColor(color: Color): CSSProperties {
  return { '--chip': glowHex(color) } as CSSProperties;
}

/**
 * The arena's scenery (DESIGN.md §5): the galaxy sky and its small stars, drifting slowly, a few
 * twinkling stars (Arena 2: the crucible sky with rising embers), the stone floor in perspective, a shade that darkens its front so the
 * plates read, the red edge while you're low, and the frame's corner gems. All decorative.
 */
function ArenaBackdrop({ arena, lowHp }: { arena: ArenaId; lowHp: boolean }) {
  const motes = arena === 2 ? ['ember-1', 'ember-2', 'ember-3', 'ember-4', 'ember-5'] : ['sparkle-1', 'sparkle-2', 'sparkle-3', 'sparkle-4'];
  return (
    <>
      <div className="arena-backdrop" aria-hidden="true">
        <div className="arena-sky" />
        <div className="arena-stars" />
        {motes.map((mote) => (
          <span key={mote} className={`${mote.split('-')[0]} ${mote}`} />
        ))}
        <div className="arena-floor" />
        <div className="arena-shade-top" />
        <div className="arena-shade" />
        {lowHp && <LowHpEdge />}
      </div>
      <FrameGems />
    </>
  );
}

/**
 * The soft red edge while you're under 30% HP (DESIGN.md §5): on desktop part of the backdrop, behind the fighters;
 * on phones, where the arena has no box, around the window.
 */
function LowHpEdge() {
  return <div className="low-hp-edge" aria-hidden="true" />;
}

/**
 * How far the pet sticks out behind the hero, in the hero's pixels: it's drawn at about half the
 * hero's scale (11 of his pixels wide) and flies with 45% of itself past his back.
 */
const PET_WIDTH = 5;

/** How much smaller each enemy is drawn in a fight with two or three of them. */
const CROWD_SCALE = { 2: 0.8, 3: 0.6 } as const;

/** Arena height that isn't the fighters' sprites: page padding, top bar, row gaps, the name/intent/HP under each sprite, and the log button. */
const ARENA_CHROME_HEIGHT = 28 + 56 + 32 + 130 + 44 + 16;
/** The dice rack: its first row (with the heading), then each extra row. */
const DICE_FIRST_ROW = 90;
const DICE_EXTRA_ROW = 60;
const DICE_MIN_WIDTH = 136;

/**
 * Desktop fighters' pixel scale (hero 16px, enemy 22px of art). The arena is
 * half the window, so this follows the window size, and it's the same in
 * every fight: picked so the hero plus three crowd-sized enemies fit across,
 * and a lone enemy fits under the top bar and dice, so the hero never changes
 * size when more enemies appear.
 */
export function fighterPixel(windowWidth: number, windowHeight: number, diceCount: number, hasPet = false): number {
  // Half the window, less the page padding (24px each side), the 20px gap, and the arena's own padding.
  const arena = (windowWidth - 68) / 2 - 32;
  // Across: hero (22) + three enemies (22 × 0.6 each) in pixels, plus about 48px of gaps and card padding.
  // A pet flying at the hero's back sticks out a little behind him.
  const byWidth = Math.floor((arena - 48) / (22 + (hasPet ? PET_WIDTH : 0) + 3 * 22 * CROWD_SCALE[3]));
  // Down: a lone enemy (22) has to fit what the rest of the arena leaves.
  const perRow = Math.max(1, Math.floor(arena / DICE_MIN_WIDTH));
  const diceRows = Math.max(1, Math.ceil(diceCount / perRow));
  const dice = DICE_FIRST_ROW + (diceRows - 1) * DICE_EXTRA_ROW;
  const byHeight = Math.floor((windowHeight - ARENA_CHROME_HEIGHT - dice) / 22);
  return Math.max(4, Math.min(14, byWidth, byHeight));
}

const PLAYER_EFFECTS = new Set<Effect['type']>(['block', 'heal', 'cleanse', 'gold']);

/** Whether two color pairs are the same, in either order. */
function sameColors(a: readonly Color[], b: readonly Color[]): boolean {
  return a.length === b.length && [...a].sort().join() === [...b].sort().join();
}

/** The mark before a changed intent, and its screen-reader label. */
const INTENT_MARK_ICON: Record<IntentMark, string> = { skipped: '🤐', slowed: '⏳', scared: '😱', confused: '💫', chilled: '❄' };
const INTENT_MARK_LABEL: Record<IntentMark, MessageKey> = {
  skipped: 'battle.intentSkipped',
  slowed: 'battle.intentSlowed',
  scared: 'battle.intentScared',
  confused: 'battle.intentConfused',
  chilled: 'battle.intentChilled',
};

/**
 * What an enemy will really do. It skips its intent for the first of Scare, Silence, and Slow it
 * carries (RULES.md §2), and a Stain goes through all three; a Confused enemy's action is turned on
 * someone else; a Chilled one's attack shows its reduced per-hit damage.
 */
function intentPlan(
  intent: EnemyIntent,
  enemy: EnemyState,
  config: BattleConfig,
): { intent: EnemyIntent; mark: IntentMark | null } {
  if (intent.type !== 'stain') {
    if (enemy.scared > 0) return { intent, mark: 'scared' };
    if (enemy.silenced) return { intent, mark: 'skipped' };
    if (enemy.slowed) return { intent, mark: 'slowed' };
  }
  // A Chilled attack hits softer, even when Confusion turns it on someone else.
  const chilled = enemy.chilled && intent.type === 'attack';
  const shown = chilled ? { ...intent, amount: attackHitDamage(intent.amount, enemy, config) } : intent;
  if (enemy.confused) return { intent: shown, mark: 'confused' };
  if (chilled) return { intent: shown, mark: 'chilled' };
  return { intent, mark: null };
}

/** The Victory popup's gold: base, the unused paint bonus, interest, Golden Bristle's, and Fortune's (when there are any), and the total. */
function GoldBreakdown({ reward, mastery }: { reward: VictoryGold; mastery: MasteryView | null }) {
  return (
    <dl className="gold-breakdown" aria-label={t('battle.goldEarned')}>
      <div className="gold-line">
        <dt>{t('battle.victoryGold')}</dt>
        <dd>{coinText(t('gold.plus', { amount: reward.base }))}</dd>
      </div>
      {reward.bonus > 0 && (
        <div className="gold-line">
          <dt>{coinText(t('battle.unusedPaint', { count: reward.leftover, per: reward.perColor }))}</dt>
          <dd>{coinText(t('gold.plus', { amount: reward.bonus }))}</dd>
        </div>
      )}
      {reward.interest > 0 && (
        <div className="gold-line">
          <dt>{coinText(t('battle.interest', { held: reward.held, interest: reward.interest }))}</dt>
          <dd>{coinText(t('gold.plus', { amount: reward.interest }))}</dd>
        </div>
      )}
      {/* Golden Bristle's gold (RULES.md §4, Brushes) has its own line. */}
      {reward.brushGold > 0 && (
        <div className="gold-line">
          <dt className="gold-brush">
            <BrushIcon brush="golden_bristle" size={12} />
            {brushName('golden_bristle')}
          </dt>
          <dd>{coinText(t('gold.plus', { amount: reward.brushGold }))}</dd>
        </div>
      )}
      {/* Fortune's gold (RULES.md §4, Paint Mastery), at the level the fight was fought with. */}
      {reward.masteryGold > 0 && (
        <div className="gold-line">
          <dt className="gold-brush">
            <FortuneLabel levels={mastery?.levels ?? []} />
          </dt>
          <dd>{coinText(t('gold.plus', { amount: reward.masteryGold }))}</dd>
        </div>
      )}
      <div className="gold-line gold-total">
        <dt>{t('battle.total')}</dt>
        <dd>{coinText(t('gold.plus', { amount: reward.total }))}</dd>
      </div>
    </dl>
  );
}

/** Who was still standing when the player fell. */
function defeatLine(state: BattleState, labels: readonly string[]): string {
  const standing = state.enemies.flatMap((e, i) => (e.hp > 0 ? [t('battle.standingEntry', { name: labels[i] ?? '', hp: e.hp })] : []));
  return standing.length === 1
    ? t('battle.standingOne', { enemy: standing[0]! })
    : t('battle.standingMany', { enemies: joinList(standing) });
}

/** The pet's tooltip: its name and kind, what it does and costs, and Hum's meter or Scrape's guard right now. */
function petTip(pet: RunPetConfig, config: BattleConfig, shown: PetVitals, labels: readonly string[], keyHints: boolean): TipLine[] {
  const name = petName(pet.id);
  const effect = petDescription(pet.id);
  const drawback = petCost(pet.id);
  // The effect in green and the drawback in red, unlabeled on screen; screen readers hear the labels.
  const lines: TipLine[] = [
    t('tip.petTitle', { pet: name, kind: petKindName(pet.kind) }),
    { text: effect, tone: 'good', spoken: t('pet.effect', { text: effect }) },
    { text: drawback, tone: 'bad', spoken: t('pet.drawback', { text: drawback }) },
  ];
  if (pet.id === 'hum' && config.petColor) {
    const { meterSize, spellMultiplier, stingHp } = pet.numbers;
    const charged = shown.meter >= meterSize;
    const color = config.petColor;
    // The meter as drops of its favorite color, beside the line that says it in words.
    const icon = (
      <span
        className={`pet-pips${charged ? ' pet-pips-charged' : ''}`}
        style={{ '--pet-glow': glowHex(color) } as CSSProperties}
      >
        {Array.from({ length: meterSize }, (_, i) => (
          <span key={i} className={`pet-pip${i < shown.meter ? ' filled' : ''}`}>
            <PaintDrop color={color} size={16} />
          </span>
        ))}
      </span>
    );
    lines.push({
      text: charged
        ? t('tip.petHumCharged', { multiplier: `×${formatNumber(spellMultiplier)}`, hp: stingHp })
        : t('tip.petHum', { color: colorName(color), meter: shown.meter, size: meterSize }),
      icon,
    });
  }
  if (pet.id === 'scrape') {
    if (shown.guarding !== null) lines.push(t('tip.petScrapeGuarding', { name: labels[shown.guarding] ?? '' }));
    else if (shown.uses > 0) {
      lines.push(t('tip.petScrapeReady', { count: pet.numbers.dropsEaten }));
      if (keyHints) lines.push(t('tip.petScrapeKey', { key: 'P' }));
    } else lines.push(t('tip.petScrapeUsed'));
  }
  return lines;
}

/**
 * The pet's pose: Hum `furious` while charged; Scrape `armed` while it guards, `asleep` once used for
 * the fight. None otherwise (Scrape: ready to arm).
 */
function petPose(pet: RunPetConfig, shown: PetVitals): PetPose | null {
  if (pet.id === 'hum') return shown.meter >= pet.numbers.meterSize ? 'furious' : null;
  if (pet.id !== 'scrape') return null;
  if (shown.guarding !== null) return 'armed';
  return shown.uses > 0 ? null : 'asleep';
}
