import { tr } from '../../i18n/index.ts';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Color, type Group, type Mesh, type MeshBasicMaterial } from 'three';
import { DEVICES, estimateMemory, floatBits, formatBytes, GIB, intBits, MODELS } from '../../engine/memory';
import { makeRequests, schedule } from '../../engine/serving';
import { useJourney } from '../../journey/store';
import { useApp } from '../../store/app';
import { type Models, useModels } from '../../store/models';
import { type Run, useRun } from '../../store/run';
import type { V3 } from '../../three/camera';
import { anim, damp } from '../../three/clock';
import { Fade, Frame3D, Heat, Label, Link, Pick, Slab, Swarm, useFade } from '../../three/kit';
import { C } from '../../three/palette';
import { ZONE_BY_ID, type Zone } from './layout';
import { useHardware } from './store';

const DATA = new Color(C.data), LEARN = new Color(C.learn), WARN = new Color(C.warn), ATTN = new Color(C.attn), DIM = new Color('#232a49');
export const HUES = ['#5cd6ff', '#a486ff', '#4ef0a8', '#ffc857', '#ff8fd0', '#ff9f6b', '#9be7ff', '#d4ff7a'];

function Part({ at, size, title, sub, term, color, children }: { at: V3; size: V3; title: string; sub: string; term: string; color: string; children?: ReactNode }) {
  const selected = useApp((s) => s.explore.selected === term);
  return (
    <group position={at}>
      <Pick term={term}>{(h) => <><Slab size={size} color={color} active={selected} hover={h} opacity={0.55} />{(h || selected) && <Frame3D size={[size[0] + 0.3, size[1] + 0.3, size[2] + 0.2]} color={color} opacity={0.9} />}</>}</Pick>
      <Label position={[0, size[1] / 2 + 1.25, 0.5]} size={0.85}>{title}</Label><Label position={[0, size[1] / 2 + 0.55, 0.5]} size={0.42} color={C.dim}>{sub}</Label>
      {children}
    </group>
  );
}

