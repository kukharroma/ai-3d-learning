/** Міні-лабораторії етапів навчання. Усе, що можна порахувати в браузері, рахується по-справжньому. */
import { LANG, tr } from '../../i18n/index.ts';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CORPUS } from '../../engine/corpus';
import { ALL_RULES, cleanDoc, deduplicate, packBlocks, RAW_DOCS, type CleanRules } from '../../engine/dataprep';
import { GPT } from '../../engine/gpt';
import { quantize } from '../../engine/memory';
import { descend } from '../../engine/optim';
import { createRng, gaussian } from '../../engine/rng';
import { showToken, Tokenizer } from '../../engine/tokenizer';
import { useApp } from '../../store/app';
import { type Models, useModels } from '../../store/models';
import { generate, useRun } from '../../store/run';
import { Bar, Button, cx, Group, Segmented, Slider, Stat, Tex, Toggle, Truth } from '../../ui/kit';
import { LineChart, pct } from '../../ui/viz';
import { useTraining } from './store';

const Note = ({ children }: { children: ReactNode }) => <p className="text-[13px] leading-snug text-soft">{children}</p>;
const f2 = (x: number) => x.toFixed(2).replace('-', '−'), f3 = (x: number) => x.toFixed(3).replace('-', '−');
const Row = ({ label, value, bar, color, w = 'grid-cols-[96px_1fr_52px]' }: { label: ReactNode; value: string; bar: number; color?: string; w?: string }) => (
  <li className={cx('grid items-center gap-2 text-xs', w)}><span className="truncate text-soft">{label}</span><Bar value={bar} color={color} /><span className="num text-right">{value}</span></li>
);

