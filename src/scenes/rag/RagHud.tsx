import { tr } from '../../i18n/index.ts';
import { useMemo, useState } from 'react';
import { cosine } from '../../engine/embedder';
import { buildPrompt, RELEVANCE_THRESHOLD } from '../../engine/rag';
import { useApp } from '../../store/app';
import { useModels } from '../../store/models';
import { runRag, useRag } from '../../store/rag';
import { Bar, Button, cx, Group, Lab, Slider, Stat, Toggle, Truth } from '../../ui/kit';
import { LAST_STEP, useRagView } from './useRagView';

const EXAMPLES = [tr('Чому сервіс не може підключитися до бази?'), tr('Як повернути гроші за покупку?'), tr('Де випити кави?'), tr('Скільки днів відпустки?'), tr('Як відкотити реліз?'), tr('Рецепт борщу')];

function Compare() {
  const e = useModels((s) => s.models!.embedder), [a, setA] = useState(tr('кіт')), [b, setB] = useState(tr('собака'));
  const { c, known } = useMemo(() => { const x = e.embed(a), y = e.embed(b); return { c: cosine(x.vec, y.vec), known: x.norm > 0 && y.norm > 0 }; }, [e, a, b]);
  const cls = 'h-8 w-full min-w-0 rounded-lg border border-line bg-black/30 px-2.5 text-[13px]';
  return (
    <Group title={tr("Порівняти два тексти")}>
      <div className="grid grid-cols-2 gap-2"><input aria-label={tr("Перший текст")} value={a} maxLength={60} onChange={(x) => setA(x.target.value)} className={cls} /><input aria-label={tr("Другий текст")} value={b} maxLength={60} onChange={(x) => setB(x.target.value)} className={cls} /></div>
      {known ? <div className="flex items-center gap-3"><Bar value={Math.max(0, c)} color={c > 0.45 ? 'var(--color-learn)' : 'var(--color-data)'} /><span className="num shrink-0 text-[13px]">cos {c.toFixed(2)}, {(Math.acos(Math.max(-1, Math.min(1, c))) * 57.2958).toFixed(0)}°</span></div> : <p className="text-xs text-warn">{tr('Одне зі слів моделі невідоме.')}</p>}
      <div className="flex flex-wrap gap-1.5">{[[tr('кіт'), tr('борщ')], [tr('оплата'), tr('гроші')], [tr('база даних'), 'PostgreSQL'], [tr('реліз'), tr('деплой')]].map(([x, y]) => <button key={x} type="button" className="rounded-md bg-fill px-2 py-1 text-xs text-soft hover:text-ink" onClick={() => { setA(x); setB(y); }}>{x} / {y}</button>)}</div>
    </Group>
  );
}