/** Сервер: два світи, з’єднані вузьким мостом PCIe. */
function Server() {
  return (
    <>
      <group position={[-0.5, 0.6, -4]}><Slab size={[50, 25, 0.3]} color="#1b2a5a" opacity={0.25} /></group>
      <Part at={[-13, 5.8, 0.6]} size={[9, 6, 0.8]} title="CPU" sub={tr("8 потужних ядер, кожне робить своє")} term="cpu" color={C.data}>
        <Swarm n={8} step={(i, t, o) => { const on = Math.floor(t * 5 + i * 2.7) % 5 < 2; o.p = [((i % 4) - 1.5) * 2, i < 4 ? 1.25 : -1.25, 0.8]; o.s = [1.6, 1.9, 0.6 + (on ? 0.5 : 0)]; o.c.copy(DATA).multiplyScalar(on ? 1.1 : 0.28); }} />
      </Part>
      <Part at={[-13, -6, 0.6]} size={[9, 4.6, 0.6]} title="RAM" sub={tr("велика, але повільна для LLM")} term="ram" color={C.warn}>
        {[0, 1, 2, 3].map((i) => <group key={i} position={[(i - 1.5) * 2, 0, 0.9]}><Slab size={[0.5, 4, 1.6]} color={C.warn} opacity={0.9} /></group>)}
      </Part>
      <Part at={[9.5, 0, 0.6]} size={[22, 14.5, 0.8]} title="GPU" sub={tr("тисячі простих блоків працюють синхронно")} term="gpu" color={C.learn}>
        <Swarm n={240} step={(i, t, o) => { const c = i % 20, r = Math.floor(i / 20), w = Math.max(0, Math.sin(t * 2.6 - r * 0.32)); o.p = [(c - 9.5) * 0.62, (r - 5.5) * 0.98, 0.7]; o.s = [0.5, 0.82, 0.2 + w * 0.5]; o.c.copy(LEARN).multiplyScalar(0.2 + w * 0.85); }} />
        {[-1, 1].map((s) => [0, 1, 2].map((k) => (
          <group key={`${s}${k}`} position={[s * 8.9, (k - 1) * 4.4, 0.9]}><Pick term="vram">{(h) => <><Slab size={[2.7, 3.4, 1.4]} color={C.attn} hover={h} active opacity={0.95} /><Label position={[0, 0, 0.9]} size={0.46} billboard={false}>VRAM</Label></>}</Pick>
            {[-0.8, 0, 0.8].map((y) => <Link key={y} points={[[-s * 1.4, y, 0.2], [-s * 2.7, y, 0.2]]} color={C.attn} count={3} speed={1.5} size={0.4} width={3} opacity={0.6} />)}
          </group>
        )))}
        <Label position={[0, -6.55, 0.8]} size={0.42} color={C.attn}>{tr('VRAM ↔ кристал: ≈ 1–3 ТБ/с')}</Label>
      </Part>
      <Pick term="cuda" position={[-4.9, 5.8, 0.9]}>{(h) => <><Slab size={[4.4, 1.7, 0.5]} color={C.learn} active={h} /><Label position={[0, 0.2, 0.4]} size={0.52} billboard={false}>CUDA</Label><Label position={[0, -0.42, 0.4]} size={0.28} color={C.soft} billboard={false}>{tr('команди для GPU')}</Label></>}</Pick>
      <Link points={[[-8.4, 5.8, 0.9], [-7.1, 5.8, 0.9]]} color={C.learn} count={2} speed={0.6} /><Link points={[[-2.7, 5.8, 0.9], [-1.4, 5.8, 0.9]]} color={C.learn} count={2} speed={0.6} />
      <Link points={[[-8.4, -5, 0.9], [-1.4, -3, 0.9]]} color={C.warn} count={3} speed={0.25} width={1.6} /><Label position={[-4.9, -5.6, 0.9]} size={0.42} color={C.warn}>{tr('PCIe: ≈ 60 ГБ/с')}</Label>
      <Link points={[[-13, 2.7, 0.9], [-13, -3.2, 0.9]]} color={C.data} count={3} width={2} /><Label position={[-12.6, 0.1, 0.9]} anchor="left" size={0.42} color={C.data}>{tr('≈ 90 ГБ/с')}</Label>
    </>
  );
}