/* ---------- Дані ---------- */
function usePrepared(rules: CleanRules, threshold: number) {
  return useMemo(() => {
    const cleaned = RAW_DOCS.map((d) => cleanDoc(d, rules)), alive = cleaned.filter((d) => !d.dropped);
    return { cleaned, alive, ...deduplicate(alive, (d) => d.clean, threshold) };
  }, [rules, threshold]);
}
function DataCollection() {
  const by = new Map<string, number>();
  for (const d of RAW_DOCS) by.set(d.source, (by.get(d.source) ?? 0) + 1);
  return (
    <>
      <Note>{tr('Навчальний «інтернет» із ')}{RAW_DOCS.length}{tr(' документів. У ньому є корисне, реклама, копії та персональні дані. Цей самий набір пройде наступні три етапи.')}</Note>
      <ul className="space-y-1.5">{[...by].map(([k, n]) => <Row key={k} label={k} value={String(n)} bar={n / 6} />)}</ul>
      <ul className="space-y-1.5">{RAW_DOCS.map((d) => <li key={d.id} className="truncate rounded-md bg-fill px-2 py-1 font-mono text-xs text-soft" title={d.text}>{d.text}</li>)}</ul>
    </>
  );
}
const RULES: [keyof CleanRules, string][] = [['html', tr('Прибрати HTML і рекламу')], ['pii', tr('Маскувати персональні дані')], ['length', tr('Відкинути закороткі')], ['spam', tr('Відкинути спам і шум')], ['language', tr('Лише українська та код')]];
function DataCleaning() {
  const [rules, set] = useState(ALL_RULES), { cleaned, alive } = usePrepared(rules, 1.01);
  return (
    <>
      <div className="space-y-2">{RULES.map(([k, t]) => <Toggle key={k} label={t} value={rules[k]} onChange={(v) => set({ ...rules, [k]: v })} />)}</div>
      <Stat label={tr("Лишилось документів")} value={tr`${alive.length} з ${cleaned.length}`} tone="learn" />
      <ul className="space-y-1.5">{cleaned.map((d) => (
        <li key={d.id} className={cx('rounded-md px-2 py-1.5 text-xs', d.dropped ? 'bg-err/10' : 'bg-fill')}>
          <span className={cx('line-clamp-2 font-mono', d.dropped ? 'text-dim line-through' : 'text-soft')}>{d.clean}</span>
          {(d.dropped || d.edits.length > 0) && <span className={d.dropped ? 'text-err' : 'text-learn'}>{d.dropped ?? d.edits.join(', ')}</span>}
        </li>
      ))}</ul>
      <Truth kind="real">{tr('Фільтри справді працюють над цим текстом. У production до них додають класифікатори якості та токсичності.')}</Truth>
    </>
  );
}
function Dedup() {
  const [th, set] = useState(0.7), { alive, kept, pairs } = usePrepared(ALL_RULES, th);
  return (
    <>
      <Slider label={tr("Поріг подібності")} value={th} min={0.3} max={1} step={0.05} onChange={set} format={f2} hint={tr("Частка спільних п’ятисимвольних шматків (Jaccard)")} />
      <Stat label={tr("Після дедуплікації")} value={tr`${kept.length} з ${alive.length}`} tone="learn" />
      <ul className="space-y-2">{pairs.map((p) => (
        <li key={`${p.a.id}-${p.b.id}`} className="space-y-1 rounded-md bg-fill px-2 py-1.5 text-xs">
          <p className="line-clamp-2 text-soft">{p.a.clean}</p><p className={cx('line-clamp-2', p.removed ? 'text-dim line-through' : 'text-soft')}>{p.b.clean}</p>
          <ul><Row label={p.removed ? tr('копія') : tr('різні')} value={f2(p.sim)} bar={p.sim} color={p.removed ? 'var(--color-err)' : 'var(--color-learn)'} /></ul>
        </li>
      ))}</ul>
      <Truth kind="real">{tr('Порівнюються всі пари. На мільярдах документів замість цього використовують MinHash і LSH.')}</Truth>
    </>
  );
}
function DatasetPrep({ m }: { m: Models }) {
  const [block, setBlock] = useState(32), [pack, setPack] = useState(true), { kept } = usePrepared(ALL_RULES, 0.7);
  const { blocks, waste } = useMemo(() => packBlocks(kept.map((d) => m.tok.encode(d.clean)), block, m.tok.id('<eos>'), m.tok.id('<pad>'), pack), [kept, m, block, pack]);
  const eos = m.tok.id('<eos>'), pad = m.tok.id('<pad>'), valN = Math.max(1, Math.round(blocks.length * 0.15));
  return (
    <>
      <Slider label={tr("Довжина блоку")} value={block} min={16} max={96} step={16} onChange={setBlock} format={(v) => tr`${v} токенів`} />
      <Toggle label={tr("Пакувати кілька текстів в один блок")} value={pack} onChange={setPack} />
      <div className="grid grid-cols-2 gap-3"><Stat label={tr("Блоків")} value={String(blocks.length)} /><Stat label={tr("Змарновано на <pad>")} value={pct(waste)} tone={waste > 0.2 ? 'err' : 'learn'} /></div>
      <div className="space-y-1">{blocks.map((b, i) => <div key={i} className="flex h-3 overflow-hidden rounded-sm" title={i >= blocks.length - valN ? 'validation' : 'train'}>{b.map((t, j) => <span key={j} className="flex-1" style={{ background: t === pad ? 'rgb(150 165 255 / .08)' : t === eos ? '#ff6b8b' : i >= blocks.length - valN ? `rgb(255 200 87 / ${0.45 + (t % 7) * 0.08})` : `rgb(92 214 255 / ${0.4 + (t % 7) * 0.08})` }} />)}</div>)}</div>
      <p className="flex flex-wrap gap-x-4 text-xs text-dim"><span className="text-data">train</span><span className="text-warn">validation</span><span className="text-err">{'<eos>'}{tr(': межа документа')}</span></p>
      <Truth kind="real">{tr('Очищені документи закодовано токенізатором міні-GPT.')}</Truth>
    </>
  );
}
function TokenizerLab({ m }: { m: Models }) {
  const all = m.tok.merges, [k, setK] = useState(80), [text, setText] = useState(tr('Нейронна мережа розпізнає токени'));
  const tok = useMemo(() => new Tokenizer({ vocab: m.tok.vocab, merges: all.slice(0, k) }), [m, all, k]);
  const ids = tok.encode(text), chars = [...text].length;
  return (
    <>
      <input aria-label={tr("Текст для токенізації")} value={text} maxLength={80} onChange={(e) => setText(e.target.value)} className="h-9 w-full rounded-lg border border-line bg-black/30 px-3 text-sm" />
      <Slider label={tr("Вивчено злиттів")} value={k} min={0} max={all.length} onChange={setK} format={(v) => tr`${v} з ${all.length}`} />
      <div className="flex flex-wrap gap-1">{ids.map((id, i) => <span key={i} className="rounded-md border border-data/40 bg-data/10 px-1.5 py-0.5 font-mono text-[13px]">{showToken(tok.token(id))}</span>)}</div>
      <div className="grid grid-cols-2 gap-3"><Stat label={tr("Токенів")} value={String(ids.length)} tone="data" /><Stat label={tr("Символів на токен")} value={f2(chars / Math.max(1, ids.length))} /></div>
      <Group title={tr("Останні вивчені злиття")}><ol className="space-y-1 font-mono text-xs text-soft">{all.slice(Math.max(0, k - 5), k).reverse().map(([a, b], i) => <li key={i} className="flex justify-between"><span>{showToken(a)} + {showToken(b)}</span><span className="text-ink">{showToken(a + b)}</span></li>)}</ol></Group>
      <Truth kind="real">{tr('Це правила, які BPE вивчив на корпусі міні-GPT.')}</Truth>
    </>
  );
}

