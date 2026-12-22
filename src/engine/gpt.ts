import { tr } from '../i18n/index.ts';
/**
 * Міні-GPT: справжній decoder-only transformer на чистому TypeScript.
 * Архітектура сучасних open-моделей у мініатюрі:
 * pre-RMSNorm → Self-Attention з RoPE → residual → pre-RMSNorm → SwiGLU FFN → residual.
 * Конвенція: вектор-рядок, y = x·W, W має форму [in, out].
 */
export interface GPTConfig {
  vocab: number; dim: number; layers: number; heads: number; ffn: number; ctx: number; ropeBase: number;
}

export interface Slot { offset: number; rows: number; cols: number }
export type Layout = { total: number; slots: Record<string, Slot> };

export function buildLayout(c: GPTConfig): Layout {
  const slots: Record<string, Slot> = {};
  let total = 0;
  const add = (name: string, rows: number, cols: number) => {
    slots[name] = { offset: total, rows, cols };
    total += rows * cols;
  };
  add('wte', c.vocab, c.dim);
  for (let l = 0; l < c.layers; l++) {
    add(`l${l}.n1`, 1, c.dim);
    add(`l${l}.wq`, c.dim, c.dim);
    add(`l${l}.wk`, c.dim, c.dim);
    add(`l${l}.wv`, c.dim, c.dim);
    add(`l${l}.wo`, c.dim, c.dim);
    add(`l${l}.n2`, 1, c.dim);
    add(`l${l}.w1`, c.dim, c.ffn);
    add(`l${l}.w3`, c.dim, c.ffn);
    add(`l${l}.w2`, c.ffn, c.dim);
  }
  add('nf', 1, c.dim);
  return { total, slots };
}

/** out[T×m] = x[T×n] · W[n×m] */
export function matmul(x: Float32Array, W: Float32Array, T: number, n: number, m: number, out = new Float32Array(T * m)): Float32Array {
  for (let t = 0; t < T; t++) {
    const xo = t * n, oo = t * m;
    for (let i = 0; i < n; i++) {
      const a = x[xo + i];
      if (a === 0) continue;
      const wo = i * m;
      for (let j = 0; j < m; j++) out[oo + j] += a * W[wo + j];
    }
  }
  return out;
}

export const EPS = 1e-6;

export function rmsNorm(x: Float32Array, g: Float32Array, T: number, d: number): Float32Array {
  const out = new Float32Array(T * d);
  for (let t = 0; t < T; t++) {
    let s = 0;
    for (let i = 0; i < d; i++) s += x[t * d + i] ** 2;
    const inv = 1 / Math.sqrt(s / d + EPS);
    for (let i = 0; i < d; i++) out[t * d + i] = x[t * d + i] * inv * g[i];
  }
  return out;
}

/** Кут RoPE для пари вимірів p на позиції pos. */
export const ropeAngle = (pos: number, p: number, headDim: number, base: number) => pos / base ** ((2 * p) / headDim);

/** Обертає q або k на місці. sign=-1 — обернене обертання (для градієнтів). */
export function applyRope(x: Float32Array, T: number, heads: number, hd: number, base: number, pos0 = 0, sign = 1): void {
  const d = heads * hd;
  for (let p = 0; p < hd / 2; p++)
    for (let t = 0; t < T; t++) {
      const a = ropeAngle(t + pos0, p, hd, base);
      const c = Math.cos(a), s = Math.sin(a) * sign;
      for (let h = 0; h < heads; h++) {
        const o = t * d + h * hd + 2 * p;
        const u = x[o], v = x[o + 1];
        x[o] = u * c - v * s;
        x[o + 1] = u * s + v * c;
      }
    }
}

export const silu = (x: number) => x / (1 + Math.exp(-x));

export function softmaxInPlace(x: Float32Array | number[], from: number, to: number): void {
  let mx = -Infinity;
  for (let i = from; i < to; i++) if (x[i] > mx) mx = x[i];
  let s = 0;
  for (let i = from; i < to; i++) s += x[i] = Math.exp(x[i] - mx);
  for (let i = from; i < to; i++) x[i] /= s;
}

export interface LayerTrace {
  norm1: Float32Array;     // T×d
  q: Float32Array;         // T×d (голови поруч: [h0|h1|…]), після RoPE
  k: Float32Array;
  v: Float32Array;
  scores: Float32Array;    // H×T×T_all, до softmax (маска = -Infinity)
  attn: Float32Array;      // H×T×T_all, після softmax
  attnOut: Float32Array;   // T×d, після W_O
  resid1: Float32Array;    // T×d
  norm2: Float32Array;
  ffnHidden: Float32Array; // T×ffn (після гейта)
  ffnOut: Float32Array;
  resid2: Float32Array;    // T×d, вихід шару
}

export interface ForwardTrace {
  tokens: number[];
  pos0: number;            // позиція першого токена (>0 для decode з KV cache)
  T: number;               // скільки токенів реально обчислено
  total: number;           // скільки токенів видно через attention
  embed: Float32Array;     // T×d
  layers: LayerTrace[];
  finalNorm: Float32Array; // T×d
  logits: Float32Array;    // V, лише для останнього токена
  macs: number;            // реальна кількість операцій multiply-accumulate
}

export interface KVCache { len: number; k: Float32Array[]; v: Float32Array[] }

export class GPT {
  readonly layout: Layout;
  private readonly views: Record<string, Float32Array> = {};
  readonly cfg: GPTConfig;
  readonly params: Float32Array;