/** C = A · B на справжньому фрагменті: рядки norm1 і шматок W_Q. */
function MatMul({ m, run }: { m: Models; run: Run }) {
  const tile = useHardware((s) => s.tile), layer = useJourney((s) => s.layer), [at, setAt] = useState(0), R = 4, K = 6, N = 4;
  const { A, B, P } = useMemo(() => {
    const t = run.steps[0].trace, d = m.gpt.cfg.dim, x = t.layers[layer].norm1, w = m.gpt.weight(`l${layer}.wq`), A = new Float32Array(R * K), B = new Float32Array(K * N), P = new Float32Array(R * N), from = Math.max(0, t.T - R);
    for (let r = 0; r < R; r++) for (let k = 0; k < K; k++) A[r * K + k] = x[(from + r) * d + k];
    for (let k = 0; k < K; k++) for (let c = 0; c < N; c++) B[k * N + c] = w[k * d + c];
    for (let r = 0; r < R; r++) for (let c = 0; c < N; c++) for (let k = 0; k < K; k++) P[r * N + c] += A[r * K + k] * B[k * N + c];
    return { A, B, P };
  }, [m, run, layer]);
  const acc = useRef(0), steps = tile ? 3 : R * N + 2;
  useFrame(() => { acc.current += anim.dt * (tile ? 0.9 : 1.6); if (acc.current > 1) { acc.current = 0; setAt((v) => (v + 1) % steps); } });
  const cell = tile ? -1 : Math.min(at, R * N - 1), r = Math.floor(cell / N), c = cell % N, done = (i: number) => (tile ? at > 0 : i <= at);
  const shown = useMemo(() => Float32Array.from(P, (v, i) => (done(i) ? v : 0)), [P, at, tile]); // eslint-disable-line
  const maskA = useMemo(() => (i: number) => tile || i === r, [tile, r]), maskB = useMemo(() => (_: number, j: number) => tile || j === c, [tile, c]);
  const heat = { cell: 1.35, gap: 0.14, depth: 0.7 }, n2 = (v: number) => v.toFixed(2).replace('-', '−');
  const Nums = ({ d, rows, cols }: { d: Float32Array; rows: number; cols: number }) => <>{Array.from(d, (v, i) => <Label key={i} mono position={[((i % cols) - (cols - 1) / 2) * 1.49, ((rows - 1) / 2 - Math.floor(i / cols)) * 1.49, 1.15]} size={0.38} color="#ffffff">{v ? n2(v) : ''}</Label>)}</>;
  return (
    <>
      <group position={[-6.2, -3.4, 0]}><Pick term="matmul"><Label position={[0, 3.8, 0]} size={0.75}>{tr('A: вектори токенів')}</Label></Pick><Heat data={A} rows={R} cols={K} {...heat} mask={maskA} /><Nums d={A} rows={R} cols={K} /></group>
      <group position={[4, 6, 0]}><Pick term="weights-biases"><Label position={[0, 5.4, 0]} size={0.75}>{tr`B: фрагмент W_Q, шар ${layer + 1}`}</Label></Pick><Heat data={B} rows={K} cols={N} {...heat} mask={maskB} /><Nums d={B} rows={K} cols={N} /></group>
      <group position={[4, -3.4, 0]}><Heat data={shown} rows={R} cols={N} {...heat} max={Math.max(...P.map(Math.abs))} /><Nums d={shown} rows={R} cols={N} /><Frame3D size={[6.2, 6.2, 0.2]} color={C.learn} opacity={0.7} /><Label position={[0, -3.8, 0]} size={0.7} color={C.learn}>C = A · B</Label></group>
      {tile
        ? <Pick term="tensor-cores"><Label position={[-6.2, 4.6, 0]} size={0.62} maxWidth={11} color={C.learn}>{tr('Tensor Core множить усю плитку за один крок: 96 множень і додавань разом')}</Label></Pick>
        : <Label mono position={[-6.2, 4.6, 0]} size={0.44} maxWidth={11.5} color={C.soft}>{`C[${r}][${c}] = ${Array.from({ length: K }, (_, k) => `${n2(A[r * K + k])}·${n2(B[k * N + c])}`).join(' + ')} = ${n2(P[cell])}`}</Label>}
      <Label position={[0, -8.6, 0]} size={0.42} color={C.dim}>{tr('справжні числа міні-GPT; показано 6 із 96 вимірів, тому це частина суми')}</Label>
    </>
  );
}

