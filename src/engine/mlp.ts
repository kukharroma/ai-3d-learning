/** Маленька повнозв’язна мережа, що справді навчається в браузері: 2 входи → приховані шари → 1 вихід (sigmoid). */
import { createRng, gaussian, shuffle, type Rng } from './rng.ts';

export type Activation = 'tanh' | 'relu' | 'sigmoid';
export type Optimizer = 'sgd' | 'momentum' | 'adamw';
export type DatasetKind = 'circles' | 'xor' | 'moons' | 'spiral';

export interface Point { x: number; y: number; label: 0 | 1 }
export interface TrainConfig { lr: number; batchSize: number; optimizer: Optimizer; weightDecay: number }

const ACT: Record<Activation, { f: (x: number) => number; d: (x: number, y: number) => number }> = {
  tanh: { f: Math.tanh, d: (_, y) => 1 - y * y },
  relu: { f: (x) => Math.max(0, x), d: (x) => (x > 0 ? 1 : 0) },
  sigmoid: { f: (x) => 1 / (1 + Math.exp(-x)), d: (_, y) => y * (1 - y) },
};

export class MLP {
  readonly sizes: number[];
  readonly act: Activation;
  /** W[l][to * from + i], b[l][to] */
  W: Float64Array[]; b: Float64Array[];
  gW: Float64Array[]; gb: Float64Array[];
  z: Float64Array[]; a: Float64Array[];
  private m: Float64Array[]; private v: Float64Array[]; private t = 0;
  private delta: Float64Array[];

  constructor(hidden: number[], act: Activation, seed = 7) {
    const rng = createRng(seed);
    this.sizes = [2, ...hidden, 1];
    this.act = act;
    const L = this.sizes.length - 1;
    const W: Float64Array[] = [], b: Float64Array[] = [];
    for (let l = 0; l < L; l++) {
      const [n, m] = [this.sizes[l], this.sizes[l + 1]];
      const std = act === 'relu' ? Math.sqrt(2 / n) : Math.sqrt(2 / (n + m)); // He або Xavier
      W.push(Float64Array.from({ length: n * m }, () => gaussian(rng) * std));
      b.push(new Float64Array(m));
    }
    this.W = W; this.b = b;
    this.gW = W.map((w) => new Float64Array(w.length));
    this.gb = b.map((w) => new Float64Array(w.length));
    this.z = this.sizes.map((n) => new Float64Array(n));
    this.a = this.sizes.map((n) => new Float64Array(n));
    this.delta = this.sizes.map((n) => new Float64Array(n));
    this.m = [...W, ...b].map((w) => new Float64Array(w.length));
    this.v = [...W, ...b].map((w) => new Float64Array(w.length));
  }

  get paramCount() { return this.W.reduce((s, w) => s + w.length, 0) + this.b.reduce((s, w) => s + w.length, 0); }

  predict(x: number, y: number): number {
    this.a[0][0] = x; this.a[0][1] = y;
    const L = this.W.length;
    for (let l = 0; l < L; l++) {
      const inp = this.a[l], n = inp.length, out = this.a[l + 1];
      for (let j = 0; j < out.length; j++) {
        let s = this.b[l][j];
        for (let i = 0; i < n; i++) s += this.W[l][j * n + i] * inp[i];
        this.z[l + 1][j] = s;
        out[j] = l === L - 1 ? 1 / (1 + Math.exp(-s)) : ACT[this.act].f(s);
      }
    }
    return this.a[L][0];
  }

  /** Backprop для одного прикладу, градієнти накопичуються. Повертає loss. */
  accumulate(p: Point): number {
    const o = this.predict(p.x, p.y), L = this.W.length;
    this.delta[L][0] = o - p.label; // dBCE/dz для sigmoid
    for (let l = L - 1; l >= 0; l--) {
      const inp = this.a[l], n = inp.length, d = this.delta[l + 1], prev = this.delta[l];
      prev.fill(0);
      for (let j = 0; j < d.length; j++) {
        this.gb[l][j] += d[j];
        for (let i = 0; i < n; i++) {
          this.gW[l][j * n + i] += d[j] * inp[i];
          prev[i] += d[j] * this.W[l][j * n + i];
        }
      }
      if (l > 0) for (let i = 0; i < n; i++) prev[i] *= ACT[this.act].d(this.z[l][i], inp[i]);
    }
    return bce(o, p.label);
  }

