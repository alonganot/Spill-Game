import { useState } from 'react';
import type { Color, ColorCost, Combatant, DamagePreview, PlayerDamagePreview, StatusConfig } from '../engine';
import {
  ampedTip,
  armorTip,
  bleedTip,
  blockTip,
  bountyTip,
  burnTip,
  chillTip,
  confusedTip,
  curseTip,
  draggedTip,
  hiddenTip,
  igniteTip,
  poisonTip,
  previewLines,
  previewParts,
  scapegoatTip,
  scareTip,
  silenceImmuneTip,
  silenceTip,
  skipImmuneTip,
  slowTip,
  spikesTip,
  thornsTip,
  type Owner,
} from './format';
import { SKULL_ICON, TITLE_SPRITE } from '../data/sprites';
import { t } from '../i18n';
import { colorName } from './names';
import { PixelSprite } from './PixelSprite';
import { StatusIcon } from './StatusIcon';
import type { Conditions, PlayerConditions } from './timeline';
import { Tip } from './Tooltip';

/** The main menu's pixel "Spill" logo, small, for the top bar (DESIGN.md §5). */
export function BrandLogo() {
  return (
    <span className="brand">
      <PixelSprite sprite={TITLE_SPRITE} frame="logo" size={84} label="Spill" />
    </span>
  );
}

/** A small key tag on a control the keyboard can work (DESIGN.md §6.7). CSS hides it on touch screens. */
export function KeyHint({ label }: { label: string }) {
  return (
    <kbd className="key-hint" aria-hidden="true">
      {label}
    </kbd>
  );
}

/** The four crystal gems on an `.ornate-frame`'s corners (decorative). */
export function FrameGems() {
  return (
    <>
      <span className="frame-gem frame-gem-tl" aria-hidden="true" />
      <span className="frame-gem frame-gem-tr" aria-hidden="true" />
      <span className="frame-gem frame-gem-bl" aria-hidden="true" />
      <span className="frame-gem frame-gem-br" aria-hidden="true" />
    </>
  );
}

/**
 * HP out of max HP. HP lost while the beats play (`playing`) stays pale for a moment, then drains; a heal, or a skip to
 * the end, has no trail (DESIGN.md §5). `low` turns your bar red. In a fight a bar takes a `preview` (null when there's
 * nothing to show now): the end of its fill is marked with what it's about to lose, and the bar explains it.
 */
export function HpBar({
  combatant,
  playing,
  low = false,
  preview,
}: {
  combatant: Combatant;
  playing: boolean;
  low?: boolean;
  preview?: DamagePreview | PlayerDamagePreview | null;
}) {
  const pct = combatant.maxHp > 0 ? (combatant.hp / combatant.maxHp) * 100 : 0;
  const [trail, setTrail] = useState({ pct, lost: false });
  if (trail.pct !== pct) setTrail({ pct, lost: playing && pct < trail.pct });
  const shown = preview && preview.totalPreviewDamage > 0 ? preview : null;
  const bar = (
    <div className={`hp${shown ? ' hp-previewed' : ''}${shown?.isLethal ? ' hp-lethal' : ''}`} role="meter" aria-label={t('ui.hp')} aria-valuenow={combatant.hp} aria-valuemin={0} aria-valuemax={combatant.maxHp}>
      <div className={`hp-trail${trail.lost ? ' hp-trail-lost' : ''}`} style={{ transform: `scaleX(${pct / 100})` }} />
      <div className={`hp-fill${low ? ' hp-fill-low' : ''}`} style={{ width: `${pct}%` }} />
      {shown && (
        <div className="hp-preview" aria-hidden="true">
          <div className="hp-preview-strip" style={{ right: `${100 - pct}%`, width: `${(shown.totalPreviewDamage / combatant.maxHp) * 100}%` }}>
            {previewParts(shown).map(({ source, damage }) => (
              <span key={source} className={`hp-segment hp-segment-${source}`} style={{ flexGrow: damage }} />
            ))}
          </div>
        </div>
      )}
      <span className="hp-text">
        {combatant.hp} / {combatant.maxHp}
      </span>
      {shown?.isLethal && (
        <span className="hp-skull" aria-hidden="true">
          <PixelSprite sprite={SKULL_ICON} frame="skull" size={18} label="" />
        </span>
      )}
    </div>
  );
  if (preview === undefined) return bar;
  // The Tip stays around the bar without a preview too, so the bar keeps its trail and its transitions.
  const lines = shown && previewLines(shown).map(({ source, text }) => (source ? { text, icon: <span className={`hp-swatch hp-segment-${source}`} /> } : text));
  return (
    <Tip text={lines} className="hp-tip" focusable>
      {bar}
    </Tip>
  );
}

/**
 * Block and status badges; hover, focus, or tap one to see what it does. Enemies also show their
 * Conditions, and you your Armor, Amped, Spikes, and Dragged. `backdraft` is the fight's Backdraft (RULES.md §4, Paint
 * Mastery), which an Ignited enemy's Burn tooltip counts.
 */