/** Чотири GPU та три способи поділити роботу. */
function Cluster() {
  const mode = useHardware((s) => s.parallel), X = [-13.5, -4.5, 4.5, 13.5], L = 8, H = 1.25;
  const owns = (g: number, l: number) => mode !== 'pipeline' || Math.floor(l / 2) === g;
  return (
    <>
      {X.map((x, g) => (
        <group key={g} position={[x, 0, 0]}>
          <Frame3D size={[7.4, 12.6, 2.4]} color={HUES[g]} opacity={0.6} /><Label position={[0, 7.2, 0]} size={0.72} color={HUES[g]}>{`GPU ${g + 1}`}</Label>
          {Array.from({ length: L }, (_, l) => {
            const w = mode === 'tensor' ? 1.5 : 6.2, y = (l - (L - 1) / 2) * H * 1.18;
            return <group key={l}><group position={[0, y, 0]}><Frame3D size={[6.2, H * 0.86, 0]} color={C.dim} opacity={0.22} /></group><group position={[mode === 'tensor' ? (g - 1.5) * 1.55 : 0, y, 0]}><Slab size={[w, H * 0.86, 1.3]} color={HUES[g]} dim={!owns(g, l)} opacity={owns(g, l) ? 0.95 : 0.12} /></group>{owns(g, l) && mode !== 'tensor' && <Label position={[0, y, 0.8]} size={0.4} billboard={false}>{tr`шар ${l + 1}`}</Label>}</group>;
          })}
          {mode !== 'pipeline' && <><Link points={[[0, -9.6, 0], [0, -6.6, 0]]} color={mode === 'data' ? HUES[g] : C.data} count={3} /><Link points={[[0, 6.5 + 1.4, 0], [0, 10, 0]]} color={C.learn} count={2} opacity={0.2} /></>}
          {mode === 'data' && <Label position={[0, -10.3, 0]} size={0.46} color={HUES[g]}>{tr`batch ${g + 1} з 4`}</Label>}
        </group>
      ))}
      {mode === 'tensor' && <Label position={[0, -10.3, 0]} size={0.5} color={C.data}>{tr('той самий batch іде на всі GPU')}</Label>}
      {mode === 'pipeline' && <><Link points={[[X[0], -9.6, 0], [X[0], -6.6, 0]]} color={C.data} count={3} /><Label position={[X[0], -10.3, 0]} size={0.46} color={C.data}>batch</Label></>}
      {X.slice(1).map((x, g) => {
        const a = X[g] + 3.8, b = x - 3.8;
        if (mode === 'pipeline') return <Link key={g} points={[[a, (g * 2 + 1.5 - 3.5) * H * 1.18, 0.4], [b, (g * 2 + 2 - 3.5) * H * 1.18, 0.4]]} color={C.learn} count={3} speed={0.5} width={3} size={0.5} />;
        const ys = mode === 'tensor' ? Array.from({ length: L }, (_, l) => (l - (L - 1) / 2) * H * 1.18) : [9.4];
        return ys.map((y) => <group key={`${g}${y}`}><Link points={[[a - (mode === 'data' ? 3 : 0), y, 0.3], [b + (mode === 'data' ? 3 : 0), y, 0.3]]} color={mode === 'data' ? C.learn : C.warn} count={2} speed={0.7} width={2} /><Link points={[[b + (mode === 'data' ? 3 : 0), y, -0.3], [a - (mode === 'data' ? 3 : 0), y, -0.3]]} color={mode === 'data' ? C.learn : C.warn} count={2} speed={0.7} width={1} opacity={0.15} /></group>);
      })}
      <Label position={[0, 11.4, 0]} size={0.6} color={mode === 'tensor' ? C.warn : C.learn}>{{ data: tr('all-reduce: GPU усереднюють градієнти після кожного кроку'), tensor: tr('GPU обмінюються частинами результату в кожному шарі'), pipeline: tr('активації переходять до наступної GPU на межі шарів') }[mode]}</Label>
    </>
  );
}

