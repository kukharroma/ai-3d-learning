/** t-SNE у три виміри: зберігає близьких сусідів, а не глобальні відстані. O(N²), для кількох сотень точок достатньо. */
import { createRng, gaussian } from './rng.ts';

export function tsne(dist2: (i: number, j: number) => number, n: number, { perplexity = 14, iterations = 600, seed = 2 } = {}): [number, number, number][] {
  const P = new Float64Array(n * n), logU = Math.log(perplexity);
  for (let i = 0; i < n; i++) {
    let lo = 1e-4, hi = 1e6, beta = 1;
    const row = Float64Array.from({ length: n }, (_, j) => (i === j ? Infinity : dist2(i, j)));
    for (let k = 0; k < 60; k++) {
      let s = 0, h = 0;
      for (let j = 0; j < n; j++) if (j !== i) { const p = Math.exp(-row[j] * beta); s += p; h += beta * row[j] * p; }
      const H = Math.log(s || 1e-300) + h / (s || 1e-300);
      for (let j = 0; j < n; j++) P[i * n + j] = j === i ? 0 : Math.exp(-row[j] * beta) / (s || 1e-300);
      if (Math.abs(H - logU) < 1e-5) break;
      if (H > logU) { lo = beta; beta = hi > 1e5 ? beta * 2 : (beta + hi) / 2; } else { hi = beta; beta = (beta + lo) / 2; }
    }
  }
  const S = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) S[i * n + j] = Math.max(1e-12, (P[i * n + j] + P[j * n + i]) / (2 * n));
  const rng = createRng(seed), Y = Float64Array.from({ length: n * 3 }, () => gaussian(rng) * 1e-2), V = new Float64Array(n * 3), G = new Float64Array(n * 3), Q = new Float64Array(n * n);
  for (let it = 0; it < iterations; it++) {
    const ex = it < 150 ? 8 : 1, mom = it < 150 ? 0.5 : 0.8;
    let sum = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const q = 1 / (1 + (Y[i * 3] - Y[j * 3]) ** 2 + (Y[i * 3 + 1] - Y[j * 3 + 1]) ** 2 + (Y[i * 3 + 2] - Y[j * 3 + 2]) ** 2);
      Q[i * n + j] = q; sum += 2 * q;
    }
    G.fill(0);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const q = Q[i * n + j], f = 4 * (ex * S[i * n + j] - q / sum) * q;
      for (let k = 0; k < 3; k++) { const d = f * (Y[i * 3 + k] - Y[j * 3 + k]); G[i * 3 + k] += d; G[j * 3 + k] -= d; }
    }
    for (let k = 0; k < Y.length; k++) { V[k] = mom * V[k] - 60 * G[k]; Y[k] += V[k]; }
  }
  const mean = [0, 1, 2].map((k) => { let s = 0; for (let i = 0; i < n; i++) s += Y[i * 3 + k]; return s / n; });
  return Array.from({ length: n }, (_, i) => [0, 1, 2].map((k) => Y[i * 3 + k] - mean[k]) as [number, number, number]);
}
