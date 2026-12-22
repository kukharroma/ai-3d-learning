/**
 * BPE-токенізатор (Byte Pair Encoding) рівня символів.
 * Production-моделі працюють на рівні байтів; тут символи, щоб кожен токен
 * кирилиці можна було прочитати. Алгоритм злиття пар той самий.
 */
import { SPECIAL } from './corpus.ts';

export interface TokenizerData {
  vocab: string[];
  merges: [string, string][];
}

export interface MergeStep { pair: [string, string]; count: number; merged: string }

export interface BpeTrainResult extends TokenizerData { history: MergeStep[] }

const PIECE = / ?[\p{L}’']+| ?\p{N}| ?[^\s\p{L}\p{N}]|\s+/gu;

export function pretokenize(text: string): string[] {
  return text.replace(/['`ʼ]/g, '’').match(PIECE) ?? [];
}

export const BASE_ALPHABET = (() => {
  const uk = 'абвгґдеєжзиіїйклмнопрстуфхцчшщьюя';
  const lat = 'abcdefghijklmnopqrstuvwxyz';
  return [' ', ...uk, ...uk.toUpperCase(), ...lat, ...lat.toUpperCase(), ...'0123456789', ...'.,!?:;—-–()«»"’+*/=<>%&@#_'];
})();

/** Навчає BPE: щоразу зливає найчастішу сусідню пару. */
export function trainBpe(texts: string[], vocabSize: number, onMerge?: (s: MergeStep, i: number) => void): BpeTrainResult {
  const counts = new Map<string, number>();
  for (const t of texts) for (const w of pretokenize(t)) counts.set(w, (counts.get(w) ?? 0) + 1);
  const words = [...counts].map(([w, c]) => ({ parts: [...w], c }));

  const vocab: string[] = [...SPECIAL];
  const seen = new Set<string>(vocab);
  const add = (t: string) => { if (!seen.has(t)) { seen.add(t); vocab.push(t); } };
  BASE_ALPHABET.forEach(add);
  for (const w of words) w.parts.forEach(add);

  const merges: [string, string][] = [];
  const history: MergeStep[] = [];
  while (vocab.length < vocabSize) {
    const pairs = new Map<string, number>();
    for (const { parts, c } of words)
      for (let i = 0; i + 1 < parts.length; i++) {
        const k = parts[i] + '\u0000' + parts[i + 1];
        pairs.set(k, (pairs.get(k) ?? 0) + c);
      }
    let best = '', bestC = 1;
    for (const [k, c] of pairs) if (c > bestC || (c === bestC && best !== '' && k < best)) { best = k; bestC = c; }
    if (!best) break;
    const [a, b] = best.split('\u0000') as [string, string];
    const merged = a + b;
    for (const w of words) w.parts = applyMerge(w.parts, a, b);
    merges.push([a, b]);
    add(merged);
    const step = { pair: [a, b] as [string, string], count: bestC, merged };
    history.push(step);
    onMerge?.(step, merges.length - 1);
  }
  return { vocab, merges, history };
}

function applyMerge(parts: string[], a: string, b: string): string[] {
  if (parts.length < 2) return parts;
  const out: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (i + 1 < parts.length && parts[i] === a && parts[i + 1] === b) { out.push(a + b); i++; }
    else out.push(parts[i]);
  }
  return out;
}

export class Tokenizer {
  readonly vocab: string[];
  readonly merges: [string, string][];
  private readonly ids = new Map<string, number>();
  private readonly ranks = new Map<string, number>();
  private readonly cache = new Map<string, number[]>();

  constructor(data: TokenizerData) {
    this.vocab = data.vocab;
    this.merges = data.merges;
    data.vocab.forEach((t, i) => this.ids.set(t, i));
    data.merges.forEach(([a, b], i) => this.ranks.set(a + '\u0000' + b, i));
  }

  get size() { return this.vocab.length; }
  id(token: string): number { return this.ids.get(token) ?? this.ids.get('<unk>')!; }
  token(id: number): string { return this.vocab[id] ?? '<unk>'; }

  /** Покрокове злиття одного слова: кожен елемент — стан після чергового merge. */
  traceWord(piece: string): string[][] {
    let parts = [...piece];
    const steps = [parts];
    for (;;) {
      let best = Infinity, at = -1;
      for (let i = 0; i + 1 < parts.length; i++) {
        const r = this.ranks.get(parts[i] + '\u0000' + parts[i + 1]);
        if (r !== undefined && r < best) { best = r; at = i; }
      }
      if (at < 0) return steps;
      parts = applyMerge(parts, parts[at], parts[at + 1]);
      steps.push(parts);
    }
  }

  encode(text: string): number[] {
    const out: number[] = [];
    for (const piece of pretokenize(text)) {
      let ids = this.cache.get(piece);
      if (!ids) {
        const steps = this.traceWord(piece);
        ids = steps[steps.length - 1].map((t) => this.id(t));
        this.cache.set(piece, ids);
      }
      out.push(...ids);
    }
    return out;
  }

  decode(ids: number[]): string {
    return ids.filter((i) => i >= SPECIAL.length).map((i) => this.vocab[i]).join('');
  }

  /** Chat-шаблон міні-GPT. */
  encodeChat(question: string): number[] {
    return [this.id('<bos>'), this.id('<user>'), ...this.encode(question.trim()), this.id('<assistant>')];
  }
}

/** Показ токена в UI: пробіл видно як «·». */
export const showToken = (t: string) => t.replace(/ /g, '·').replace(/\n/g, '⏎');
