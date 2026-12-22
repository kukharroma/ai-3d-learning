/** Один «запуск» міні-GPT на запиті користувача. Спільний для Explore та Journey. */
import { tr } from '../i18n/index.ts';
import { create } from 'zustand';
import type { ForwardTrace } from '../engine/gpt';
import { createRng } from '../engine/rng';
import { distribution, sampleToken, type Distribution, type SamplingParams } from '../engine/sampling';
import { useModels, type Models } from './models';

export interface GenStep {
  trace: ForwardTrace;       // перший крок — prefill усього промпту, далі — один токен із KV cache
  dist: Distribution;
  picked: { id: number; rank: number; roll: number };
}
export interface Run {
  prompt: string;
  params: SamplingParams;
  ms: number;                // скільки тривала вся генерація
  promptIds: number[];
  steps: GenStep[];
  text: string;
  stopped: 'eos' | 'limit';
  cachedMacs: number;        // скільки операцій виконано з KV cache
  naiveMacs: number;         // скільки було б без нього
}

export const MAX_NEW = 48;
export const MAX_PROMPT_TOKENS = 40;
export const DEFAULT_PROMPT = tr('Чому небо блакитне?');

/** Аналітична кількість MAC повного прямого проходу T токенів: та сама арифметика, що в engine/gpt.ts */
export function fullPassMacs(m: Models, T: number): number {
  const { dim: d, layers: L, ffn, vocab, heads } = m.gpt.cfg;
  const hd = d / heads;
  return L * (4 * T * d * d + 3 * T * d * ffn + heads * 2 * hd * ((T * (T + 1)) / 2)) + vocab * d;
}

export function generate(m: Models, prompt: string, params: SamplingParams, seed: number): Run {
  const t0 = performance.now();
  const rng = createRng(seed);
  const ids = m.tok.encodeChat(prompt);
  // <bos><user> … <assistant>: надто довгий запит обрізаємо, зберігаючи шаблон
  const promptIds = ids.length <= MAX_PROMPT_TOKENS ? ids : [...ids.slice(0, MAX_PROMPT_TOKENS - 1), ids[ids.length - 1]];
  const eos = m.tok.id('<eos>');
  const cache = m.gpt.createCache();
  const steps: GenStep[] = [];
  const out: number[] = [];
  let next = promptIds, cachedMacs = 0, naiveMacs = 0, stopped: Run['stopped'] = 'limit';
  while (steps.length < MAX_NEW) {
    const trace = m.gpt.forward(next, cache);
    cachedMacs += trace.macs;
    naiveMacs += fullPassMacs(m, trace.total);
    const dist = distribution(trace.logits, params);
    const picked = sampleToken(dist, rng);
    steps.push({ trace, dist, picked });
    if (picked.id === eos) { stopped = 'eos'; break; }
    out.push(picked.id);
    next = [picked.id];
  }
  return { prompt, params, ms: performance.now() - t0, promptIds, steps, text: m.tok.decode(out), stopped, cachedMacs, naiveMacs };
}

interface RunState {
  prompt: string;
  params: SamplingParams;
  seed: number;
  run: Run | null;
  setPrompt: (p: string) => void;
  setParams: (p: Partial<SamplingParams>) => void;
  reseed: () => void;
}

const compute = (prompt: string, params: SamplingParams, seed: number): Run | null => {
  const m = useModels.getState().models;
  return m ? generate(m, prompt.trim() || DEFAULT_PROMPT, params, seed) : null;
};

export const useRun = create<RunState>((set, get) => ({
  prompt: DEFAULT_PROMPT,
  params: { temperature: 0.7, topK: 20, topP: 0.95 },
  seed: 7,
  run: null,
  setPrompt: (prompt) => set({ prompt: prompt.trim() || DEFAULT_PROMPT, run: compute(prompt, get().params, get().seed) }),
  setParams: (p) => {
    const params = { ...get().params, ...p };
    set({ params, run: compute(get().prompt, params, get().seed) });
  },
  reseed: () => {
    const seed = (get().seed * 31 + 17) % 100003;
    set({ seed, run: compute(get().prompt, get().params, seed) });
  },
}));

useModels.subscribe((s) => {
  if (s.models && !useRun.getState().run) useRun.setState({ run: compute(useRun.getState().prompt, useRun.getState().params, useRun.getState().seed) });
});

/** Усі токени (промпт + згенеровані), видимі моделі на кроці генерації `step`. */
export function visibleTokens(run: Run, step: number): number[] {
  return [...run.promptIds, ...run.steps.slice(0, step).map((s) => s.picked.id)];
}