export function Badges({
  combatant,
  owner,
  status,
  backdraft = 0,
}: {
  combatant: Combatant & Partial<Conditions> & PlayerConditions;
  owner: Owner;
  status: StatusConfig;
  backdraft?: number;
}) {
  const { block, statuses, cursed, silenced, silenceImmune, chilled, bounty = 0 } = combatant;
  const { slowed, slowImmune, scared = 0, scareImmune, confused, scapegoat, amped, spikes } = combatant;
  const { hidden, thorns, dragged = 0, armor = 0, bleed = 0, ignite = 0 } = combatant;
  const name = owner.kind === 'enemy' ? owner.name : t('ui.you');
  const any =
    block > 0 || statuses.poison > 0 || statuses.burn > 0 || bounty > 0 || scared > 0 || dragged > 0 || armor > 0 || bleed > 0 || ignite > 0 ||
    [cursed, silenced, silenceImmune, chilled, slowed, slowImmune, scareImmune, confused, scapegoat, amped, spikes, hidden, thorns].some(Boolean);
  if (!any) return null;
  return (
    <div className="badges">
      {block > 0 && (
        <Tip text={blockTip(block, owner)} focusable>
          <span className="badge badge-block">🛡 {block}</span>
        </Tip>
      )}
      {armor > 0 && (
        <Tip text={armorTip(armor)} focusable>
          <span className="badge badge-armor">
            <StatusIcon id="armor" named /> {armor}
          </span>
        </Tip>
      )}
      {statuses.poison > 0 && (
        <Tip text={poisonTip(statuses.poison, owner, status)} focusable>
          <span className="badge badge-poison">☠ {statuses.poison}</span>
        </Tip>
      )}
      {statuses.burn > 0 && (
        <Tip text={burnTip(statuses.burn, owner, status, { ignite, backdraft, curse: cursed ? status.curseBonus : 0 })} focusable>
          <span className="badge badge-burn">🔥 {statuses.burn}</span>
        </Tip>
      )}
      {ignite > 0 && (
        <Tip text={igniteTip(ignite, name)} focusable>
          <span className="badge badge-ignite">
            <StatusIcon id="ignite" named /> {ignite}
          </span>
        </Tip>
      )}
      {bleed > 0 && (
        <Tip text={bleedTip(bleed, name, status)} focusable>
          <span className="badge badge-bleed">
            <StatusIcon id="bleed" named /> {bleed}
          </span>
        </Tip>
      )}
      {cursed && (
        <Tip text={curseTip(name, status)} focusable>
          <span className="badge badge-curse">🌑 +{status.curseBonus}</span>
        </Tip>
      )}
      {silenced && (
        <Tip text={silenceTip(name)} focusable>
          <span className="badge badge-silence">🤐 {t('badge.silenced')}</span>
        </Tip>
      )}
      {silenceImmune && !silenced && (
        <Tip text={silenceImmuneTip(name)} focusable>
          <span className="badge badge-immune">🗣 {t('badge.immune')}</span>
        </Tip>
      )}
      {chilled && (
        <Tip text={chillTip(name, status)} focusable>
          <span className="badge badge-chill">❄ {t('badge.chill')}</span>
        </Tip>
      )}
      {bounty > 0 && (
        <Tip text={bountyTip(bounty, name, status)} focusable>
          <span className="badge badge-bounty">🎯 {bounty}</span>
        </Tip>
      )}
      {scared > 0 && (
        <Tip text={scareTip(scared, name)} focusable>
          <span className="badge badge-scare">😱 {t('badge.scared', { count: scared })}</span>
        </Tip>
      )}
      {scareImmune && scared === 0 && (
        <Tip text={skipImmuneTip('scare', name)} focusable>
          <span className="badge badge-immune">💪 {t('badge.immune')}</span>
        </Tip>
      )}
      {slowed && (
        <Tip text={slowTip(name)} focusable>
          <span className="badge badge-slow">⏳ {t('badge.slowed')}</span>
        </Tip>
      )}
      {slowImmune && !slowed && (
        <Tip text={skipImmuneTip('slow', name)} focusable>
          <span className="badge badge-immune">⌛ {t('badge.immune')}</span>
        </Tip>
      )}
      {confused && (
        <Tip text={confusedTip(name)} focusable>
          <span className="badge badge-confuse">💫 {t('badge.confused')}</span>
        </Tip>
      )}
      {scapegoat && (
        <Tip text={scapegoatTip(name)} focusable>
          <span className="badge badge-scapegoat">🐐 {t('badge.scapegoat')}</span>
        </Tip>
      )}
      {amped && (
        <Tip text={ampedTip(status)} focusable>
          <span className="badge badge-amped">⚡ {t('badge.amped')}</span>
        </Tip>
      )}
      {spikes && (
        <Tip text={spikesTip()} focusable>
          <span className="badge badge-spikes">⚔ {t('badge.spikes')}</span>
        </Tip>
      )}
      {hidden && (
        <Tip text={hiddenTip(name)} focusable>
          <span className="badge badge-hidden">👻 {t('badge.hidden')}</span>
        </Tip>
      )}
      {thorns && (
        <Tip text={thornsTip(name, status)} focusable>
          <span className="badge badge-thorns">🌵 {t('badge.thorns')}</span>
        </Tip>
      )}
      {dragged > 0 && (
        <Tip text={draggedTip(dragged)} focusable>
          <span className="badge badge-dragged">⛓ {t('badge.dragged', { count: dragged })}</span>
        </Tip>
      )}
    </div>
  );
}

export function ColorDot({ color, small = false }: { color: Color; small?: boolean }) {
  return (
    <span
      className={`dot dot-${color}${small ? ' dot-small' : ''}`}
      role="img"
      aria-label={colorName(color)}
      title={colorName(color)}
    />
  );
}

export function CostDots({ cost }: { cost: ColorCost }) {
  const dots: Color[] = [];
  for (const [color, n] of Object.entries(cost) as [Color, number][]) {
    for (let i = 0; i < n; i++) dots.push(color);
  }
  return (
    <span className="cost">
      {dots.map((c, i) => (
        <ColorDot key={i} color={c} small />
      ))}
    </span>
  );
}
