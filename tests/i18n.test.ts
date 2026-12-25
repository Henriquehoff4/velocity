import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { formatBytes, formatEta, formatPlain, parseSpeedInput } from '../src/shared/format';
import { language, locale, setLocale, t } from '../src/shared/i18n';
import { ptBR } from '../src/shared/pt-BR';

afterEach(() => setLocale('pt-BR'));

describe('language', () => {
  it('uses Portuguese for any Portuguese system and English for the rest', () => {
    for (const tag of ['pt-BR', 'pt-PT', 'pt']) {
      setLocale(tag);
      expect(language()).toBe('pt-BR');
    }
    for (const tag of ['en-US', 'es-ES', 'de', '', undefined]) {
      setLocale(tag);
      expect(language()).toBe('en');
    }
  });

  it('keeps the regional format of English systems', () => {
    setLocale('en-GB');
    expect(locale()).toBe('en-GB');
    setLocale('fr-FR');
    expect(locale()).toBe('en-US');
  });

  it('fills in the values, in any order', () => {
    expect(t('{0} of {1}', 3, 10)).toBe('3 de 10');
    setLocale('en-US');
    expect(t('{0} of {1}', 3, 10)).toBe('3 of 10');
  });

  it('has the same placeholders in every translation', () => {
    const marks = (text: string) => (text.match(/\{\d\}/g) ?? []).sort();
    for (const [english, portuguese] of Object.entries(ptBR)) {
      expect(marks(portuguese), english).toEqual(marks(english));
      expect(portuguese.trim(), english).not.toBe('');
    }
  });
});

describe('format in English', () => {
  it('uses the decimal point and English words', () => {
    setLocale('en-US');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatEta(0.4)).toBe('less than 1 s');
    expect(formatPlain(2.5)).toBe('2.5');
    expect(parseSpeedInput(formatPlain(2.5))).toBe(2621440);
    expect(parseSpeedInput('2,5')).toBe(2621440);
  });
});

describe('browser extension', () => {
  it('has the same texts in both languages, and every text the page asks for', () => {
    const read = (file: string) => readFileSync(`browser-extension/${file}`, 'utf8');
    const english = Object.keys(JSON.parse(read('_locales/en/messages.json')));
    expect(Object.keys(JSON.parse(read('_locales/pt_BR/messages.json')))).toEqual(english);
    const code = ['manifest.json', 'options.html', 'options.js'].map(read).join('\n');
    for (const [, key] of code.matchAll(/(?:__MSG_|data-i18n="|getMessage\(')(\w+?)(?:__|"|')/g)) expect(english).toContain(key);
  });
});
