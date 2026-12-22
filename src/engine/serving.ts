/** Планувальник інференсу: статичний batch проти continuous batching. Час — у кроках генерації. */
import { createRng } from './rng.ts';

export interface Request { id: number; tokens: number }
export interface Slot { id: number; slot: number; start: number; end: number }
export interface Schedule { slots: Slot[]; total: number; utilization: number; avgLatency: number }

export function makeRequests(n: number, seed: number): Request[] {
  const rng = createRng(seed);
  // Довжини відповідей дуже різні: саме тому статичний batch марнує GPU
  return Array.from({ length: n }, (_, id) => ({ id, tokens: Math.round(6 + 60 * rng() ** 2.2) }));
}

export function schedule(reqs: Request[], width: number, mode: 'static' | 'continuous'): Schedule {
  const slots: Slot[] = [], free = new Array<number>(width).fill(0);
  if (mode === 'static') {
    let t = 0;
    for (let i = 0; i < reqs.length; i += width) {
      const batch = reqs.slice(i, i + width);
      batch.forEach((r, k) => slots.push({ id: r.id, slot: k, start: t, end: t + r.tokens }));
      t += Math.max(...batch.map((r) => r.tokens)); // новий batch чекає на найдовшу відповідь
    }
  } else for (const r of reqs) {
    const k = free.indexOf(Math.min(...free));
    slots.push({ id: r.id, slot: k, start: free[k], end: free[k] + r.tokens });
    free[k] += r.tokens;
  }
  const total = Math.max(0, ...slots.map((s) => s.end)), work = reqs.reduce((s, r) => s + r.tokens, 0);
  return { slots, total, utilization: total ? work / (total * width) : 0, avgLatency: slots.reduce((s, x) => s + x.end, 0) / Math.max(1, slots.length) };
}
