import { tr } from '../../i18n/index.ts';
import type { Anchor, V3 } from '../../three/camera';

export interface TrainStage { id: string; phase: number }
export const TRAIN_PHASES = [
  { title: tr('Дані'), y: 18, color: '#5cd6ff', ids: ['data-collection', 'data-cleaning', 'deduplication', 'dataset-prep', 'tokenizer-training'] },
  { title: 'Pre-training', y: 6, color: '#a486ff', ids: ['param-init', 'pre-training', 'forward', 'loss', 'backprop', 'gradient-descent', 'adamw'] },
  { title: 'Post-training', y: -6, color: '#ffc857', ids: ['sft', 'rlhf', 'dpo', 'evaluation'] },
  { title: 'Production', y: -18, color: '#4ef0a8', ids: ['quantization', 'deployment', 'inference'] },
] as const;
export const TRAIN_ORDER: string[] = TRAIN_PHASES.flatMap((p) => [...p.ids]);
const DX = 9;
export const TRAIN_POS: Record<string, V3> = Object.fromEntries(TRAIN_PHASES.flatMap((p) => p.ids.map((id, i) => [id, [(i - (p.ids.length - 1) / 2) * DX, p.y, 0] as V3])));
/** Терміни, що живуть у лабораторії навчання мережі */
export const LAB_TERMS = ['epoch', 'batch-size', 'learning-rate', 'overfitting', 'underfitting'];

export const TRAIN_HOME: Record<'pipeline' | 'lab' | 'landscape', Anchor> = {
  pipeline: { at: [-1, -0.4, 0], d: 84, dir: [0.12, 0.14, 1] },
  lab: { at: [2.2, 0.9, 0], d: 47, dir: [0.18, 0.14, 1] },
  landscape: { at: [0, -0.5, 0], d: 45, dir: [0.35, 0.75, 1] },
};
export const TRAIN_ANCHORS: Record<string, Anchor> = {
  ...Object.fromEntries(TRAIN_ORDER.map((id) => [id, { at: TRAIN_POS[id], d: 19 }])),
  ...Object.fromEntries(LAB_TERMS.map((id) => [id, TRAIN_HOME.lab])),
};
