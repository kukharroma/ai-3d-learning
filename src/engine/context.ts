import { tr } from '../i18n/index.ts';
/** Модель контекстного вікна: сегменти, ліміт, стратегії переповнення. Розміри в токенах умовні. */
export type SegmentKind = 'system' | 'developer' | 'user' | 'assistant' | 'docs' | 'tool' | 'summary' | 'memory';
export interface Segment { id: number; kind: SegmentKind; label: string; tokens: number }
export type Strategy = 'error' | 'truncate' | 'compact';

export const PINNED: ReadonlySet<SegmentKind> = new Set(['system', 'developer']);
const COMPACTION_RATIO = 0.12;

export interface FitResult {
  kept: Segment[];
  dropped: Segment[];     // викинуто обрізанням
  compacted: Segment[];   // замінено підсумком
  summary: Segment | null;
  used: number;
  budget: number;         // вікно мінус резерв на відповідь
  overflow: number;       // на скільки запит перевищив би ліміт без стратегії
  error: boolean;
}

const sum = (s: Segment[]) => s.reduce((n, x) => n + x.tokens, 0);

export function fitContext(segments: Segment[], window: number, reserve: number, strategy: Strategy): FitResult {
  const budget = Math.max(0, window - reserve);
  const raw = sum(segments);
  const base = { dropped: [], compacted: [], summary: null, budget, overflow: Math.max(0, raw - budget) };
  if (raw <= budget) return { ...base, kept: segments, used: raw, error: false };
  if (strategy === 'error') return { ...base, kept: segments, used: raw, error: true };

  const pinned = segments.filter((s) => PINNED.has(s.kind));
  const rest = segments.filter((s) => !PINNED.has(s.kind));
  if (strategy === 'truncate') {
    const dropped: Segment[] = [];
    // Останнє повідомлення не викидаємо: без нього немає запитання
    while (rest.length > 1 && sum(pinned) + sum(rest) > budget) dropped.push(rest.shift()!);
    const kept = [...pinned, ...rest];
    return { ...base, dropped, kept, used: sum(kept), error: sum(kept) > budget };
  }
  // Compaction: стискаємо найстаріше, доки не звільниться чверть бюджету — інакше стискати довелося б на кожному ході
  const target = budget * 0.75;
  const compacted: Segment[] = [];
  const summaryOf = () => Math.max(1, Math.round(sum(compacted) * COMPACTION_RATIO));
  while (rest.length > 1 && sum(pinned) + sum(rest) + (compacted.length ? summaryOf() : 0) > target) compacted.push(rest.shift()!);
  const summary: Segment = { id: -1, kind: 'summary', label: tr`Підсумок ${compacted.length} сегментів`, tokens: summaryOf() };
  const kept = [...pinned, summary, ...rest];
  return { ...base, compacted, summary, kept, used: sum(kept), error: sum(kept) > budget };
}

/** Модель не має стану: на кожному ході клієнт надсилає всю історію. Сума вхідних токенів за n ходів. */
export function cumulativeInput(turns: number[]): number {
  let ctx = 0, total = 0;
  for (const t of turns) { ctx += t; total += ctx; }
  return total;
}
