import { describe, expect, it } from 'vitest';
import { GPT, buildLayout, type GPTConfig } from '../src/engine/gpt';
import { initParams, lossAndGrad } from '../src/engine/gptTrain';
import { createRng } from '../src/engine/rng';

const cfg: GPTConfig = { vocab: 11, dim: 8, layers: 2, heads: 2, ffn: 12, ctx: 16, ropeBase: 100 };
const rng = createRng(1);
const params = initParams(cfg, rng).map((x) => x * 8 + (rng() - 0.5) * 0.2);
const tokens = [1, 4, 7, 2, 9, 3, 5];
const sample = { tokens, weights: tokens.map((_, i) => (i < 2 ? 0.1 : 1)) };

describe('міні-GPT', () => {
  it('backprop збігається з чисельним градієнтом для кожного типу ваг', () => {
    const { total, slots } = buildLayout(cfg);
    const grads = new Float32Array(total);
    lossAndGrad(cfg, params, grads, sample);
    for (const s of Object.values(slots)) {
      const n = s.rows * s.cols;
      for (let k = 0; k < 6; k++) {
        const i = s.offset + Math.floor(rng() * n);
        const p = params.slice(), h = 2e-3;
        p[i] = params[i] + h; const a = lossAndGrad(cfg, p, null, sample);
        p[i] = params[i] - h; const b = lossAndGrad(cfg, p, null, sample);
        const numeric = (a - b) / (2 * h);
        // float32: відносна похибка ≤ 2 % або абсолютна ≤ 0.01
        expect(Math.abs(grads[i] - numeric)).toBeLessThan(Math.max(0.01, Math.abs(numeric) * 0.02));
      }
    }
  });

  it('інференс і навчальний прохід дають однаковий loss', () => {
    const model = new GPT(cfg, params);
    let loss = 0;
    for (let t = 1; t < tokens.length; t++) {
      const { logits } = model.forward(tokens.slice(0, t));
      const mx = Math.max(...logits);
      const z = logits.reduce((s, x) => s + Math.exp(x - mx), 0);
      loss -= sample.weights[t] * (logits[tokens[t]] - mx - Math.log(z));
    }
    expect(loss).toBeCloseTo(lossAndGrad(cfg, params, null, sample), 3);
  });

  it('KV cache не змінює логіти, але зменшує кількість операцій', () => {
    const model = new GPT(cfg, params);
    const cache = model.createCache();
    model.forward(tokens.slice(0, 5), cache);
    model.forward([tokens[5]], cache);
    const inc = model.forward([tokens[6]], cache);
    const full = model.forward(tokens);
    for (let i = 0; i < cfg.vocab; i++) expect(inc.logits[i]).toBeCloseTo(full.logits[i], 4);
    expect(inc.macs).toBeLessThan(full.macs / 3);
  });

  it('attention причинний і нормований', () => {
    const { layers, total, T } = new GPT(cfg, params).forward(tokens);
    for (const { attn } of layers)
      for (let h = 0; h < cfg.heads; h++)
        for (let t = 0; t < T; t++) {
          const row = attn.slice(h * T * total + t * total, h * T * total + (t + 1) * total);
          expect(row.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
          expect(row.slice(t + 1).every((x) => x === 0)).toBe(true);
        }
  });
});
