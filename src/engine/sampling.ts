/** Логіти → розподіл імовірностей → вибір токена. Усі кроки збережено для візуалізації. */
import type { Rng } from './rng.ts';

export interface SamplingParams { temperature: number; topK: number; topP: number }

export interface Candidate {
  id: number;
  logit: number;
  base: number;    // softmax(logits) без температури
  tempered: number; // softmax(logits / T)
  keptK: boolean;
  keptP: boolean;
  final: number;   // після Top-K, Top-P і перенормування
}

export interface Distribution { ranked: Candidate[]; kept: number; entropy: number; greedy: boolean }

function softmax(x: Float32Array, scale: number): Float64Array {
  let mx = -Infinity;
  for (const v of x) if (v > mx) mx = v;
  const out = new Float64Array(x.length);
  let s = 0;
  for (let i = 0; i < x.length; i++) s += out[i] = Math.exp((x[i] - mx) * scale);
  for (let i = 0; i < x.length; i++) out[i] /= s;
  return out;
}

export function distribution(logits: Float32Array, { temperature, topK, topP }: SamplingParams): Distribution {
  const greedy = temperature <= 0.001;
  const base = softmax(logits, 1);
  const order = Array.from(logits, (_, i) => i).sort((a, b) => logits[b] - logits[a]);
  const tempered = greedy ? new Float64Array(logits.length) : softmax(logits, 1 / temperature);
  if (greedy) tempered[order[0]] = 1;

  const limit = topK > 0 ? Math.min(topK, order.length) : order.length;
  // Top-P рахуємо на розподілі, що лишився після Top-K, як це робить Hugging Face transformers
  let massK = 0;
  for (let r = 0; r < limit; r++) massK += tempered[order[r]];
  let cum = 0, kept = 0, mass = 0;
  const ranked = order.map((id, r): Candidate => {
    const keptK = r < limit;
    const p = tempered[id];
    const keptP = keptK && (r === 0 || cum < topP - 1e-12);
    if (keptK) cum += p / massK;
    if (keptP) { kept++; mass += p; }
    return { id, logit: logits[id], base: base[id], tempered: p, keptK, keptP, final: keptP ? p : 0 };
  });
  let entropy = 0;
  for (const c of ranked) {
    c.final /= mass;
    if (c.final > 0) entropy -= c.final * Math.log2(c.final);
  }
  return { ranked, kept, entropy, greedy };
}

export function sampleToken(d: Distribution, rng: Rng): { id: number; rank: number; roll: number } {
  const roll = rng();
  let cum = 0;
  for (let r = 0; r < d.ranked.length; r++) {
    cum += d.ranked[r].final;
    if (roll < cum) return { id: d.ranked[r].id, rank: r, roll };
  }
  return { id: d.ranked[0].id, rank: 0, roll };
}
