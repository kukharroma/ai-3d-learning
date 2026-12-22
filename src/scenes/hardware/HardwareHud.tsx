import { useMemo, useState } from 'react';
import { benchmark, type Bench } from '../../engine/bench';
import { BYTES, DEVICES, estimateMemory, floatBits, formatBytes, GIB, intBits, maxTokensPerSecond, MODELS, type Precision } from '../../engine/memory';
import { makeRequests, schedule } from '../../engine/serving';
import { useApp } from '../../store/app';
import { Bar, Button, cx, Group, Lab, Segmented, Slider, Stat, Tex, Truth } from '../../ui/kit';
import { TERM_BY_ID } from '../../content/registry';
import { STEPS } from '../steps';
import { TERM_ZONE, type Zone, ZONES } from './layout';
import { type Parallel, useHardware } from './store';

const Terms = ({ ids }: { ids: string[] }) => { const open = useApp((s) => s.openTerm); return <div className="flex flex-wrap gap-1.5">{ids.map((id) => <Button key={id} className="h-7 px-2.5 text-xs" onClick={() => open(id)}>{TERM_BY_ID[id].title}</Button>)}</div>; };
const CTX = [2048, 4096, 8192, 16384, 32768, 65536, 131072], num = (x: number) => (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2));
const time = (s: number) => (s >= 60 ? `${num(s / 60)} хв` : s >= 1 ? `${num(s)} с` : `${num(s * 1000)} мс`);

