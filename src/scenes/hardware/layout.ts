import { tr } from '../../i18n/index.ts';
import type { Anchor, V3 } from '../../three/camera';

export type Zone = 'server' | 'matmul' | 'cluster' | 'serving' | 'memory';
export const ZONES: { id: Zone; label: string; at: V3; d: number; dir?: V3 }[] = [
  { id: 'server', label: tr('Сервер'), at: [0, 0, 0], d: 58, dir: [0.2, 0.28, 1] },
  { id: 'matmul', label: 'MatMul', at: [0, 45.4, 0], d: 44, dir: [0.08, 0.1, 1] },
  { id: 'cluster', label: tr('Кластер'), at: [62, 0.4, 0], d: 51, dir: [0.16, 0.2, 1] },
  { id: 'serving', label: tr('Інференс'), at: [-63, 0.5, 0], d: 50, dir: [0.1, 0.12, 1] },
  { id: 'memory', label: tr('Пам’ять'), at: [0, -44.6, 0], d: 53, dir: [0.08, 0.1, 1] },
];
export const ZONE_BY_ID = Object.fromEntries(ZONES.map((z) => [z.id, z])) as Record<Zone, (typeof ZONES)[number]>;

const near = (x: number, y: number, d: number, dir?: V3): Anchor => ({ at: [x, y, 0], d, dir });
export const HW_HOME: Anchor = ZONE_BY_ID.server;
/** Зона, в якій живе термін */
export const TERM_ZONE: Record<string, Zone> = {
  cpu: 'server', gpu: 'server', vram: 'server', ram: 'server', cuda: 'server', 'tensor-cores': 'matmul', matmul: 'matmul',
  'distributed-training': 'cluster', 'data-parallel': 'cluster', 'tensor-parallel': 'cluster', 'model-sharding': 'cluster', 'inference-server': 'serving', batching: 'serving', 'number-formats': 'memory',
};
export const HW_ANCHORS: Record<string, Anchor> = {
  cpu: near(-11, 5, 30), ram: near(-11, -4, 30), gpu: near(9.5, 0, 40, [0.3, 0.28, 1]), vram: near(9.5, 0, 36, [0.42, 0.22, 1]), cuda: near(-4, 3, 40), 'tensor-cores': ZONE_BY_ID.matmul, matmul: ZONE_BY_ID.matmul,
  'distributed-training': ZONE_BY_ID.cluster, 'data-parallel': ZONE_BY_ID.cluster, 'tensor-parallel': ZONE_BY_ID.cluster, 'model-sharding': ZONE_BY_ID.cluster,
  'inference-server': ZONE_BY_ID.serving, batching: ZONE_BY_ID.serving, 'number-formats': ZONE_BY_ID.memory,
};
