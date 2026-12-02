import type { Color, DieDefinition, Rng } from './types';

/** Rolls one die and returns the index of the face that landed. */
export function rollFace(die: DieDefinition, rng: Rng): number {
  if (die.faces.length === 0) throw new Error(`Die "${die.id}" has no faces`);
  return Math.min(Math.floor(rng() * die.faces.length), die.faces.length - 1);
}

export function rollDie(die: DieDefinition, rng: Rng): Color {
  return die.faces[rollFace(die, rng)]!;
}

/** Rolls every die, in order, and returns the index of each landed face. */
export function rollFaces(dice: readonly DieDefinition[], rng: Rng): number[] {
  return dice.map((die) => rollFace(die, rng));
}

export function rollDice(dice: readonly DieDefinition[], rng: Rng): Color[] {
  return dice.map((die) => rollDie(die, rng));
}