const PATHS: [string, number][] = [['SSD (NVMe) → RAM', 7], ['RAM → GPU через PCIe 5.0', 60], ['Кристал GPU ↔ VRAM (H100)', 3350]];
function ServerLab() {
  const { model, precision, set } = useHardware(), size = MODELS[model].params * BYTES[precision];
  return (
    <>
      <p className="text-[13px] leading-snug text-soft">CPU вирішує складні різні задачі. GPU робить одну просту дію над тисячами чисел одразу, а множення матриць саме таке.</p>
      <Slider label="Модель" value={model} min={0} max={MODELS.length - 1} onChange={(v) => set({ model: v })} format={(v) => `${MODELS[v].name}, ${precision}: ${formatBytes(MODELS[v].params * BYTES[precision])}`} />
      <Group title="За скільки проїдуть усі ваги"><ul className="space-y-2">{PATHS.map(([t, bw]) => <li key={t} className="text-[13px]"><span className="flex justify-between"><span className="text-soft">{t}</span><span className="num">{time(size / (bw * 1e9))}</span></span><Bar value={Math.log10(bw) / 3.6} color={bw > 1000 ? 'var(--color-attn)' : 'var(--color-warn)'} /><span className="text-xs text-dim">≈ {bw >= 1000 ? `${num(bw / 1000)} ТБ/с` : `${bw} ГБ/с`}</span></li>)}</ul></Group>
      <p className="text-[13px] leading-snug text-soft">Щоб видати один токен, GPU читає майже всі ваги. Тому LLM має цілком лежати у VRAM: через PCIe кожен токен коштував би в десятки разів більше часу.</p>
      <Terms ids={['cpu', 'gpu', 'ram', 'vram', 'cuda']} />
      <Truth kind="sim">Швидкості округлено за публічними специфікаціями. Смужки мають логарифмічну шкалу.</Truth>
    </>
  );
}
function MatmulLab() {
  const { tile, set } = useHardware(), [b, setB] = useState<Bench | null>(null), [busy, setBusy] = useState(false);
  const run = () => { setBusy(true); setTimeout(() => void benchmark().then((r) => { setB(r); setBusy(false); }), 60); }, gmac = (ms: number) => (b!.n ** 3 / ms / 1e6);
  return (
    <>
      <Segmented small label="Спосіб" value={tile ? 'tile' : 'cell'} onChange={(v) => set({ tile: v === 'tile' })} options={[{ value: 'cell', label: 'По одному елементу' }, { value: 'tile', label: 'Tensor Core' }]} />
      <Tex block tex="C_{ij} = \sum_{k} A_{ik} B_{kj}" />
      <p className="text-[13px] leading-snug text-soft">Кожен елемент C не залежить від інших, тож їх можна рахувати одночасно. Матриця n × n потребує n³ множень.</p>
      <Group title="Заміряти на твоєму комп’ютері">
        <Button tone="solid" onClick={run} disabled={busy}>{busy ? 'Рахую…' : 'Помножити 512 × 512'}</Button>
        {b && <ul className="space-y-2 text-[13px]">
          <li><span className="flex justify-between"><span className="text-soft">CPU, один потік JavaScript</span><span className="num">{time(b.cpuMs / 1000)}</span></span><Bar value={b.gpuMs ? 1 : 0.5} color="var(--color-warn)" /><span className="text-xs text-dim">{num(gmac(b.cpuMs))} млрд MAC/с</span></li>
          {b.gpuMs !== null ? <li><span className="flex justify-between"><span className="text-soft">GPU через WebGPU</span><span className="num">{time(b.gpuMs / 1000)}</span></span><Bar value={b.gpuMs / b.cpuMs} color="var(--color-learn)" /><span className="text-xs text-dim">{num(gmac(b.gpuMs))} млрд MAC/с, у {num(b.cpuMs / b.gpuMs)} раза швидше</span></li> : <li className="text-warn">{b.note}</li>}
        </ul>}
        {b?.maxError != null && <p className="text-xs text-dim">{b.maxError === 0 ? 'Результати збіглися до останнього біта.' : `Результати збігаються, найбільша різниця ${b.maxError.toExponential(1)}: процесор і GPU по-різному округлюють проміжні суми.`}</p>}
      </Group>
      <Terms ids={['matmul', 'tensor-cores', 'gpu', 'cuda']} />
      <Truth kind="real">Матриці на сцені взято з міні-GPT, замір виконує твій пристрій. Обидві реалізації навмисно прості: бібліотеки на кшталт BLAS чи Metal Performance Shaders значно швидші.</Truth>
    </>
  );
}
const MODE: Record<Parallel, { title: string; text: string; when: string; term: string }> = {
  data: { title: 'Data', term: 'data-parallel', text: 'Кожна GPU має повну копію моделі й рахує свою частину batch. Потім градієнти усереднюють.', when: 'Модель влазить в одну GPU, а навчати треба швидше.' },
  tensor: { title: 'Tensor', term: 'tensor-parallel', text: 'Кожну матрицю розрізано. Усі GPU працюють над одним шаром і обмінюються результатами.', when: 'Модель не влазить, а GPU з’єднані дуже швидко, наприклад NVLink.' },
  pipeline: { title: 'Pipeline', term: 'model-sharding', text: 'Шари поділено між GPU. Batch проходить їх по черзі, тому великий batch ріжуть на мікробатчі, щоб GPU не простоювали.', when: 'Модель не влазить, а зв’язок між серверами повільніший.' },
};
function ClusterLab() {
  const { parallel, model, set } = useHardware(), m = MODE[parallel], full = MODELS[model].params * 2, per = parallel === 'data' ? full : full / 4;
  return (
    <>
      <Segmented<Parallel> small label="Стратегія" value={parallel} onChange={(v) => set({ parallel: v })} options={(['data', 'tensor', 'pipeline'] as const).map((v) => ({ value: v, label: MODE[v].title }))} />
      <p className="text-[13px] leading-snug text-soft">{m.text}</p>
      <p className="text-[13px] leading-snug"><span className="text-dim">Коли обирати: </span><span className="text-soft">{m.when}</span></p>
      <Slider label="Модель у FP16" value={model} min={0} max={MODELS.length - 1} onChange={(v) => set({ model: v })} format={(v) => `${MODELS[v].name}, ${formatBytes(MODELS[v].params * 2)}`} />
      <div className="grid grid-cols-2 gap-3"><Stat label="Ваг на одній GPU" value={formatBytes(per)} tone={per > 76 * GIB ? 'err' : 'learn'} /><Stat label="H100, 80 ГБ" value={per > 76 * GIB ? 'не влазить' : 'влазить'} tone={per > 76 * GIB ? 'err' : 'learn'} /></div>
      <p className="text-[13px] leading-snug text-soft">Великі моделі поєднують усі три способи. Для backend-розробника: репліки сервісу, шардинг таблиці та ланцюжок сервісів.</p>
      <Terms ids={['distributed-training', m.term]} />
      <Truth kind="sim">Чотири GPU та вісім шарів для наочності. Пораховано лише ваги, без активацій і оптимізатора.</Truth>
    </>
  );
}
function ServingLab() {
  const { batching, width, requests, seed, set } = useHardware(), [st, co] = useMemo(() => { const r = makeRequests(requests, seed); return [schedule(r, width, 'static'), schedule(r, width, 'continuous')]; }, [width, requests, seed]);
  return (
    <>
      <Segmented small label="Batching" value={batching} onChange={(v) => set({ batching: v })} options={[{ value: 'static', label: 'Статичний' }, { value: 'continuous', label: 'Continuous' }]} />
      <p className="text-[13px] leading-snug text-soft">{batching === 'static' ? 'Наступна група запитів чекає, доки завершиться найдовша відповідь поточної.' : 'Щойно одна відповідь завершилась, її слот одразу бере наступний запит.'}</p>
      <Slider label="Слотів у batch" value={width} min={2} max={8} onChange={(v) => set({ width: v })} />
      <Slider label="Запитів" value={requests} min={6} max={32} onChange={(v) => set({ requests: v })} />
      <Button onClick={() => set({ seed: seed * 7 + 1 })}>Інші довжини відповідей</Button>
      <table className="w-full text-left text-[13px]"><thead><tr className="text-dim"><th className="pb-1.5 font-normal" /><th className="pb-1.5 font-medium">Статичний</th><th className="pb-1.5 font-medium">Continuous</th></tr></thead><tbody>{([['Усього кроків', st.total, co.total], ['Завантаження GPU', `${Math.round(st.utilization * 100)} %`, `${Math.round(co.utilization * 100)} %`], ['До готової відповіді', st.avgLatency.toFixed(0), co.avgLatency.toFixed(0)]] as const).map(([t, a, b]) => <tr key={t} className="border-t border-line"><td className="py-1.5 text-dim">{t}</td><td className={cx('num py-1.5', batching === 'static' && 'text-ink')}>{a}</td><td className="num py-1.5 text-learn">{b}</td></tr>)}</tbody></table>
      <Terms ids={['batching', 'inference-server']} />
      <Truth kind="sim">Планувальник справжній, довжини відповідей випадкові. Prefill і ліміт пам’яті під KV cache не враховано.</Truth>
    </>
  );
}
const PRECISIONS: Precision[] = ['FP32', 'FP16', 'BF16', 'INT8', 'INT4'];
function MemoryLab() {
  const h = useHardware(), { set } = h, model = MODELS[h.model], train = h.mode === 'training', r = estimateMemory({ model, precision: h.precision, context: h.context, batch: h.batch, kvPrecision: h.kvPrecision, mode: h.mode });
  const err = h.precision === 'INT8' || h.precision === 'INT4' ? intBits(h.number, h.precision === 'INT8' ? 8 : 4).value : floatBits(h.number, h.precision).value;
  const rows: [string, number, string][] = train ? [['Ваги, BF16', r.weights, 'var(--color-data)'], ['Градієнти, master-ваги, моменти', r.optimizer, 'var(--color-attn)'], ['Запас 10 %', r.overhead, 'var(--color-dim)']] : [['Ваги', r.weights, 'var(--color-data)'], ['KV cache', r.kv, 'var(--color-warn)'], ['Runtime і буфери', r.overhead, 'var(--color-dim)']];
  return (
    <>
      <Segmented small label="Режим" value={h.mode} onChange={(mode) => set({ mode })} options={[{ value: 'inference', label: 'Використання' }, { value: 'training', label: 'Навчання' }]} />
      <Group title={`Модель: ${model.ref}`}><Segmented small label="Модель" value={h.model} onChange={(v) => set({ model: v })} options={MODELS.map((m, i) => ({ value: i, label: m.name }))} /></Group>
      {!train && <>
        <Group title="Точність ваг"><Segmented small label="Точність ваг" value={h.precision} onChange={(precision) => set({ precision })} options={PRECISIONS.map((p) => ({ value: p, label: p }))} /></Group>
        <Slider label="Контекст" value={Math.max(0, CTX.indexOf(h.context))} min={0} max={CTX.length - 1} onChange={(i) => set({ context: CTX[i] })} format={(i) => `${CTX[i].toLocaleString('uk')} токенів`} />
        <Slider label="Одночасних запитів" value={h.batch} min={1} max={32} onChange={(batch) => set({ batch })} />
        <Group title="Точність KV cache"><Segmented small label="Точність KV cache" value={h.kvPrecision} onChange={(kvPrecision) => set({ kvPrecision })} options={(['FP16', 'INT8', 'INT4'] as const).map((p) => ({ value: p as Precision, label: p }))} /></Group>
      </>}
      <div><Stat label="Потрібно пам’яті" value={formatBytes(r.total)} tone="data" /><ul className="mt-2 space-y-1.5">{rows.map(([t, v, c]) => <li key={t} className="text-xs"><span className="flex justify-between"><span className="text-soft">{t}</span><span className="num">{formatBytes(v)}</span></span><Bar value={v / r.total} color={c} /></li>)}</ul></div>
      <Group title="Куди це влізе"><ul className="space-y-1.5">{DEVICES.map((d) => { const cap = d.memory * d.usable * GIB, ok = cap >= r.total; return <li key={d.name} className="rounded-lg bg-fill px-2.5 py-1.5 text-xs"><span className="flex justify-between"><span>{d.name}</span><span className={ok ? 'text-learn' : 'text-err'}>{ok ? 'влазить' : `бракує ${formatBytes(r.total - cap)}`}</span></span>{ok && !train && <span className="text-dim">не швидше за {num(maxTokensPerSecond(d, r))} токенів/с на запит</span>}</li>; })}</ul></Group>
      <details className="text-[13px] text-soft"><summary className="cursor-pointer text-ink">Формули та припущення</summary>
        <div className="mt-2 space-y-2"><Tex block tex="M_{w} = N_{params} \cdot \text{байт}" /><Tex block tex="M_{kv} = 2 L \cdot h_{kv} \cdot d_{head} \cdot T \cdot B \cdot \text{байт}" />
          <p>{model.ref}: шарів {model.layers}, KV-голів {model.kvHeads} по {model.headDim} вимірів. Runtime: 10 % ваг і 0,5 ГБ. Для Mac рахуємо 70 % пам’яті, бо решту займає система.</p>
          <p>INT4 насправді трохи більший за 0,5 байта: кожна група ваг зберігає ще й масштаб.</p><p>Навчання: повний fine-tuning з AdamW, 16 байт на параметр і запас. Активації залежать від batch і сюди не входять.</p><p>Межа швидкості: пропускна здатність пам’яті, поділена на розмір ваг і KV cache. Реальна швидкість нижча.</p></div>
      </details>
      <Slider label="Число для порівняння форматів" value={h.number} min={-1} max={1} step={0.01} onChange={(number) => set({ number })} format={(v) => v.toFixed(2)} hint={`У ${h.precision} воно зберігається як ${String(+err.toPrecision(7))}`} />
      <Terms ids={['number-formats', 'quantization', 'vram', 'kv-cache']} />
      <Truth kind="real">Формули справжні, а результат — оцінка: точне число залежить від рушія.</Truth>
    </>
  );
}

const LABS: Record<Zone, () => React.ReactNode> = { server: ServerLab, matmul: MatmulLab, cluster: ClusterLab, serving: ServingLab, memory: MemoryLab };
export function HardwareHud() {
  const { zone, set } = useHardware(), Body = LABS[zone];
  // Зона й крок екскурсії не розходяться: перемикач веде на перший крок своєї зони
  const go = (z: Zone) => { set({ zone: z }); useApp.getState().setStep('hardware', STEPS.hardware.findIndex((s) => TERM_ZONE[s.term!] === z)); };
  return <Lab title="Апаратна частина" width={376}><Segmented small label="Зона" value={zone} onChange={go} options={ZONES.map((z) => ({ value: z.id, label: z.label }))} /><Body key={zone} /></Lab>;
}
