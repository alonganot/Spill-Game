/**
 * Where each die's result sits in a roll's `colors` and `faces`, in dice order, or null for a die a
 * Drag held back (Milestone 18.3: those lists are the other dice's). Without a Drag, die i is slot i.
 */
export function rollSlots(roll: { dragged?: readonly number[] } | undefined, diceCount: number): (number | null)[] {
  const held = new Set(roll?.dragged ?? []);
  let next = 0;
  return Array.from({ length: diceCount }, (_, i) => (held.has(i) ? null : next++));
}
