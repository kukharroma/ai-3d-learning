import { tr } from '../../i18n/index.ts';
import { useEffect } from 'react';
import type { Activation, DatasetKind, Diagnosis, Optimizer } from '../../engine/mlp';
import { descend, type OptName } from '../../engine/optim';
import { TERM_BY_ID } from '../../content/registry';
import { useApp } from '../../store/app';
import { useTransport } from '../../store/transport';
import { Button, cx, Group, IconButton, Lab, Segmented, Slider, Stat, Truth } from '../../ui/kit';
import { LineChart, pct } from '../../ui/viz';
import { PRESETS, useLab } from './lab';
import { OPT } from './LandscapeWorld';
import { TRAIN_ORDER } from './layout';
import { MiniLab } from './minilabs';
import { RACE_STEPS, useTraining, type TrainView } from './store';

const VIEWS: { value: TrainView; label: string }[] = [{ value: 'pipeline', label: tr('Конвеєр') }, { value: 'lab', label: tr('Мережа') }, { value: 'landscape', label: tr('Ландшафт') }];
const Views = () => { const { view, setView } = useTraining(); return <Segmented small label={tr("Вид")} value={view} onChange={setView} options={VIEWS} />; };
const Terms = ({ ids }: { ids: string[] }) => { const open = useApp((s) => s.openTerm); return <div className="flex flex-wrap gap-1.5">{ids.map((id) => <Button key={id} className="h-7 px-2.5 text-xs" onClick={() => open(id)}>{TERM_BY_ID[id].title}</Button>)}</div>; };

function PipelineHud() {
  const { explore } = useApp(), step = explore.steps.training ?? 0, id = explore.selected && TRAIN_ORDER.includes(explore.selected) ? explore.selected : TRAIN_ORDER[step], open = useApp((s) => s.openTerm);
  return (
    <Lab title="Training Pipeline" width={336} footer={<Button tone="quiet" className="-ml-3" onClick={() => open(id)}>{tr('Стаття про ')}{TERM_BY_ID[id].title}</Button>}>
      <Views />
      <h3 className="text-[15px] font-semibold">{TERM_BY_ID[id].title}<span className="block text-xs font-normal text-dim">{TERM_BY_ID[id].sub}{tr(', етап ')}{TRAIN_ORDER.indexOf(id) + 1}{tr(' з ')}{TRAIN_ORDER.length}</span></h3>
      <MiniLab key={id} id={id} />
    </Lab>
  );
}

const DIAG: Record<Diagnosis, [string, string, string]> = {
  start: [tr('Початок навчання'), tr('Ваги випадкові, мережа вгадує.'), 'text-soft'],
  learning: [tr('Мережа навчається'), tr('Loss ще змінюється. Дай їй час.'), 'text-data'],
  good: [tr('Добре узагальнює'), tr('Train і validation loss низькі та близькі.'), 'text-learn'],
  underfit: ['Underfitting', tr('Обидва loss високі: бракує нейронів, кроків або learning rate.'), 'text-warn'],
  overfit: ['Overfitting', tr('Validation loss виріс, хоча train падає: мережа запам’ятовує точки.'), 'text-err'],
  diverged: [tr('Навчання розбіглося'), tr('Кроки завеликі. Зменш learning rate.'), 'text-err'],
};
const lrs = [0.0003, 0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1, 3], sizes = [1, 4, 8, 16, 32, 64, 160];
const near = (list: number[], v: number) => list.reduce((b, x, i) => (Math.abs(Math.log(x / v)) < Math.abs(Math.log(list[b] / v)) ? i : b), 0);

