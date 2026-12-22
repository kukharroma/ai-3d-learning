import { tr } from '../i18n/index.ts';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo } from 'react';
import { ARTICLES } from '../content';
import { TERM_BY_ID } from '../content/registry';
import { RELEVANCE_THRESHOLD } from '../engine/rag';
import { showToken } from '../engine/tokenizer';
import { useApp } from '../store/app';
import { type Models, useModels } from '../store/models';
import { type Run, useRun } from '../store/run';
import { InfoPanel } from '../ui/InfoPanel';
import { Bar, Button, Code, cx, Group, Icon, IconButton, ICONS, Lab, Rich, Segmented, Tex, Truth, useInset } from '../ui/kit';
import { PromptForm, SamplingControls } from '../ui/SamplingControls';
import { SpeedControl } from '../ui/Chrome';
import { AttnGrid, BpeSteps, DistBars, pct, RopeDials, Strip } from '../ui/viz';
import { type Ctx, journeyRag, lensOf, PHASES } from './stages';
import { type Frame, useJourney } from './store';

function useCtx(frame: Frame): Ctx | null {
  const m = useModels((s) => s.models), run = useRun((s) => s.run), { layer, head } = useJourney();
  return useMemo(() => (m && run ? { m, run, rag: journeyRag(m.embedder, run.prompt), layer, head, gen: Math.min(frame.gen, run.steps.length - 1) } : null), [m, run, layer, head, frame.gen]);
}

/** Вибір шару й голови для етапів усередині Transformer. */
export function LayerHead({ heads = true }: { heads?: boolean }) {
  const { layer, head, set } = useJourney();
  const opts = [0, 1, 2, 3].map((v) => ({ value: v, label: String(v + 1) }));
  return (
    <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 text-[13px] text-soft">{tr('Шар')}<Segmented small label={tr("Шар")} value={layer} options={opts} onChange={(v) => set({ layer: v })} />
      {heads && <>{tr('Голова')}<Segmented small label={tr("Голова")} value={head} options={opts} onChange={(v) => set({ head: v })} /></>}
    </div>
  );
}

