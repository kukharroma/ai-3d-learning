import { LANG } from '../i18n/lang.ts';

/**
 * Маленька, але справжня модель ембедингів (bi-encoder у дусі fastText):
 * текст → символьні n-грами → хеш у бакети → сума навчених векторів → нормалізація.
 * Ваги навчає scripts/train-embedder.ts на парах «текст — цільова подібність».
 */
export const DIM = 32;
export const BUCKETS = 8192;

const STOP_UK = 'а або але без би бо був була були бути в вам вас ваш ви від він вона вони воно все всі для до є за з зі із і й її їх інший коли куди лише мене мені ми мій може можна моя на над нас наш не ні ну о об одного по при про своє свої та так таке такий там те ти то тобі той тому тут у хто це цей ця цю чи чим чого чому ще що щоб як яка яке який якщо якою які яку дуже треба потрібно скільки мати має';
const STOP_EN = 'a about after all also am an and any are as at back be because been before behind being between both but by can can’t cannot could did didn’t do does doesn’t doing don’t down each for from get gets give had has have having he her here his how i i’d i’ll i’m if in into is isn’t it it’s its just let long many may me more most much must my need needs no not of off on one only or other our out over own please same she should so some such than that the their them then there these they this those through to too under until up us very want wants was way we were what when where which while who whom why will with won’t would you your';
const STOP = new Set((LANG === 'en' ? STOP_EN : STOP_UK).split(' '));

export function words(text: string): string[] {
  return (text.toLowerCase().replace(/['`ʼ]/g, '’').match(/[\p{L}\p{N}’]+/gu) ?? []).filter((w) => !STOP.has(w));
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) % BUCKETS;
}

/** Ознаки слова: саме слово + n-грами 3–5 з межами. */
export function wordFeatures(w: string): number[] {
  const s = `<${w}>`, out = [hash(`=${w}`)];
  for (let n = 3; n <= 5; n++) for (let i = 0; i + n <= s.length; i++) out.push(hash(s.slice(i, i + n)));
  return out;
}

export interface EmbedResult { vec: Float32Array; norm: number; words: string[] }

export class Embedder {
  readonly E: Float32Array;
  constructor(E: Float32Array) { this.E = E; }

  static fromInt8(data: Int8Array, scale: number) {
    return new Embedder(Float32Array.from(data, (x) => x * scale));
  }

  /** Сирий вектор слова: середнє векторів його ознак. */
  wordVector(w: string): Float32Array {
    const f = wordFeatures(w), v = new Float32Array(DIM);
    for (const b of f) for (let i = 0; i < DIM; i++) v[i] += this.E[b * DIM + i] / f.length;
    return v;
  }

  embed(text: string): EmbedResult {
    const ws = words(text), vec = new Float32Array(DIM);
    for (const w of ws) { const v = this.wordVector(w); for (let i = 0; i < DIM; i++) vec[i] += v[i] / ws.length; }
    const norm = Math.hypot(...vec);
    if (norm > 0) for (let i = 0; i < DIM; i++) vec[i] /= norm;
    return { vec, norm, words: ws };
  }
}

export function cosine(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let d = 0, x = 0, y = 0;
  for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; }
  return x && y ? d / Math.sqrt(x * y) : 0;
}
