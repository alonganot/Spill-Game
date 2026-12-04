import { PARAM, PLURAL_CATEGORIES, isPlural, type Message } from './message';

// The dev-only pseudo-locale (`en-XA`): English with accented letters, stretched ~40% and
// bracketed, so text that would overflow in German or Russian shows up before any translation lands.

const ACCENTS: Readonly<Record<string, string>> = {
  a: 'á', e: 'ë', i: 'ï', o: 'ö', u: 'ü', c: 'ç', n: 'ñ', y: 'ÿ',
  A: 'Å', E: 'Ë', I: 'Ï', O: 'Ö', U: 'Ü', C: 'Ç', N: 'Ñ', Y: 'Ÿ',
};

function pseudoText(text: string): string {
  // Keep `{param}` names intact; accent and stretch everything else.
  const parts = text.split(PARAM);
  const out = parts
    .map((part, i) => (i % 2 === 1 ? `{${part}}` : part.replace(/[aeiouAEIOU]/g, (v) => `${ACCENTS[v]}${v}`).replace(/[cnyCNY]/g, (c) => ACCENTS[c]!)))
    .join('');
  return `[${out}]`;
}

export function pseudoMessage(message: Message): Message {
  if (!isPlural(message)) return pseudoText(message);
  const forms: Record<string, string | true> = { plural: true };
  for (const c of PLURAL_CATEGORIES) {
    const form = message[c];
    if (form !== undefined) forms[c] = pseudoText(form);
  }
  return forms as unknown as Message;
}

export function pseudoCatalog(source: Readonly<Record<string, Message>>): Record<string, Message> {
  return Object.fromEntries(Object.entries(source).map(([key, message]) => [key, pseudoMessage(message)]));
}