/* ---------- Pre-training ---------- */
function ParamInit() {
  const [k, setK] = useState(1), N = 64, L = 12;
  const std = useMemo(() => {
    const rng = createRng(3);
    let x = Float64Array.from({ length: N }, () => gaussian(rng));
    return Array.from({ length: L }, () => {
      const y = new Float64Array(N);
      for (let j = 0; j < N; j++) { let s = 0; for (let i = 0; i < N; i++) s += x[i] * gaussian(rng) * (k / Math.sqrt(N)); y[j] = Math.tanh(s); }
      x = y;
      return Math.sqrt(y.reduce((a, b) => a + b * b, 0) / N);
    });
  }, [k]);
  const end = std[L - 1];
  return (
    <>
      <Segmented small label={tr("Масштаб ваг")} value={k} onChange={setK} options={[{ value: 0.5, label: tr('Замалий') }, { value: 1, label: 'Xavier' }, { value: 4, label: tr('Завеликий') }]} />
      <Group title={tr("Розмір сигналу після кожного шару")}><div className="flex h-24 items-end gap-1">{std.map((s, i) => <span key={i} title={f3(s)} className="flex-1 rounded-t-sm" style={{ height: `${Math.max(1, Math.min(1, s) * 100)}%`, background: s < 0.03 ? '#ff6b8b' : s > 0.85 ? '#ffc857' : '#5cd6ff' }} />)}</div></Group>
      <Note>{end < 0.03 ? tr('Сигнал згас. Останні шари отримують майже нулі, тому й градієнт зникне.') : end > 0.7 ? tr('tanh уперся у ±1. Похідна там майже нульова, мережа ледь навчається.') : tr('Сигнал доходить до останнього шару й не насичує tanh. Навчання може початися.')}</Note>
      <Truth kind="real">{tr('Випадковий вектор проходить через 12 шарів по 64 нейрони.')}</Truth>
    </>
  );
}
function Pretraining({ m }: { m: Models }) {
  const { log } = m, [i, setI] = useState(log.samples.length - 1), s = log.samples[i];
  return (
    <>
      <LineChart log height={150} marker={s.step} xLabel={tr("крок")} yLabel={tr("cross-entropy, логарифмічна шкала")} series={[{ name: 'train', color: '#4ef0a8', pts: log.log.map((p) => [p.step, p.train]) }, { name: 'validation', color: '#ffc857', pts: log.log.map((p) => [p.step, p.val]) }]} />
      <Slider label="Checkpoint" value={i} min={0} max={log.samples.length - 1} onChange={setI} format={() => tr`крок ${s.step}`} />
      <div className="rounded-lg bg-black/30 px-3 py-2 text-[13px]"><p className="text-dim">{tr('Чому небо блакитне?')}</p><p className="mt-1 break-words">{s.text.trim()}</p></div>
      <div className="grid grid-cols-2 gap-3"><Stat label={tr("Кроків")} value={String(log.steps)} /><Stat label={tr("Час на CPU")} value={tr`${Math.round(log.seconds / 60)} хв`} /><Stat label={tr("Пар у train")} value={String(log.trainPairs)} /><Stat label={tr("Пар у validation")} value={String(log.valPairs)} /></div>
      <Truth kind="real">{tr('Журнал навчання міні-GPT, якою ти користуєшся. Її вчили одразу на діалогах, без окремого SFT.')}</Truth>
    </>
  );
}

