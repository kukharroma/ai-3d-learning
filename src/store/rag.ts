/** Пошук по базі знань. Explore має власні налаштування, Journey рахує те саме для промпту подорожі. */
import { tr } from '../i18n/index.ts';
import { create } from 'zustand';
import { DOCS } from '../engine/kb';
import { buildChunks, buildIvf, extractiveAnswer, RELEVANCE_THRESHOLD, rerank, search, type Chunk, type IvfIndex, type RerankedHit, type SearchResult } from '../engine/rag';
import type { Embedder } from '../engine/embedder';

export interface RagConfig { query: string; chunkSize: number; overlap: number; cells: number; nprobe: number; topK: number; useRerank: boolean }
export const RAG_DEFAULTS: RagConfig = { query: tr('Чому сервіс не може підключитися до бази?'), chunkSize: 22, overlap: 5, cells: 6, nprobe: 3, topK: 5, useRerank: true };

export interface RagResult {
  chunks: Chunk[]; index: IvfIndex; q: Float32Array; known: boolean;
  found: SearchResult; final: RerankedHit[]; relevant: boolean; answer: { text: string; source: number }[];
}

const cache = new Map<string, { chunks: Chunk[]; index: IvfIndex }>();
function indexFor(e: Embedder, c: RagConfig) {
  const key = `${c.chunkSize}/${c.overlap}/${c.cells}`;
  let hit = cache.get(key);
  if (!hit) {
    const chunks = buildChunks(DOCS, e, c.chunkSize, c.overlap);
    cache.set(key, hit = { chunks, index: buildIvf(chunks, c.cells) });
    if (cache.size > 24) cache.delete(cache.keys().next().value!);
  }
  return hit;
}

export function runRag(e: Embedder, c: RagConfig): RagResult {
  const { chunks, index } = indexFor(e, c);
  const { vec, norm } = e.embed(c.query);
  const found = search(vec, chunks, index, c.nprobe, c.topK);
  const ranked = rerank(c.query, found.hits, chunks, e);
  const final = (c.useRerank ? ranked : [...ranked].sort((a, b) => a.before - b.before)).slice(0, 3);
  const relevant = norm > 0 && Math.max(0, ...found.hits.map((h) => h.score)) >= RELEVANCE_THRESHOLD;
  return { chunks, index, q: vec, known: norm > 0, found, final, relevant, answer: relevant ? extractiveAnswer(c.query, final, DOCS, e) : [] };
}

export const useRag = create<RagConfig & { set: (p: Partial<RagConfig>) => void }>((set) => ({ ...RAG_DEFAULTS, set: (p) => set(p) }));