/** Інференс-сервер: слоти batch у часі. Курсор рухається, відповіді ростуть. */
function Serving() {
  const { batching, width, requests, seed } = useHardware(), cursor = useRef<Group>(null), bars = useRef<Group>(null), fade = useFade();
  const { s, W, tMax } = useMemo(() => { const reqs = makeRequests(requests, seed), a = schedule(reqs, width, 'static'), b = schedule(reqs, width, 'continuous'); return { s: batching === 'static' ? a : b, W: 34, tMax: Math.max(a.total, b.total) }; }, [batching, width, requests, seed]);
  const time = useRef(0), k = W / tMax, h = Math.min(2.2, 13 / width);
  useFrame(() => {
    time.current += anim.dt * tMax * 0.11;
    if (time.current > tMax * 1.12) time.current = 0;
    const now = Math.min(time.current, tMax);
    if (cursor.current) cursor.current.position.x = -W / 2 + now * k;
    bars.current?.children.forEach((g, i) => {
      const x = s.slots[i], mesh = g.children[0] as Mesh | undefined;
      if (!x || !mesh) return;
      const len = Math.max(0.0001, Math.min(now, x.end) - x.start);
      mesh.scale.x = len > 0.01 ? len * k - 0.08 : 0.0001; mesh.position.x = -W / 2 + x.start * k + (len * k) / 2;
      (mesh.material as MeshBasicMaterial).opacity = (now >= x.end ? 0.55 : 0.95) * fade.value;
    });
  });
  return (
    <>
      <Pick term="batching"><Label position={[0, 10, 0]} size={0.95}>{batching === 'static' ? tr('Статичний batch') : 'Continuous batching'}</Label></Pick>
      <Label position={[0, 9.1, 0]} size={0.46} color={C.dim}>{tr('рядок — слот GPU, блок — відповідь одного користувача, ширина — її довжина')}</Label>
      {Array.from({ length: width }, (_, i) => <group key={i} position={[0, ((width - 1) / 2 - i) * (h + 0.35), 0]}><Slab size={[W, h, 0.2]} color={C.dim} opacity={0.35} /><Label position={[-W / 2 - 0.5, 0, 0]} anchor="right" size={0.46} color={C.soft}>{tr`слот ${i + 1}`}</Label></group>)}
      <group ref={bars}>{s.slots.map((x) => <group key={`${batching}${x.id}`} position={[0, ((width - 1) / 2 - x.slot) * (h + 0.35), 0.4]}><mesh scale={[0.0001, h * 0.82, 0.8]} raycast={() => null}><boxGeometry /><meshBasicMaterial color={HUES[x.id % HUES.length]} transparent toneMapped={false} /></mesh></group>)}</group>
      <group ref={cursor}><Slab size={[0.09, 14.5, 1.6]} color="#ffffff" active /></group>
      <Label position={[0, -8.6, 0]} size={0.62} color={s.utilization > 0.8 ? C.learn : C.warn}>{tr`GPU зайнята на ${Math.round(s.utilization * 100)} %, усе готово за ${s.total} кроків`}</Label>
      <Pick term="inference-server"><Label position={[0, -9.7, 0]} size={0.44} color={C.dim}>{tr('темні проміжки — слоти, що чекають без роботи')}</Label></Pick>
    </>
  );
}

