import { create } from 'zustand';
import type { OptName } from '../../engine/optim';
import { useApp } from '../../store/app';
import { LAB_TERMS, TRAIN_ORDER } from './layout';

export type TrainView = 'pipeline' | 'lab' | 'landscape';
interface S {
  view: TrainView; setView: (v: TrainView) => void;
  /** Перегони оптимізаторів на ландшафті */
  start: [number, number]; lr: number; at: number; racing: boolean; shown: OptName[];
  set: (p: Partial<Pick<S, 'start' | 'lr' | 'at' | 'racing' | 'shown'>>) => void;
}
export const RACE_STEPS = 160;
export const useTraining = create<S>((set) => ({
  view: 'pipeline', setView: (view) => set({ view }),
  start: [-2.8, 2.2], lr: 0.1, at: 0, racing: false, shown: ['sgd', 'momentum', 'adamw'],
  set: (p) => set(p),
}));

/** Ці терміни однаково доречні в усіх трьох видах, тож вид не змінюють */
const SHARED = new Set(['forward', 'loss', 'backprop', 'gradient-descent', 'adamw']);
useApp.subscribe((s, p) => {
  const id = s.explore.selected;
  if (s.explore.scene !== 'training' || !id || id === p.explore.selected) return;
  const { view, setView } = useTraining.getState();
  if (LAB_TERMS.includes(id)) { if (view !== 'lab') setView('lab'); }
  else if (TRAIN_ORDER.includes(id) && view !== 'pipeline' && !SHARED.has(id)) setView('pipeline');
});
