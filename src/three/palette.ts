import { Color } from 'three';

/** Колір несе значення: блакитний — дані, фіолетовий — attention, зелений — вивчене/вихід. */
export const C = {
  data: '#5cd6ff', attn: '#a486ff', learn: '#4ef0a8', warn: '#ffc857', err: '#ff6b8b',
  ink: '#e8ebf7', soft: '#aab2cf', dim: '#7f88a8', slab: '#141a33', void: '#05060c',
} as const;
export type Tone = 'data' | 'attn' | 'learn' | 'warn' | 'err' | 'soft';

const NEG = new Color('#ff6b8b'), ZERO = new Color('#12162b'), POS = new Color('#5cd6ff');
const V0 = new Color('#0d1022'), V1 = new Color('#6a4dff'), V2 = new Color('#c9b8ff');
const G0 = new Color('#0d1022'), G1 = new Color('#1fae78'), G2 = new Color('#b6ffd9');

/** Дивергентна шкала для знакових значень, t ∈ [-1, 1] */
export function diverging(t: number, out: Color): Color {
  const a = Math.min(1, Math.abs(t)) ** 0.75;
  return out.copy(ZERO).lerp(t < 0 ? NEG : POS, a);
}
/** Послідовні шкали для невід’ємних значень, t ∈ [0, 1] */
export function sequential(t: number, out: Color, kind: 'attn' | 'learn' = 'attn'): Color {
  const [a, b, c] = kind === 'attn' ? [V0, V1, V2] : [G0, G1, G2];
  const x = Math.max(0, Math.min(1, t)) ** 0.6;
  return x < 0.6 ? out.copy(a).lerp(b, x / 0.6) : out.copy(b).lerp(c, (x - 0.6) / 0.4);
}
const css = new Color();
export const divergingCss = (t: number) => `#${diverging(t, css).getHexString()}`;
export const attnCss = (t: number) => `#${sequential(t, css).getHexString()}`;
