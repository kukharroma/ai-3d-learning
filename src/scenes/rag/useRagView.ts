/** Дані сцени: карта слів і фрагментів та результат пошуку для поточного режиму. */
import { useMemo } from 'react';
import { cosine } from '../../engine/embedder';
import { CLUSTERS } from '../../engine/semantics';
import { journeyRag } from '../../journey/stages';
import { useApp } from '../../store/app';
import { useModels, type Models } from '../../store/models';
import { runRag, useRag, type RagResult } from '../../store/rag';
import { useRun } from '../../store/run';
import type { V3 } from '../../three/camera';
import { SPACE_R } from './layout';

export interface WordPoint { text: string; cluster: string; color: string; vec: Float32Array; at: V3 }
export interface Space { words: WordPoint[]; at: (v: ArrayLike<number>) => V3 }

let cached: { m: Models; s: Space } | null = null;
export function spaceOf(m: Models): Space {
  if (cached?.m === m) return cached.s;
  const words = CLUSTERS.flatMap((c) => c.rows.flat().map((w) => ({ text: w.split('/')[0], cluster: c.id, color: c.color })))
    .map((w, i) => ({ ...w, vec: m.embedder.embed(w.text).vec, at: m.space[i].map((x) => x * SPACE_R) as V3 }));
  /** t-SNE не має формули для нових точок: ставимо їх між найближчими словами, пропорційно подібності. */
  const at = (v: ArrayLike<number>): V3 => {
    const nb = words.map((w) => ({ w, c: cosine(v, w.vec) })).sort((a, b) => b.c - a.c).slice(0, 7), k = nb.map((x) => Math.exp((x.c - nb[0].c) * 14)), sum = k.reduce((a, b) => a + b, 0);
    return [0, 1, 2].map((d) => nb.reduce((s, x, i) => s + x.w.at[d] * k[i], 0) / sum) as V3;
  };
  const s = { words, at };
  cached = { m, s };
  return s;
}
export interface RagView { r: RagResult; space: Space; query: string; reach: number; near: { w: WordPoint; cos: number }[] }
export const LAST_STEP = 10;
export function useRagView(): RagView | null {
  const m = useModels((s) => s.models), cfg = useRag(), mode = useApp((s) => s.mode), step = useApp((s) => s.explore.steps.rag), prompt = useRun((s) => s.run?.prompt);
  const journey = mode === 'journey';
  const { query, chunkSize, overlap, cells, nprobe, topK, useRerank } = cfg;
  return useMemo(() => {
    if (!m) return null;
    const q = journey ? prompt ?? query : query, space = spaceOf(m);
    const r = journey ? journeyRag(m.embedder, q) : runRag(m.embedder, { query, chunkSize, overlap, cells, nprobe, topK, useRerank });
    const near = r.known ? space.words.map((w) => ({ w, cos: cosine(r.q, w.vec) })).sort((a, b) => b.cos - a.cos).slice(0, 6) : [];
    return { r, space, query: q, reach: journey ? 9 : step ?? LAST_STEP, near };
  }, [m, journey, prompt, query, chunkSize, overlap, cells, nprobe, topK, useRerank, step]);
}
