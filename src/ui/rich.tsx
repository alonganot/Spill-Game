import { Fragment, type ReactNode } from 'react';
import { t, type MessageKey, type Params } from '../i18n';

/**
 * A message with React elements in it: `{tag}` in the text becomes `nodes.tag`, wherever the
 * translation puts it, so a bold word or a badge can move with the word order.
 */
export function tRich(key: MessageKey, nodes: Readonly<Record<string, ReactNode>>, params?: Params): ReactNode {
  const parts = t(key, params).split(/\{(\w+)\}/);
  return parts.map((part, i) => {
    if (i % 2 === 0) return part;
    return part in nodes ? <Fragment key={i}>{nodes[part]}</Fragment> : `{${part}}`;
  });
}
