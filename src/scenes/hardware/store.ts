import { create } from 'zustand';
import { MODELS, type Precision } from '../../engine/memory';
import { useApp } from '../../store/app';
import { STEPS } from '../steps';
import { TERM_ZONE, type Zone } from './layout';

export type Parallel = 'data' | 'tensor' | 'pipeline';
interface S {
  zone: Zone; parallel: Parallel; batching: 'static' | 'continuous';
  model: number; precision: Precision; context: number; batch: number; kvPrecision: Precision; mode: 'inference' | 'training'; number: number;
  tile: boolean; width: number; requests: number; seed: number;
  set: (p: Partial<Omit<S, 'set'>>) => void;
}
export const useHardware = create<S>((set) => ({
  zone: 'server', parallel: 'data', batching: 'continuous',
  model: MODELS.findIndex((m) => m.name === '7B'), precision: 'INT4', context: 8192, batch: 1, kvPrecision: 'FP16', mode: 'inference', number: 0.1, tile: false, width: 4, requests: 14, seed: 3,
  set: (p) => set(p),
}));

const PARALLEL: Record<string, Parallel> = { 'data-parallel': 'data', 'tensor-parallel': 'tensor', 'model-sharding': 'pipeline' };
/** Вибраний термін або крок екскурсії перемикає зону. */
useApp.subscribe((s, p) => {
  if (s.explore.scene !== 'hardware') return;
  const step = s.explore.steps.hardware;
  const term = s.explore.selected !== p.explore.selected ? s.explore.selected : step !== undefined && step !== p.explore.steps.hardware ? STEPS.hardware[step]?.term : undefined;
  if (!term) return;
  const { set, zone } = useHardware.getState();
  if (PARALLEL[term]) set({ parallel: PARALLEL[term] });
  if (term === 'tensor-cores' || term === 'matmul') set({ tile: term === 'tensor-cores' });
  if (TERM_ZONE[term] && TERM_ZONE[term] !== zone) set({ zone: TERM_ZONE[term] });
});
