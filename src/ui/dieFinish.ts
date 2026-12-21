import { useEffect, type CSSProperties } from 'react';
import { DEFAULT_FINISH, FINISHES, type FinishId } from '../data/cosmetics';

/** The die tokens a finish sets; `PixelDie`'s palette reads them (DESIGN.md §6.1). */
const DIE_TOKENS = { edge: '--die-edge', face: '--die-face', shade: '--die-shade', glint: '--die-glint', grain: '--die-grain' } as const;

/** The Arena's own look for each token: the texture pixels take the edge's and face's colors, so they vanish. */
const ARENA_TOKENS: Readonly<Record<keyof typeof DIE_TOKENS, string>> = {
  edge: 'var(--arena-die-edge)',
  face: 'var(--arena-die-face)',
  shade: 'var(--arena-die-shade)',
  glint: 'var(--arena-die-edge)',
  grain: 'var(--arena-die-face)',
};

/**
 * The die tokens of a finish, as a style for an element whose dice should wear it (the Vault's stage and cards).
 * The default finish names the Arena's own look (`--arena-die-*`), so it shows even under another worn finish.
 */
export function finishStyle(id: FinishId): CSSProperties {
  const { tokens } = FINISHES[id];
  const style: Record<string, string> = {};
  for (const [part, token] of Object.entries(DIE_TOKENS) as [keyof typeof DIE_TOKENS, string][]) {
    style[token] = tokens ? tokens[part] : ARENA_TOKENS[part];
  }
  return style as CSSProperties;
}

/**
 * Puts the worn finish on every die of the page: its tokens on `<body>`, over the Arena's (an inline style beats
 * Arena 2's `body:has(...)` rule); the default takes them off, so each Arena shows its own dice again.
 */
export function applyFinish(id: FinishId, body: HTMLElement = document.body): void {
  const { tokens } = FINISHES[id];
  for (const [part, token] of Object.entries(DIE_TOKENS) as [keyof typeof DIE_TOKENS, string][]) {
    if (tokens) body.style.setProperty(token, tokens[part]);
    else body.style.removeProperty(token);
  }
}

/** Keeps `<body>` in the worn finish. */
export function useDieFinish(id: FinishId = DEFAULT_FINISH): void {
  useEffect(() => applyFinish(id), [id]);
}