function LabHud() {
  const s = useLab(), { cfg, configure } = s, last = s.hist[s.hist.length - 1], [title, hint, tone] = DIAG[s.diag];
  const setLayer = (i: number, d: number) => configure({ hidden: cfg.hidden.map((n, k) => (k === i ? Math.max(1, Math.min(10, n + d)) : n)) });
  const setT = useTransport((x) => x.set);
  useEffect(() => {
    setT({
      title: tr`Епоха ${s.epoch}, крок ${s.step}`, text: `${title}. ${hint}`, playing: s.playing, nextLabel: tr('Наступний batch'),
      toggle: () => useLab.getState().set({ playing: !useLab.getState().playing }), next: () => useLab.getState().stepBatch(), prev: () => useLab.getState().reset(),
    });
  }, [s.epoch, s.step, s.playing, title, hint, setT]);
  useEffect(() => () => { setT(null); useLab.getState().set({ playing: false }); }, [setT]);
  const acc = { t: s.net.evaluate(s.train).acc, v: s.net.evaluate(s.val).acc };
  return (
    <Lab title={tr("Лабораторія мережі")} width={336}>
      <Views />
      <Group title={tr("Готові експерименти")}>
        <div className="flex flex-wrap gap-1.5">{PRESETS.map((p) => <Button key={p.id} className="h-7 px-2.5 text-xs" tone={s.preset === p.id ? 'solid' : 'ghost'} onClick={() => { configure(p.cfg, p.id); s.set({ playing: true }); }}>{p.title}</Button>)}</div>
        <p className="text-xs leading-snug text-dim">{PRESETS.find((p) => p.id === s.preset)?.hint ?? tr('Власні налаштування. Будь-яка зміна починає навчання спочатку.')}</p>
      </Group>
      <div><strong className={cx('text-[15px] font-semibold', tone)}>{title}</strong><p className="text-[13px] leading-snug text-soft">{hint}</p></div>
      <LineChart height={130} xLabel={tr("епоха")} yLabel="loss" series={[{ name: 'train', color: '#4ef0a8', pts: s.hist.map((h) => [h.epoch, Math.min(h.train, 3)]) }, { name: 'validation', color: '#ffc857', pts: s.hist.map((h) => [h.epoch, Math.min(h.val, 3)]) }]} />
      <div className="grid grid-cols-3 gap-2"><Stat label="Train" value={last.train.toFixed(3)} tone="learn" /><Stat label="Validation" value={last.val.toFixed(3)} tone="warn" /><Stat label={tr("‖градієнт‖")} value={s.gradNorm.toFixed(3)} /><Stat label={tr("Точність train")} value={pct(acc.t)} /><Stat label={tr("Точність val")} value={pct(acc.v)} /><Stat label={tr("Параметрів")} value={String(s.net.paramCount)} /></div>
      <Segmented small label={tr("Зв’язки")} value={s.show} onChange={(show) => s.set({ show })} options={[{ value: 'weights', label: tr('Ваги') }, { value: 'gradients', label: tr('Градієнти') }]} />
      <Group title={tr("Навчання")}>
        <Slider label="Learning rate" value={near(lrs, cfg.lr)} min={0} max={lrs.length - 1} onChange={(i) => configure({ lr: lrs[i] })} format={(i) => String(lrs[i])} />
        <Slider label="Batch size" value={near(sizes, cfg.batch)} min={0} max={sizes.length - 1} onChange={(i) => configure({ batch: sizes[i] })} format={(i) => tr`${sizes[i]} (${Math.ceil(cfg.n / sizes[i])} кроків на епоху)`} />
        <Segmented<Optimizer> small label={tr("Оптимізатор")} value={cfg.optimizer} onChange={(optimizer) => configure({ optimizer })} options={[{ value: 'sgd', label: 'SGD' }, { value: 'momentum', label: 'Momentum' }, { value: 'adamw', label: 'AdamW' }]} />
        <Slider label="Weight decay" value={cfg.wd} min={0} max={0.3} step={0.01} onChange={(wd) => configure({ wd })} format={(v) => v.toFixed(2)} />
      </Group>
      <Group title={tr("Архітектура")}>
        {cfg.hidden.map((n, i) => <div key={i} className="flex items-center justify-between text-[13px]"><span className="text-soft">{tr('Шар ')}{i + 1}</span><span className="flex items-center gap-1"><IconButton icon="minus" label={tr`Менше нейронів у шарі ${i + 1}`} onClick={() => setLayer(i, -1)} disabled={n <= 1} /><b className="num w-6 text-center font-medium">{n}</b><IconButton icon="plus" label={tr`Більше нейронів у шарі ${i + 1}`} onClick={() => setLayer(i, 1)} disabled={n >= 10} /></span></div>)}
        <div className="flex gap-1.5"><Button className="h-7 text-xs" disabled={cfg.hidden.length >= 3} onClick={() => configure({ hidden: [...cfg.hidden, 4] })}>{tr('Додати шар')}</Button><Button className="h-7 text-xs" disabled={cfg.hidden.length <= 1} onClick={() => configure({ hidden: cfg.hidden.slice(0, -1) })}>{tr('Прибрати шар')}</Button></div>
        <Segmented<Activation> small label={tr("Активація")} value={cfg.act} onChange={(act) => configure({ act })} options={[{ value: 'tanh', label: 'tanh' }, { value: 'relu', label: 'ReLU' }, { value: 'sigmoid', label: 'sigmoid' }]} />
      </Group>
      <Group title={tr("Дані")}>
        <Segmented<DatasetKind> small label={tr("Датасет")} value={cfg.dataset} onChange={(dataset) => configure({ dataset })} options={[{ value: 'circles', label: tr('Кола') }, { value: 'xor', label: 'XOR' }, { value: 'moons', label: tr('Місяці') }, { value: 'spiral', label: tr('Спіраль') }]} />
        <Slider label={tr("Точок для навчання")} value={cfg.n} min={12} max={300} step={4} onChange={(n) => configure({ n })} />
        <Slider label={tr("Шум")} value={cfg.noise} min={0} max={0.4} step={0.02} onChange={(noise) => configure({ noise })} format={(v) => v.toFixed(2)} />
      </Group>
      <Terms ids={['epoch', 'batch-size', 'learning-rate', 'overfitting', 'underfitting', 'backprop']} />
      <Truth kind="real">{tr('Прямий прохід, backpropagation і оптимізатор рахуються у твоєму браузері.')}</Truth>
    </Lab>
  );
}

