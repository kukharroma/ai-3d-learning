/**
 * Переклад інтерфейсу. Ключ — український текст: tr('Пауза') або tr`${n} токенів` (ключ «{0} токенів»).
 * Англійський словник завантажується лише для англійської; повноту перевіряє tests/i18n.test.ts.
 */
import { LANG } from './lang.ts';

export { LANG, LANG_KEY, type Lang } from './lang.ts';

const en = LANG === 'en' ? await import('./en.ts') : null;
const dict: Record<string, string> | null = en && en.EN;

/** Підпис під назвою терміна */
export const gloss = (id: string, uk: string): string => en?.GLOSS[id] ?? uk;

/** Числа й відсотки за правилами мови: 443 232 і 70 % або 443,232 і 70% */
export const num = (n: number): string => n.toLocaleString(LANG);
export const quote = (s: string): string => (LANG === 'en' ? `“${s}”` : `«${s}»`);
export const percent = (n: number | string): string => (LANG === 'en' ? `${n}%` : `${n} %`);

export function tr(text: string): string;
export function tr(text: TemplateStringsArray, ...values: unknown[]): string;
export function tr(text: string | TemplateStringsArray, ...values: unknown[]): string {
  if (typeof text === 'string') return dict?.[text] ?? text;
  if (!dict) return text.reduce((s, part, i) => s + String(values[i - 1]) + part);
  const key = text.reduce((s, part, i) => `${s}{${i - 1}}${part}`);
  return (dict[key] ?? key).replace(/\{(\d+)\}/g, (_, i) => String(values[+i]));
}