function Column({ x, parts, max, title, sub, cap, ok }: { x: number; parts: { v: number; color: string }[]; max: number; title: string; sub: string; cap?: boolean; ok?: boolean }) {
  const g = useRef<Group>(null), fade = useFade(), H = 11;
  useFrame(() => { let y = 0; g.current?.children.forEach((c, i) => { const h = Math.max(0.02, Math.min(1.15, parts[i].v / max) * H); c.scale.y = damp(c.scale.y, h, 6, 0.016); c.position.y = y + c.scale.y / 2; y += c.scale.y; ((c as Mesh).material as MeshBasicMaterial).opacity = (cap ? 0.4 : 0.92) * fade.value; }); });
  return (
    <group position={[x, -6.5, 0]}>
      <group ref={g}>{parts.map((p, i) => <mesh key={i} raycast={() => null} scale={[2.4, 0.02, 1.6]}><boxGeometry /><meshBasicMaterial color={p.color} transparent toneMapped={false} /></mesh>)}</group>
      {cap && parts[0].v / max > 1.15 && <Label position={[0, H * 1.15 + 0.6, 0]} size={0.36} color={C.dim}>{tr('обрізано ↑')}</Label>}
      <Label position={[0, -0.7, 0]} size={0.42} maxWidth={3.4} anchorY="top" color={cap ? (ok ? C.learn : C.err) : C.ink}>{title}</Label><Label mono position={[0, -2.2, 0]} size={0.4} color={C.dim}>{sub}</Label>
    </group>
  );
}
/** Формати чисел біт за бітом і пам’ять моделі поруч із пам’яттю пристроїв. */
function Memory() {
  const h = useHardware(), model = MODELS[h.model], r = estimateMemory({ model, precision: h.precision, context: h.context, batch: h.batch, kvPrecision: h.kvPrecision, mode: h.mode });
  const rows = useMemo(() => {
    const f = (['FP32', 'FP16', 'BF16'] as const).map((k) => { const b = floatBits(h.number, k); return { k: k as string, bits: b.sign + b.exp + b.frac, exp: b.exp.length, value: b.value }; });
    const i = ([8, 4] as const).map((n) => { const b = intBits(h.number, n); return { k: `INT${n}`, bits: b.bits, exp: -1, value: b.value }; });
    return [...f, ...i];
  }, [h.number]);
  const max = Math.max(r.total, 24 * GIB), parts = h.mode === 'training' ? [{ v: r.weights, color: C.data }, { v: r.optimizer, color: C.attn }, { v: r.overhead, color: C.dim }] : [{ v: r.weights, color: C.data }, { v: r.kv, color: C.warn }, { v: r.overhead, color: C.dim }];
  return (
    <>
      <Pick term="number-formats"><Label position={[-19, 7.6, 0]} anchor="left" size={0.85}>{tr`Число ${String(h.number)} у пам’яті`}</Label></Pick>
      {rows.map((x, i) => (
        <group key={x.k} position={[-19, 5.4 - i * 2.4, 0]}>
          <Label position={[0, 0.85, 0]} anchor="left" size={0.5} color={x.k === h.precision ? '#ffffff' : C.soft}>{tr`${x.k}, ${x.bits.length} біт`}</Label><Label mono position={[18.2, 0.85, 0]} anchor="right" size={0.42} color={C.soft}>{String(+x.value.toPrecision(9))}</Label>
          <Swarm n={x.bits.length} step={(b, _, o) => { const on = x.bits[b] === '1', part = x.exp < 0 ? LEARN : b === 0 ? WARN : b <= x.exp ? ATTN : DATA; o.p = [0.26 + b * 0.57, 0, on ? 0.2 : 0]; o.s = [0.48, 0.8, on ? 0.7 : 0.25]; o.c.copy(DIM).lerp(part, on ? 1 : 0.28); }} />
        </group>
      ))}
      {([[tr('знак'), C.warn], [tr('порядок'), C.attn], [tr('мантиса'), C.data], [tr('ціле'), C.learn]] as const).map(([t, c], i) => <Label key={t} position={[-19 + i * 3.4, -6.4, 0]} anchor="left" size={0.42} color={c}>{t}</Label>)}
      <Label position={[11, 8.6, 0]} size={0.72}>{`${model.name}: ${formatBytes(r.total)}`}</Label>
      <Column x={4} parts={parts} max={max} title={h.mode === 'training' ? tr('навчання') : `${model.name} ${h.precision}`} sub={formatBytes(r.total)} />
      {DEVICES.slice(0, 3).map((d, i) => <Column key={d.name} x={9 + i * 4.3} parts={[{ v: d.memory * d.usable * GIB, color: d.memory * d.usable * GIB >= r.total ? C.learn : C.err }]} max={max} title={d.name.split(',')[0]} sub={tr`${Math.round(d.memory * d.usable)} ГБ`} cap ok={d.memory * d.usable * GIB >= r.total} />)}
    </>
  );
}

export function HardwareWorld() {
  const zone = useHardware((s) => s.zone), journey = useApp((s) => s.mode === 'journey'), m = useModels((s) => s.models), run = useRun((s) => s.run);
  const on = journey ? 'matmul' : zone;
  // Зону, з якої щойно вийшли, лишаємо на час перельоту камери
  const body: Record<Zone, ReactNode> = { server: <Server />, matmul: m && run ? <MatMul m={m} run={run} /> : null, cluster: <Cluster />, serving: <Serving />, memory: <Memory /> };
  return <>{(Object.keys(body) as Zone[]).map((z) => <group key={z} position={ZONE_BY_ID[z].at}><Linger show={on === z}>{body[z]}</Linger></group>)}</>;
}
function Linger({ show, children }: { show: boolean; children: ReactNode }) {
  const [alive, setAlive] = useState(show), left = useRef(0);
  if (show && !alive) setAlive(true);
  useFrame((_, dt) => { if (show) left.current = 1.2; else if (alive && (left.current -= dt) < 0) setAlive(false); });
  return alive ? <Fade show={show}>{children}</Fade> : null;
}
