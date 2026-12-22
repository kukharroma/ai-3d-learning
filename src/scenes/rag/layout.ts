import type { Anchor } from '../../three/camera';

export const SPACE_R = 11;
export const DOCS_X = -27;
export const OUT_X = 25;

const near = (x: number, y: number, d: number): Anchor => ({ at: [x, y, 0], d });
export const RAG_HOME: Anchor = { at: [0, -1, 0], d: 78, dir: [0.12, 0.14, 1] };
export const RAG_ANCHORS: Record<string, Anchor> = {
  rag: RAG_HOME, 'embedding-model': near(-14, 0, 38), 'vector-space': near(0, 0, 38), cosine: near(0, -7, 42), 'vector-db': near(0, 0, 40), chunking: near(DOCS_X + 2, 0, 38), indexing: near(0, 0, 38),
  'semantic-search': near(0, 0, 38), retrieval: near(6, 0, 46), reranking: near(OUT_X - 2, 6, 30), augmentation: near(OUT_X, 1, 32), 'rag-generation': near(OUT_X, -5, 32),
};
