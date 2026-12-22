import type { Anchor } from '../../three/camera';

export const COL = 1.75;
export const LAYER_H = 3;
/** Останній токен завжди стоїть тут; попередні йдуть ліворуч */
export const LAST_X = 9;
export const VISIBLE = 14;
export const DIST_X = 16;

export const GEN_HOME: Anchor = { at: [5.6, 6.4, 0], d: 56, dir: [0.22, 0.16, 1] };
export const GEN_ANCHORS: Record<string, Anchor> = {
  sampling: { at: [DIST_X + 5, 6, 0], d: 26 }, temperature: { at: [DIST_X + 5, 6, 0], d: 26 }, 'top-k': { at: [DIST_X + 5, 6, 0], d: 26 }, 'top-p': { at: [DIST_X + 5, 6, 0], d: 26 },
  'kv-cache': { at: [0, 6, 0], d: 27, dir: [0.6, 0.3, 1] }, autoregressive: GEN_HOME, response: { at: [4, 9, 0], d: 52 },
};
