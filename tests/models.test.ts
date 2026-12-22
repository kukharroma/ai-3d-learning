/** Перевірка моделей, що лежать у public/models: саме їх бачить користувач. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANG } from '../src/i18n';
import { Embedder } from '../src/engine/embedder';
import { GPT } from '../src/engine/gpt';
import { DOCS } from '../src/engine/kb';
import { buildChunks, buildIvf, search } from '../src/engine/rag';
import { EVAL_QUERIES } from '../src/engine/semantics';
import { Tokenizer } from '../src/engine/tokenizer';
import type { Models } from '../src/store/models';
import { RAG_DEFAULTS, runRag } from '../src/store/rag';
import { DEFAULT_PROMPT, generate } from '../src/store/run';

const en = LANG === 'en';
const file = (f: string) => readFileSync(new URL(`../public/models/${en ? 'en/' : ''}${f}`, import.meta.url));
const json = (f: string) => JSON.parse(file(f).toString());
const bytes = (f: string) => { const b = file(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; };
const meta = json('mini-gpt.json');
const m: Models = {
  gpt: new GPT(meta.cfg, new Float32Array(bytes('mini-gpt.bin'))), tok: new Tokenizer(meta.tokenizer),
  embedder: Embedder.fromInt8(new Int8Array(bytes('embedder.bin')), json('embedder.json').scale), log: json('mini-gpt-log.json'), space: json('space.json'),
};

describe('міні-GPT', () => {
  const greedy = { temperature: 0, topK: 0, topP: 1 };
  it('відповідає на питання з теми й сама зупиняється', () => {
    const r = generate(m, DEFAULT_PROMPT, greedy, 1);
    expect(r.text).toMatch(en ? /scatter/ : /розсію/); expect(r.steps.length).toBeLessThan(48);
  });
  it('той самий seed дає той самий текст', () => {
    const jvm = en ? 'What is the JVM?' : 'Що таке JVM?', p = { temperature: 1.4, topK: 0, topP: 1 };
    expect(generate(m, jvm, p, 7).text).toBe(generate(m, jvm, p, 7).text);
  });
});

describe('RAG', () => {
  const c = RAG_DEFAULTS, chunks = buildChunks(DOCS, m.embedder, c.chunkSize, c.overlap), index = buildIvf(chunks, c.cells);
  it('контрольні запити, яких не було в навчанні: потрібний документ серед трьох перших', () => {
    const miss = EVAL_QUERIES.filter(({ text, doc }) => !search(m.embedder.embed(text).vec, chunks, index, c.nprobe, 3).hits.some((h) => h.chunk.docId === doc));
    expect(miss.map((x) => x.text)).toEqual([]);
  });
  it('IVF з усіма комірками дорівнює повному перебору', () => {
    const q = m.embedder.embed(c.query).vec, all = search(q, chunks, index, c.cells, 5);
    const brute = chunks.map((x) => x.vec.reduce((s, v, i) => s + v * q[i], 0)).sort((a, b) => b - a).slice(0, 5);
    all.hits.forEach((h, i) => expect(h.score).toBeCloseTo(brute[i], 5));
    expect(search(q, chunks, index, 1, 5).comparisons).toBeLessThan(all.comparisons);
  });
  it('відповідь спирається на документ, а на сторонній запит її немає', () => {
    for (const { text } of [...EVAL_QUERIES, { text: c.query }]) {
      const r = runRag(m.embedder, { ...c, query: text });
      expect(r.relevant, text).toBe(true); expect(r.answer.length, text).toBeGreaterThan(0);
      for (const s of r.answer) expect(DOCS.some((d) => d.text.includes(s.text))).toBe(true);
    }
    const offTopic = en ? ['Borscht recipe', 'what is the weather tomorrow', 'the capital of France', 'how to learn guitar', 'when was Shakespeare born'] : ['Рецепт борщу', 'яка погода завтра', 'столиця Франції', 'мій кіт хворіє', 'коли народився Шевченко'];
    for (const query of offTopic) expect(runRag(m.embedder, { ...c, query }), query).toMatchObject({ relevant: false, answer: [] });
  });
});
