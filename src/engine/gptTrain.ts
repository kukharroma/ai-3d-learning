/**
 * Навчання міні-GPT: прямий прохід, cross-entropy і backpropagation, написаний вручну.
 * Правильність градієнтів перевіряє tests/gpt.test.ts чисельним диференціюванням.
 */
import { applyRope, buildLayout, EPS, matmul, rmsNorm, softmaxInPlace, type GPTConfig } from './gpt.ts';
import { gaussian, type Rng } from './rng.ts';

export interface Sample { tokens: number[]; weights: number[] }

export function initParams(cfg: GPTConfig, rng: Rng): Float32Array {
  const { total, slots } = buildLayout(cfg);
  const p = new Float32Array(total);
  for (const [name, s] of Object.entries(slots)) {
    const n = s.rows * s.cols;
    if (/n[12f]$/.test(name)) { p.fill(1, s.offset, s.offset + n); continue; }
    // виходи в residual stream ініціалізуємо меншими: 1/√(2L)
    const std = name === 'wte' ? 0.02 : /w[o2]$/.test(name) ? 0.02 / Math.sqrt(2 * cfg.layers) : 0.02;
    for (let i = 0; i < n; i++) p[s.offset + i] = gaussian(rng) * std * (name === 'wte' ? 1 : 2.5);
  }
  return p;
}

/** y = x·W → накопичує dW і повертає dx */
function matmulBack(x: Float32Array, W: Float32Array, dy: Float32Array, dW: Float32Array, T: number, n: number, m: number): Float32Array {
  const dx = new Float32Array(T * n);
  for (let t = 0; t < T; t++)
    for (let i = 0; i < n; i++) {
      const a = x[t * n + i], wo = i * m, yo = t * m;
      let s = 0;
      for (let j = 0; j < m; j++) {
        const g = dy[yo + j];
        s += W[wo + j] * g;
        dW[wo + j] += a * g;
      }
      dx[t * n + i] = s;
    }
  return dx;
}

function rmsNormBack(x: Float32Array, g: Float32Array, dy: Float32Array, dg: Float32Array, T: number, d: number): Float32Array {
  const dx = new Float32Array(T * d);
  for (let t = 0; t < T; t++) {
    const o = t * d;
    let s = 0;
    for (let i = 0; i < d; i++) s += x[o + i] ** 2;
    const rms = Math.sqrt(s / d + EPS);
    let dot = 0;
    for (let i = 0; i < d; i++) {
      dg[i] += (dy[o + i] * x[o + i]) / rms;
      dot += dy[o + i] * g[i] * x[o + i];
    }
    const k = dot / (d * rms ** 3);
    for (let i = 0; i < d; i++) dx[o + i] = (dy[o + i] * g[i]) / rms - x[o + i] * k;
  }
  return dx;
}