function StageViz({ id, c }: { id: string; c: Ctx }) {
  const t = c.run.steps[0].trace, d = c.m.gpt.cfg.dim, L = t.layers[c.layer], last = (a: Float32Array) => a.subarray((t.T - 1) * d, t.T * d);
  const labels = c.run.promptIds.map((i) => showToken(c.m.tok.token(i)));
  const Row = ({ name, a }: { name: string; a: Float32Array }) => <div className="grid grid-cols-[52px_1fr] items-center gap-2 font-mono text-xs text-dim">{name}<Strip data={a} /></div>;
  switch (id) {
    case 'retrieve': return <ul className="space-y-1.5">{c.rag.found.hits.slice(0, 4).map((h) => <li key={h.chunk.id} className="grid grid-cols-[1fr_72px_36px] items-center gap-2 text-xs"><span className="truncate text-soft">{h.chunk.title}</span><Bar value={h.score} dim={h.score < RELEVANCE_THRESHOLD} /><span className="num text-right">{h.score.toFixed(2)}</span></li>)}</ul>;
    case 'assemble': { const T = t.T, ctx = c.m.gpt.cfg.ctx; return <div className="space-y-1.5"><div className="flex h-4 overflow-hidden rounded bg-fill"><span className="bg-warn" style={{ width: `${(3 / ctx) * 100}%` }} /><span className="bg-data" style={{ width: `${((T - 3) / ctx) * 100}%` }} /><span className="bg-learn/35" style={{ width: `${(48 / ctx) * 100}%` }} /></div><p className="text-xs text-dim">{tr('Службові 3, запит ')}{T - 3}{tr(', резерв під відповідь 48, вільно ')}{ctx - T - 48}</p></div>; }
    case 'tokenize': return <BpeSteps tok={c.m.tok} text={c.run.prompt} />;
    case 'ids': return <div className="flex flex-wrap gap-1">{c.run.promptIds.map((x, i) => <span key={i} className="rounded-md border border-line px-1.5 py-1 text-center font-mono text-xs text-soft">{labels[i]}<b className="num block font-medium text-data">{x}</b></span>)}</div>;
    case 'embed': return <div className="space-y-1">{c.run.promptIds.slice(0, 7).map((_, i) => <div key={i} className="grid grid-cols-[72px_1fr] items-center gap-2"><span className="truncate text-right font-mono text-xs text-dim">{labels[i]}</span><Strip data={t.embed.subarray(i * d, (i + 1) * d)} max={1} /></div>)}</div>;
    case 'position': return <RopeDials T={t.T} headDim={c.m.gpt.headDim} base={c.m.gpt.cfg.ropeBase} labels={labels} />;
    case 'norm': return <div className="space-y-1.5"><LayerHead heads={false} /><Row name={tr("до")} a={last(c.layer ? t.layers[c.layer - 1].resid2 : t.embed)} /><Row name={tr("після")} a={last(L.norm1)} /></div>;
    case 'qkv': return <div className="space-y-1.5"><LayerHead /><Row name="x" a={last(L.norm1)} /><Row name="q" a={last(L.q)} /><Row name="k" a={last(L.k)} /><Row name="v" a={last(L.v)} /></div>;
    case 'attention': return <div className="space-y-2.5"><LayerHead /><AttnGrid attn={L.attn} T={t.T} total={t.total} head={c.head} labels={labels} /></div>;
    case 'heads': return <div className="space-y-2.5"><LayerHead heads={false} /><div className="grid grid-cols-4 gap-2">{[0, 1, 2, 3].map((h) => <figure key={h}><AttnGrid compact attn={L.attn} T={t.T} total={t.total} head={h} labels={labels} /><figcaption className="mt-1 text-center text-xs text-dim">{tr('голова ')}{h + 1}</figcaption></figure>)}</div></div>;
    case 'residual': return <div className="space-y-1.5"><LayerHead heads={false} /><Row name="x" a={last(c.layer ? t.layers[c.layer - 1].resid2 : t.embed)} /><Row name="+ attn" a={last(L.attnOut)} /><Row name={tr("= сума")} a={last(L.resid1)} /></div>;
    case 'ffn': return <div className="space-y-1.5"><LayerHead heads={false} /><Row name={tr("вхід")} a={last(L.norm2)} /><div className="grid grid-cols-[52px_1fr] items-center gap-2 font-mono text-xs text-dim">192<Strip data={L.ffnHidden.subarray((t.T - 1) * 192, t.T * 192)} n={96} /></div><Row name={tr("вихід")} a={last(L.ffnOut)} /></div>;
    case 'layers': return <ul className="space-y-1.5">{lensOf(c).map((l, i) => <li key={i} className="grid grid-cols-[52px_84px_1fr_40px] items-center gap-2 text-xs"><span className="text-dim">{tr('шар ')}{i + 1}</span><span className="truncate font-mono">{showToken(c.m.tok.token(l.id))}</span><Bar value={l.p} color="var(--color-learn)" /><span className="num text-right">{pct(l.p)}</span></li>)}</ul>;
    case 'logits': { const r = c.run.steps[0].dist.ranked, mx = r[0].logit, mn = r[r.length - 1].logit; return <ul className="space-y-1">{[...r.slice(0, 6), r[Math.floor(r.length / 2)], r[r.length - 1]].map((x) => <li key={x.id} className="grid grid-cols-[88px_1fr_48px] items-center gap-2 text-xs"><span className="truncate font-mono">{showToken(c.m.tok.token(x.id))}</span><Bar value={(x.logit - mn) / (mx - mn)} color="var(--color-attn)" /><span className="num text-right">{x.logit.toFixed(2)}</span></li>)}</ul>; }
    case 'softmax': return <DistBars dist={c.run.steps[0].dist} tok={c.m.tok} />;
    case 'sampling': return <DistBars dist={c.run.steps[0].dist} tok={c.m.tok} picked={c.run.steps[0].picked.id} />;
    case 'loop': return <DistBars dist={c.run.steps[c.gen].dist} tok={c.m.tok} picked={c.run.steps[c.gen].picked.id} n={6} />;
    default: return null;
  }
}

