import { tr } from '../i18n/index.ts';
import { create } from 'zustand';
import katex from 'katex';
import { useEffect, useMemo, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { useApp, type Insets } from '../store/app';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/* ---------- Кнопки ---------- */
export function Button({ tone = 'ghost', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: 'ghost' | 'solid' | 'quiet' }) {
  return <button type="button" {...p} className={cx(
    'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 h-8 text-[13px] font-medium whitespace-nowrap transition-colors disabled:opacity-35',
    tone === 'solid' && 'bg-data text-void hover:bg-white',
    tone === 'ghost' && 'bg-fill text-ink hover:bg-white/14',
    tone === 'quiet' && 'text-soft hover:text-ink hover:bg-fill',
    className)} />;
}

export function Icon({ d, size = 16, fill = false }: { d: string; size?: number; fill?: boolean }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke={fill ? 'none' : 'currentColor'} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
}
export const ICONS = {
  fold: 'M15 6l-6 6 6 6', unfold: 'M9 6l6 6-6 6',
  play: 'M7 4.5v15l12.5-7.5z', pause: 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z', next: 'M9 5l7 7-7 7', prev: 'M15 5l-7 7 7 7',
  plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', reset: 'M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  search: 'M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4', close: 'M6 6l12 12M18 6L6 18', left: 'M4 12h16M10 6l-6 6 6 6', right: 'M20 12H4M14 6l6 6-6 6',
  up: 'M12 20V4M6 10l6-6 6 6', down: 'M12 4v16M6 14l6 6 6-6', dice: 'M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01',
  turnL: 'M9 7l-5 5 5 5M4 12h9a7 7 0 0 1 7 7', turnR: 'M15 7l5 5-5 5M20 12h-9a7 7 0 0 0-7 7',
};

export function IconButton({ icon, label, active, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: keyof typeof ICONS; label: string; active?: boolean }) {
  return <button type="button" title={label} aria-label={label} {...p} className={cx(
    'inline-flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors disabled:opacity-30', active ? 'bg-white/14 text-ink' : 'text-soft hover:bg-fill hover:text-ink', className)}>
    <Icon d={ICONS[icon]} fill={icon === 'play' || icon === 'pause'} />
  </button>;
}

export function Segmented<T extends string | number>({ value, options, onChange, label, small }: { value: T; options: { value: T; label: string; title?: string }[]; onChange: (v: T) => void; label: string; small?: boolean }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex max-w-full gap-0.5 rounded-[10px] bg-fill p-0.5">
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} title={o.title} onClick={() => onChange(o.value)}
          className={cx('flex-1 rounded-lg font-medium whitespace-nowrap transition-colors', small ? 'h-6 px-2 text-xs' : 'h-7 px-3 text-[13px] max-[430px]:px-2', o.value === value ? 'bg-white/16 text-ink' : 'text-dim hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Slider({ label, value, min, max, step = 1, onChange, format = String, hint }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string; hint?: string }) {
  return (
    <label className="block">
      <span className="flex justify-between text-[13px]"><span className="text-soft">{label}</span><span className="num text-ink">{format(value)}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties} />
      {hint && <span className="block text-xs leading-snug text-dim">{hint}</span>}
    </label>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={value} onClick={() => onChange(!value)} className="flex w-full items-center justify-between gap-3 text-left text-[13px] text-soft hover:text-ink">
      {label}
      <span className={cx('h-[18px] w-8 shrink-0 rounded-full p-0.5 transition-colors', value ? 'bg-learn' : 'bg-white/16')}><span className={cx('block size-3.5 rounded-full bg-white transition-transform', value && 'translate-x-3.5')} /></span>
    </button>
  );
}

/** Позначка чесності: реальне обчислення чи спрощена симуляція. */
export function Truth({ kind, children }: { kind: 'real' | 'sim'; children: ReactNode }) {
  return (
    <p className="flex gap-2 text-xs leading-snug text-dim">
      <span className={cx('mt-[5px] size-1.5 shrink-0 rounded-full', kind === 'real' ? 'bg-learn' : 'bg-warn')} />
      <span><b className={cx('font-medium', kind === 'real' ? 'text-learn' : 'text-warn')}>{kind === 'real' ? tr('Реальні обчислення.') : tr('Спрощена симуляція.')}</b> {children}</span>
    </p>
  );
}

export function Stat({ label, value, tone }: { label: string; value: string; tone?: 'data' | 'attn' | 'learn' | 'warn' | 'err' }) {
  const color = { data: 'text-data', attn: 'text-attn', learn: 'text-learn', warn: 'text-warn', err: 'text-err' };
  return <div className="min-w-0"><div className="truncate text-xs text-dim">{label}</div><div className={cx('num truncate text-[15px] font-medium', tone && color[tone])}>{value}</div></div>;
}

/* ---------- Текст, формули, код ---------- */
export function Tex({ tex, block }: { tex: string; block?: boolean }) {
  const html = useMemo(() => katex.renderToString(tex, { displayMode: block, throwOnError: false, strict: false }), [tex, block]);
  return <span className={block ? 'block' : undefined} dangerouslySetInnerHTML={{ __html: html }} />;
}

function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`|\$[^$]+\$)/g).map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <b key={i} className="font-semibold text-ink">{p.slice(2, -2)}</b>;
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={i} className="rounded bg-fill px-1 py-px font-mono text-[0.9em] text-data">{p.slice(1, -1)}</code>;
    if (p.startsWith('$') && p.endsWith('$') && p.length > 2) return <Tex key={i} tex={p.slice(1, -1)} />;
    return p;
  });
}

/** Легка розмітка статей: **жирний**, `код`, $tex$, абзаци та списки. */
export function Rich({ text, className }: { text: string; className?: string }) {
  const blocks = useMemo(() => {
    const out: { list: boolean; lines: string[] }[] = [];
    for (const raw of text.split('\n')) {
      const line = raw.trim(), list = line.startsWith('- '), last = out[out.length - 1];
      if (!line) continue;
      if (list && last?.list) last.lines.push(line.slice(2));
      else out.push({ list, lines: [list ? line.slice(2) : line] });
    }
    return out;
  }, [text]);
  return (
    <div className={cx('space-y-2', className)}>
      {blocks.map((b, i) => b.list
        ? <ul key={i} className="space-y-1.5">{b.lines.map((l, j) => <li key={j} className="relative pl-3.5 before:absolute before:left-0 before:top-[0.65em] before:size-1 before:rounded-full before:bg-data">{inline(l)}</li>)}</ul>
        : <p key={i}>{inline(b.lines[0])}</p>)}
    </div>
  );
}

const KEYWORDS = {
  java: 'abstract|boolean|break|case|catch|class|continue|default|do|double|else|enum|extends|final|finally|float|for|if|implements|import|int|interface|long|new|null|package|private|protected|public|record|return|sealed|static|super|switch|this|throw|throws|true|false|try|var|void|while|yield|byte|short|char',
  python: 'and|as|assert|async|await|break|class|continue|def|del|elif|else|except|False|finally|for|from|if|import|in|is|lambda|None|not|or|pass|raise|return|True|try|while|with|yield|self',
};
const TOKEN = {
  java: new RegExp(`(//.*|/\\*[\\s\\S]*?\\*/|"""[\\s\\S]*?"""|"(?:\\\\.|[^"\\\\])*"|'(?:\\\\.|[^'\\\\])*')|\\b(${KEYWORDS.java})\\b|(@\\w+)|\\b(\\d[\\d_.]*[fFdLe\\d-]*)\\b`, 'g'),
  python: new RegExp(`(#.*|"""[\\s\\S]*?"""|f?"(?:\\\\.|[^"\\\\])*"|f?'(?:\\\\.|[^'\\\\])*')|\\b(${KEYWORDS.python})\\b|(@[\\w.]+)|\\b(\\d[\\d_.e-]*)\\b`, 'g'),
};
export function Code({ src, lang }: { src: string; lang: 'java' | 'python' }) {
  const nodes = useMemo(() => {
    const out: ReactNode[] = [];
    let at = 0;
    for (const m of src.matchAll(TOKEN[lang])) {
      if (m.index > at) out.push(src.slice(at, m.index));
      const cls = m[1] ? (/^(\/\/|\/\*|#)/.test(m[1]) ? 'text-dim' : 'text-learn') : m[2] ? 'text-attn' : m[3] ? 'text-warn' : 'text-data';
      out.push(<span key={m.index} className={cls}>{m[0]}</span>);
      at = m.index + m[0].length;
    }
    out.push(src.slice(at));
    return out;
  }, [src, lang]);
  return (
    <figure className="overflow-hidden rounded-lg border border-line bg-black/35">
      <pre className="scroll overflow-x-auto p-3 font-mono text-xs leading-relaxed text-soft"><code>{nodes}</code></pre>
      <figcaption className="border-t border-line px-3 py-1 text-xs text-dim">{lang === 'java' ? 'Java' : 'Python'}</figcaption>
    </figure>
  );
}

/* ---------- Панелі ---------- */
/** Повідомляє камері, скільки місця займає панель, щоб сцена лишалась у центрі вільної ділянки. */
export function useInset<T extends HTMLElement>(side: keyof Insets, pad = 16) {
  const ref = useRef<T>(null);
  const setInset = useApp((s) => s.setInset);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      // offset* не враховує transform, тож анімація появи панелі не псує вимір
      if (side !== 'bottom') {
        // На вузькому екрані ліва панель лежить поверх сцени, а стаття стає нижньою шторкою
        const narrow = innerWidth < NARROW;
        if (side === 'right') setInset({ sheet: narrow ? innerHeight - el.offsetTop : 0 });
        if (narrow) { setInset({ [side]: 0 }); return; }
      }
      const v = side === 'left' ? el.offsetLeft + el.offsetWidth : side === 'right' ? innerWidth - el.offsetLeft : innerHeight - el.offsetTop;
      setInset({ [side]: Math.round(v + pad) });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    addEventListener('resize', measure);
    measure();
    return () => { ro.disconnect(); removeEventListener('resize', measure); setInset(side === 'right' ? { right: 0, sheet: 0 } : { [side]: 0 }); };
  }, [side, pad, setInset]);
  return ref;
}

const NARROW = 820;
export const usePanels = create<{ lab: boolean; toggle: () => void }>((set) => ({ lab: typeof innerWidth === 'undefined' || innerWidth >= NARROW, toggle: () => set((s) => ({ lab: !s.lab })) }));

/** Ліва панель керування сценою. Згортається, щоб звільнити місце сцені. */
export function Lab({ title, children, footer, width = 316 }: { title: string; children: ReactNode; footer?: ReactNode; width?: number }) {
  const ref = useInset<HTMLElement>('left'), { lab: open, toggle } = usePanels();
  return (
    <section ref={ref} aria-label={title} style={{ width: open ? width : 'auto' }} className="lab panel pointer-events-auto absolute top-[68px] left-[72px] flex max-h-[calc(100%-172px)] max-w-[calc(100vw-84px)] flex-col">
      <header className="flex items-center justify-between gap-2 py-1.5 pr-1.5 pl-4"><h2 className="text-[15px] font-semibold">{title}</h2><IconButton icon={open ? 'fold' : 'unfold'} label={open ? tr('Згорнути панель (P)') : tr('Розгорнути панель (P)')} aria-expanded={open} onClick={toggle} /></header>
      {/* Згорнута панель лишається змонтованою: її стан і програвач працюють далі */}
      <div hidden={!open} className="scroll min-h-0 flex-1 space-y-4 px-4 pb-4">{children}</div>
      {footer && open && <div className="border-t border-line px-4 py-2.5">{footer}</div>}
    </section>
  );
}

export function Group({ title, children }: { title?: string; children: ReactNode }) {
  return <div className="space-y-2">{title && <h3 className="text-[13px] font-medium text-soft">{title}</h3>}{children}</div>;
}

/** Горизонтальна смужка значення. */
export function Bar({ value, color = 'var(--color-data)', dim, height = 6 }: { value: number; color?: string; dim?: boolean; height?: number }) {
  return <div className="w-full overflow-hidden rounded-full bg-fill" style={{ height }}><div className="h-full rounded-full transition-[width] duration-300" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color, opacity: dim ? 0.25 : 1 }} /></div>;
}