/** Повертає суму зваженого loss; градієнти додає в grads. dropout=0 → детермінований прохід. */
export function lossAndGrad(cfg: GPTConfig, params: Float32Array, grads: Float32Array | null, sample: Sample, dropout = 0, rng?: Rng): number {
  const { dim: d, layers: L, heads: H, ffn, vocab, ropeBase } = cfg;
  const hd = d / H;
  const { slots } = buildLayout(cfg);
  const P = (n: string) => { const s = slots[n]; return params.subarray(s.offset, s.offset + s.rows * s.cols); };
  const G = (n: string) => { const s = slots[n]; return grads!.subarray(s.offset, s.offset + s.rows * s.cols); };
  const T = sample.tokens.length - 1;
  const E = P('wte');

  const mask = (n: number) => {
    if (!dropout || !rng) return null;
    const m = new Float32Array(n);
    const keep = 1 / (1 - dropout);
    for (let i = 0; i < n; i++) m[i] = rng() < dropout ? 0 : keep;
    return m;
  };
  const drop = (x: Float32Array, m: Float32Array | null) => { if (m) for (let i = 0; i < x.length; i++) x[i] *= m[i]; };

  let x: Float32Array = new Float32Array(T * d);
  for (let t = 0; t < T; t++) x.set(E.subarray(sample.tokens[t] * d, (sample.tokens[t] + 1) * d), t * d);
  const mE = mask(T * d);
  drop(x, mE);

  const tape: {
    x: Float32Array; n1: Float32Array; q: Float32Array; k: Float32Array; v: Float32Array; A: Float32Array; mixed: Float32Array;
    r1: Float32Array; n2: Float32Array; a1: Float32Array; a3: Float32Array; hid: Float32Array; m1: Float32Array | null; m2: Float32Array | null;
  }[] = [];
  const scale = 1 / Math.sqrt(hd);
  for (let l = 0; l < L; l++) {
    const n1 = rmsNorm(x, P(`l${l}.n1`), T, d);
    const q = matmul(n1, P(`l${l}.wq`), T, d, d), k = matmul(n1, P(`l${l}.wk`), T, d, d), v = matmul(n1, P(`l${l}.wv`), T, d, d);
    applyRope(q, T, H, hd, ropeBase); applyRope(k, T, H, hd, ropeBase);
    const A = new Float32Array(H * T * T), mixed = new Float32Array(T * d);
    for (let h = 0; h < H; h++)
      for (let t = 0; t < T; t++) {
        const row = h * T * T + t * T, qo = t * d + h * hd;
        for (let s = 0; s <= t; s++) {
          let dot = 0;
          const ko = s * d + h * hd;
          for (let i = 0; i < hd; i++) dot += q[qo + i] * k[ko + i];
          A[row + s] = dot * scale;
        }
        softmaxInPlace(A, row, row + t + 1);
        for (let s = 0; s <= t; s++) {
          const a = A[row + s], vo = s * d + h * hd;
          for (let i = 0; i < hd; i++) mixed[qo + i] += a * v[vo + i];
        }
      }
    const ao = matmul(mixed, P(`l${l}.wo`), T, d, d);
    const m1 = mask(T * d); drop(ao, m1);
    const r1 = new Float32Array(T * d);
    for (let i = 0; i < r1.length; i++) r1[i] = x[i] + ao[i];
    const n2 = rmsNorm(r1, P(`l${l}.n2`), T, d);
    const a1 = matmul(n2, P(`l${l}.w1`), T, d, ffn), a3 = matmul(n2, P(`l${l}.w3`), T, d, ffn);
    const hid = new Float32Array(T * ffn);
    for (let i = 0; i < hid.length; i++) hid[i] = (a1[i] / (1 + Math.exp(-a1[i]))) * a3[i];
    const fo = matmul(hid, P(`l${l}.w2`), T, ffn, d);
    const m2 = mask(T * d); drop(fo, m2);
    const r2 = new Float32Array(T * d);
    for (let i = 0; i < r2.length; i++) r2[i] = r1[i] + fo[i];
    tape.push({ x, n1, q, k, v, A, mixed, r1, n2, a1, a3, hid, m1, m2 });
    x = r2;
  }
  const nf = rmsNorm(x, P('nf'), T, d);

  let loss = 0;
  const dnf = new Float32Array(T * d);
  const dE = grads ? G('wte') : null;
  const p = new Float32Array(vocab);
  for (let t = 0; t < T; t++) {
    const w = sample.weights[t + 1];
    if (!w) continue;
    for (let v = 0; v < vocab; v++) {
      let s = 0;
      for (let i = 0; i < d; i++) s += nf[t * d + i] * E[v * d + i];
      p[v] = s;
    }
    softmaxInPlace(p, 0, vocab);
    const y = sample.tokens[t + 1];
    loss -= w * Math.log(Math.max(p[y], 1e-12));
    if (!dE) continue;
    for (let v = 0; v < vocab; v++) {
      const g = w * (p[v] - (v === y ? 1 : 0)); // градієнт cross-entropy + softmax
      if (Math.abs(g) < 1e-9) continue;
      for (let i = 0; i < d; i++) {
        dnf[t * d + i] += g * E[v * d + i];
        dE[v * d + i] += g * nf[t * d + i];
      }
    }
  }
  if (!grads) return loss;

  let dx = rmsNormBack(x, P('nf'), dnf, G('nf'), T, d);
  for (let l = L - 1; l >= 0; l--) {
    const c = tape[l];
    // FFN
    const dfo = dx.slice(); drop(dfo, c.m2);
    const dhid = matmulBack(c.hid, P(`l${l}.w2`), dfo, G(`l${l}.w2`), T, ffn, d);
    const da1 = new Float32Array(T * ffn), da3 = new Float32Array(T * ffn);
    for (let i = 0; i < dhid.length; i++) {
      const s = 1 / (1 + Math.exp(-c.a1[i]));
      da1[i] = dhid[i] * c.a3[i] * (s + c.a1[i] * s * (1 - s));
      da3[i] = dhid[i] * c.a1[i] * s;
    }
    const dn2 = matmulBack(c.n2, P(`l${l}.w1`), da1, G(`l${l}.w1`), T, d, ffn);
    const dn2b = matmulBack(c.n2, P(`l${l}.w3`), da3, G(`l${l}.w3`), T, d, ffn);
    for (let i = 0; i < dn2.length; i++) dn2[i] += dn2b[i];
    const dr1 = rmsNormBack(c.r1, P(`l${l}.n2`), dn2, G(`l${l}.n2`), T, d);
    for (let i = 0; i < dr1.length; i++) dr1[i] += dx[i]; // residual: градієнт проходить напряму
    // Attention
    const dao = dr1.slice(); drop(dao, c.m1);
    const dmixed = matmulBack(c.mixed, P(`l${l}.wo`), dao, G(`l${l}.wo`), T, d, d);
    const dq = new Float32Array(T * d), dk = new Float32Array(T * d), dv = new Float32Array(T * d);
    const dA = new Float32Array(T);
    for (let h = 0; h < H; h++)
      for (let t = 0; t < T; t++) {
        const row = h * T * T + t * T, qo = t * d + h * hd;
        let mean = 0;
        for (let s = 0; s <= t; s++) {
          let g = 0;
          const a = c.A[row + s], vo = s * d + h * hd;
          for (let i = 0; i < hd; i++) { g += dmixed[qo + i] * c.v[vo + i]; dv[vo + i] += a * dmixed[qo + i]; }
          dA[s] = g;
          mean += a * g;
        }
        for (let s = 0; s <= t; s++) {
          const g = c.A[row + s] * (dA[s] - mean) * scale, ko = s * d + h * hd;
          for (let i = 0; i < hd; i++) { dq[qo + i] += g * c.k[ko + i]; dk[ko + i] += g * c.q[qo + i]; }
        }
      }
    applyRope(dq, T, H, hd, ropeBase, 0, -1); applyRope(dk, T, H, hd, ropeBase, 0, -1);
    const dn1 = matmulBack(c.n1, P(`l${l}.wq`), dq, G(`l${l}.wq`), T, d, d);
    const b = matmulBack(c.n1, P(`l${l}.wk`), dk, G(`l${l}.wk`), T, d, d);
    const e = matmulBack(c.n1, P(`l${l}.wv`), dv, G(`l${l}.wv`), T, d, d);
    for (let i = 0; i < dn1.length; i++) dn1[i] += b[i] + e[i];
    const dxl = rmsNormBack(c.x, P(`l${l}.n1`), dn1, G(`l${l}.n1`), T, d);
    for (let i = 0; i < dxl.length; i++) dxl[i] += dr1[i];
    dx = dxl;
  }
  drop(dx, mE);
  for (let t = 0; t < T; t++) {
    const o = sample.tokens[t] * d;
    for (let i = 0; i < d; i++) dE![o + i] += dx[t * d + i];
  }
  return loss;
}

/** AdamW з decoupled weight decay. */
export class AdamW {
  private m: Float32Array; private v: Float32Array; private t = 0;
  private readonly wd: number;
  constructor(n: number, wd = 0.05) { this.m = new Float32Array(n); this.v = new Float32Array(n); this.wd = wd; }
  step(p: Float32Array, g: Float32Array, lr: number, b1 = 0.9, b2 = 0.98, eps = 1e-8) {
    this.t++;
    const c1 = 1 - b1 ** this.t, c2 = 1 - b2 ** this.t;
    for (let i = 0; i < p.length; i++) {
      const m = (this.m[i] = b1 * this.m[i] + (1 - b1) * g[i]);
      const v = (this.v[i] = b2 * this.v[i] + (1 - b2) * g[i] * g[i]);
      p[i] -= lr * (m / c1 / (Math.sqrt(v / c2) + eps) + this.wd * p[i]);
    }
  }
}