export function RagHud() {
  const cfg = useRag(), v = useRagView(), m = useModels((s) => s.models), { setStep, openTerm } = useApp(), [text, setText] = useState(cfg.query), [prompt, showPrompt] = useState(false);
  const { query, chunkSize, overlap, cells, topK, useRerank } = cfg;
  // Еталон: повний перебір без індексу
  const exact = useMemo(() => (m ? runRag(m.embedder, { query, chunkSize, overlap, cells, topK, useRerank, nprobe: cells }) : null), [m, query, chunkSize, overlap, cells, topK, useRerank]);
  const [last, setLast] = useState(query);
  if (last !== query) { setLast(query); setText(query); }
  if (!v || !exact) return null;
  const { r, near } = v, ask = (q: string) => { if (!q.trim()) return; cfg.set({ query: q.trim() }); setStep('rag', LAST_STEP); };
  const recall = exact.found.hits.length ? exact.found.hits.filter((h) => r.found.hits.some((x) => x.chunk.id === h.chunk.id)).length / exact.found.hits.length : 1;
  return (
    <Lab title={tr("Семантичний пошук")} width={336}>
      <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="flex gap-2"><input aria-label={tr("Запит до бази знань")} value={text} maxLength={160} onChange={(e) => setText(e.target.value)} className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-black/30 px-3 text-sm" /><Button type="submit" tone="solid" className="h-9">{tr('Знайти')}</Button></form>
      <div className="flex flex-wrap gap-1.5">{EXAMPLES.map((q) => <button key={q} type="button" onClick={() => ask(q)} className={cx('rounded-md px-2 py-1 text-xs', q === query ? 'bg-white/16 text-ink' : 'bg-fill text-soft hover:text-ink')}>{q}</button>)}</div>
      <Group title={tr("Знайдені фрагменти")}>
        {!r.known ? <p className="text-[13px] text-warn">{tr('Моделі невідоме жодне слово запиту.')}</p> : (
          <ul className="space-y-2">{r.found.hits.map((h) => {
            const f = r.final.findIndex((x) => x.chunk.id === h.chunk.id);
            return <li key={h.chunk.id} className="rounded-lg bg-fill px-2.5 py-2 text-xs"><div className="flex items-center justify-between gap-2"><b className="truncate font-medium">{h.chunk.title}</b><span className={cx('num shrink-0', h.score >= 0.45 ? 'text-learn' : 'text-dim')}>{h.score.toFixed(2)}</span></div><p className="line-clamp-2 text-dim">{h.chunk.text}</p>{f >= 0 && r.relevant && <span className="text-warn">{tr('у промпті, місце ')}{f + 1}</span>}</li>;
          })}</ul>
        )}
        {r.known && !r.relevant && <p className="text-xs text-warn">{tr('Найкращий збіг нижчий за поріг ')}{RELEVANCE_THRESHOLD}{tr('. Система чесно каже, що відповіді немає.')}</p>}
      </Group>
      <Group title={tr("Відповідь")}><p className="rounded-lg bg-black/30 px-3 py-2 text-[13px]">{r.answer.length ? r.answer.map((a, i) => <span key={i}>{a.text} <sup className="text-warn">[{a.source}]</sup> </span>) : tr('У базі знань немає відповіді на це запитання.')}</p>
        <Button tone="quiet" className="-ml-3 h-7 text-xs" onClick={() => showPrompt(!prompt)}>{prompt ? tr('Сховати промпт') : tr('Показати весь промпт')}</Button>
        {prompt && <pre className="scroll max-h-56 overflow-auto rounded-lg border border-line bg-black/35 p-2.5 font-mono text-[11px] leading-relaxed whitespace-pre-wrap text-soft">{buildPrompt(query, r.relevant ? r.final : [])}</pre>}
      </Group>
      <Group title={tr("Індексування")}>
        <Slider label={tr("Розмір фрагмента")} value={chunkSize} min={8} max={60} step={2} onChange={(x) => cfg.set({ chunkSize: x, overlap: Math.min(overlap, x - 2) })} format={(x) => tr`${x} слів`} />
        <Slider label={tr("Перекриття")} value={overlap} min={0} max={Math.min(20, chunkSize - 2)} onChange={(x) => cfg.set({ overlap: x })} format={(x) => tr`${x} слів`} />
        <Slider label={tr("Комірок IVF")} value={cells} min={2} max={10} onChange={(x) => cfg.set({ cells: x, nprobe: Math.min(cfg.nprobe, x) })} />
      </Group>
      <Group title={tr("Пошук")}>
        <Slider label={tr("Комірок переглянути (nprobe)")} value={cfg.nprobe} min={1} max={cells} onChange={(x) => cfg.set({ nprobe: x })} />
        <Slider label={tr("Top-K кандидатів")} value={topK} min={1} max={10} onChange={(x) => cfg.set({ topK: x })} />
        <Toggle label="Reranking" value={useRerank} onChange={(x) => cfg.set({ useRerank: x })} />
        <div className="grid grid-cols-2 gap-3"><Stat label={tr("Порівнянь векторів")} value={tr`${r.found.comparisons} з ${r.chunks.length + cells}`} tone="data" /><Stat label={tr("Збіг із повним перебором")} value={`${Math.round(recall * 100)} %`} tone={recall < 1 ? 'warn' : 'learn'} /></div>
      </Group>
      {near.length > 0 && <Group title={tr("Найближчі слова")}><ul className="space-y-1">{near.map(({ w, cos }) => <li key={w.text} className="grid grid-cols-[110px_1fr_36px] items-center gap-2 text-xs"><span className="truncate" style={{ color: w.color }}>{w.text}</span><Bar value={cos} color={w.color} /><span className="num text-right">{cos.toFixed(2)}</span></li>)}</ul></Group>}
      <Compare />
      <div className="flex flex-wrap gap-1.5">{([['vector-db', 'Vector DB'], ['cosine', 'Cosine'], ['embedding-model', 'Embedding Model'], ['reranking', 'Reranking']] as const).map(([id, t]) => <Button key={id} className="h-7 px-2.5 text-xs" onClick={() => openTerm(id)}>{t}</Button>)}</div>
      <Truth kind="real">{tr('Ембединги рахує маленька модель на 32 виміри, навчена для цього застосунку. Карта у 3D — це t-SNE: сусіди на ній справжні, а відстані між далекими групами нічого не означають. Точну подібність показує cos.')}</Truth>
      <Truth kind="sim">{tr('Відповідь складено з речень документів. Справжня LLM сформулювала б її своїми словами.')}</Truth>
    </Lab>
  );
}
