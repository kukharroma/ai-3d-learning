import { tr } from '../../i18n/index.ts';
import type { Anchor, V3 } from '../../three/camera';
import type { Tone } from '../../three/palette';
import type { Glyph } from '../atlas/levels';

export interface AgentNode { id: string; label: string; sub: string; term: string; pos: V3; r: number; tone: Tone; glyph: Glyph }
const n = (id: string, label: string, sub: string, term: string, pos: V3, r: number, tone: Tone, glyph: Glyph): AgentNode => ({ id, label, sub, term, pos, r, tone, glyph });

export const AGENT_NODES: AgentNode[] = [
  n('user', tr('Користувач'), tr('ставить мету'), 'prompt', [-24, 4, 0], 1.4, 'soft', 'orb'),
  n('guard', 'Guardrails', tr('перевіряє вхід і дії'), 'guardrails', [-16, 4, 0], 1.5, 'err', 'loop'),
  n('orch', 'Orchestrator', tr('цикл агента'), 'orchestrator', [-6, 4, 0], 2.4, 'attn', 'net'),
  n('llm', 'LLM', tr('вирішує, що далі'), 'llm', [-6, 14, 0], 2.2, 'data', 'chain'),
  n('planner', 'Planner', tr('список кроків'), 'planner', [-16, 12.5, 0], 1.5, 'attn', 'chain'),
  n('memory', 'Memory', tr('нотатки між сесіями'), 'agent-memory', [-16, -5, 0], 1.5, 'warn', 'grid'),
  n('rag', 'RAG', tr('пошук за змістом'), 'rag', [-9, -11, 0], 1.4, 'data', 'cloud'),
  n('vdb', 'Vector Database', tr('індекс документів'), 'vector-db', [-17.5, -13.5, 0], 1.3, 'data', 'grid'),
  n('mcp', 'MCP', tr('спільний протокол'), 'mcp', [6, 4, 0], 1.7, 'learn', 'cube'),
  n('tools', 'Tools', tr('реєстр інструментів'), 'tools', [6, 13, 0], 1.5, 'learn', 'cube'),
  n('fs', 'File System', tr('читання і запис файлів'), 'tools', [17, 14, 0], 1.3, 'learn', 'stack'),
  n('code', 'Code Execution', 'sandbox: mvn test', 'code-execution', [20, 7, 0], 1.5, 'learn', 'bars'),
  n('api', 'APIs', tr('Git, Jira, реєстри'), 'apis', [20, -0.5, 0], 1.3, 'learn', 'chain'),
  n('browser', 'Browser', tr('документація в мережі'), 'browser', [16, -7, 0], 1.3, 'learn', 'grid'),
  n('human', 'Human-in-the-loop', tr('схвалює ризикове'), 'hitl', [-6, -4.5, 0], 1.4, 'warn', 'orb'),
  n('multi', 'Multi-Agent', tr('субагент-рецензент'), 'multi-agent', [5, -11, 0], 1.6, 'attn', 'net'),
];
export const AGENT_BY_ID: Record<string, AgentNode> = Object.fromEntries(AGENT_NODES.map((x) => [x.id, x]));
export const AGENT_EDGES: [string, string][] = [
  ['user', 'guard'], ['guard', 'orch'], ['orch', 'llm'], ['planner', 'orch'], ['orch', 'memory'], ['orch', 'rag'], ['rag', 'vdb'], ['orch', 'mcp'], ['orch', 'tools'], ['tools', 'fs'], ['tools', 'code'], ['mcp', 'api'], ['mcp', 'browser'], ['orch', 'human'], ['orch', 'multi'],
];
export const AGENT_HOME: Anchor = { at: [3, 2.5, 0], d: 76, dir: [0.1, 0.12, 1] };
export const AGENT_ANCHORS: Record<string, Anchor> = {
  ...Object.fromEntries(AGENT_NODES.map((x) => [x.term, { at: x.pos, d: 32 }])),
  tools: { at: [6, 13, 0], d: 34 }, 'function-calling': { at: [0, 9, 0], d: 38 },
};
/** Кадр, у який влазить увесь шлях даних кроку разом із підписами та панелями поруч */
export function beatAnchor(path: string[]): Anchor {
  const ps = path.map((id) => AGENT_BY_ID[id].pos), wide = path.includes('code') ? 38 : path.includes('fs') ? 34 : path.includes('planner') ? -29 : null;
  const xs = [...ps.map((p) => p[0]), ...(wide === null ? [] : [wide])], ys = ps.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { at: [(x0 + x1) / 2, (y0 + y1) / 2, 0], d: Math.min(76, Math.max(40, (x1 - x0 + 14) * 1.15, (y1 - y0 + 12) * 1.75)), dir: [0.12, 0.13, 1] };
}
