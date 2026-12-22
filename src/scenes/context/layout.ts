import type { Anchor, V3 } from '../../three/camera';

/** Труба контексту: ширина TUBE_W = увесь ліміт вікна */
export const TUBE_W = 40;
export const TUBE_H = 5;
export const POS = { tube: [0, 4, 0], weights: [-15, 16.5, -2], llm: [0, 16.5, 0], ltm: [-8, -9.5, 0], docs: [8, -9.5, 0], answer: [15, 16.5, 0] } satisfies Record<string, V3>;

const near = (x: number, y: number, d: number): Anchor => ({ at: [x, y, 0], d, dir: [0.13, 0.14, 1] });
export const CTX_HOME: Anchor = { at: [0, 4, 0], d: 66, dir: [0.14, 0.16, 1] };
export const CTX_ANCHORS: Record<string, Anchor> = {
  // Труба завжди ціла в кадрі: крок лише трохи зміщує погляд
  'context-window': near(0, 5, 62), 'system-prompt': near(-4, 5, 52), 'developer-instructions': near(-4, 5, 52), 'user-messages': near(-3, 5, 54), 'assistant-messages': near(-3, 5, 54), history: near(-2, 5, 54),
  'retrieved-docs': near(0, 2, 58), 'tool-results': near(0, 4, 56), 'input-tokens': near(0, 5, 56), 'output-tokens': near(6, 8, 50), truncation: near(1, 4, 60), compaction: near(0, 4, 56),
  'short-term-memory': near(0, 4, 56), 'long-term-memory': near(-2, 0, 56),
};