  zeroGrad() { for (const g of [...this.gW, ...this.gb]) g.fill(0); }

  trainBatch(batch: Point[], cfg: TrainConfig): number {
    this.zeroGrad();
    let loss = 0;
    for (const p of batch) loss += this.accumulate(p);
    const k = 1 / batch.length;
    for (const g of [...this.gW, ...this.gb]) for (let i = 0; i < g.length; i++) g[i] *= k;
    this.applyStep(cfg);
    return loss * k;
  }

  private applyStep({ lr, optimizer, weightDecay }: TrainConfig) {
    this.t++;
    const params = [...this.W, ...this.b], grads = [...this.gW, ...this.gb];
    params.forEach((w, k) => {
      const g = grads[k], m = this.m[k], v = this.v[k], decay = k < this.W.length ? weightDecay : 0;
      for (let i = 0; i < w.length; i++) {
        let step: number;
        if (optimizer === 'sgd') step = g[i];
        else if (optimizer === 'momentum') step = m[i] = 0.9 * m[i] + g[i];
        else {
          m[i] = 0.9 * m[i] + 0.1 * g[i];
          v[i] = 0.999 * v[i] + 0.001 * g[i] * g[i];
          step = m[i] / (1 - 0.9 ** this.t) / (Math.sqrt(v[i] / (1 - 0.999 ** this.t)) + 1e-8);
        }
        w[i] -= lr * (step + decay * w[i]);
      }
    });
  }

  evaluate(points: Point[]): { loss: number; acc: number } {
    let loss = 0, ok = 0;
    for (const p of points) {
      const o = this.predict(p.x, p.y);
      loss += bce(o, p.label);
      if (o >= 0.5 === (p.label === 1)) ok++;
    }
    const n = Math.max(1, points.length);
    return { loss: loss / n, acc: ok / n };
  }

  gradNorm(): number {
    let s = 0;
    for (const g of [...this.gW, ...this.gb]) for (const x of g) s += x * x;
    return Math.sqrt(s);
  }
}

const bce = (o: number, y: number) => -Math.log(Math.max(1e-9, y ? o : 1 - o));

export function makeDataset(kind: DatasetKind, n: number, noise: number, seed = 1): Point[] {
  const rng: Rng = createRng(seed);
  const pts: Point[] = [];
  for (let i = 0; i < n; i++) {
    const label = (i % 2) as 0 | 1;
    let x = 0, y = 0;
    if (kind === 'circles') {
      const r = label ? rng() * 0.38 : 0.62 + rng() * 0.33, a = rng() * 2 * Math.PI;
      x = r * Math.cos(a); y = r * Math.sin(a);
    } else if (kind === 'xor') {
      const sx = rng() < 0.5 ? -1 : 1;
      x = sx * (0.12 + rng() * 0.8); y = (label ? -sx : sx) * (0.12 + rng() * 0.8);
    } else if (kind === 'moons') {
      const a = rng() * Math.PI;
      x = label ? 0.45 - Math.cos(a) * 0.65 : Math.cos(a) * 0.65 - 0.2;
      y = label ? 0.15 - Math.sin(a) * 0.65 : Math.sin(a) * 0.65 - 0.15;
    } else {
      const t = 0.15 + rng() * 0.85, a = t * 3.2 * Math.PI + (label ? Math.PI : 0);
      x = t * 0.95 * Math.cos(a); y = t * 0.95 * Math.sin(a);
    }
    pts.push({ x: x + gaussian(rng) * noise, y: y + gaussian(rng) * noise, label });
  }
  return shuffle(pts, rng);
}

export type Diagnosis = 'start' | 'underfit' | 'overfit' | 'good' | 'learning' | 'diverged';

/** Евристика діагнозу за кривими навчання. */
export function diagnose(epoch: number, train: number, val: number, bestVal: number): Diagnosis {
  if (!Number.isFinite(train) || train > 3) return 'diverged';
  if (epoch < 15) return 'start';
  if (val > bestVal * 1.25 + 0.03 && val > train * 1.6) return 'overfit';
  if (train < 0.22 && val < 0.32) return 'good';
  if (epoch > 120 && train > 0.45) return 'underfit';
  return 'learning';
}