function LandscapeHud() {
  const { lr, at, racing, shown, start, set } = useTraining(), setT = useTransport((x) => x.set);
  useEffect(() => {
    setT({
      title: tr`Крок ${at} з ${RACE_STEPS}`, text: tr('Три оптимізатори спускаються з однієї точки. Клацни на поверхні, щоб змінити старт.'), playing: racing, nextLabel: tr('Наступний крок'),
      toggle: () => { const s = useTraining.getState(); set({ racing: !s.racing, at: s.at >= RACE_STEPS ? 0 : s.at }); }, next: () => set({ racing: false, at: Math.min(RACE_STEPS, useTraining.getState().at + 1) }), prev: () => set({ racing: false, at: Math.max(0, useTraining.getState().at - 1) }),
    });
  }, [at, racing, set, setT]);
  useEffect(() => () => { setT(null); useTraining.getState().set({ racing: false }); }, [setT]);
  return (
    <Lab title={tr("Ландшафт loss")}>
      <Views />
      <p className="text-[13px] leading-snug text-soft">{tr('Дві осі — дві ваги, висота — loss. Градієнт показує найкрутіший підйом, оптимізатор іде в інший бік.')}</p>
      <Slider label="Learning rate" value={lr} min={0.02} max={1.2} step={0.02} onChange={(v) => set({ lr: v, at: 0, racing: true })} format={(v) => v.toFixed(2)} />
      <ul className="space-y-2">{(Object.keys(OPT) as OptName[]).map((id) => {
        const r = descend(id, start, lr, RACE_STEPS), i = Math.min(at, r.path.length - 1), on = shown.includes(id);
        return <li key={id}><button type="button" aria-pressed={on} onClick={() => set({ shown: on ? shown.filter((x) => x !== id) : [...shown, id] })} className={cx('flex w-full items-center gap-2 rounded-lg bg-fill px-3 py-2 text-left text-[13px]', !on && 'opacity-40')}><i className="size-2 rounded-full" style={{ background: OPT[id].color }} />{OPT[id].title}<span className="num ml-auto">{r.diverged && i === r.path.length - 1 ? tr('розбігся') : `loss ${r.path[i].loss.toFixed(3)}`}</span></button></li>;
      })}</ul>
      <div className="flex gap-2"><Button onClick={() => set({ start: [-2.8, 2.2], lr: 0.1, at: 0, racing: true })}>{tr('Пастка для SGD')}</Button><Button onClick={() => set({ lr: 1.1, at: 0, racing: true })}>{tr('Завеликий LR')}</Button></div>
      <Terms ids={['gradient-descent', 'adamw', 'learning-rate']} />
      <Truth kind="sim">{tr('Справжня LLM має мільярди осей, намалювати таке неможливо. Поверхня вигадана, а кроки SGD, Momentum і AdamW пораховано за їхніми формулами.')}</Truth>
    </Lab>
  );
}

export function TrainingHud() {
  const view = useTraining((s) => s.view);
  return view === 'lab' ? <LabHud /> : view === 'landscape' ? <LandscapeHud /> : <PipelineHud />;
}
