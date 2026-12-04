/**
 * A message with plural forms, chosen by its `count` parameter through `Intl.PluralRules`.
 * English has `one` and `other`; Russian also needs `few` and `many`; Chinese only `other`.
 */
export interface PluralMessage {
  readonly plural: true;
  readonly zero?: string;
  readonly one?: string;
  readonly two?: string;
  readonly few?: string;
  readonly many?: string;
  readonly other: string;
}

export type Message = string | PluralMessage;

export const PLURAL_CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'] as const;
export type PluralCategory = (typeof PLURAL_CATEGORIES)[number];

/** Marks a message as plural: `plural({ one: '{count} stack', other: '{count} stacks' })`. */
export function plural(forms: Omit<PluralMessage, 'plural'>): PluralMessage {
  return { plural: true, ...forms };
}

export function isPlural(message: Message): message is PluralMessage {
  return typeof message !== 'string';
}

/** The `{name}` parameters a template uses. */
export const PARAM = /\{(\w+)\}/g;

export function paramsOf(message: Message): string[] {
  const texts = isPlural(message)
    ? PLURAL_CATEGORIES.flatMap((c) => message[c] ?? [])
    : [message];
  const names = new Set<string>();
  for (const text of texts) for (const m of text.matchAll(PARAM)) names.add(m[1]!);
  return [...names].sort();
}
