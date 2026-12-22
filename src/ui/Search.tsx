import { tr } from '../i18n/index.ts';
import { motion } from 'framer-motion';
import { useMemo, useRef, useState, useEffect } from 'react';
import { TERMS } from '../content/registry';
import { SCENES, useApp } from '../store/app';
import { cx } from './kit';

const norm = (s: string) => s.toLowerCase().replace(/[’'`]/g, '');

export function Search() {
  const { openTerm, set } = useApp();
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const hits = useMemo(() => {
    const n = norm(q.trim());
    if (!n) return TERMS;
    const score = (t: (typeof TERMS)[number]) => {
      const title = norm(t.title), rest = norm(`${t.sub} ${t.aliases ?? ''}`);
      return title.startsWith(n) ? 0 : rest.split(' ').some((w) => w.startsWith(n)) ? 1 : title.includes(n) ? 2 : rest.includes(n) ? 3 : 9;
    };
    return TERMS.map((t) => [score(t), t] as const).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).map(([, t]) => t);
  }, [q]);
  useEffect(() => { list.current?.children[at]?.scrollIntoView({ block: 'nearest' }); }, [at]);
  const close = () => set({ search: false });
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={close} className="pointer-events-auto absolute inset-0 z-30 flex justify-center bg-black/55 pt-[12vh]">
      <div role="dialog" aria-label={tr("Пошук термінів")} onClick={(e) => e.stopPropagation()} className="panel flex h-fit max-h-[60vh] w-[560px] max-w-[92vw] flex-col">
        <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} placeholder={tr("Термін українською або англійською")}
          onKeyDown={(e) => {
            if (e.key === 'Escape') close();
            if (e.key === 'ArrowDown') { e.preventDefault(); setAt((i) => Math.min(hits.length - 1, i + 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, i - 1)); }
            if (e.key === 'Enter' && hits[at]) openTerm(hits[at].id);
          }}
          className="h-13 w-full bg-transparent px-5 text-base outline-none placeholder:text-dim" />
        <ul ref={list} className="scroll border-t border-line p-1.5">
          {hits.map((t, i) => (
            <li key={t.id}>
              <button type="button" onMouseEnter={() => setAt(i)} onClick={() => openTerm(t.id)} className={cx('flex w-full items-baseline gap-3 rounded-lg px-3.5 py-2 text-left', i === at && 'bg-fill')}>
                <span className="font-medium">{t.title}</span><span className="min-w-0 flex-1 truncate text-[13px] text-dim">{t.sub}</span>
                <span className="shrink-0 text-xs text-dim">{SCENES.find((s) => s.id === t.scene)?.title}</span>
              </button>
            </li>
          ))}
          {!hits.length && <li className="px-3.5 py-6 text-center text-dim">{tr('Нічого не знайдено. Спробуй іншу назву або абревіатуру.')}</li>}
        </ul>
      </div>
    </motion.div>
  );
}
