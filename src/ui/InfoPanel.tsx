import { tr } from '../i18n/index.ts';
import { motion } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import { ARTICLES } from '../content';
import { TERM_BY_ID } from '../content/registry';
import type { Level } from '../content/types';
import { stageForTerm } from '../journey/stages';
import { useJourney } from '../journey/store';
import { SCENES, useApp } from '../store/app';
import { Button, Code, IconButton, Rich, Segmented, Tex, useInset } from './kit';

export const LEVELS: { value: Level; label: string }[] = [
  { value: 'beginner', label: 'Beginner' }, { value: 'engineer', label: 'Engineer' }, { value: 'deep', label: 'Deep Dive' },
];

function Section({ title, children, collapsed }: { title: string; children: ReactNode; collapsed?: boolean }) {
  const [open, setOpen] = useState(!collapsed);
  return (
    <section>
      <h3 className="mb-1.5">
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between text-left text-[13px] font-semibold text-ink">
          {title}<span className="text-dim">{open ? '−' : '+'}</span>
        </button>
      </h3>
      {open && <div className="text-soft">{children}</div>}
    </section>
  );
}

/** Бокова панель: десять запитань про компонент на трьох рівнях деталізації. */
export function InfoPanel({ id, onClose }: { id: string; onClose: () => void }) {
  const ref = useInset<HTMLElement>('right');
  const { level, mode, set, openTerm, setMode, setFrame } = useApp();
  const term = TERM_BY_ID[id], a = ARTICLES[id];
  const stage = stageForTerm(id);
  const simple = level === 'beginner';
  const goJourney = () => {
    const frame = useJourney.getState().frameOf(stage!.id);
    setFrame(frame);
    setMode('journey');
  };
  const goExplore = () => { setMode('explore'); openTerm(id); };

  return (
    <motion.aside ref={ref} key="info" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
      aria-label={tr`Про компонент ${term.title}`} className="info panel pointer-events-auto absolute top-[68px] right-3 bottom-3 z-20 flex w-[400px] max-w-[calc(100vw-24px)] flex-col max-[820px]:top-auto max-[820px]:left-3 max-[820px]:h-[54vh] max-[820px]:w-auto">
      <header className="space-y-3 border-b border-line px-5 pt-4 pb-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl leading-tight font-semibold">{term.title}</h2>
            <p className="mt-0.5 text-[13px] text-dim">{term.sub}</p>
          </div>
          <IconButton icon="close" label={tr("Закрити панель")} onClick={onClose} className="-mt-1 -mr-2" />
        </div>
        <Segmented label={tr("Рівень деталізації")} value={level} options={LEVELS} onChange={(v) => set({ level: v })} />
      </header>
      <div key={id} className="scroll flex-1 space-y-5 px-5 py-4">
        {a ? (
          <>
            <Section title={tr("Що це таке?")}><Rich text={a.what[level]} className="text-[15px] text-ink" /></Section>
            <Section title={tr("Навіщо це потрібно?")}><Rich text={a.why} /></Section>
            <Section title={tr("Як це працює?")}><Rich text={a.how[level]} /></Section>
            <Section title={tr("Вхідні та вихідні дані")}>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
                <dt className="text-data">{tr('Вхід')}</dt><dd><Rich text={a.io.in} /></dd>
                <dt className="text-learn">{tr('Вихід')}</dt><dd><Rich text={a.io.out} /></dd>
              </dl>
            </Section>
            <Section title={tr("Як пов’язано з іншими компонентами?")}>
              <ul className="space-y-1.5">
                {a.related.map((r) => (
                  <li key={r.id}><button type="button" onClick={() => openTerm(r.id)} className="font-medium text-data hover:text-white hover:underline">{TERM_BY_ID[r.id].title}</button> — <Rich text={r.how} className="inline [&>p]:inline" /></li>
                ))}
              </ul>
            </Section>
            <Section title={tr("Простий приклад")}><Rich text={a.example} /></Section>
            {a.formula && (
              <Section title={tr("Математична формула")} collapsed={simple} key={`f${simple}`}>
                <div className="rounded-lg border border-line bg-black/25 px-3 py-2.5 text-ink"><Tex tex={a.formula.tex} block /></div>
                <Rich text={a.formula.note} className="mt-2 text-[13px]" />
              </Section>
            )}
            <Section title={tr("Приклад реалізації")} collapsed={simple} key={`c${simple}`}><Code src={a.code.src} lang={a.code.lang} /></Section>
            <Section title={tr("Аналогія з Backend Engineering")}><Rich text={a.analogy} /></Section>
            <Section title={tr("Що станеться, якщо прибрати цей компонент?")}><Rich text={a.without} /></Section>
          </>
        ) : <p className="text-dim">{tr('Статті для цього терміна ще немає.')}</p>}
      </div>
      <footer className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3">
        {mode === 'explore' && stage && <Button onClick={goJourney}>{tr('Показати в Journey')}</Button>}
        {mode === 'journey' && <Button onClick={goExplore}>{tr('Дослідити в Explore')}</Button>}
        <span className="text-xs text-dim">{tr('Сцена: ')}{SCENES.find((s) => s.id === term.scene)?.title}</span>
      </footer>
    </motion.aside>
  );
}
