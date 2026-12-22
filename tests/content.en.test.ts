import katex from 'katex';
import { describe, expect, it } from 'vitest';
import type { Article } from '../src/content/types';

/** Англійські статті мають точно відповідати українським за будовою. FILE=llm npx vitest run tests/content.en.test.ts — один файл. */
const load = (m: Record<string, { ARTICLES: Article[] }>) => Object.fromEntries(Object.entries(m).map(([p, v]) => [p.split('/').at(-1)!.replace('.ts', ''), v.ARTICLES]));
const uk = load(import.meta.glob<{ ARTICLES: Article[] }>('../src/content/articles/*.ts', { eager: true }));
const en = load(import.meta.glob<{ ARTICLES: Article[] }>('../src/content/articles/en/*.ts', { eager: true }));
const files = Object.keys(uk).filter((f) => !process.env.FILE || process.env.FILE === f);

const strings = (o: unknown): string[] => (typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : []);
const prose = (a: Article) => strings({ ...a, id: '', code: null, formula: a.formula && { note: a.formula.note } });
const texOf = (s: string) => [...s.matchAll(/\$([^$]+)\$/g)].map((m) => m[1]);
const bullets = (s: string) => (s.match(/^- /gm) ?? []).length;

describe.each(files)('English: %s', (f) => {
  it('the same articles in the same order', () => expect((en[f] ?? []).map((a) => a.id)).toEqual(uk[f].map((a) => a.id)));
  it.each(uk[f].map((a) => [a.id, a] as const))('%s', (id, u) => {
    const a = en[f]?.find((x) => x.id === id);
    expect(a, 'missing').toBeDefined();
    if (!a) return;
    expect(a.related.map((r) => r.id)).toEqual(u.related.map((r) => r.id));
    expect(a.code.lang).toBe(u.code.lang);
    expect(!!a.formula).toBe(!!u.formula);
    for (const s of strings(a)) expect(s, 'Cyrillic left').not.toMatch(/[\u0400-\u04FF]/);
    if (a.formula) katex.renderToString(a.formula.tex, { throwOnError: true, displayMode: true, strict: false });
    for (const s of prose(a)) {
      expect((s.match(/\$/g) ?? []).length % 2, `odd $ in: ${s}`).toBe(0);
      for (const t of texOf(s)) katex.renderToString(t, { throwOnError: true, strict: false });
    }
    for (const l of ['beginner', 'engineer', 'deep'] as const) for (const k of ['what', 'how'] as const) {
      expect(bullets(a[k][l]), `${k}.${l}: list items`).toBe(bullets(u[k][l]));
      expect(a[k][l].split('\n\n').length, `${k}.${l}: paragraphs`).toBe(u[k][l].split('\n\n').length);
      expect(a[k][l].length, `${k}.${l}: too short, content dropped?`).toBeGreaterThan(u[k][l].length * 0.6);
    }
    expect(a.code.src.split('\n').length).toBeLessThanOrEqual(26);
    for (const line of a.code.src.split('\n')) expect(line.length, line).toBeLessThanOrEqual(84);
  });
});
