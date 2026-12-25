import { ptBR } from './pt-BR';

// The English text is the key. Each language file maps it to a translation.
export type Message = keyof typeof ptBR;
export type Language = 'en' | 'pt-BR';

let current = 'en-US';
let table: Record<string, string> | null = null;

export function languageOf(tag: string | undefined): Language {
  return /^pt(-|$)/i.test(tag ?? '') ? 'pt-BR' : 'en';
}

export function setLocale(tag: string | undefined): void {
  const portuguese = languageOf(tag) === 'pt-BR';
  table = portuguese ? ptBR : null;
  current = portuguese ? 'pt-BR' : /^en(-|$)/i.test(tag ?? '') ? (tag as string) : 'en-US';
}

export function language(): Language {
  return table ? 'pt-BR' : 'en';
}

export function locale(): string {
  return current;
}

export function t(message: Message, ...values: (string | number)[]): string {
  const text = table?.[message] ?? message;
  return values.length === 0 ? text : text.replace(/\{(\d)\}/g, (_, index) => String(values[Number(index)]));
}

setLocale(globalThis.navigator?.language);
