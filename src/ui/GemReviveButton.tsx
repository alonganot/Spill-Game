import { useEffect, useRef } from 'react';
import { GEMS } from '../data/gems';
import { t } from '../i18n';
import { formatGems, GemAmount } from './GemIcon';
import { tRich } from './rich';

/** How long after it appears a press counts: a tap meant to skip the enemies' turn never spends Gems. */
const GUARD_MS = 500;

/** Whether a press at `now` is meant for a button shown at `shownAt` (both ms; null: not shown yet). */
export function isDeliberate(shownAt: number | null, now: number): boolean {
  return shownAt !== null && now - shownAt >= GUARD_MS;
}

/** The HP a revive gives, as a heart and the number. Decorative: the button's label says it in words. */
export function ReviveHp({ hp }: { hp: number }) {
  return (
    <span className="revive-hp" aria-hidden="true">
      ❤ {hp}
    </span>
  );
}

interface GemReviveButtonProps {
  /** The HP it revives with. */
  hp: number;
  /** The Gems held. */
  gems: number;
  /** This run paid for it already, and closed before it revived. */
  paid: boolean;
  onRevive: () => void;
}

/** The lost fight's revive for Gems (DESIGN.md §7, Ad offers), beside the ad one. With too few it only shows the balance: nothing is sold here. */
export function GemReviveButton({ hp, gems, paid, onRevive }: GemReviveButtonProps) {
  const shownAt = useRef<number | null>(null);
  useEffect(() => {
    shownAt.current = performance.now();
  }, []);
  return (
    <button type="button" className="btn btn-menu ad-btn" disabled={!paid && gems < GEMS.perRevive} onClick={() => isDeliberate(shownAt.current, performance.now()) && onRevive()}>
      <span className="ad-offer" aria-hidden="true">
        {!paid && <GemAmount amount={GEMS.perRevive} />}
        <span>{t('battle.revive')}</span>
      </span>
      <span className="sr-only">{paid ? t('battle.gemRevivePaid', { hp }) : t('battle.gemRevive', { gems: formatGems(GEMS.perRevive), hp })}</span>
      <span className="ad-note">
        <ReviveHp hp={hp} />
      </span>
      <span className="ad-note" aria-hidden={paid || undefined}>
        {paid ? t('battle.revivePaid') : tRich('battle.gemsHeld', { gems: <GemAmount amount={gems} /> })}
      </span>
    </button>
  );
}