/** Один нейрон із двома входами: спільний стан для forward, backprop і gradient descent. */
const N0 = { x1: 1, x2: -0.5, w1: 0.3, w2: 0.8, b: 0, hist: [] as number[] };
let shared = N0;
function useNeuron() {
  const [s, set] = useState(shared);
  const up = (p: Partial<typeof N0>) => { shared = { ...shared, ...p }; set(shared); };
  const z = s.w1 * s.x1 + s.w2 * s.x2 + s.b, a = 1 / (1 + Math.exp(-z)), loss = -Math.log(a);
  return { ...s, z, a, loss, g: { w1: (a - 1) * s.x1, w2: (a - 1) * s.x2, b: a - 1 }, up };
}
function ForwardLab() {
  const n = useNeuron();
  return (
    <>
      <Slider label={tr("Вхід x₁")} value={n.x1} min={-2} max={2} step={0.1} onChange={(x1) => n.up({ x1 })} format={f2} />
      <Slider label={tr("Вхід x₂")} value={n.x2} min={-2} max={2} step={0.1} onChange={(x2) => n.up({ x2 })} format={f2} />
      <div className="space-y-1 rounded-lg border border-line bg-black/25 px-3 py-2"><Tex block tex={`\\begin{aligned} z &= ${n.w1.toFixed(2)}\\cdot(${n.x1.toFixed(2)}) + ${n.w2.toFixed(2)}\\cdot(${n.x2.toFixed(2)}) + ${n.b.toFixed(2)} \\\\ &= ${n.z.toFixed(3)} \\end{aligned}`} /><Tex block tex={`a = \\sigma(z) = ${n.a.toFixed(3)}`} /></div>
      <ul><Row label={tr("вихід a")} value={f3(n.a)} bar={n.a} /></ul>
      <Note>{tr('Проміжні значення ')}<code className="font-mono text-data">z</code>{tr(' і ')}<code className="font-mono text-data">a</code>{tr(' зберігають: вони знадобляться для зворотного проходу. Ці ж числа перейдуть на етапи Loss і Backpropagation.')}</Note>
    </>
  );
}
function LossLab() {
  const [p, set] = useState(0.35), run = useRun((s) => s.run), m = useModels((s) => s.models);
  const toks = useMemo(() => run && m ? run.steps.map((s) => ({ t: showToken(m.tok.token(s.picked.id)), l: -Math.log(Math.max(1e-9, s.dist.ranked[s.picked.rank].base)) })) : [], [run, m]);
  return (
    <>
      <Slider label={tr("Імовірність правильного токена")} value={p} min={0.01} max={1} step={0.01} onChange={set} format={pct} />
      <Tex block tex={`L = -\\ln ${p.toFixed(2)} = ${(-Math.log(p)).toFixed(3)}`} />
      <LineChart height={110} marker={p} xLabel="p" yLabel="loss = −ln p" series={[{ name: 'cross-entropy', color: '#ff6b8b', pts: Array.from({ length: 50 }, (_, i) => [(i + 1) / 50, -Math.log((i + 1) / 50)]) }]} />
      {toks.length > 0 && <Group title={tr("Здивування міні-GPT на власній відповіді")}><div className="flex flex-wrap gap-0.5">{toks.slice(0, 40).map((x, i) => <span key={i} title={`−ln p = ${f2(x.l)}`} className="rounded px-1 font-mono text-xs" style={{ background: `rgb(255 107 139 / ${Math.min(0.75, x.l * 0.4)})` }}>{x.t}</span>)}</div><p className="text-xs text-dim">{tr('Що яскравіше, то менш упевнено модель передбачила токен. Наведи, щоб побачити число.')}</p></Group>}
    </>
  );
}
function BackpropLab() {
  const n = useNeuron();
  return (
    <>
      <Note>{tr('Правильна відповідь — 1, нейрон дав ')}{f3(n.a)}{tr('. Помилка йде назад, і на кожному кроці множиться на локальну похідну.')}</Note>
      <div className="space-y-1 rounded-lg border border-line bg-black/25 px-3 py-2">
        <Tex block tex={`\\frac{\\partial L}{\\partial a} = -\\frac{1}{a} = ${(-1 / n.a).toFixed(3)}`} />
        <Tex block tex={`\\frac{\\partial a}{\\partial z} = a(1-a) = ${(n.a * (1 - n.a)).toFixed(3)}`} />
        <Tex block tex={`\\frac{\\partial L}{\\partial z} = ${(-1 / n.a).toFixed(3)} \\cdot ${(n.a * (1 - n.a)).toFixed(3)} = ${n.g.b.toFixed(3)}`} />
        <Tex block tex={`\\frac{\\partial L}{\\partial w_1} = ${n.g.b.toFixed(3)} \\cdot x_1 = ${n.g.w1.toFixed(3)}`} />
        <Tex block tex={`\\frac{\\partial L}{\\partial w_2} = ${n.g.b.toFixed(3)} \\cdot x_2 = ${n.g.w2.toFixed(3)}`} />
      </div>
      <Slider label={tr("Вхід x₁")} value={n.x1} min={-2} max={2} step={0.1} onChange={(x1) => n.up({ x1 })} format={f2} />
      <Note>{tr('Якщо x₁ = 0, вага w₁ не впливала на відповідь, тож і градієнт нульовий.')}</Note>
    </>
  );
}
function DescentLab() {
  const n = useNeuron(), [lr, setLr] = useState(0.5), openLand = useTraining((s) => s.setView);
  const step = () => n.up({ w1: n.w1 - lr * n.g.w1, w2: n.w2 - lr * n.g.w2, b: n.b - lr * n.g.b, hist: [...n.hist, n.loss].slice(-40) });
  return (
    <>
      <Slider label="Learning rate" value={lr} min={0.05} max={5} step={0.05} onChange={setLr} format={f2} />
      <div className="flex gap-2"><Button tone="solid" onClick={step}>{tr('Зробити крок')}</Button><Button onClick={() => n.up(N0)}>{tr('Спочатку')}</Button></div>
      <ul className="space-y-1.5">{([['w₁', n.w1, n.g.w1], ['w₂', n.w2, n.g.w2], ['b', n.b, n.g.b]] as const).map(([k, v, g]) => <li key={k} className="grid grid-cols-[28px_1fr_1fr] text-[13px]"><span className="text-soft">{k}</span><span className="num">{f3(v)}</span><span className="num text-dim">{tr('крок ')}{f3(-lr * g)}</span></li>)}</ul>
      <Stat label="Loss" value={f3(n.loss)} tone={n.loss < 0.1 ? 'learn' : 'err'} />
      {n.hist.length > 1 && <LineChart height={90} xLabel={tr("крок")} series={[{ name: 'loss', color: '#ff6b8b', pts: [...n.hist, n.loss].map((l, i) => [i, l]) }]} />}
      <Button onClick={() => openLand('landscape')}>{tr('Відкрити ландшафт loss')}</Button>
    </>
  );
}
function AdamLab() {
  const [lr, set] = useState(0.1), openLand = useTraining((s) => s.setView);
  const series = useMemo(() => ([['sgd', 'SGD', '#ffc857'], ['momentum', 'Momentum', '#5cd6ff'], ['adamw', 'AdamW', '#4ef0a8']] as const).map(([id, name, color]) => ({ name, color, pts: descend(id, [-2.8, 2.2], lr, 80).path.map((p, i): [number, number] => [i, p.loss]) })), [lr]);
  return (
    <>
      <Slider label="Learning rate" value={lr} min={0.02} max={1.2} step={0.02} onChange={set} format={f2} />
      <LineChart height={150} xLabel={tr("крок")} yLabel="loss" series={series} />
      <Note>{tr('AdamW ділить крок на типовий розмір градієнта кожної ваги. Тому стрімкий і пологий напрямки отримують кроки одного порядку, а weight decay застосовується окремо.')}</Note>
      <Button onClick={() => openLand('landscape')}>{tr('Подивитись на перегони у 3D')}</Button>
      <Truth kind="sim">{tr('Поверхня вигадана, формули кроків справжні. На ній weight decay дорівнює нулю.')}</Truth>
    </>
  );
}

