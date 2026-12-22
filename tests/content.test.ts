import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { TERMS, TERM_BY_ID } from '../src/content/registry';
import type { Article } from '../src/content/types';

// ONLY=llm,training npx vitest run tests/content.test.ts — перевірити лише частину сцен
const only = process.env.ONLY?.split(',');
const modules = import.meta.glob<{ ARTICLES: Article[] }>('../src/content/articles/*.ts', { eager: true });
const articles = Object.values(modules).flatMap((m) => m.ARTICLES);
const terms = TERMS.filter((t) => !only || only.includes(t.scene));
const mine = articles.filter((a) => terms.some((t) => t.id === a.id));

const inlineTex = (s: string) => [...s.matchAll(/\$([^$]+)\$/g)].map((m) => m[1]);
const strings = (o: unknown): string[] =>
  typeof o === 'string' ? [o] : o && typeof o === 'object' ? Object.entries(o).filter(([k]) => k !== 'code' && k !== 'tex').flatMap(([, v]) => strings(v)) : [];

describe('база знань', () => {
  it('кожен термін має рівно одну статтю', () => {
    const ids = articles.map((a) => a.id);
    expect(terms.filter((t) => !ids.includes(t.id)).map((t) => t.id)).toEqual([]);
    expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([]);
    expect(ids.filter((id) => !TERM_BY_ID[id])).toEqual([]);
  });
  it.each(mine.map((a) => [a.id, a] as const))('%s: повна й коректна', (id, a) => {
    for (const l of ['beginner', 'engineer', 'deep'] as const) {
      expect(a.what[l].length).toBeGreaterThan(40);
      expect(a.how[l].length).toBeGreaterThan(60);
    }
    for (const s of [a.why, a.io.in, a.io.out, a.example, a.analogy, a.without]) expect(s.length).toBeGreaterThan(8);
    expect(a.related.length).toBeGreaterThanOrEqual(3);
    for (const r of a.related) { expect(TERM_BY_ID[r.id], r.id).toBeDefined(); expect(r.id).not.toBe(id); }
    if (a.formula) katex.renderToString(a.formula.tex, { throwOnError: true, displayMode: true, strict: false });
    const all = strings(a);
    for (const s of all) for (const t of inlineTex(s)) katex.renderToString(t, { throwOnError: true, strict: false });
    for (const s of all) {
      expect((s.match(/\$/g) ?? []).length % 2, `непарний $ у: ${s}`).toBe(0);
      expect(s, 'російські літери').not.toMatch(/[ыэъё]/i);
    }
    expect(a.code.src.split('\n').length).toBeLessThanOrEqual(26);
    for (const line of a.code.src.split('\n')) expect(line.length, line).toBeLessThanOrEqual(84);
  });
});
