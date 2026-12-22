import type { Anchor, V3 } from '../../three/camera';

/** Три «полиці» пайплайна: вхід → один шар Transformer → вихід. */
export const ROW = { in: 21, block: 0, out: -22 } as const;
export const MAX_ROWS = 10;
export const PITCH = 0.86;
/** Скільки вимірів із 96 показуємо в теплокартах */
export const DIMS = 24;

export const X = {
  prompt: -28, tokens: -18, ids: -10, embed: 0, rope: 13,
  norm1: -33, q: -25, k: -20, v: -15, matrix: -4, heads: 8, add1: 14.5, norm2: 18.5, ffn: 26, add2: 34,
  stack: -28, hidden: -15, logits: -3, softmax: 9, pick: 19.5, response: 29,
} as const;

const a = (x: number, y: number, d: number, dir?: V3): Anchor => ({ at: [x, y, 0], d, dir });
export const LLM_HOME: Anchor = { at: [-1, 1, 0], d: 97, dir: [0.1, 0.12, 1] };
export const LLM_ANCHORS: Record<string, Anchor> = {
  prompt: a(X.prompt + 1, ROW.in, 19), tokenization: a(X.tokens, ROW.in, 21), 'token-ids': a(X.ids, ROW.in, 20), embeddings: a(X.embed, ROW.in, 21), positional: a(X.rope, ROW.in, 22),
  norm: a(X.norm1 + 1, ROW.block, 20), qkv: a(X.k, ROW.block, 25), 'self-attention': a(X.matrix, ROW.block, 25, [0.5, 0.2, 1]), 'attention-matrix': a(X.matrix, ROW.block, 21, [0.3, 0.15, 1]),
  'multi-head': a(X.heads - 3, ROW.block, 27, [0.75, 0.3, 1]), residual: a(1, ROW.block + 3, 60, [0.1, 0.35, 1]), ffn: a(X.ffn, ROW.block, 24), 'weights-biases': a(X.k, ROW.block, 30), parameters: a(0, 0, 92),
  'transformer-layer': a(X.stack, ROW.out, 25, [-0.4, 0.25, 1]), 'hidden-states': a(X.hidden, ROW.out, 21), logits: a(X.logits, ROW.out, 22), softmax: a(X.softmax, ROW.out, 22), temperature: a(X.softmax, ROW.out, 22), 'top-k': a(X.softmax, ROW.out, 22), 'top-p': a(X.softmax, ROW.out, 22),
};