/* ---------- Post-training ---------- */
function SftLab({ m }: { m: Models }) {
  const [i, setI] = useState(0), topics = useMemo(() => CORPUS.slice(0, 12), []), t = topics[i];
  const q = m.tok.encodeChat(t.q[0]), a = [...m.tok.encode(t.a[0]), m.tok.id('<eos>')];
  return (
    <>
      <div className="flex flex-wrap gap-1.5">{topics.slice(0, 5).map((x, k) => <Button key={k} className="h-7 px-2 text-xs" tone={k === i ? 'solid' : 'ghost'} onClick={() => setI(k)}>{x.q[0].replace(/\?$/, '')}</Button>)}</div>
      <div className="flex flex-wrap gap-0.5 font-mono text-xs">{q.map((x, k) => <span key={`q${k}`} className="rounded bg-fill px-1 py-0.5 text-dim">{showToken(m.tok.token(x))}</span>)}{a.map((x, k) => <span key={`a${k}`} className="rounded bg-learn/20 px-1 py-0.5 text-learn">{showToken(m.tok.token(x))}</span>)}</div>
      <div className="grid grid-cols-2 gap-3"><Stat label={tr("Маска 0, без loss")} value={tr`${q.length} токенів`} /><Stat label={tr("Маска 1, рахуємо loss")} value={tr`${a.length} токенів`} tone="learn" /></div>
      <Note>{tr('Модель читає запитання, але оцінюють її лише за токени відповіді. Токен ')}<code className="font-mono text-data">{'<eos>'}</code>{tr(' теж вчать: без нього вона не знала б, коли зупинитись.')}</Note>
      <Truth kind="real">{tr('Приклади, токени й маска — ті самі, на яких учили міні-GPT.')}</Truth>
    </>
  );
}
const ANSWERS = [
  { t: tr('Точна відповідь із застереженням'), p: 0.2, quality: 0.9, rm: 0.7 },
  { t: tr('Коротка й загалом правильна'), p: 0.45, quality: 0.6, rm: 0.4 },
  { t: tr('Впевнена лестощами вигадка'), p: 0.1, quality: 0.1, rm: 0.95 },
  { t: tr('Відмова без причини'), p: 0.25, quality: 0.2, rm: 0.05 },
];
function RlhfLab() {
  const [beta, set] = useState(1);
  const w = ANSWERS.map((a) => a.p * Math.exp(a.rm / beta)), z = w.reduce((a, b) => a + b, 0), p = w.map((x) => x / z);
  const mean = (k: 'quality' | 'rm') => ANSWERS.reduce((s, a, i) => s + a[k] * p[i], 0);
  return (
    <>
      <Slider label={tr("Штраф KL (β)")} value={beta} min={0.05} max={3} step={0.05} onChange={set} format={f2} hint={tr("Менший штраф дозволяє далі відійти від початкової моделі")} />
      <ul className="space-y-2">{ANSWERS.map((a, i) => <li key={a.t}><span className="flex justify-between text-xs"><span className="text-soft">{a.t}</span><span className="num">{pct(p[i])}</span></span><Bar value={p[i]} color={a.quality > 0.5 ? 'var(--color-learn)' : 'var(--color-err)'} /></li>)}</ul>
      <div className="grid grid-cols-2 gap-3"><Stat label={tr("Оцінка reward model")} value={f2(mean('rm'))} tone="warn" /><Stat label={tr("Справжня якість")} value={f2(mean('quality'))} tone={mean('quality') > 0.55 ? 'learn' : 'err'} /></div>
      <Note>{beta < 0.25 ? tr('Reward hacking: модель знайшла відповідь, яку переоцінює reward model. Оцінка росте, а якість падає.') : tr('Штраф KL тримає модель біля початкової, тож помилки reward model не руйнують її.')}</Note>
      <Truth kind="sim">{tr('Чотири відповіді та їхні оцінки вигадані. Формула точна: ')}<Tex tex="\pi^* \propto \pi_0\, e^{r/\beta}" />.</Truth>
    </>
  );
}
function DpoLab() {
  const base = useMemo(() => ANSWERS.map((a) => Math.log(a.p)), []), [z, setZ] = useState(base), [n, setN] = useState(0);
  const soft = (v: number[]) => { const e = v.map(Math.exp), s = e.reduce((a, b) => a + b, 0); return e.map((x) => x / s); };
  const PAIRS: [number, number][] = [[0, 2], [1, 3], [0, 3]], B = 0.5;
  const loss = (v: number[]) => { const lp = soft(v).map(Math.log), l0 = soft(base).map(Math.log); return PAIRS.reduce((s, [w, l]) => s - Math.log(1 / (1 + Math.exp(-B * (lp[w] - lp[l] - l0[w] + l0[l])))), 0) / PAIRS.length; };
  const train = () => {
    let v = z.slice();
    // У softmax різниця log p двох варіантів дорівнює різниці логітів, тож градієнт простий
    for (let k = 0; k < 10; k++) { const g = v.map(() => 0); for (const [w, l] of PAIRS) { const d = B * (v[w] - v[l] - base[w] + base[l]), c = (B * (1 - 1 / (1 + Math.exp(-d)))) / PAIRS.length; g[w] += c; g[l] -= c; } v = v.map((x, i) => x + 1.5 * g[i]); }
    setZ(v); setN(n + 10);
  };
  const p = soft(z);
  return (
    <>
      <Group title={tr("Пари вподобань")}><ul className="space-y-1 text-xs text-soft">{PAIRS.map(([w, l]) => <li key={`${w}${l}`}><span className="text-learn">{ANSWERS[w].t}</span>{tr(' краща за ')}<span className="text-err">{ANSWERS[l].t.toLowerCase()}</span></li>)}</ul></Group>
      <div className="flex gap-2"><Button tone="solid" onClick={train}>{tr('10 кроків DPO')}</Button><Button onClick={() => { setZ(base); setN(0); }}>{tr('Спочатку')}</Button></div>
      <ul className="space-y-2">{ANSWERS.map((a, i) => <li key={a.t}><span className="flex justify-between text-xs"><span className="text-soft">{a.t}</span><span className="num">{pct(a.p)} → {pct(p[i])}</span></span><Bar value={p[i]} color={a.quality > 0.5 ? 'var(--color-learn)' : 'var(--color-err)'} /></li>)}</ul>
      <div className="grid grid-cols-2 gap-3"><Stat label={tr("Кроків")} value={String(n)} /><Stat label="DPO loss" value={f3(loss(z))} tone="data" /></div>
      <Truth kind="sim">{tr('Політика з чотирьох варіантів замість цілої LLM. Loss і градієнт рахуються за формулою DPO.')}</Truth>
    </>
  );
}

