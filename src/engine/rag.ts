/** RAG-пайплайн: chunking → ембединги → IVF-індекс → пошук → reranking → промпт → відповідь. */
import { cosine, DIM, Embedder, words } from './embedder.ts';
import { tr } from '../i18n/index.ts';
import { createRng } from './rng.ts';
import type { KbDoc } from './kb.ts';

export interface Chunk { id: number; docId: string; title: string; text: string; from: number; to: number; vec: Float32Array }

/** Поділ за кількістю слів із перекриттям. У production рахують токени й поважають межі абзаців. */
export function chunkText(text: string, size: number, overlap: number): { text: string; from: number; to: number }[] {
  const ws = text.split(/\s+/), step = Math.max(1, size - overlap), out = [];
  for (let i = 0; i < ws.length; i += step) {
    const to = Math.min(ws.length, i + size);
    out.push({ text: ws.slice(i, to).join(' '), from: i, to });
    if (to === ws.length) break;
  }
  return out;
}

export function buildChunks(docs: KbDoc[], embedder: Embedder, size: number, overlap: number): Chunk[] {
  let id = 0;
  return docs.flatMap((d) => chunkText(d.text, size, overlap).map((c) => ({
    ...c, id: id++, docId: d.id, title: d.title,
    vec: embedder.embed(`${d.title}. ${c.text}`).vec, // заголовок у фрагменті: «contextual chunk»
  })));
}

export interface IvfIndex { centroids: Float32Array[]; assign: number[] }

/** IVF: сферичний k-means ділить простір на комірки. */
export function buildIvf(chunks: Chunk[], cells: number, seed = 3): IvfIndex {
  const rng = createRng(seed), k = Math.min(cells, chunks.length);
  // k-means++: далекі одна від одної початкові точки
  const centroids = [chunks[Math.floor(rng() * chunks.length)].vec.slice()];
  while (centroids.length < k) {
    let far = 0, best = -Infinity;
    chunks.forEach((c, i) => { const d = Math.min(...centroids.map((m) => 1 - cosine(m, c.vec))); if (d > best) { best = d; far = i; } });
    centroids.push(chunks[far].vec.slice());
  }
  let assign: number[] = [];
  for (let it = 0; it < 12; it++) {
    assign = chunks.map((c) => argmax(centroids.map((m) => cosine(m, c.vec))));
    centroids.forEach((m, j) => {
      const mine = chunks.filter((_, i) => assign[i] === j);
      if (!mine.length) return;
      m.fill(0);
      for (const c of mine) for (let i = 0; i < DIM; i++) m[i] += c.vec[i] / mine.length;
    });
  }
  return { centroids, assign };
}

const argmax = (a: number[]) => a.reduce((b, x, i) => (x > a[b] ? i : b), 0);

export interface Hit { chunk: Chunk; score: number }
export interface SearchResult { hits: Hit[]; probed: number[]; comparisons: number }

export function search(q: Float32Array, chunks: Chunk[], index: IvfIndex, nprobe: number, topK: number): SearchResult {
  const probed = index.centroids.map((m, j) => [cosine(q, m), j] as const).sort((a, b) => b[0] - a[0]).slice(0, nprobe).map(([, j]) => j);
  const pool = chunks.filter((_, i) => probed.includes(index.assign[i]));
  const hits = pool.map((chunk) => ({ chunk, score: cosine(q, chunk.vec) })).sort((a, b) => b.score - a.score).slice(0, topK);
  return { hits, probed, comparisons: index.centroids.length + pool.length };
}

export interface RerankedHit extends Hit { rerank: number; maxSim: number; bm25: number; before: number }

/** Reranker: late interaction (MaxSim, як у ColBERT) + лексичний BM25. Рахує точніше, але лише для кандидатів. */
export function rerank(query: string, hits: Hit[], chunks: Chunk[], embedder: Embedder): RerankedHit[] {
  const q = words(query), qv = q.map((w) => embedder.wordVector(w));
  const docsWords = chunks.map((c) => words(c.text).map((w) => w.slice(0, 5))); // грубий стемінг
  const avg = docsWords.reduce((s, w) => s + w.length, 0) / Math.max(1, docsWords.length);
  const scored = hits.map((h, before) => {
    const cw = words(`${h.chunk.title} ${h.chunk.text}`).map((w) => embedder.wordVector(w));
    const maxSim = qv.length ? qv.reduce((s, v) => s + Math.max(0, ...cw.map((c) => cosine(v, c))), 0) / qv.length : 0;
    const mine = docsWords[chunks.indexOf(h.chunk)];
    let bm25 = 0;
    for (const w of new Set(q.map((x) => x.slice(0, 5)))) {
      const n = docsWords.filter((d) => d.includes(w)).length, tf = mine.filter((x) => x === w).length;
      if (tf) bm25 += Math.log(1 + (docsWords.length - n + 0.5) / (n + 0.5)) * ((tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * mine.length) / avg)));
    }
    return { ...h, before, maxSim, bm25, rerank: 0 };
  });
  const mb = Math.max(1e-9, ...scored.map((s) => s.bm25));
  for (const s of scored) s.rerank = 0.5 * s.score + 0.3 * s.maxSim + (s.bm25 ? 0.2 * (s.bm25 / Math.max(mb, 3)) : 0);
  return scored.sort((a, b) => b.rerank - a.rerank);
}

export function buildPrompt(query: string, hits: Hit[]): string {
  const ctx = hits.map((h, i) => `[${i + 1}] ${h.chunk.title}\n${h.chunk.text}`).join('\n\n');
  return `${tr('Відповідай лише за наведеними документами. Якщо відповіді немає — так і скажи. Посилайся на номер джерела.')}\n\n<documents>\n${ctx}\n</documents>\n\n${tr`Запитання: ${query}`}`;
}

/** Нижче цього «відповіді в базі немає». Підібрано за 32 запитами: доречні мають ≥ 0.66, сторонні ≤ 0.61. Вибірка мала, тож межа приблизна.
 * Для англійської моделі та сама межа: доречні ≥ 0.69, сторонні ≤ 0.55, крім «my cat is sick» (0.76), де збігається саме слово «sick». */
export const RELEVANCE_THRESHOLD = 0.63;

/** Спрощена генерація: витягує з контексту найближчі до запиту речення. Справжня LLM переформулювала б їх. */
export function extractiveAnswer(query: string, hits: Hit[], docs: KbDoc[], embedder: Embedder): { text: string; source: number }[] {
  if (!hits.length) return [];
  const q = embedder.embed(query).vec;
  const seen = new Set<string>();
  const cand = hits.slice(0, 3).flatMap((h, i) => {
    const doc = docs.find((d) => d.id === h.chunk.docId)!;
    return doc.text.split(/(?<=[.!?])\s+/).filter((s) => h.chunk.text.includes(s.slice(0, Math.min(24, s.length)))).map((s) => ({
      text: s, source: i + 1, score: cosine(q, embedder.embed(s).vec) + (h.score - hits[0].score),
    }));
  }).filter((s) => !seen.has(s.text) && seen.add(s.text));
  return cand.sort((a, b) => b.score - a.score).slice(0, 2).sort((a, b) => a.source - b.source);
}
