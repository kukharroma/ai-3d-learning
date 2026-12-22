/** Двовимірні візуалізації обчислень, спільні для панелей Journey та Explore. */
import { LANG, percent, tr } from '../i18n/index.ts';
import { useEffect, useMemo, useState } from 'react';
import type { Distribution } from '../engine/sampling';
import { showToken, type Tokenizer } from '../engine/tokenizer';
import { attnCss, divergingCss } from '../three/palette';
import { cx } from './kit';

export const pct = (p: number) => (p >= 0.0995 ? percent((p * 100).toFixed(0)) : p >= 0.001 ? percent((p * 100).toFixed(1)) : p > 0 ? percent(LANG === 'en' ? '<0.1' : '<0,1') : '0');

/** Розподіл наступного токена: сіре — softmax без змін, колір — після температури, закреслені відсічено. */
export function DistBars({ dist, tok, picked, n = 8 }: { dist: Distribution; tok: Tokenizer; picked?: number; n?: number }) {
  const rows = dist.ranked.slice(0, n), extra = picked !== undefined && !rows.some((r) => r.id === picked) ? dist.ranked.filter((r) => r.id === picked) : [];
  return (
    <ul className="space-y-1.5">
      {[...rows, ...extra].map((c) => {
        const cut = !c.keptP;
        return (
          <li key={c.id} className="grid grid-cols-[88px_1fr_48px] items-center gap-2">
            <span className={cx('truncate font-mono text-xs', c.id === picked ? 'font-medium text-learn' : cut ? 'text-dim line-through' : 'text-ink')}>{showToken(tok.token(c.id))}</span>
            <span className="relative h-3 overflow-hidden rounded-sm bg-fill">
              <span className="absolute inset-y-0 left-0 bg-white/18 transition-[width] duration-200" style={{ width: `${c.base * 100}%` }} />
              <span className={cx('absolute inset-y-[3px] left-0 rounded-sm transition-[width] duration-200', c.id === picked ? 'bg-learn' : 'bg-data')} style={{ width: `${(cut ? c.tempered : c.final) * 100}%`, opacity: cut ? 0.25 : 1 }} />
            </span>
            <span className={cx('num text-right text-xs', cut ? 'text-dim' : 'text-ink')}>{cut ? '—' : pct(c.final)}</span>
          </li>
        );
      })}
      <li className="flex gap-4 pt-0.5 text-xs text-dim"><span className="flex items-center gap-1.5"><i className="h-2 w-3 rounded-sm bg-white/25" />{tr('softmax при T = 1')}</span><span className="flex items-center gap-1.5"><i className="h-1.5 w-3 rounded-sm bg-data" />{tr('після T, K, P')}</span></li>
    </ul>
  );
}

/** Смужка значень вектора. */
export function Strip({ data, n = 48, max }: { data: ArrayLike<number>; n?: number; max?: number }) {
  const mx = max ?? Math.max(1e-6, ...Array.from({ length: n }, (_, i) => Math.abs(data[i])));
  return <div className="flex h-5 overflow-hidden rounded" role="img" aria-label={tr`Перші ${n} значень вектора`}>{Array.from({ length: n }, (_, i) => <span key={i} title={data[i].toFixed(3)} className="flex-1" style={{ background: divergingCss(data[i] / mx) }} />)}</div>;
}

/** Матриця уваги з підписами. */
export function AttnGrid({ attn, T, total, head, labels, compact }: { attn: Float32Array; T: number; total: number; head: number; labels: string[]; compact?: boolean }) {
  const [hover, setHover] = useState<[number, number] | null>(null);
  const from = Math.max(0, T - 14), n = T - from;
  const at = (r: number, c: number) => attn[head * T * total + (r + from) * total + c + from];
  return (
    <div>
      <div className="grid gap-px" style={{ gridTemplateColumns: compact ? `repeat(${n}, 1fr)` : `72px repeat(${n}, 1fr)` }} onMouseLeave={() => setHover(null)}>
        {Array.from({ length: n }, (_, r) => [
          !compact && <span key={`l${r}`} className={cx('truncate pr-1.5 text-right font-mono text-[11px] leading-4', hover?.[0] === r ? 'text-ink' : 'text-dim')}>{labels[r + from]}</span>,
          ...Array.from({ length: n }, (_, c) => <span key={`${r}-${c}`} onMouseEnter={() => setHover([r, c])} className="aspect-square min-h-2 rounded-[2px]" style={{ background: c > r ? 'transparent' : attnCss(at(r, c)), outline: hover?.[0] === r && hover[1] === c ? '1px solid #fff' : undefined }} />),
        ])}
      </div>
      {!compact && <p className="mt-1.5 h-4 truncate text-xs text-dim">{hover && hover[1] <= hover[0] ? <><span className="font-mono text-ink">{labels[hover[0] + from]}</span> → <span className="font-mono text-ink">{labels[hover[1] + from]}</span>: {pct(at(...hover))}</> : tr('Рядок: хто дивиться. Стовпець: на кого.')}</p>}
    </div>
  );
}

