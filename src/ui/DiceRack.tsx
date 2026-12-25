import type { ReactNode, RefObject } from 'react';
import type { Color, DieDefinition } from '../engine';
import { joinList, t } from '../i18n';
import { dieTip } from './format';
import { colorName, dieName } from './names';
import { Tip } from './Tooltip';
import { FaceMarkFx, PixelDie, type FaceMark } from './PixelDie';
import { rollSlots } from './rollSlots';
import { useFinishStyles } from './dieFinish';

interface DiceRackProps {
  dice: readonly DieDefinition[];
  /** The roll to show, if the dice have rolled this fight; `dragged` are the dice a Drag held back. */
  roll: { colors: readonly Color[]; faces: readonly number[]; dragged?: readonly number[] } | undefined;
  /** How many of the rolled colors fit in the pool; the rest overflowed. */
  kept: number;
  /** Hidden while the dice are out on the roll stage. */
  away: boolean;
  /** The roll stage flies its dice back to the big faces in here. */
  trayRef: RefObject<HTMLDivElement | null>;
  /** The face a Stain lands on this beat (a splat of Dirty paint) or that is cleaned (a sparkle); `key` restarts it per beat. */
  mark?: (FaceMark & { die: number; face: number }) | null;
  /** A button beside the title (Luck's free reroll). */
  action?: ReactNode;
}

/**
 * The desktop dice: each die's rolled face big, with all six faces small
 * beside it. Only the face that landed stays bright, even when the die has
 * other faces of the same color.
 */
export function DiceRack({ dice, roll, kept, away, trayRef, mark = null, action }: DiceRackProps) {
  const slots = rollSlots(roll, dice.length);
  // Each die wears its own finish (Milestone 24).
  const finishOf = useFinishStyles();
  return (
    <section className="dice-rack-section" aria-label={t('ui.yourDice')} data-tutorial="dice">
      <div className="section-head">
        <h3>{t('ui.yourDice')}</h3>
        {action}
      </div>
      <div className="dice-rack" ref={trayRef}>
        {dice.map((die, i) => {
          const slot = slots[i] ?? null;
          // A die a Drag held back didn't roll this turn: no result, every face dim, and a chain on it.
          const held = roll !== undefined && slot === null;
          const result = slot === null ? undefined : roll?.colors[slot];
          const landed = slot === null ? undefined : roll?.faces[slot];
          const overflowed = roll !== undefined && slot !== null && slot >= kept;
          const params = { name: dieName(die), color: result ? colorName(result) : '', faces: joinList(die.faces.map(colorName)) };
          const label = held ? t('die.dragged', params) : t(result ? (overflowed ? 'die.rolledLost' : 'die.rolled') : 'die.notRolled', params);
          return (
            <Tip key={i} text={dieTip(dieName(die), die.faces)} focusable>
            <div className="rack-die" role="img" aria-label={label} style={finishOf(die.id)}>
              <span
                className={`tray-die rack-big${overflowed ? ' tray-die-overflow' : ''}${held ? ' tray-die-dragged' : ''}${away ? ' tray-die-away' : ''}`}
                aria-hidden="true"
              >
                {result ? <PixelDie color={result} size={48} /> : <span className="tray-die-blank" />}
              </span>
              <span className="rack-faces" aria-hidden="true">
                {die.faces.map((face, j) => {
                  const marked = mark?.die === i && mark.face === j;
                  return (
                    <span
                      key={j}
                      className={`rack-face${(held || (landed !== undefined && j !== landed)) && !marked ? ' rack-face-dim' : ''}`}
                    >
                      <PixelDie color={face} size={16} />
                      {marked && <FaceMarkFx key={mark.key} mark={mark} size={20} />}
                    </span>
                  );
                })}
              </span>
            </div>
            </Tip>
          );
        })}
      </div>
    </section>
  );
}
