/** Стан інтерфейсу. Explore і Journey мають окремі зрізи, тому перемикання режиму нічого не скидає. */
import { tr } from '../i18n/index.ts';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Level } from '../content/types';
import { TERM_BY_ID, type SceneId } from '../content/registry';

export type Mode = 'explore' | 'journey';

export const SCENES: { id: SceneId; title: string; sub: string }[] = [
  { id: 'atlas', title: 'Big Picture', sub: tr('Карта AI із Semantic Zoom') },
  { id: 'llm', title: tr('LLM зсередини'), sub: tr('Від тексту до логітів') },
  { id: 'generate', title: tr('Генерація токенів'), sub: tr('Симулятор і sampling') },
  { id: 'training', title: 'Training Pipeline', sub: tr('Від сирих даних до моделі') },
  { id: 'context', title: 'Context Window', sub: tr('Контекст і пам’ять') },
  { id: 'rag', title: tr('Embeddings і RAG'), sub: tr('Векторний пошук') },
  { id: 'agents', title: 'AI Agents', sub: tr('Архітектура і сценарій') },
  { id: 'hardware', title: 'Hardware', sub: tr('GPU, пам’ять, кластери') },
];

interface ExploreSlice {
  scene: SceneId;
  selected: string | null;
  /** Шлях занурення в атласі: id рівнів від кореня */
  path: string[];
  steps: Partial<Record<SceneId, number>>;
}
interface JourneySlice {
  frame: number;
  /** Стаття бази знань, відкрита поверх етапу */
  article: string | null;
  started: boolean;
}
/** sheet — висота нижньої шторки статті на вузькому екрані */
export interface Insets { left: number; right: number; bottom: number; sheet: number }

interface AppState {
  intro: boolean;
  mode: Mode;
  explore: ExploreSlice;
  journey: JourneySlice;
  level: Level;
  flat: boolean;
  playing: boolean;
  speed: number;
  search: boolean;
  visited: string[];
  insets: Insets;
  setMode: (m: Mode) => void;
  setScene: (s: SceneId) => void;
  select: (id: string | null) => void;
  /** Перейти до терміна з пошуку або зв’язків, змінивши сцену за потреби */
  openTerm: (id: string) => void;
  setPath: (path: string[]) => void;
  setStep: (scene: SceneId, step: number) => void;
  setFrame: (frame: number) => void;
  set: (p: Partial<Pick<AppState, 'intro' | 'level' | 'flat' | 'playing' | 'speed' | 'search'>>) => void;
  setInset: (p: Partial<Insets>) => void;
}

const visit = (s: AppState, id: string | null) => (id && !s.visited.includes(id) ? [...s.visited, id] : s.visited);

/** Рівень атласу, на якому видно термін (решту термінів атласу видно на корені). */
const ATLAS_PATH: Record<string, string[]> = {
  supervised: ['ai', 'ml'], unsupervised: ['ai', 'ml'],
  neuron: ['ai', 'nn'], activation: ['ai', 'nn'],
};

export const useApp = create<AppState>()(persist((set) => ({
  intro: true,
  mode: 'explore',
  explore: { scene: 'atlas', selected: null, path: ['ai'], steps: {} },
  journey: { frame: 0, article: null, started: false },
  level: 'engineer',
  flat: false,
  playing: false,
  speed: 1,
  search: false,
  visited: [],
  insets: { left: 0, right: 0, bottom: 0, sheet: 0 },
  setMode: (mode) => set({ mode, playing: false }),
  setScene: (scene) => set((s) => ({ mode: 'explore', playing: false, explore: { ...s.explore, scene, selected: null } })),
  select: (id) => set((s) => ({ explore: { ...s.explore, selected: id }, visited: visit(s, id) })),
  openTerm: (id) => set((s) => {
    if (s.mode === 'journey') return { journey: { ...s.journey, article: id }, visited: visit(s, id), search: false };
    const scene = TERM_BY_ID[id].scene;
    const path = scene === 'atlas' ? (ATLAS_PATH[id] ?? ['ai']) : s.explore.path;
    return { playing: false, search: false, visited: visit(s, id), explore: { ...s.explore, scene, selected: id, path } };
  }),
  setPath: (path) => set((s) => ({ explore: { ...s.explore, path } })),
  setStep: (scene, step) => set((s) => ({ explore: { ...s.explore, steps: { ...s.explore.steps, [scene]: step } } })),
  setFrame: (frame) => set((s) => ({ journey: { ...s.journey, frame, started: true, article: null } })),
  set: (p) => set(p),
  setInset: (p) => set((s) => ({ insets: { ...s.insets, ...p } })),
}), {
  name: 'inside-ai',
  version: 1,
  partialize: ({ level, visited, speed }) => ({ level, visited, speed }),
}));
