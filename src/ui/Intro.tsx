import { tr } from '../i18n/index.ts';
import { motion } from 'framer-motion';
import { SCENES, useApp } from '../store/app';
import { TERMS } from '../content/registry';
import { useModels } from '../store/models';
import { Button } from './kit';

export function Intro() {
  const { set, setMode, visited, setScene } = useApp();
  const { models, error, load } = useModels();
  const go = (mode: 'explore' | 'journey') => { setMode(mode); set({ intro: false }); };
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="scroll pointer-events-auto absolute inset-0 top-14 z-20 bg-[radial-gradient(ellipse_at_30%_50%,rgb(5_6_12/.96),rgb(5_6_12/.72)_75%)]">
      <div className="mx-auto flex min-h-full max-w-[1080px] flex-col justify-center gap-10 px-6 py-10 sm:px-10">
        <div>
          <h1 className="text-[clamp(44px,8vw,92px)] leading-[0.98] font-semibold tracking-[-0.035em]">Inside AI</h1>
          <p className="mt-4 max-w-[34em] text-lg leading-relaxed text-soft">{tr('Повний шлях штучного інтелекту зсередини: від сирих даних і навчання мережі до автономного агента. У браузері працює справжній маленький Transformer, а спрощені місця підписано.')}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {([
            ['explore', 'Explore Mode', tr('Вільна тривимірна карта. Наближай будь-який вузол, доки не дійдеш від поняття AI до одного множення матриць.'), tr('Досліджувати карту')],
            ['journey', 'Journey Mode', tr('Введи запит і пройди за ним крізь усю систему. Камера супроводжує дані, timeline дозволяє зупинитись будь-де.'), tr('Почати подорож')],
          ] as const).map(([mode, title, text, cta]) => (
            <section key={mode} className="panel flex flex-col items-start gap-3 p-6">
              <h2 className="text-xl font-semibold">{title}</h2><p className="flex-1 text-soft">{text}</p>
              <Button tone={mode === 'journey' ? 'solid' : 'ghost'} onClick={() => go(mode)} disabled={!models} className="h-10 px-5 text-sm">{cta}</Button>
            </section>
          ))}
        </div>
        <nav aria-label={tr("Маршрут навчання")}>
          <h2 className="mb-2 text-[13px] font-medium text-soft">{tr('Рекомендований маршрут')}</h2>
          <ol className="flex flex-wrap gap-1.5">{SCENES.map((s, i) => <li key={s.id}><Button tone="quiet" className="bg-fill/60" onClick={() => { setScene(s.id); set({ intro: false }); }}><span className="num text-dim">{i + 1}</span>{s.title}</Button></li>)}</ol>
          <p className="mt-3 text-[13px] text-dim">
            {error ? <span className="text-err">{tr('Не вдалося завантажити моделі: ')}{error}. <button type="button" className="underline" onClick={() => void load()}>{tr('Спробувати ще раз')}</button></span>
              : !models ? tr('Завантажую локальні моделі…') : tr`Переглянуто термінів: ${visited.length} з ${TERMS.length}. Прогрес зберігається в цьому браузері.`}
          </p>
        </nav>
      </div>
    </motion.div>
  );
}
