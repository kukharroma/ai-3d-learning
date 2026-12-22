import { LANG } from '../i18n/lang.ts';
import { SEMANTICS_EN } from './data/semantics.en.ts';
import { SEMANTICS_UK } from './data/semantics.uk.ts';

/**
 * Дані для навчання маленької моделі ембедингів.
 * Кластер → рядки близьких слів. Цільова подібність: той самий рядок > той самий кластер > та сама група > решта.
 * «/» розділяє словоформи та синоніми.
 */
export interface Cluster { id: string; group: string; name: string; color: string; rows: string[][] }
export interface SemanticData {
  clusters: Record<string, { name: string; rows: string }>;
  /** Навчальні запити: текст і мітки кластерів через пробіл */
  queries: [text: string, tags: string][];
  /** Контрольні запити: у навчанні не беруть участі, лише в оцінюванні */
  evalQueries: { text: string; doc: string }[];
}

const DATA = LANG === 'en' ? SEMANTICS_EN : SEMANTICS_UK;
const rows = (s: string): string[][] => s.trim().split('\n').map((l) => l.split(',').map((w) => w.trim()).filter(Boolean));

export const CLUSTERS: Cluster[] = [
  ['animals', 'nature', '#7ee787'],
  ['food', 'nature', '#ffd166'],
  ['weather', 'nature', '#9be7ff'],
  ['transport', 'daily', '#ffb086'],
  ['emotions', 'daily', '#ff8fb1'],
  ['database', 'tech', '#4cc9f0'],
  ['cache', 'tech', '#4cc9f0'],
  ['messaging', 'tech', '#5e9bff'],
  ['infra', 'tech', '#5e9bff'],
  ['security', 'tech', '#a78bfa'],
  ['network', 'tech', '#a78bfa'],
  ['java', 'tech', '#4cc9f0'],
  ['incident', 'tech', '#ff6b81'],
  ['ai', 'tech', '#c77dff'],
  ['payments', 'business', '#34d399'],
  ['orders', 'business', '#34d399'],
  ['hr', 'business', '#2dd4bf'],
].map(([id, group, color]) => ({ id, group, color, name: DATA.clusters[id].name, rows: rows(DATA.clusters[id].rows) }));

export const CLUSTER_BY_ID: Record<string, Cluster> = Object.fromEntries(CLUSTERS.map((c) => [c.id, c]));
export const QUERIES: { text: string; tags: string[] }[] = DATA.queries.map(([text, tags]) => ({ text, tags: tags.split(' ') }));
export const EVAL_QUERIES = DATA.evalQueries;