function StagePanel({ frame, c }: { frame: Frame; c: Ctx }) {
  const ref = useInset<HTMLElement>('right');
  const { stage } = frame, data = useMemo(() => stage.data(c), [stage, c]);
  const { openTerm, setMode, level } = useApp();
  const a = ARTICLES[stage.term], phase = PHASES.find((p) => p.id === stage.phase)!;
  const explore = () => { setMode('explore'); openTerm(stage.term); };
  const io = [[tr('Отримав'), data.input, 'text-data'], [tr('Перетворює'), data.transform, 'text-attn'], [tr('Результат'), data.output, 'text-learn'], [tr('Далі'), data.next, 'text-warn']] as const;
  return (
    <motion.aside ref={ref} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ duration: 0.28 }} aria-label={stage.title} className="info panel pointer-events-auto absolute top-[68px] right-3 bottom-[132px] flex w-[400px] max-w-[calc(100vw-24px)] flex-col max-[820px]:top-auto max-[820px]:left-3 max-[820px]:h-[42vh] max-[820px]:w-auto">
      <header className="border-b border-line px-5 pt-4 pb-3">
        <h2 className="text-xl leading-tight font-semibold">{stage.title}</h2>
        <p className="mt-0.5 text-[13px]" style={{ color: phase.color }}>{TERM_BY_ID[stage.term].sub}</p>
      </header>
      <div key={stage.id} className="scroll flex-1 space-y-5 px-5 py-4">
        <Rich text={stage.now} className="text-[15px]" />
        <StageViz id={stage.id} c={c} />
        <dl className="space-y-3">
          {io.map(([k, v, color]) => <div key={k}><dt className={cx('text-[13px] font-medium', color)}>{k}</dt><dd className="text-soft [&_code]:break-all"><Rich text={v} /></dd></div>)}
        </dl>
        {(data.math || a?.formula) && (
          <Group title={tr("Математика")}>
            <div className="space-y-2 rounded-lg border border-line bg-black/25 px-3 py-2.5">
              {a?.formula && (level !== 'beginner' || !data.math) && <Tex tex={a.formula.tex} block />}
              {data.math?.map((m) => <div key={m.tex}><Tex tex={m.tex} block />{m.note && <p className="text-xs text-dim">{m.note}</p>}</div>)}
            </div>
          </Group>
        )}
        {a && <Group title={tr("Код")}><Code src={a.code.src} lang={a.code.lang} /></Group>}
      </div>
      <footer className="flex gap-2 border-t border-line px-5 py-3">
        <Button onClick={() => openTerm(stage.term)}>{tr('Повна стаття')}</Button>
        <Button tone="quiet" onClick={explore}>{tr('Дослідити в Explore')}</Button>
      </footer>
    </motion.aside>
  );
}