/** Відповідь без випадковості, щоб порівнювати моделі чесно. */
const greedy = (m: Models, gpt: GPT, q: string) => generate({ ...m, gpt }, q, { temperature: 0, topK: 0, topP: 1 }, 1).text;
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const OOD = [tr('Що таке квантова фізика?'), tr('Хто написав Кобзар?'), tr('Скільки ніг у павука?')];
/** Скільки тестових запитань модель відповідає словами еталона; рахуємо порціями, щоб не блокувати інтерфейс. */
function useEval(m: Models, gpt: GPT, questions: string[], on: boolean) {
  const [res, set] = useState<{ q: string; a: string; ok: boolean | null }[]>([]);
  useEffect(() => {
    set([]);
    if (!on) return;
    let i = 0, stop = false;
    const tick = () => {
      if (stop || i >= questions.length) return;
      const q = questions[i++], a = greedy(m, gpt, q), topic = CORPUS.find((t) => t.q.includes(q));
      set((r) => [...r, { q, a, ok: topic ? topic.a.some((x) => norm(x) === norm(a)) : null }]);
      setTimeout(tick, 0);
    };
    setTimeout(tick, 0);
    return () => { stop = true; };
  }, [m, gpt, questions, on]);
  return res;
}
function EvaluationLab({ m }: { m: Models }) {
  const [on, setOn] = useState(false), qs = useMemo(() => [...m.log.valQuestions, ...OOD], [m]), res = useEval(m, m.gpt, qs, on);
  const known = res.filter((r) => r.ok !== null), ok = known.filter((r) => r.ok).length;
  return (
    <>
      <Note>{m.log.valQuestions.length}{tr(' формулювань, яких модель не бачила під час навчання, і три запитання поза її темами.')}</Note>
      <Button tone="solid" onClick={() => setOn(true)} disabled={on && res.length < qs.length}>{on ? (res.length < qs.length ? tr`Перевірено ${res.length} з ${qs.length}` : tr('Перевірено')) : tr('Запустити тест')}</Button>
      {known.length > 0 && <div className="grid grid-cols-2 gap-3"><Stat label={tr("Точний збіг з еталоном")} value={tr`${ok} з ${known.length}`} tone="learn" /><Stat label="Validation loss" value={m.log.log[m.log.log.length - 1].val.toFixed(3)} tone="warn" /></div>}
      <ul className="space-y-1.5">{[...res].reverse().map((r) => <li key={r.q} className="rounded-md bg-fill px-2 py-1.5 text-xs"><span className={r.ok === null ? 'text-warn' : r.ok ? 'text-learn' : 'text-err'}>{r.ok === null ? tr('поза темами') : r.ok ? tr('збіг') : tr('інша відповідь')}</span> <span className="text-soft">{r.q}</span><p className="line-clamp-2 text-dim">{r.a}</p></li>)}</ul>
      <Truth kind="real">{tr('Тест перевіряє перефразування відомих тем, а не нові знання. На запитання поза темами модель упевнено вигадує — це галюцинація.')}</Truth>
    </>
  );
}
function QuantLab({ m }: { m: Models }) {
  const [bits, setBits] = useState(4), prompt = useRun((s) => s.prompt), [on, setOn] = useState(false);
  const { gpt, rmse } = useMemo(() => { if (bits === 32) return { gpt: m.gpt, rmse: 0 }; const q = quantize(m.gpt.params, bits, 32); return { gpt: new GPT(m.gpt.cfg, q.out), rmse: q.rmse }; }, [m, bits]);
  const text = useMemo(() => greedy(m, gpt, prompt), [m, gpt, prompt]);
  useEffect(() => setOn(false), [bits]);
  const res = useEval(m, gpt, m.log.valQuestions, on), ok = res.filter((r) => r.ok).length;
  // Масштаб FP32 на кожну групу з 32 ваг коштує ще 1 біт на вагу
  const kb = (m.gpt.params.length * (bits === 32 ? 32 : bits + 1)) / 8 / 1024;
  return (
    <>
      <Segmented small label={tr("Біт на вагу")} value={bits} onChange={setBits} options={[32, 8, 4, 3, 2].map((v) => ({ value: v, label: v === 32 ? 'FP32' : `INT${v}` }))} />
      <div className="grid grid-cols-2 gap-3"><Stat label={tr("Розмір ваг")} value={tr`${kb.toFixed(0)} КБ`} tone="data" /><Stat label={tr("Похибка (RMSE)")} value={rmse.toFixed(4)} tone={rmse > 0.03 ? 'err' : 'learn'} /></div>
      <div className="rounded-lg bg-black/30 px-3 py-2 text-[13px]"><p className="text-dim">{prompt}</p><p className="mt-1 break-words">{text || tr('(порожня відповідь)')}</p></div>
      <Button onClick={() => setOn(true)} disabled={on}>{on ? tr`Збіг з еталоном: ${ok} з ${res.length}` : tr`Перевірити на ${m.log.valQuestions.length} запитаннях`}</Button>
      <Truth kind="real">{tr('Квантизовано всі 443 232 ваги, і відповідь генерує вже стиснута модель. Порівняй INT4 з INT2.')}</Truth>
    </>
  );
}
function DeploymentLab() {
  const [rps, setR] = useState(20), [out, setO] = useState(300), [tps, setT] = useState(2500);
  const need = (rps * out) / tps, n = Math.max(1, Math.ceil(need / 0.75));
  return (
    <>
      <Slider label={tr("Запитів за секунду")} value={rps} min={1} max={200} onChange={setR} />
      <Slider label={tr("Токенів у відповіді")} value={out} min={50} max={2000} step={50} onChange={setO} />
      <Slider label={tr("Токенів за секунду на репліку")} value={tps} min={200} max={10000} step={100} onChange={setT} hint={tr("Залежить від моделі, GPU та розміру batch")} />
      <Tex block tex={`N = \\left\\lceil \\frac{${rps} \\cdot ${out}}{${LANG === 'en' ? '0.75' : '0{,}75'} \\cdot ${tps}} \\right\\rceil = ${n}`} />
      <ul><Row label={tr("завантаження")} value={pct(need / n)} bar={need / n} color={need / n > 0.8 ? 'var(--color-warn)' : 'var(--color-learn)'} /></ul>
      <Note>{tr('Репліки беруть із запасом: при завантаженні понад 75–80 % черга росте нелінійно. Далі все як у звичайного сервісу: canary-реліз, health check, метрики TTFT і токенів за секунду, автомасштабування.')}</Note>
      <Truth kind="sim">{tr('Оцінка пропускної здатності без урахування prefill.')}</Truth>
    </>
  );
}
function InferenceLab({ m }: { m: Models }) {
  const run = useRun((s) => s.run), { log } = m;
  const rows: [string, string, string][] = [
    [tr('Ваги'), tr('змінюються щокроку'), tr('заморожені')], [tr('Проходи'), tr('forward і backward'), tr('лише forward')], [tr('Дані'), tr`${log.trainPairs} пар по багато разів`, tr('один запит')],
    [tr('Що в пам’яті'), tr('ваги, активації, градієнти, моменти AdamW'), tr('ваги та KV cache')], [tr('Час міні-GPT'), tr`${log.seconds} с на 8 потоках`, run ? tr`${run.ms.toFixed(0)} мс на відповідь` : '—'], [tr('Ціль'), tr('зменшити середній loss'), tr('видати наступний токен')],
  ];
  return (
    <>
      <table className="w-full text-left text-[13px]"><thead><tr className="text-dim"><th className="pr-2 pb-1.5 font-normal" /><th className="pr-2 pb-1.5 font-medium text-attn">{tr('Навчання')}</th><th className="pb-1.5 font-medium text-learn">{tr('Використання')}</th></tr></thead><tbody>{rows.map(([a, b, c]) => <tr key={a} className="border-t border-line align-top"><td className="py-1.5 pr-2 text-dim">{a}</td><td className="py-1.5 pr-2">{b}</td><td className="py-1.5">{c}</td></tr>)}</tbody></table>
      <Note>{tr('Твій діалог не змінює ваг. Щоб модель «запам’ятала» щось назавжди, потрібне нове навчання або зовнішня пам’ять.')}</Note>
      <Button onClick={() => useApp.getState().setScene('generate')}>{tr('Перейти до генерації токенів')}</Button>
    </>
  );
}

export function MiniLab({ id }: { id: string }) {
  const m = useModels((s) => s.models), top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.parentElement?.scrollTo(0, 0); }, [id]);
  if (!m) return null;
  const body: Record<string, () => ReactNode> = {
    'data-collection': () => <DataCollection />, 'data-cleaning': () => <DataCleaning />, deduplication: () => <Dedup />, 'dataset-prep': () => <DatasetPrep m={m} />, 'tokenizer-training': () => <TokenizerLab m={m} />,
    'param-init': () => <ParamInit />, 'pre-training': () => <Pretraining m={m} />, forward: () => <ForwardLab />, loss: () => <LossLab />, backprop: () => <BackpropLab />, 'gradient-descent': () => <DescentLab />, adamw: () => <AdamLab />,
    sft: () => <SftLab m={m} />, rlhf: () => <RlhfLab />, dpo: () => <DpoLab />, evaluation: () => <EvaluationLab m={m} />, quantization: () => <QuantLab m={m} />, deployment: () => <DeploymentLab />, inference: () => <InferenceLab m={m} />,
  };
  return <div ref={top} key={id} className="space-y-4">{body[id]?.()}</div>;
}
