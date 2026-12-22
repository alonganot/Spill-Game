import { createContext, useCallback, useContext, type CSSProperties, type ReactNode } from 'react';
import { FINISHES, type DieTokens, type FinishId } from '../data/cosmetics';
import { equippedFinish } from './metaSave';
import { useMeta } from './useMeta';

/** The die tokens a finish sets; `PixelDie`'s palette reads them (DESIGN.md §6.1). */
const DIE_TOKENS: Readonly<Record<keyof DieTokens, string>> = {
  edge: '--die-edge',
  face: '--die-face',
  shade: '--die-shade',
  glint: '--die-glint',
  notch: '--die-notch',
  grain: '--die-grain',
  rivet: '--die-rivet',
  crack: '--die-crack',
};

/**
 * A finish as a style for the element a die is drawn in: its tokens, which its `PixelDie` reads. Arcane Crystal
 * sets none, so the die keeps the Arena's own look (Arena 2 retunes the tokens on `<body>`).
 */
export function finishStyle(id: FinishId): CSSProperties | undefined {
  const { tokens } = FINISHES[id];
  if (!tokens) return undefined;
  const style: Record<string, string> = {};
  for (const [part, token] of Object.entries(DIE_TOKENS) as [keyof DieTokens, string][]) style[token] = tokens[part];
  return style as CSSProperties;
}

/** Dice drawn inside wear the default look, whatever is equipped (the tutorial, like its skins). */
const PlainDice = createContext(false);

export function PlainDiceLook({ children }: { children: ReactNode }) {
  return <PlainDice.Provider value={true}>{children}</PlainDice.Provider>;
}

/** The style for each die by its id: the finish it wears (RULES.md §4, Chroma & Cosmetics). */
export function useFinishStyles(): (dieId: string) => CSSProperties | undefined {
  const meta = useMeta();
  const plain = useContext(PlainDice);
  return useCallback((dieId: string) => (plain ? undefined : finishStyle(equippedFinish(meta, dieId))), [meta, plain]);
}

/** The style for one die: the finish it wears. */
export function useFinishStyle(dieId: string): CSSProperties | undefined {
  return useFinishStyles()(dieId);
}
