/** Повнота перекладу: кожен рядок інтерфейсу має англійський відповідник, зайвих рядків у словнику немає. */
import { readdirSync, readFileSync } from 'node:fs';
import { parseSync } from 'vite';
import { describe, expect, it } from 'vitest';
import { TERMS } from '../src/content/registry';
import { CORPUS_EN } from '../src/engine/data/corpus.en';
import { CORPUS_UK } from '../src/engine/data/corpus.uk';
import { DOCS_EN } from '../src/engine/data/kb.en';
import { DOCS_UK } from '../src/engine/data/kb.uk';
import { SEMANTICS_EN } from '../src/engine/data/semantics.en';
import { SEMANTICS_UK } from '../src/engine/data/semantics.uk';
import { EN, GLOSS } from '../src/i18n/en';

const root = new URL('../src/', import.meta.url), CYR = /[\u0400-\u04FF]/;
type Node = { type: string; [k: string]: any };
/** Ключі всіх tr(…) та рядки з кирилицею, які забули загорнути */
const keys = new Set<string>(), loose: string[] = [];
for (const file of readdirSync(root, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !/^(i18n|content|engine\/data)\//.test(f))) {
  const code = readFileSync(new URL(file, root), 'utf8'), { program, errors } = parseSync(file, code);
  if (errors.length) throw new Error(`${file}: ${errors[0].message}`);
  const cooked = (t: Node) => t.quasis.reduce((s: string, q: Node, i: number) => `${s}${i ? `{${i - 1}}` : ''}${q.value.cooked}`, '');
  const visit = (n: unknown): void => {
    if (Array.isArray(n)) return n.forEach(visit);
    if (!n || typeof n !== 'object') return;
    const x = n as Node;
    if (x.type === 'CallExpression' && x.callee.name === 'tr') return void keys.add(x.arguments[0].value ?? cooked(x.arguments[0]));
    if (x.type === 'TaggedTemplateExpression' && x.tag.name === 'tr') { keys.add(cooked(x.quasi)); return visit(x.quasi.expressions); }
    if ((x.type === 'Literal' && typeof x.value === 'string' && CYR.test(x.value)) || (x.type === 'JSXText' && CYR.test(x.value)) || (x.type === 'TemplateElement' && CYR.test(x.value.cooked))) loose.push(`${file}: ${String(x.value.cooked ?? x.value).trim().slice(0, 50)}`);
    for (const k in x) if (k !== 'type') visit(x[k]);
  };
  visit(program);
}
const holes = (s: string) => [...new Set(s.match(/\{\d+\}/g) ?? [])].sort().join();

describe('англійський інтерфейс', () => {
  it('кожен рядок перекладено, зайвих немає', () => {
    expect([...keys].filter((k) => !(k in EN))).toEqual([]);
    expect(Object.keys(EN).filter((k) => !keys.has(k))).toEqual([]);
  });
  it('переклад не містить кирилиці й зберігає місця для значень і крайні пробіли', () => {
    for (const [k, v] of Object.entries(EN)) {
      expect(v, k).not.toMatch(CYR); expect(holes(v), k).toBe(holes(k));
      expect(/^\s/.test(v), `«${k}»: пробіл на початку`).toBe(/^\s/.test(k)); expect(/\s$/.test(v), `«${k}»: пробіл у кінці`).toBe(/\s$/.test(k));
    }
  });
  it('немає українських рядків поза tr()', () => expect(loose.filter((l) => !ALLOWED.some((a) => l.startsWith(a)))).toEqual([]));
  it('кожен термін має англійське пояснення', () => {
    expect(Object.keys(GLOSS).sort()).toEqual(TERMS.map((t) => t.id).sort());
    for (const v of Object.values(GLOSS)) { expect(v).not.toMatch(CYR); expect(v.length, v).toBeLessThan(42); }
  });
});

/** Дані, що самі залежать від мови */
const ALLOWED = ['engine/dataprep.ts', 'engine/embedder.ts', 'engine/tokenizer.ts', 'ui/TopBar.tsx: Українська', 'ui/TopBar.tsx: Мова / Language'];

describe('англійські навчальні дані мають ту саму будову', () => {
  it('корпус міні-GPT', () => {
    expect(CORPUS_EN.map((t) => [t.q.length, t.a.length])).toEqual(CORPUS_UK.map((t) => [t.q.length, t.a.length]));
    for (const t of CORPUS_EN) for (const s of [...t.q, ...t.a]) expect(s).toMatch(/^[\x20-\x7e’]+$/);
  });
  it('база знань і запити', () => {
    expect(DOCS_EN.map((d) => [d.id, d.tags])).toEqual(DOCS_UK.map((d) => [d.id, d.tags]));
    expect(Object.keys(SEMANTICS_EN.clusters)).toEqual(Object.keys(SEMANTICS_UK.clusters));
    expect(SEMANTICS_EN.evalQueries.map((q) => q.doc)).toEqual(SEMANTICS_UK.evalQueries.map((q) => q.doc));
    expect(JSON.stringify([DOCS_EN, SEMANTICS_EN])).not.toMatch(CYR);
  });
});