  constructor(cfg: GPTConfig, params: Float32Array) {
    this.cfg = cfg;
    this.params = params;
    this.layout = buildLayout(cfg);
    if (params.length !== this.layout.total) throw new Error(tr`Очікував ${this.layout.total} параметрів, отримав ${params.length}`);
    for (const [name, s] of Object.entries(this.layout.slots)) this.views[name] = params.subarray(s.offset, s.offset + s.rows * s.cols);
  }

  get headDim() { return this.cfg.dim / this.cfg.heads; }
  weight(name: string): Float32Array { return this.views[name]; }

  createCache(): KVCache {
    const { layers, ctx, dim } = this.cfg;
    return {
      len: 0,
      k: Array.from({ length: layers }, () => new Float32Array(ctx * dim)),
      v: Array.from({ length: layers }, () => new Float32Array(ctx * dim)),
    };
  }

  /** Прямий прохід. З кешем обчислює лише нові токени, без кеша — всю послідовність. */
  forward(tokens: number[], cache?: KVCache): ForwardTrace {
    const { dim: d, layers, heads: H, ffn, vocab, ctx, ropeBase } = this.cfg;
    const hd = this.headDim;
    const T = tokens.length;
    const kv = cache ?? this.createCache();
    const pos0 = kv.len;
    const total = pos0 + T;
    if (total > ctx) throw new Error(tr('Контекстне вікно міні-GPT переповнене'));
    let macs = 0;

    const E = this.weight('wte');
    const embed = new Float32Array(T * d);
    for (let t = 0; t < T; t++) embed.set(E.subarray(tokens[t] * d, (tokens[t] + 1) * d), t * d);

    let x: Float32Array = embed;
    const traces: LayerTrace[] = [];
    for (let l = 0; l < layers; l++) {
      const w = (n: string) => this.weight(`l${l}.${n}`);
      const norm1 = rmsNorm(x, w('n1'), T, d);
      const q = matmul(norm1, w('wq'), T, d, d);
      const k = matmul(norm1, w('wk'), T, d, d);
      const v = matmul(norm1, w('wv'), T, d, d);
      macs += 3 * T * d * d;
      applyRope(q, T, H, hd, ropeBase, pos0);
      applyRope(k, T, H, hd, ropeBase, pos0);
      kv.k[l].set(k, pos0 * d);
      kv.v[l].set(v, pos0 * d);

      const scores = new Float32Array(H * T * total).fill(-Infinity);
      const attn = new Float32Array(H * T * total);
      const mixed = new Float32Array(T * d);
      const scale = 1 / Math.sqrt(hd);
      const K = kv.k[l], V = kv.v[l];
      for (let h = 0; h < H; h++)
        for (let t = 0; t < T; t++) {
          const row = h * T * total + t * total;
          const last = pos0 + t; // каузальна маска: лише попередні токени й сам токен
          for (let s = 0; s <= last; s++) {
            let dot = 0;
            for (let i = 0; i < hd; i++) dot += q[t * d + h * hd + i] * K[s * d + h * hd + i];
            scores[row + s] = attn[row + s] = dot * scale;
          }
          softmaxInPlace(attn, row, row + last + 1);
          for (let s = 0; s <= last; s++) {
            const a = attn[row + s];
            for (let i = 0; i < hd; i++) mixed[t * d + h * hd + i] += a * V[s * d + h * hd + i];
          }
          macs += 2 * (last + 1) * hd;
        }
      const attnOut = matmul(mixed, w('wo'), T, d, d);
      macs += T * d * d;
      const resid1 = add(x, attnOut);
      const norm2 = rmsNorm(resid1, w('n2'), T, d);
      const a1 = matmul(norm2, w('w1'), T, d, ffn);
      const a3 = matmul(norm2, w('w3'), T, d, ffn);
      const ffnHidden = new Float32Array(T * ffn);
      for (let i = 0; i < ffnHidden.length; i++) ffnHidden[i] = silu(a1[i]) * a3[i];
      const ffnOut = matmul(ffnHidden, w('w2'), T, ffn, d);
      macs += 3 * T * d * ffn;
      const resid2 = add(resid1, ffnOut);
      traces.push({ norm1, q, k, v, scores, attn, attnOut, resid1, norm2, ffnHidden, ffnOut, resid2 });
      x = resid2;
    }
    kv.len = total;
    const finalNorm = rmsNorm(x, this.weight('nf'), T, d);
    const logits = this.unembed(finalNorm.subarray((T - 1) * d, T * d));
    macs += vocab * d;
    return { tokens, pos0, T, total, embed, layers: traces, finalNorm, logits, macs };
  }

  /** Логіти: скалярний добуток прихованого стану з ембедингом кожного токена (weight tying). */
  unembed(h: Float32Array): Float32Array {
    const { vocab, dim: d } = this.cfg;
    const E = this.weight('wte');
    const out = new Float32Array(vocab);
    for (let v = 0; v < vocab; v++) {
      let s = 0;
      for (let i = 0; i < d; i++) s += h[i] * E[v * d + i];
      out[v] = s;
    }
    return out;
  }

  /** Logit lens: що модель «сказала б», якби зупинилась після цього шару. */
  logitLens(hidden: Float32Array): Float32Array {
    return this.unembed(rmsNorm(hidden, this.weight('nf'), 1, this.cfg.dim));
  }
}

function add(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = a[i] + b[i];
  return out;
}
