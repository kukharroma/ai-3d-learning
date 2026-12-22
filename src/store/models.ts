/** Завантаження локальних моделей: міні-GPT та моделі ембедингів. */
import { create } from 'zustand';
import { LANG } from '../i18n/lang';
import { Embedder } from '../engine/embedder';
import { GPT, type GPTConfig } from '../engine/gpt';
import { Tokenizer, type TokenizerData } from '../engine/tokenizer';

export interface TrainLog {
  steps: number; batch: number; lr: number; seconds: number; trainPairs: number; valPairs: number;
  log: { step: number; train: number; val: number; lr: number }[];
  samples: { step: number; text: string }[];
  valQuestions: string[];
}
export interface Models { gpt: GPT; tok: Tokenizer; embedder: Embedder; log: TrainLog; /** 3D-карта слів (t-SNE), радіус 1 */ space: [number, number, number][] }

interface State { models: Models | null; error: string | null; load: () => Promise<void> }

const url = (f: string) => `${import.meta.env.BASE_URL}models/${LANG === 'en' ? 'en/' : ''}${f}`;
const get = async (f: string) => {
  const r = await fetch(url(f));
  if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`);
  return r;
};

let started = false;
export const useModels = create<State>((set) => ({
  models: null,
  error: null,
  load: async () => {
    if (started) return;
    started = true;
    try {
      const [meta, bin, log, eMeta, eBin, space] = await Promise.all([
        get('mini-gpt.json').then((r) => r.json() as Promise<{ cfg: GPTConfig; tokenizer: TokenizerData }>),
        get('mini-gpt.bin').then((r) => r.arrayBuffer()),
        get('mini-gpt-log.json').then((r) => r.json() as Promise<TrainLog>),
        get('embedder.json').then((r) => r.json() as Promise<{ scale: number }>),
        get('embedder.bin').then((r) => r.arrayBuffer()),
        get('space.json').then((r) => r.json() as Promise<Models['space']>),
      ]);
      set({ models: {
        gpt: new GPT(meta.cfg, new Float32Array(bin)),
        tok: new Tokenizer(meta.tokenizer),
        embedder: Embedder.fromInt8(new Int8Array(eBin), eMeta.scale),
        log,
        space,
      } });
    } catch (e) {
      started = false;
      set({ error: e instanceof Error ? e.message : String(e) });
    }
  },
}));