function Timeline({ frames, at, c }: { frames: Frame[]; at: number; c: Ctx }) {
  const ref = useInset<HTMLElement>('bottom', 8);
  const { setFrame, playing, set, speed } = useApp();
  const frame = frames[at];
  useEffect(() => {
    if (!playing) return;
    if (at >= frames.length - 1) { set({ playing: false }); return; }
    const loop = frame.stage.id === 'loop';
    const t = setTimeout(() => setFrame(at + 1), (loop ? (frame.gen < 3 ? 2600 : 700) : 3400 + frame.stage.now.length * 26) / speed);
    return () => clearTimeout(t);
  }, [playing, at, frames.length, frame, speed, set, setFrame]);
  const groups = PHASES.map((p) => ({ p, items: frames.map((f, i) => ({ f, i })).filter(({ f }) => f.stage.phase === p.id) })).filter((g) => g.items.length);
  const toggle = () => { if (!playing && at >= frames.length - 1) setFrame(0); set({ playing: !playing }); };
  return (
    <section ref={ref} aria-label="Timeline" className="panel pointer-events-auto absolute inset-x-3 bottom-3 px-4 pt-2.5 pb-3">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-0.5">
          <IconButton icon="prev" label={tr("Попередній етап (←)")} disabled={at === 0} onClick={() => setFrame(at - 1)} />
          <Button tone="solid" onClick={toggle} aria-label={playing ? tr('Пауза (Space)') : tr('Відтворити (Space)')} title={playing ? tr('Пауза (Space)') : tr('Відтворити (Space)')} className="size-9 rounded-full px-0"><Icon d={playing ? ICONS.pause : ICONS.play} fill /></Button>
          <IconButton icon="next" label={tr("Наступний етап (→)")} disabled={at === frames.length - 1} onClick={() => setFrame(at + 1)} />
        </div>
        <p className="min-w-0 flex-1 truncate text-[13px]"><strong className="font-semibold">{frame.stage.title}</strong><span className="num text-dim">{frame.stage.id === 'loop' ? tr`  токен ${frame.gen + 1} з ${c.run.steps.length}` : tr`  ${at + 1} з ${frames.length}`}</span></p>
        <SpeedControl />
      </div>
      <ol className="mt-2.5 flex gap-2.5">
        {groups.map(({ p, items }) => {
          const loop = p.id === 'loop';
          return (
            <li key={p.id} style={{ flex: loop ? 4 : items.length }} className="min-w-0">
              <span className="mb-1 block truncate text-xs" style={{ color: items.some(({ i }) => i === at) ? p.color : 'var(--color-dim)' }}>{p.title}</span>
              <span className="flex gap-0.5">
                {items.map(({ f, i }) => (
                  <button key={i} type="button" onClick={() => setFrame(i)} title={f.stage.id === 'loop' ? tr`Токен ${f.gen + 1}: ${showToken(c.m.tok.token(c.run.steps[f.gen].picked.id))}` : f.stage.title} aria-label={f.stage.id === 'loop' ? tr`Токен ${f.gen + 1}` : f.stage.title} aria-current={i === at ? 'step' : undefined}
                    className="group h-4 min-w-0 flex-1"><span className={cx('block w-full rounded-full transition-all group-hover:h-2', i === at ? 'h-2' : 'h-1')} style={{ background: i <= at ? p.color : 'rgb(150 165 255 / .2)' }} /></button>
                ))}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Answer({ run, m, gen, done }: { run: Run; m: Models; gen: number; done: boolean }) {
  const shown = done ? run.steps.length : gen;
  return (
    <Group title={tr("Відповідь міні-GPT")}>
      <p className="min-h-10 rounded-lg bg-black/30 px-3 py-2 text-[15px] leading-relaxed" aria-live="polite">
        {shown === 0 ? <span className="text-dim">{tr('З’явиться після вибору першого токена')}</span> : run.steps.slice(0, shown).map((s, i) => <span key={i} className={i === shown - 1 && !done ? 'rounded bg-learn/25 text-white' : undefined}>{m.tok.decode([s.picked.id])}</span>)}
      </p>
    </Group>
  );
}

export function JourneyHud() {
  const { journey, setFrame, set } = useApp();
  const frames = useJourney((s) => s.frames);
  const at = Math.min(journey.frame, frames.length - 1), frame = frames[at];
  const c = useCtx(frame);
  // Коротша відповідь після зміни параметрів могла прибрати поточний кадр
  useEffect(() => { if (journey.frame > frames.length - 1) setFrame(frames.length - 1); }, [frames.length, journey.frame, setFrame]);
  if (!c) return null;
  const { id } = frame.stage, sampled = id === 'sampling' || id === 'loop' || id === 'response';
  return (
    <>
      <Lab title={tr("Подорож запиту")} width={300}>
        <PromptForm onRun={() => { setFrame(0); set({ playing: true }); }} />
        <Answer run={c.run} m={c.m} gen={sampled ? frame.gen + 1 : 0} done={id === 'response'} />
        <SamplingControls />
        <Truth kind="real">{tr('Усі числа рахує міні-GPT у твоєму браузері: 443 232 параметри, корпус із 64 тем. Архітектура така сама, як у великих open-моделей, знань — мізер.')}</Truth>
      </Lab>
      <AnimatePresence mode="wait">
        {journey.article ? <InfoPanel key="article" id={journey.article} onClose={() => useApp.setState({ journey: { ...journey, article: null } })} /> : <StagePanel key="stage" frame={frame} c={c} />}
      </AnimatePresence>
      <Timeline frames={frames} at={at} c={c} />
    </>
  );
}
