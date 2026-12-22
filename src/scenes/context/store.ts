/** Стан сцени контексту: розмова за сценарієм плюс те, що додав користувач. */
import { tr } from '../../i18n/index.ts';
import { useMemo } from 'react';
import { create } from 'zustand';
import { fitContext, type FitResult, type Segment, type SegmentKind, type Strategy } from '../../engine/context';
import { useApp } from '../../store/app';
import { useModels } from '../../store/models';
import { MAX_NEW, useRun } from '../../store/run';

export const KIND: Record<SegmentKind, { title: string; color: string; term: string }> = {
  system: { title: 'System Prompt', color: '#ffc857', term: 'system-prompt' },
  developer: { title: 'Developer', color: '#ff9f6b', term: 'developer-instructions' },
  user: { title: 'User', color: '#5cd6ff', term: 'user-messages' },
  assistant: { title: 'Assistant', color: '#4ef0a8', term: 'assistant-messages' },
  docs: { title: tr('Документи'), color: '#a486ff', term: 'retrieved-docs' },
  tool: { title: 'Tool Result', color: '#ff8fd0', term: 'tool-results' },
  summary: { title: tr('Підсумок'), color: '#e8ebf7', term: 'compaction' },
  memory: { title: tr('Нотатка'), color: '#9be7ff', term: 'long-term-memory' },
};
const seg = (kind: SegmentKind, label: string, tokens: number) => ({ kind, label, tokens });
/** Що додає кожен крок STEPS.context */
const SCRIPT: Omit<Segment, 'id'>[][] = [
  [], [seg('system', tr('Ти — асистент команди «Крамниця». Відповідай українською.'), 600)], [seg('developer', tr('Схеми 6 інструментів і формат відповіді'), 900)],
  [seg('user', tr('Чому падає тест оплати?'), 120)], [seg('assistant', tr('Подивлюся на тест і журнал.'), 380)],
  [seg('user', tr('Гілка feature/refund, модуль payments'), 90), seg('assistant', tr('План перевірки з трьох кроків'), 520), seg('user', tr('Спершу перевір підключення до бази'), 140), seg('assistant', tr('Перевіряю пул з’єднань'), 610)],
  [seg('docs', tr('Runbook: вичерпано пул PostgreSQL'), 1400)], [seg('tool', tr('Журнал mvn test, 180 рядків'), 1900)], [seg('docs', tr('Файл PaymentService.java'), 2200)], [],
  [seg('memory', tr('Нотатка: у payments пул обмежено до 10 з’єднань'), 60)],
];
export const WINDOWS = [2048, 4096, 8192, 16384, 32768, 131072, 200000, 1000000];
export type Source = 'weights' | 'context' | 'memory' | 'rag' | 'finetune';

interface S {
  window: number; reserve: number; strategy: Strategy; segments: Segment[]; notes: string[]; source: Source | null;
  add: (s: Omit<Segment, 'id'>) => void; clear: () => void;
  set: (p: Partial<Pick<S, 'window' | 'reserve' | 'strategy' | 'source'>>) => void;
  toStep: (i: number) => void;
}
let nextId = 1000;
export const useContextLab = create<S>((set) => ({
  window: 8192, reserve: 1000, strategy: 'error', segments: [], notes: [], source: null,
  add: (s) => set((st) => ({ segments: [...st.segments, { ...s, id: nextId++ }], source: null })),
  clear: () => set({ segments: [], notes: [], source: null }),
  set: (p) => set(p),
  toStep: (i) => set({
    segments: SCRIPT.slice(0, i + 1).flatMap((x, k) => x.map((s, j) => ({ ...s, id: k * 10 + j }))),
    strategy: i >= 9 ? 'compact' : 'error', window: 8192, reserve: 1000, source: null,
    notes: i >= 10 ? [tr('У payments пул обмежено до 10 з’єднань'), tr('Користувач працює з гілкою feature/refund')] : [],
  }),
}));
useApp.subscribe((s, p) => {
  const step = s.explore.steps.context;
  if (s.explore.scene === 'context' && step !== undefined && step !== p.explore.steps.context) useContextLab.getState().toStep(step);
});

export interface ContextView { segments: Segment[]; window: number; reserve: number; strategy: Strategy; fit: FitResult; journey: boolean }
/** Explore показує навчальну розмову, Journey — справжній контекст міні-GPT. */
export function useContextView(): ContextView {
  const mode = useApp((s) => s.mode), lab = useContextLab(), run = useRun((s) => s.run), m = useModels((s) => s.models);
  return useMemo(() => {
    const journey = mode === 'journey' && !!run && !!m;
    const v = journey
      ? { segments: [{ id: 1, kind: 'system' as const, label: '<bos><user>', tokens: 2 }, { id: 2, kind: 'user' as const, label: run.prompt, tokens: run.promptIds.length - 3 }, { id: 3, kind: 'developer' as const, label: '<assistant>', tokens: 1 }], window: m.gpt.cfg.ctx, reserve: MAX_NEW, strategy: 'error' as Strategy }
      : { segments: lab.segments, window: lab.window, reserve: Math.min(lab.reserve, lab.window * 0.6), strategy: lab.strategy };
    return { ...v, fit: fitContext(v.segments, v.window, v.reserve, v.strategy), journey };
  }, [mode, lab.segments, lab.window, lab.reserve, lab.strategy, run, m]);
}