/** Покрокове злиття BPE для одного слова. */
export function BpeSteps({ tok, text }: { tok: Tokenizer; text: string }) {
  const words = useMemo(() => text.trim().split(/\s+/).filter(Boolean).map((w, i) => (i ? ' ' : '') + w.replace(/[.,!?:;«»"()]+$/g, '')).filter((w) => w.trim()), [text]);
  const [w, setW] = useState(0);
  const word = words[Math.min(w, words.length - 1)] ?? '';
  const steps = useMemo(() => tok.traceWord(word), [tok, word]);
  const [at, setAt] = useState(0);
  useEffect(() => { setAt(0); }, [word]);
  useEffect(() => { if (at < steps.length - 1) { const t = setTimeout(() => setAt(at + 1), 650); return () => clearTimeout(t); } }, [at, steps]);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">{words.map((x, i) => <button key={i} type="button" onClick={() => setW(i)} className={cx('rounded px-1.5 py-0.5 font-mono text-xs', i === w ? 'bg-white/16 text-ink' : 'text-dim hover:text-ink')}>{x.trim()}</button>)}</div>
      <div className="flex min-h-8 flex-wrap gap-1">{steps[Math.min(at, steps.length - 1)].map((p, i) => <span key={i} className={cx('rounded-md border px-1.5 py-1 font-mono text-[13px]', p.length > 1 ? 'border-data/50 bg-data/12 text-ink' : 'border-line text-soft')}>{showToken(p)}</span>)}</div>
      <input type="range" aria-label={tr("Крок злиття")} min={0} max={steps.length - 1} value={Math.min(at, steps.length - 1)} onChange={(e) => setAt(Number(e.target.value))} style={{ '--fill': `${(at / Math.max(1, steps.length - 1)) * 100}%` } as React.CSSProperties} />
      <p className="text-xs text-dim">{at === 0 ? tr('Починаємо з окремих символів') : tr`Злиття ${Math.min(at, steps.length - 1)} з ${steps.length - 1}`}</p>
    </div>
  );
}

/** Годинники RoPE: чотири частоти для вибраної позиції. */
export function RopeDials({ T, headDim, base, labels }: { T: number; headDim: number; base: number; labels: string[] }) {
  const [pos, setPos] = useState(T - 1);
  const p = Math.min(pos, T - 1);
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-4 gap-2">
        {[0, 2, 5, 9].map((pair) => {
          const a = p / base ** ((2 * pair) / headDim);
          return (
            <figure key={pair} className="text-center">
              <svg viewBox="-12 -12 24 24" className="w-full"><circle r="10" fill="none" stroke="rgb(150 165 255 / .2)" /><line x2="10" stroke="rgb(150 165 255 / .35)" strokeWidth=".7" /><line x2={10 * Math.cos(a)} y2={-10 * Math.sin(a)} stroke="#5cd6ff" strokeWidth="1.6" strokeLinecap="round" /><circle cx={10 * Math.cos(a)} cy={-10 * Math.sin(a)} r="1.7" fill="#5cd6ff" /></svg>
              <figcaption className="text-xs text-dim">{tr('пара ')}{pair + 1}<br /><span className="num text-soft">{a.toFixed(2)}{tr(' рад')}</span></figcaption>
            </figure>
          );
        })}
      </div>
      <input type="range" aria-label={tr("Позиція токена")} min={0} max={T - 1} value={p} onChange={(e) => setPos(Number(e.target.value))} style={{ '--fill': `${(p / Math.max(1, T - 1)) * 100}%` } as React.CSSProperties} />
      <p className="text-xs text-dim">{tr('Позиція ')}{p}: <span className="font-mono text-ink">{labels[p]}</span></p>
    </div>
  );
}

/** Простий лінійний графік кількох рядів. */
export function LineChart({ series, height = 120, log, xLabel, yLabel, marker }: { series: { name: string; color: string; pts: [number, number][] }[]; height?: number; log?: boolean; xLabel?: string; yLabel?: string; marker?: number }) {
  const W = 300, H = height, P = { l: 34, r: 8, t: 8, b: 20 };
  const all = series.flatMap((s) => s.pts).filter((p) => Number.isFinite(p[1]));
  if (all.length < 2) return <div className="grid place-items-center rounded-lg bg-fill text-xs text-dim" style={{ height }}>{tr('Дані з’являться після запуску')}</div>;
  const f = (y: number) => (log ? Math.log10(Math.max(1e-4, y)) : y);
  const x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0]), x0 + 1);
  const lo = Math.min(...all.map((p) => f(p[1])), log ? Infinity : 0), hi = Math.max(...all.map((p) => f(p[1])), lo + 1e-3);
  const X = (x: number) => P.l + ((x - x0) / (x1 - x0)) * (W - P.l - P.r), Y = (y: number) => P.t + (1 - (f(y) - lo) / (hi - lo)) * (H - P.t - P.b);
  const ticks = [0, 0.5, 1].map((k) => lo + (hi - lo) * k), show = (t: number) => { const v = log ? 10 ** t : t; return v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2); };
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={series.map((s) => s.name).join(', ')}>
        {ticks.map((t) => { const y = P.t + (1 - (t - lo) / (hi - lo)) * (H - P.t - P.b); return <g key={t}><line x1={P.l} x2={W - P.r} y1={y} y2={y} stroke="rgb(150 165 255 / .13)" /><text x={P.l - 5} y={y + 3.5} textAnchor="end" fontSize="10" fill="#7f88a8" className="num">{show(t)}</text></g>; })}
        {marker !== undefined && <line x1={X(marker)} x2={X(marker)} y1={P.t} y2={H - P.b} stroke="#fff" strokeOpacity=".5" strokeDasharray="2 3" />}
        {series.map((s) => <path key={s.name} d={s.pts.filter((p) => Number.isFinite(p[1])).map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('')} fill="none" stroke={s.color} strokeWidth="1.8" strokeLinejoin="round" />)}
        <text x={W - P.r} y={H - 5} textAnchor="end" fontSize="10" fill="#7f88a8">{xLabel}</text><text x={P.l} y={H - 5} fontSize="10" fill="#7f88a8" className="num">{x0}</text>
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-soft">{series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><i className="h-0.5 w-3.5" style={{ background: s.color }} />{s.name}</span>)}{yLabel && <span className="text-dim">{yLabel}</span>}</figcaption>
    </figure>
  );
}
